import {
  AIQuestionGenerationConfig,
  AIQuestionGenerationSummary,
  AIBatchGenerationResult,
  AIQuestionValidationItemReport,
  aiQuestionGenerationConfigSchema,
  QuestionDTO
} from '@geniuspie/shared';
import { Question } from '../questions/question.model';
import { toQuestionDTO } from '../questions/question.service';
import { getGeminiClient, IGeminiClient } from './gemini.client';
import { QualityChecker } from './quality-checker';

/**
 * Builds the structured prompt for a single batch of questions.
 */
export function buildBatchPrompt(
  dimension: string,
  category: string,
  count: number,
  config: AIQuestionGenerationConfig
): string {
  const ageRange = config.targetAgeRange;
  const categoryGuidance: Record<string, string> = {
    pattern_recognition:
      'Focus on visual rules, matrix patterns, geometric transformations, and symbolic progression logic.',
    sequences:
      'Focus on arithmetic series, multi-step numerical progressions, alternating sequences, and alphanumeric letter-number patterns.',
    number_letter_sequences:
      'Focus on arithmetic series, multi-step numerical progressions, alternating sequences, and alphanumeric letter-number patterns.',
    logical_deduction:
      'Focus on formal syllogisms, truth-teller/liar deductive puzzles, transitive relational conditions, and constraint satisfaction.',
    analogies:
      'Focus on verbal, conceptual, functional, operational, and structural relationship analogies (e.g. A is to B as C is to ?).',
    classification:
      'Focus on categorization, conceptual grouping, taxonomy sets, and odd-one-out discrimination.',
    spatial_logic:
      'Focus on 2D/3D mental rotation, planar reflection symmetry, view perspective changes, and spatial folding/assembly.',
    spatial_reasoning:
      'Focus on 2D/3D mental rotation, planar reflection symmetry, view perspective changes, and spatial folding/assembly.'
  };

  const focusInstruction =
    categoryGuidance[category] || `Focus on rigorous ${category.replace(/_/g, ' ')} items.`;

  return `
You are a psychometric item writer for GeniusPie, an assessment platform for learners.
Generate ${count} distinct, age-appropriate assessment questions for:
- Assessment Type: ${config.assessmentType}
- Target Age: ${ageRange.minAge} to ${ageRange.maxAge} years old (${ageRange.label || 'Learners'})
- Dimension: ${dimension}
- Category: ${category}
- Specific Focus: ${focusInstruction}
- Language: ${config.language}
- Permitted Interaction Types: ${config.permittedInteractionTypes.join(', ')}

REQUIREMENTS:
1. Return ONLY a valid JSON array of question objects (no markdown fences, no conversational text).
2. Each question MUST adhere strictly to this JSON schema:
{
  "questionCode": "AI-${category.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${dimension.substring(0, 4).toUpperCase()}-XXX",
  "title": "Clear internal question title",
  "instructions": "Candidate instructions explaining what to do",
  "assessmentType": "${config.assessmentType}",
  "category": "${category}",
  "dimension": "${dimension}",
  "supportedAgeGroups": [{ "minAge": ${ageRange.minAge}, "maxAge": ${ageRange.maxAge}, "label": "${ageRange.label || ''}" }],
  "difficulty": "easy" | "medium" | "hard",
  "interactionType": "multiple_choice" | "sequence_recall" | "image_selection",
  "questionContent": {
    "promptText": "The actual question prompt or problem description",
    "options": [
      { "id": "opt_a", "text": "Option A text" },
      { "id": "opt_b", "text": "Option B text" },
      { "id": "opt_c", "text": "Option C text" },
      { "id": "opt_d", "text": "Option D text" }
    ],
    "explanation": "Clear pedagogical explanation of why the correct answer is right"
  },
  "expectedResponse": {
    "correctOptionId": "opt_a",
    "explanation": "Brief explanation of the correct answer"
  },
  "scoringReference": "PSYCH-REF-${category.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 8)}-01",
  "status": "draft",
  "version": 1
}

3. CRITICAL RESTRICTION: Do NOT invent or determine final assessment scoring weights or percentiles. Scoring is handled externally.
4. For multiple-choice, provide between 3 and 5 candidate options with unique IDs ('opt_a', 'opt_b', etc.).
5. Ensure expectedResponse.correctOptionId matches EXACTLY one of the provided option IDs. Each question MUST have exactly ONE defensible correct answer.
6. Include a valid scoringReference string (e.g. "PSYCH-REF-LOGIC-01") adhering to the psychometric rubric.
7. Ensure each question is pedagogically rigorous, culturally neutral, and age-appropriate for learners aged ${ageRange.minAge} to ${ageRange.maxAge}.
8. Ensure clear, unambiguous prompt language with zero duplicate items.
`.trim();
}

/**
 * System instruction provided to Gemini for all generation calls.
 */
export const GEMINI_SYSTEM_INSTRUCTION = `
You are an expert psychometric assessment designer and cognitive science researcher for GeniusPie.
You produce structured, reliable, bias-free assessment questions.
You always output raw valid JSON adhering strictly to requested schemas.
Never output markdown text, introductory conversational greetings, or unverified claims.
`.trim();

/**
 * Executes the AI Question Generation POC workflow.
 */
export async function generateQuestionsPOC(
  rawConfig: Partial<AIQuestionGenerationConfig> = {},
  customClient?: IGeminiClient
): Promise<AIQuestionGenerationSummary> {
  const startTime = Date.now();

  // 1. Validate configuration against shared Zod schema
  const parseResult = aiQuestionGenerationConfigSchema.safeParse(rawConfig);
  if (!parseResult.success) {
    throw new Error(
      `AI Generation Config Validation Error: ${parseResult.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ')}`
    );
  }

  const config = parseResult.data;

  // 2. Initialize Gemini client (live or simulated based on configuration)
  const client: IGeminiClient =
    customClient ||
    getGeminiClient({
      forceMock: config.mockMode
    });

  // 3. Preload recent existing prompts from MongoDB to prevent exact duplicate generation
  const existingPrompts: string[] = [];
  try {
    const sampleQuestions = await Question.find({}, { questionContent: 1, instructions: 1 })
      .limit(100)
      .lean()
      .exec();

    for (const q of sampleQuestions) {
      const content = q.questionContent as Record<string, unknown> | undefined;
      const prompt =
        content?.['promptText'] ||
        content?.['prompt'] ||
        q.instructions ||
        '';
      if (typeof prompt === 'string' && prompt.trim()) {
        existingPrompts.push(prompt.trim());
      }
    }
  } catch {
    // If database is not currently connected in offline unit tests, proceed gracefully
  }

  const qualityChecker = new QualityChecker({ existingPrompts });

  const batches: AIBatchGenerationResult[] = [];
  const validationReport: AIQuestionValidationItemReport[] = [];
  const validSavedQuestions: QuestionDTO[] = [];

  let totalGenerated = 0;
  let totalValid = 0;
  let totalRejected = 0;
  let totalSaved = 0;

  // 4. Process each dimension in manageable batches
  for (let bIndex = 0; bIndex < config.dimensions.length; bIndex++) {
    const dimSpec = config.dimensions[bIndex]!;
    const batchStart = Date.now();
    let batchGenerated = 0;
    let batchValid = 0;
    let batchRejected = 0;
    const batchErrors: string[] = [];

    try {
      if (bIndex > 0) {
        // Inter-batch pacing to avoid hitting upstream RPM rate limits
        await new Promise((resolve) => setTimeout(resolve, 2500));
      }
      const prompt = buildBatchPrompt(dimSpec.dimension, dimSpec.category, dimSpec.count, config);
      const rawResponse = await client.generateBatch(prompt, GEMINI_SYSTEM_INSTRUCTION);

      let parsedItems: unknown[];
      try {
        parsedItems = JSON.parse(rawResponse);
        if (!Array.isArray(parsedItems)) {
          throw new Error('Gemini response was valid JSON but not an array of question objects.');
        }
      } catch (jsonErr) {
        throw new Error(
          `Failed to parse Gemini JSON output for batch ${dimSpec.dimension}: ${
            jsonErr instanceof Error ? jsonErr.message : String(jsonErr)
          }`
        );
      }

      batchGenerated = parsedItems.length;
      totalGenerated += batchGenerated;

      for (let i = 0; i < parsedItems.length; i++) {
        const item = parsedItems[i] as Record<string, unknown>;

        // Guarantee unique timestamped code prefix to prevent collision
        const uniqueSuffix = `${Date.now().toString().slice(-4)}${i + 1}`;
        const customPrefix = config.codePrefix?.trim().replace(/-+$/, '');

        if (!item['questionCode'] || typeof item['questionCode'] !== 'string') {
          const prefix = customPrefix || 'AI';
          item['questionCode'] = `${prefix}-GEN-${dimSpec.category.substring(0, 3).toUpperCase()}-${uniqueSuffix}`;
        } else {
          let baseCode = item['questionCode'].trim();
          if (customPrefix) {
            if (baseCode.startsWith('AI-')) {
              baseCode = `${customPrefix}-${baseCode.substring(3)}`;
            } else if (!baseCode.startsWith(customPrefix)) {
              baseCode = `${customPrefix}-${baseCode}`;
            }
          }
          if (!baseCode.includes(uniqueSuffix)) {
            item['questionCode'] = `${baseCode}-${uniqueSuffix}`.toUpperCase();
          } else {
            item['questionCode'] = baseCode.toUpperCase();
          }
        }

        // Always enforce draft status, defaults, and audit notes
        item['status'] = 'draft';
        item['version'] = 1;
        item['reviewNotes'] =
          '[AI-GENERATED POC - EXPERIMENTAL DRAFT] Generated via Gemini API POC. Requires human psychometric review.';

        if (!item['dimension']) {
          item['dimension'] = dimSpec.dimension;
        }
        if (!item['category']) {
          item['category'] = dimSpec.category;
        }
        if (!item['assessmentType']) {
          item['assessmentType'] = config.assessmentType;
        }
        if (!Array.isArray(item['supportedAgeGroups']) || item['supportedAgeGroups'].length === 0) {
          item['supportedAgeGroups'] = [config.targetAgeRange];
        }
        if (!['easy', 'medium', 'hard'].includes(String(item['difficulty']))) {
          item['difficulty'] = 'medium';
        }
        if (!item['scoringReference'] || typeof item['scoringReference'] !== 'string') {
          item['scoringReference'] = `PSYCH-REF-${dimSpec.category.toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 8)}-01`;
        }

        // Defensive normalization for multiple choice option IDs
        if (
          item['interactionType'] === 'multiple_choice' &&
          typeof item['questionContent'] === 'object' &&
          item['questionContent'] !== null
        ) {
          const content = item['questionContent'] as Record<string, unknown>;
          const expected = (item['expectedResponse'] || {}) as Record<string, unknown>;
          if (Array.isArray(content.options) && typeof expected.correctOptionId === 'string') {
            const exactMatch = content.options.some(
              (opt: unknown) => typeof opt === 'object' && opt !== null && (opt as Record<string, unknown>).id === expected.correctOptionId
            );
            if (!exactMatch) {
              const normalizedKey = expected.correctOptionId.toLowerCase().replace(/^opt_?/, '');
              const matchedOpt = content.options.find((opt: unknown) => {
                if (typeof opt !== 'object' || opt === null) return false;
                const id = String((opt as Record<string, unknown>).id || '');
                return id.toLowerCase().replace(/^opt_?/, '') === normalizedKey;
              }) as Record<string, unknown> | undefined;
              if (matchedOpt && matchedOpt.id) {
                expected.correctOptionId = matchedOpt.id;
              }
            }
          }
        }

        // Perform quality and schema checks
        const evalResult = qualityChecker.evaluateQuestion(item, bIndex * 10 + i + 1);
        validationReport.push(evalResult.report);

        if (evalResult.isValid && evalResult.validatedQuestion) {
          batchValid++;
          totalValid++;

          if (config.saveToDb) {
            try {
              const savedDoc = await Question.create(evalResult.validatedQuestion);
              validSavedQuestions.push(toQuestionDTO(savedDoc));
              totalSaved++;
            } catch (dbErr) {
              const errorMsg =
                dbErr instanceof Error ? dbErr.message : 'Database insertion failed.';
              evalResult.report.isValid = false;
              evalResult.report.errors.push(`[Database Error] ${errorMsg}`);
              batchValid--;
              totalValid--;
              batchRejected++;
              totalRejected++;
            }
          } else {
            // Memory-only mode (testing/preview)
            validSavedQuestions.push({
              id: `preview-ai-${Date.now()}-${i}`,
              ...evalResult.validatedQuestion,
              createdAt: new Date(),
              updatedAt: new Date()
            } as QuestionDTO);
          }
        } else {
          batchRejected++;
          totalRejected++;
        }
      }
    } catch (batchErr) {
      const msg = batchErr instanceof Error ? batchErr.message : String(batchErr);
      batchErrors.push(msg);
    }

    const batchDuration = Date.now() - batchStart;
    batches.push({
      batchIndex: bIndex + 1,
      dimension: dimSpec.dimension,
      category: dimSpec.category,
      requested: dimSpec.count,
      generated: batchGenerated,
      valid: batchValid,
      rejected: batchRejected,
      durationMs: batchDuration,
      errors: batchErrors
    });
  }

  const totalDuration = Date.now() - startTime;

  return {
    requestedQuestionCount: config.totalQuestionCount,
    generatedQuestionCount: totalGenerated,
    validQuestionCount: totalValid,
    rejectedQuestionCount: totalRejected,
    savedToDbCount: totalSaved,
    totalDurationMs: totalDuration,
    modelUsed: client.modelName,
    batches,
    validationReport,
    disclaimer:
      'This is an experimental proof of concept. AI-generated questions are saved strictly in "draft" status and automated quality checks do NOT establish psychometric validity or normative difficulty calibration.'
  };
}
