import { getEnvConfig } from '../../config/env';

export interface IGeminiClient {
  readonly clientType: 'live' | 'simulated';
  readonly modelName: string;
  generateBatch(prompt: string, systemInstruction?: string): Promise<string>;
}

/**
 * Strips code fences (e.g. ```json ... ```) from Gemini responses if present.
 */
export function cleanJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match && match[1] ? match[1].trim() : trimmed;
}

/**
 * Sanitizes error messages to ensure API keys or credentials are never exposed in logs or exception traces.
 */
export function sanitizeApiErrorMessage(message: string, apiKey?: string): string {
  if (!apiKey || !apiKey.trim()) {
    return message;
  }
  return message.split(apiKey).join('[REDACTED]');
}

/**
 * Live Google Gemini API Client using standard HTTPS fetch.
 * Uses header-based authentication (x-goog-api-key) without exposing credentials in the URL.
 */
export class LiveGeminiClient implements IGeminiClient {
  public readonly clientType = 'live' as const;
  public readonly modelName: string;
  private readonly apiKey: string;

  constructor(apiKey: string, modelName = 'gemini-3.8-flash') {
    if (!apiKey || !apiKey.trim()) {
      throw new Error(
        'LiveGeminiClient requires a valid, non-empty Gemini API key. If running in offline/testing mode, use SimulatedGeminiClient or pass forceMock: true.'
      );
    }
    this.apiKey = apiKey.trim();
    this.modelName = modelName;
  }

  public async generateBatch(prompt: string, systemInstruction?: string): Promise<string> {
    // Official Google Gemini REST endpoint with header-based authentication (no credentials in URL)
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.modelName
    )}:generateContent`;

    const requestBody: Record<string, unknown> = {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3
      }
    };

    if (systemInstruction) {
      requestBody.systemInstruction = {
        parts: [{ text: systemInstruction }]
      };
    }

    let lastError: Error | null = null;
    const maxRetries = 4;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 35000);

        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey
          },
          body: JSON.stringify(requestBody),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const errorText = await response.text();
          let parsedErrorMessage = errorText;
          try {
            const errorJson = JSON.parse(errorText) as {
              error?: { message?: string; status?: string };
            };
            if (errorJson?.error?.message) {
              parsedErrorMessage = `[${errorJson.error.status || response.status}] ${errorJson.error.message}`;
            }
          } catch {
            // Error response body is not JSON; retain raw text
          }

          const safeError = sanitizeApiErrorMessage(parsedErrorMessage, this.apiKey);
          const isTransient = response.status === 429 || response.status >= 500;
          if (isTransient) {
            lastError = new Error(
              `Gemini API HTTP ${response.status}: ${safeError.substring(0, 300)}`
            );
            if (attempt < maxRetries) {
              const backoffMs = Math.pow(2, attempt) * 2000 + Math.random() * 1000;
              await new Promise((resolve) => setTimeout(resolve, backoffMs));
              continue;
            }
            throw lastError;
          }

          // Permanent client error (400, 401, 403, 404): fail immediately without retrying
          throw new Error(
            `Gemini API request failed with status ${response.status}: ${safeError.substring(
              0,
              400
            )}`
          );
        }

        const data = (await response.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{ text?: string }>;
            };
            finishReason?: string;
          }>;
          promptFeedback?: {
            blockReason?: string;
          };
        };

        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          const blockReason =
            data.promptFeedback?.blockReason ||
            data.candidates?.[0]?.finishReason ||
            'Empty candidate response';
          throw new Error(`Gemini API returned no text content (reason: ${blockReason}).`);
        }

        return cleanJsonFences(rawText);
      } catch (err: unknown) {
        const rawErrMsg = err instanceof Error ? err.message : String(err);
        const safeErrMsg = sanitizeApiErrorMessage(rawErrMsg, this.apiKey);
        lastError = new Error(safeErrMsg);

        // If it was already a permanent failure, rethrow immediately
        if (safeErrMsg.includes('Gemini API request failed with status')) {
          throw lastError;
        }
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
        }
      }
    }

    throw lastError || new Error('Gemini API generation failed after retries.');
  }

  /**
   * Executes a live Google Search Grounded Gemini request (`tools: [{ googleSearch: {} }]`)
   * and parses the JSON response along with verified grounding web URIs.
   */
  public async generateGroundedWebJson<T>(
    prompt: string,
    systemInstruction?: string
  ): Promise<{ data: T; groundingUrls: string[] }> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.modelName
    )}:generateContent`;

    const requestBody: Record<string, unknown> = {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }]
        }
      ],
      tools: [{ googleSearch: {} }],
      generationConfig: {
        temperature: 0.2
      }
    };

    if (systemInstruction) {
      requestBody.systemInstruction = {
        parts: [{ text: systemInstruction }]
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        let parsedMsg = errorText;
        try {
          const errJson = JSON.parse(errorText) as { error?: { message?: string } };
          if (errJson?.error?.message) {
            parsedMsg = errJson.error.message;
          }
        } catch {
          // Retain raw text
        }
        const safeError = sanitizeApiErrorMessage(parsedMsg, this.apiKey).replace(/\s+/g, ' ').trim();
        throw new Error(
          `Gemini Grounded Search HTTP ${response.status}: ${safeError.substring(0, 180)}`
        );
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
          groundingMetadata?: {
            groundingChunks?: Array<{
              web?: { uri?: string; title?: string };
            }>;
          };
          finishReason?: string;
        }>;
        promptFeedback?: {
          blockReason?: string;
        };
      };

      const candidate = payload.candidates?.[0];
      const rawText = candidate?.content?.parts?.map((p) => p.text || '').join('\n').trim();
      if (!rawText) {
        const reason =
          payload.promptFeedback?.blockReason ||
          candidate?.finishReason ||
          'Empty candidate response';
        throw new Error(`Gemini Grounded Search returned no text (${reason}).`);
      }

      const groundingUrls = Array.from(
        new Set(
          (candidate?.groundingMetadata?.groundingChunks ?? [])
            .map((chunk) => chunk.web?.uri)
            .filter((uri): uri is string => typeof uri === 'string' && uri.startsWith('http'))
        )
      );

      let jsonText = cleanJsonFences(rawText);
      const firstBrace = jsonText.indexOf('{');
      const lastBrace = jsonText.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        jsonText = jsonText.slice(firstBrace, lastBrace + 1);
      }

      const data = JSON.parse(jsonText) as T;
      return { data, groundingUrls };
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const rawMsg = err instanceof Error ? err.message : String(err);
      throw new Error(sanitizeApiErrorMessage(rawMsg, this.apiKey));
    }
  }

  public async transcribeAudio(audioBase64: string, mimeType = 'audio/webm'): Promise<string> {
    const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.modelName
    )}:generateContent`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType: mimeType || 'audio/webm',
                    data: cleanBase64
                  }
                },
                {
                  text: 'Transcribe the spoken student question accurately into plain text. Return ONLY the transcript.'
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.1
          }
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new Error(
          sanitizeApiErrorMessage(`Gemini Audio HTTP ${response.status}: ${errBody}`, this.apiKey)
        );
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const transcript =
        payload.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join(' ')
          .trim() || '';
      return transcript;
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const rawMsg = err instanceof Error ? err.message : String(err);
      throw new Error(sanitizeApiErrorMessage(rawMsg, this.apiKey));
    }
  }
}

/**
 * Simulated Gemini Generator for testing, offline evaluation, and CI pipelines.
 * Synthesizes structured, age-appropriate assessment items for all 5 dimensions.
 */
export class SimulatedGeminiClient implements IGeminiClient {
  public readonly clientType = 'simulated' as const;
  public readonly modelName = 'simulated-gemini-poc';

  public async generateBatch(prompt: string): Promise<string> {
    // Determine dimension from prompt context
    const lowerPrompt = prompt.toLowerCase();
    let dimension = 'logical_reasoning';
    let category = 'logic';

    if (lowerPrompt.includes('numerical') || lowerPrompt.includes('quantitative')) {
      dimension = 'numerical_reasoning';
      category = 'quantitative';
    } else if (lowerPrompt.includes('verbal')) {
      dimension = 'verbal_reasoning';
      category = 'verbal';
    } else if (lowerPrompt.includes('spatial')) {
      dimension = 'spatial_reasoning';
      category = 'spatial';
    } else if (lowerPrompt.includes('memory')) {
      dimension = 'memory';
      category = 'cognitive';
    }

    // Extract count from prompt (e.g. "Generate 6 distinct, age-appropriate assessment questions")
    const countMatch = prompt.match(/generate\s+(\d+)\s+.*?questions/i);
    const count = countMatch && countMatch[1] ? parseInt(countMatch[1], 10) : 6;

    const items = this.synthesizeBatch(dimension, category, count);
    return JSON.stringify(items);
  }

  private synthesizeBatch(
    dimension: string,
    category: string,
    count: number
  ): Array<Record<string, unknown>> {
    const questions: Array<Record<string, unknown>> = [];

    for (let i = 1; i <= count; i++) {
      const code = `AI-${category.toUpperCase()}-${dimension.substring(0, 4).toUpperCase()}-${String(
        i
      ).padStart(3, '0')}`;
      const diff = i % 3 === 1 ? 'easy' : i % 3 === 2 ? 'medium' : 'hard';

      if (dimension === 'logical_reasoning') {
        questions.push({
          questionCode: code,
          title: `[AI-POC] Syllogistic Deductive Logic #${i}`,
          instructions:
            'Read the provided factual premises and select the statement that must logically follow.',
          assessmentType: 'genius_test_v1',
          category,
          dimension,
          supportedAgeGroups: [{ minAge: 10, maxAge: 14, label: 'Middle School' }],
          difficulty: diff,
          interactionType: 'multiple_choice',
          questionContent: {
            promptText: `Premise 1: All members of Team Alpha are certified drone pilots. Premise 2: Jordan is a member of Team Alpha. Premise 3: No certified drone pilot is permitted to fly in restricted airspace without radar clearance. What must be true? (Item #${i})`,
            options: [
              { id: 'opt_a', text: 'Jordan is a certified drone pilot and requires radar clearance in restricted airspace.' },
              { id: 'opt_b', text: 'Jordan is the flight leader of Team Alpha.' },
              { id: 'opt_c', text: 'Anyone who flies a drone is automatically a member of Team Alpha.' },
              { id: 'opt_d', text: 'Jordan does not fly in restricted airspace.' }
            ],
            explanation:
              'From Premise 1 and 2, Jordan is a certified drone pilot. From Premise 3, Jordan must hold radar clearance when in restricted airspace.'
          },
          expectedResponse: {
            correctOptionId: 'opt_a',
            explanation: 'Deductive syllogism combines universal membership and operational constraint.'
          },
          status: 'draft',
          version: 1
        });
      } else if (dimension === 'numerical_reasoning') {
        const step = i * 3 + 2;
        const start = i * 4;
        const seq = [start, start + step, start + 2 * step, start + 3 * step];
        const nextVal = start + 4 * step;

        questions.push({
          questionCode: code,
          title: `[AI-POC] Arithmetic Progression Pattern #${i}`,
          instructions: 'Analyze the numerical sequence and determine the missing subsequent value.',
          assessmentType: 'genius_test_v1',
          category,
          dimension,
          supportedAgeGroups: [{ minAge: 10, maxAge: 14, label: 'Middle School' }],
          difficulty: diff,
          interactionType: 'multiple_choice',
          questionContent: {
            promptText: `Determine the next integer in the arithmetic pattern: ${seq.join(
              ', '
            )}, ?`,
            options: [
              { id: 'opt_a', text: String(nextVal) },
              { id: 'opt_b', text: String(nextVal + 3) },
              { id: 'opt_c', text: String(nextVal - 4) },
              { id: 'opt_d', text: String(nextVal * 2) }
            ],
            explanation: `The sequence increases by a constant common difference of +${step} at each consecutive term.`
          },
          expectedResponse: {
            correctOptionId: 'opt_a',
            explanation: `Adding ${step} to ${seq[3]} yields ${nextVal}.`
          },
          status: 'draft',
          version: 1
        });
      } else if (dimension === 'verbal_reasoning') {
        const analogies = [
          { pair: 'OASIS : DESERT', target: 'ISLAND', correct: 'OCEAN', distractors: ['BEACH', 'FOREST', 'MOUNTAIN'] },
          { pair: 'LENS : TELESCOPE', target: 'PADDLE', correct: 'CANOE', distractors: ['WATER', 'ANCHOR', 'SAIL'] },
          { pair: 'SEED : TREE', target: 'SPARK', correct: 'FIRE', distractors: ['SMOKE', 'EMBER', 'ASH'] },
          { pair: 'ARCHITECT : BUILDING', target: 'SCULPTOR', correct: 'STATUE', distractors: ['CHISEL', 'MARBLE', 'GALLERY'] },
          { pair: 'DICTIONARY : DEFINITION', target: 'MAP', correct: 'TOPOGRAPHY', distractors: ['COMPASS', 'CONTINENT', 'HIGHWAY'] },
          { pair: 'VACCINE : IMMUNITY', target: 'INSULATION', correct: 'HEAT RETENTION', distractors: ['ELECTRICITY', 'WIRE', 'CIRCUIT'] }
        ];
        const item = analogies[(i - 1) % analogies.length] || analogies[0]!;

        questions.push({
          questionCode: code,
          title: `[AI-POC] Verbal Conceptual Analogy #${i}`,
          instructions: 'Identify the conceptual relationship and select the word that completes the pair.',
          assessmentType: 'genius_test_v1',
          category,
          dimension,
          supportedAgeGroups: [{ minAge: 10, maxAge: 14, label: 'Middle School' }],
          difficulty: diff,
          interactionType: 'multiple_choice',
          questionContent: {
            promptText: `${item.pair} as ${item.target} is to: ? (Item #${i})`,
            options: [
              { id: 'opt_a', text: item.correct },
              { id: 'opt_b', text: item.distractors[0] || 'Distractor 1' },
              { id: 'opt_c', text: item.distractors[1] || 'Distractor 2' },
              { id: 'opt_d', text: item.distractors[2] || 'Distractor 3' }
            ],
            explanation: `A ${item.pair.split(' : ')[0]?.toLowerCase() || 'term'} is an isolated fertile zone within a ${item.pair.split(' : ')[1]?.toLowerCase() || 'environment'}, just as an island is isolated land within an ocean.`
          },
          expectedResponse: {
            correctOptionId: 'opt_a',
            explanation: 'Conceptual analogical relationship between isolated features and their enclosing environments.'
          },
          status: 'draft',
          version: 1
        });
      } else if (dimension === 'spatial_reasoning') {
        questions.push({
          questionCode: code,
          title: `[AI-POC] Planar Isometric Rotation #${i}`,
          instructions:
            'Inspect the geometry of the target figure and identify the configuration after a 90-degree counter-clockwise rotation.',
          assessmentType: 'genius_test_v1',
          category,
          dimension,
          supportedAgeGroups: [{ minAge: 10, maxAge: 14, label: 'Middle School' }],
          difficulty: diff,
          interactionType: 'multiple_choice',
          questionContent: {
            promptText: `Which rotated diagram corresponds to the primary target figure #${i} after a 90° planar transformation?`,
            stimulusSvg: `<svg viewBox="0 0 100 100"><rect x="${i * 5}" y="20" width="40" height="40" fill="#4f46e5"/></svg>`,
            options: [
              { id: 'opt_a', text: 'Option A: Transformed 90° counter-clockwise' },
              { id: 'opt_b', text: 'Option B: Mirrored along the horizontal baseline' },
              { id: 'opt_c', text: 'Option C: Inverted 180° upside down' },
              { id: 'opt_d', text: 'Option D: Scaled asymmetric projection' }
            ],
            explanation:
              'A 90-degree counter-clockwise rotation shifts vertical vectors onto the horizontal axis without flipping handedness.'
          },
          expectedResponse: {
            correctOptionId: 'opt_a',
            explanation: 'Correct geometric orientation following planar coordinate transformation.'
          },
          status: 'draft',
          version: 1
        });
      } else {
        // memory / sequence recall (6 distinct sets)
        const memoryBatches = [
          ['COBALT', 'EMERALD', 'SCARLET'],
          ['AMBER', 'VIOLET', 'OBSIDIAN', 'JADE'],
          ['SILVER', 'GOLD', 'BRONZE', 'PLATINUM', 'COPPER'],
          ['RUBY', 'SAPPHIRE', 'TOPAZ', 'OPAL'],
          ['NEON', 'ARGON', 'KRYPTON', 'XENON', 'HELIUM'],
          ['SOLAR', 'LUNAR', 'ASTRAL', 'COSMIC']
        ];
        const sequence = memoryBatches[(i - 1) % memoryBatches.length] || memoryBatches[0]!;

        questions.push({
          questionCode: code,
          title: `[AI-POC] Working Memory Reverse Recall #${i}`,
          instructions:
            'A sequence of colored signals is displayed sequentially. Recall and submit the elements in reverse order.',
          assessmentType: 'genius_test_v1',
          category,
          dimension: 'memory',
          supportedAgeGroups: [{ minAge: 10, maxAge: 14, label: 'Middle School' }],
          difficulty: diff,
          interactionType: 'sequence_recall',
          questionContent: {
            promptText: `Observe sequential signal pattern #${i}: [${sequence.join(
              ' -> '
            )}]. Submit the exact inverse sequence.`,
            sequenceElements: sequence,
            spanLength: sequence.length,
            explanation:
              'Working memory backward digit/item span measures cognitive retention under active mental manipulation.'
          },
          expectedResponse: {
            correctSequence: [...sequence].reverse(),
            explanation: 'Exact inverse chronological order of the presented signal sequence.'
          },
          status: 'draft',
          version: 1
        });
      }
    }

    return questions;
  }
}

/**
 * Factory providing the appropriate Gemini client instance.
 */
export function getGeminiClient(options: {
  apiKey?: string;
  model?: string;
  forceMock?: boolean;
} = {}): IGeminiClient {
  const env = getEnvConfig();
  const apiKey = options.apiKey !== undefined ? options.apiKey.trim() : env.GEMINI_API_KEY?.trim();
  const model = options.model?.trim() || env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';

  if (options.forceMock === true) {
    return new SimulatedGeminiClient();
  }

  if (options.forceMock === false && !apiKey) {
    throw new Error(
      'Gemini API key is missing. Live mode was explicitly requested (forceMock/mockMode: false), but GEMINI_API_KEY is not configured in the environment or options. Please configure GEMINI_API_KEY in .env or run in mock mode.'
    );
  }

  if (!apiKey) {
    return new SimulatedGeminiClient();
  }

  return new LiveGeminiClient(apiKey, model);
}
