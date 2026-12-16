export const QUESTION_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
export type QuestionDifficulty = (typeof QUESTION_DIFFICULTIES)[number];

export const QUESTION_TYPES = [
  'multiple_choice',
  'image_choice',
  'matrix_pattern',
  'drag_drop_order',
  'memory_sequence',
  'audio_listening'
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const QUESTION_INTERACTION_TYPES = [
  'multiple_choice',
  'image_choice',
  'matrix_pattern',
  'drag_drop_order',
  'memory_sequence',
  'audio_listening',
  'image_selection',
  'audio_response',
  'text_response',
  'sequence_recall',
  'tracing',
  'interactive_activity'
] as const;
export type QuestionInteractionType = (typeof QUESTION_INTERACTION_TYPES)[number];

export const QUESTION_STATUSES = [
  'draft',
  'under_review',
  'approved',
  'archived'
] as const;
export type QuestionStatus = (typeof QUESTION_STATUSES)[number];
