import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  AssessmentAgeGroup,
  ASSESSMENT_AGE_GROUPS,
  TestAttemptStatus,
  AttemptAnswerItem,
  AttemptTimingConfig,
  QuestionContractVersion,
  QuestionType,
  typedAnswerPayloadSchema
} from '@geniuspie/shared';

export interface IAttemptAnswerItem extends AttemptAnswerItem {
  answeredAt?: string;
}

export interface ITestAttemptDocument extends Document {
  _id: Types.ObjectId;
  attemptId: string;
  candidateId?: string;
  assessmentType: string;
  ageGroup: AssessmentAgeGroup;
  themeVariant: 'junior' | 'standard';
  status: TestAttemptStatus;
  questionContractVersion: QuestionContractVersion;
  supportedTypes?: QuestionType[];
  clientRequestId?: string;
  questionIds: string[];
  answers: IAttemptAnswerItem[];
  saveRevision: number;
  lastVisitedQuestionId?: string;
  lastVisitedQuestionIndex?: number;
  timingConfig: AttemptTimingConfig;
  startedAt: Date;
  expiresAt?: Date;
  submittedAt?: Date;
  expiredAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const attemptAnswerItemMongooseSchema = new Schema<IAttemptAnswerItem>(
  {
    questionId: {
      type: String,
      required: [true, 'questionId is required']
    },
    selectedOptionId: {
      type: String,
      trim: true
    },
    answerPayload: {
      type: Schema.Types.Mixed,
      validate: {
        validator: (val: unknown) => {
          if (val === undefined || val === null) return true;
          return typedAnswerPayloadSchema.safeParse(val).success;
        },
        message: 'Invalid typed answerPayload structure'
      }
    },
    timeSpentMs: {
      type: Number,
      min: [0, 'timeSpentMs must be at least 0'],
      max: [86400000, 'timeSpentMs cannot exceed 24 hours']
    },
    clientSequence: {
      type: Number,
      min: [0, 'clientSequence must be at least 0']
    },
    answeredAt: {
      type: String,
      default: () => new Date().toISOString()
    }
  },
  { _id: false }
);

const timingConfigMongooseSchema = new Schema<AttemptTimingConfig>(
  {
    mode: {
      type: String,
      enum: ['untimed', 'assessment_timed'],
      default: 'untimed'
    },
    assessmentTimeLimitMs: {
      type: Number,
      default: null
    },
    questionTimeLimitMs: {
      type: Number,
      default: null
    },
    allowPause: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const testAttemptMongooseSchema = new Schema<ITestAttemptDocument>(
  {
    attemptId: {
      type: String,
      required: [true, 'attemptId is required'],
      unique: true,
      trim: true,
      index: true
    },
    candidateId: {
      type: String,
      trim: true,
      index: true
    },
    assessmentType: {
      type: String,
      default: 'genius_test_v1',
      trim: true
    },
    ageGroup: {
      type: String,
      enum: {
        values: ASSESSMENT_AGE_GROUPS,
        message: 'Invalid ageGroup: {VALUE}'
      },
      required: [true, 'ageGroup is required']
    },
    themeVariant: {
      type: String,
      enum: ['junior', 'standard'],
      required: [true, 'themeVariant is required']
    },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'expired'],
      default: 'in_progress',
      index: true
    },
    questionContractVersion: {
      type: String,
      enum: ['v1', 'v2'],
      default: 'v1'
    },
    supportedTypes: {
      type: [String],
      default: undefined
    },
    clientRequestId: {
      type: String,
      trim: true
    },
    questionIds: {
      type: [String],
      required: [true, 'questionIds is required'],
      default: []
    },
    answers: {
      type: [attemptAnswerItemMongooseSchema],
      default: []
    },
    saveRevision: {
      type: Number,
      default: 0,
      min: 0
    },
    lastVisitedQuestionId: {
      type: String,
      trim: true
    },
    lastVisitedQuestionIndex: {
      type: Number,
      min: 0
    },
    timingConfig: {
      type: timingConfigMongooseSchema,
      default: () => ({
        mode: 'untimed',
        assessmentTimeLimitMs: null,
        questionTimeLimitMs: null,
        allowPause: false
      })
    },
    startedAt: {
      type: Date,
      default: Date.now
    },
    expiresAt: {
      type: Date
    },
    submittedAt: {
      type: Date
    },
    expiredAt: {
      type: Date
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

testAttemptMongooseSchema.index({ candidateId: 1, status: 1 });
testAttemptMongooseSchema.index({ candidateId: 1, clientRequestId: 1 }, { sparse: true });

export const TestAttempt: Model<ITestAttemptDocument> =
  mongoose.models.TestAttempt ||
  mongoose.model<ITestAttemptDocument>('TestAttempt', testAttemptMongooseSchema);
