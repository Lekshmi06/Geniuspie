import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  QUESTION_DIFFICULTIES,
  QUESTION_INTERACTION_TYPES,
  QUESTION_STATUSES,
  QuestionDifficulty,
  QuestionInteractionType,
  QuestionType,
  QuestionStatus,
  SupportedAgeGroup
} from '@geniuspie/shared';

export interface ISupportedAgeGroup extends SupportedAgeGroup {}

export interface IQuestionDocument extends Document {
  _id: Types.ObjectId;
  questionCode: string;
  title: string;
  instructions: string;
  assessmentType: string;
  category: string;
  dimension: string;
  supportedAgeGroups: ISupportedAgeGroup[];
  difficulty: QuestionDifficulty;
  interactionType: QuestionInteractionType;
  questionType?: QuestionType;
  questionContent: Record<string, unknown>;
  expectedResponse?: unknown;
  scoringReference?: string;
  status: QuestionStatus;
  version: number;
  reviewNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const supportedAgeGroupMongooseSchema = new Schema<ISupportedAgeGroup>(
  {
    minAge: {
      type: Number,
      required: [true, 'minAge is required'],
      min: [0, 'minAge must be at least 0']
    },
    maxAge: {
      type: Number,
      required: [true, 'maxAge is required'],
      min: [0, 'maxAge must be at least 0']
    },
    label: {
      type: String,
      trim: true
    }
  },
  { _id: false }
);

const questionMongooseSchema = new Schema<IQuestionDocument>(
  {
    questionCode: {
      type: String,
      required: [true, 'questionCode is required'],
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
      match: [
        /^[A-Za-z0-9_-]+$/,
        'questionCode may only contain alphanumeric characters, underscores, and hyphens'
      ]
    },
    title: {
      type: String,
      required: [true, 'title is required'],
      trim: true,
      minlength: [2, 'title must be at least 2 characters'],
      maxlength: [200, 'title cannot exceed 200 characters']
    },
    instructions: {
      type: String,
      required: [true, 'instructions are required'],
      trim: true
    },
    assessmentType: {
      type: String,
      required: [true, 'assessmentType is required'],
      trim: true,
      index: true
    },
    category: {
      type: String,
      required: [true, 'category is required'],
      trim: true,
      index: true
    },
    dimension: {
      type: String,
      required: [true, 'dimension is required'],
      trim: true,
      index: true
    },
    supportedAgeGroups: {
      type: [supportedAgeGroupMongooseSchema],
      required: [true, 'supportedAgeGroups is required'],
      validate: {
        validator: function (val: ISupportedAgeGroup[]) {
          return Array.isArray(val) && val.length > 0;
        },
        message: 'At least one supported age group must be specified'
      }
    },
    difficulty: {
      type: String,
      enum: {
        values: QUESTION_DIFFICULTIES,
        message: 'Invalid question difficulty: {VALUE}'
      },
      required: [true, 'difficulty is required'],
      index: true
    },
    interactionType: {
      type: String,
      enum: {
        values: QUESTION_INTERACTION_TYPES,
        message: 'Invalid interactionType: {VALUE}'
      },
      required: [true, 'interactionType is required'],
      index: true
    },
    questionType: {
      type: String,
      trim: true,
      index: true
    },
    questionContent: {
      type: Schema.Types.Mixed,
      required: [true, 'questionContent is required']
    },
    expectedResponse: {
      type: Schema.Types.Mixed
    },
    scoringReference: {
      type: String,
      trim: true
    },
    status: {
      type: String,
      enum: {
        values: QUESTION_STATUSES,
        message: 'Invalid question status: {VALUE}'
      },
      default: 'draft',
      index: true
    },
    version: {
      type: Number,
      default: 1,
      min: [1, 'version must be at least 1']
    },
    reviewNotes: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret['id'] = ret['_id']?.toString();
        delete ret['_id'];
        delete ret['__v'];
        return ret;
      }
    }
  }
);

// Compound and multikey indexes for optimized filtering and age matching
questionMongooseSchema.index({ status: 1, assessmentType: 1, category: 1 });
questionMongooseSchema.index({ 'supportedAgeGroups.minAge': 1, 'supportedAgeGroups.maxAge': 1 });
questionMongooseSchema.index({
  status: 1,
  'supportedAgeGroups.minAge': 1,
  'supportedAgeGroups.maxAge': 1,
  category: 1,
  questionType: 1
});

export const Question: Model<IQuestionDocument> =
  mongoose.models.Question ||
  mongoose.model<IQuestionDocument>('Question', questionMongooseSchema);
