import { Request, Response } from 'express';
import { generateQuestionsPOC } from './ai-generation.service';
import { getEnvConfig } from '../../config/env';

/**
 * Attaches notice header regarding pending authentication/authorization for AI endpoints.
 */
function applySecurityNotice(res: Response): void {
  res.setHeader(
    'X-Security-Notice',
    'Internal AI Question Generation POC endpoint: authentication and authorization controls pending.'
  );
}

/**
 * POST /api/v1/ai/generate-questions
 * Executes the AI Question Generation POC workflow.
 */
export async function generateQuestionsHandler(req: Request, res: Response): Promise<void> {
  applySecurityNotice(res);
  try {
    const summary = await generateQuestionsPOC(req.body);

    res.status(200).json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('[AIGenerationController] Generation failed:', error);
    res.status(400).json({
      error: 'AI Question Generation Failed',
      message: error instanceof Error ? error.message : 'Unknown generation error'
    });
  }
}

/**
 * GET /api/v1/ai/poc-info
 * Returns metadata and operational constraints for the AI Question Generation POC.
 */
export async function getPocInfoHandler(_req: Request, res: Response): Promise<void> {
  applySecurityNotice(res);
  const env = getEnvConfig();

  res.status(200).json({
    success: true,
    data: {
      pocName: 'GeniusPie AI Question Generation Proof of Concept',
      status: 'experimental_evaluation',
      modelConfigured: env.GEMINI_MODEL || 'gemini-3.8-flash',
      hasApiKey: Boolean(env.GEMINI_API_KEY),
      dimensionsSupported: [
        'logical_reasoning',
        'numerical_reasoning',
        'verbal_reasoning',
        'spatial_reasoning',
        'memory'
      ],
      storagePolicy: {
        defaultStatus: 'draft',
        autoApprovalAllowed: false,
        requiresHumanReview: true
      },
      disclaimer:
        'This POC evaluates whether Gemini API can generate structured, age-appropriate assessment items. Automated checks do not establish psychometric validity.'
    }
  });
}
