import {
  CreateQuestionInput,
  createQuestionSchema,
  AIQuestionValidationItemReport
} from '@geniuspie/shared';

/**
 * Tokenizes text into unique lowercase words for lexical similarity comparison.
 */
export function tokenizeText(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  return new Set(words);
}

/**
 * Computes Jaccard lexical similarity between two text strings (0.0 to 1.0).
 */
export function calculateJaccardSimilarity(textA: string, textB: string): number {
  const setA = tokenizeText(textA);
  const setB = tokenizeText(textB);

  if (setA.size === 0 && setB.size === 0) return 1.0;
  if (setA.size === 0 || setB.size === 0) return 0.0;

  let intersectionCount = 0;
  for (const token of setA) {
    if (setB.has(token)) {
      intersectionCount++;
    }
  }

  const unionCount = setA.size + setB.size - intersectionCount;
  return unionCount === 0 ? 0 : intersectionCount / unionCount;
}

export interface QualityCheckOptions {
  existingPrompts?: string[];
  maxAllowedSimilarity?: number; // default 0.70
}

export class QualityChecker {
  private promptHistory: string[] = [];
  private maxAllowedSimilarity: number;

  constructor(options: QualityCheckOptions = {}) {
    this.promptHistory = options.existingPrompts ? [...options.existingPrompts] : [];
    this.maxAllowedSimilarity = options.maxAllowedSimilarity ?? 0.7;
  }

  /**
   * Evaluates a candidate question against structural schemas and heuristic quality checks.
   */
  public evaluateQuestion(
    rawItem: unknown,
    batchIndex?: number
  ): {
    isValid: boolean;
    validatedQuestion?: CreateQuestionInput;
    report: AIQuestionValidationItemReport;
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    const qualityFlags: string[] = [];
    let maxSimilarity = 0;

    // 1. Structural Schema Validation using shared Zod schema
    const zodResult = createQuestionSchema.safeParse(rawItem);
    if (!zodResult.success) {
      for (const issue of zodResult.error.issues) {
        errors.push(`[Schema] ${issue.path.join('.')}: ${issue.message}`);
      }
    }

    const item = (zodResult.success ? zodResult.data : rawItem) as Partial<CreateQuestionInput>;
    const questionCode = item.questionCode || `UNKNOWN-Q-${batchIndex ?? 0}`;
    const dimension = item.dimension || 'unknown_dimension';

    // 2. Extract prompt text for content and duplicate analysis
    const promptText =
      typeof item.questionContent === 'object' && item.questionContent !== null
        ? String(
            (item.questionContent as Record<string, unknown>).promptText ||
              (item.questionContent as Record<string, unknown>).prompt ||
              item.instructions ||
              ''
          ).trim()
        : '';

    if (!promptText || promptText.length < 10) {
      errors.push('Question prompt text is missing or shorter than 10 characters.');
      qualityFlags.push('MALFORMED_PROMPT');
    }

    // 3. Exact Duplicate and Lexical Similarity Checks
    if (promptText) {
      const normalizedPrompt = promptText.toLowerCase().replace(/\s+/g, ' ');
      for (const priorPrompt of this.promptHistory) {
        const normalizedPrior = priorPrompt.toLowerCase().replace(/\s+/g, ' ');
        if (normalizedPrompt === normalizedPrior) {
          errors.push('Exact duplicate question prompt detected within generation batch or database.');
          qualityFlags.push('EXACT_DUPLICATE');
          maxSimilarity = 1.0;
          break;
        }

        const sim = calculateJaccardSimilarity(promptText, priorPrompt);
        if (sim > maxSimilarity) {
          maxSimilarity = sim;
        }
      }

      if (maxSimilarity >= this.maxAllowedSimilarity && !qualityFlags.includes('EXACT_DUPLICATE')) {
        warnings.push(
          `High lexical similarity (${(maxSimilarity * 100).toFixed(1)}%) detected with another question.`
        );
        qualityFlags.push('HIGH_SIMILARITY');
      }

      // Record this prompt in history if no exact duplicate
      if (!qualityFlags.includes('EXACT_DUPLICATE')) {
        this.promptHistory.push(promptText);
      }
    }

    // 4. Interaction-Specific Answer Integrity Checks
    const interactionType = item.interactionType;
    const content = (item.questionContent || {}) as Record<string, unknown>;
    const expected = (item.expectedResponse || {}) as Record<string, unknown>;

    if (interactionType === 'multiple_choice') {
      const options = content.options as Array<{ id: string; text?: string }> | undefined;
      if (!Array.isArray(options) || options.length < 3 || options.length > 5) {
        errors.push(
          `Multiple-choice question must provide between 3 and 5 candidate options. Found: ${
            Array.isArray(options) ? options.length : 0
          }.`
        );
        qualityFlags.push('INVALID_OPTION_COUNT');
      } else {
        // Verify answer key reference
        const correctOptionId = expected.correctOptionId || expected.optionId;
        if (!correctOptionId || typeof correctOptionId !== 'string') {
          errors.push('Multiple-choice question missing expectedResponse.correctOptionId.');
          qualityFlags.push('MISSING_ANSWER_KEY');
        } else {
          const matched = options.some((opt) => opt.id === correctOptionId);
          if (!matched) {
            errors.push(
              `correctOptionId "${correctOptionId}" does not match any candidate option ID.`
            );
            qualityFlags.push('UNMATCHED_ANSWER_REF');
          }
        }
      }
    } else if (interactionType === 'sequence_recall') {
      const sequence = content.sequenceElements || content.sequence;
      if (!Array.isArray(sequence) || sequence.length < 2) {
        errors.push('Sequence recall question must contain a sequence array with at least 2 elements.');
        qualityFlags.push('INVALID_SEQUENCE_FORMAT');
      }
      if (!expected.correctSequence && !expected.targetSequence) {
        errors.push('Sequence recall question missing expectedResponse.correctSequence.');
        qualityFlags.push('MISSING_ANSWER_KEY');
      }
    } else if (interactionType === 'image_selection') {
      const candidateImages = content.candidateImages || content.images;
      if (!Array.isArray(candidateImages) || candidateImages.length < 2) {
        errors.push('Image selection question must contain at least 2 candidate images.');
        qualityFlags.push('INVALID_IMAGE_OPTIONS');
      }
      const correctImageId = expected.correctImageId || expected.correctOptionId;
      if (!correctImageId) {
        errors.push('Image selection question missing expectedResponse.correctImageId.');
        qualityFlags.push('MISSING_ANSWER_KEY');
      }
    }

    // 5. Pedagogical Explanation Check
    const explanation =
      expected.explanation ||
      content.explanation ||
      (typeof rawItem === 'object' && rawItem !== null ? (rawItem as Record<string, unknown>).explanation : undefined);

    if (!explanation || typeof explanation !== 'string' || explanation.trim().length < 5) {
      warnings.push('Missing pedagogical explanation justifying the correct answer.');
      qualityFlags.push('MISSING_EXPLANATION');
    }

    const isValid = errors.length === 0 && zodResult.success;

    const report: AIQuestionValidationItemReport = {
      questionCode,
      dimension,
      isValid,
      errors,
      warnings,
      qualityFlags,
      similarityScore: Math.round(maxSimilarity * 100) / 100
    };

    return {
      isValid,
      validatedQuestion: isValid && zodResult.success ? zodResult.data : undefined,
      report
    };
  }
}
