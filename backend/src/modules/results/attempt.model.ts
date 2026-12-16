import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  AssessmentAgeGroup,
  ASSESSMENT_AGE_GROUPS,
  TestAttemptStatus,
  AttemptAnswerItem
} from '@geniuspie/shared';

export interface IAttemptAnswerItem extends AttemptAnswerItem {
  answeredAt?: string;
}

export interface ITestAttemptDocument extends Document {
  _id: Types.ObjectId;
  attemptId: string;
  candidateId?: string;
  ageGroup: AssessmentAgeGroup;
  themeVariant: 'junior' | 'standard';
  status: TestAttemptStatus;
  questionIds: string[];
  answers: IAttemptAnswerItem[];
  startedAt: Date;
  submittedAt?: Date;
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
      required: [true, 'selectedOptionId is required']
    },
    timeSpentMs: {
      type: Number,
      min: [0, 'timeSpentMs must be at least 0']
    },
    answeredAt: {
      type: String,
      default: () => new Date().toISOString()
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
      enum: ['in_progress', 'submitted'],
      default: 'in_progress',
      index: true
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
    startedAt: {
      type: Date,
      default: Date.now
    },
    submittedAt: {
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

export const TestAttempt: Model<ITestAttemptDocument> =
  mongoose.models.TestAttempt ||
  mongoose.model<ITestAttemptDocument>('TestAttempt', testAttemptMongooseSchema);
