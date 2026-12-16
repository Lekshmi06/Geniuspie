import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  AssessmentAgeGroup,
  ASSESSMENT_AGE_GROUPS,
  ProficiencyTier,
  PROFICIENCY_TIERS,
  DimensionResultDetail
} from '@geniuspie/shared';

export interface IAssessmentResultDocument extends Document {
  _id: Types.ObjectId;
  resultId: string;
  attemptId: string;
  ageGroup: AssessmentAgeGroup;
  overallPercentage: number;
  overallTier: ProficiencyTier;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  dimensionBreakdown: DimensionResultDetail[];
  topStrengths: string[];
  growthAreas: string[];
  recommendedFocus: string[];
  isIllustrative: boolean;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const dimensionResultDetailMongooseSchema = new Schema<DimensionResultDetail>(
  {
    dimension: {
      type: String,
      required: [true, 'dimension is required']
    },
    total: {
      type: Number,
      required: [true, 'total is required'],
      min: [0, 'total must be at least 0']
    },
    attempted: {
      type: Number,
      required: [true, 'attempted is required'],
      min: [0, 'attempted must be at least 0']
    },
    correct: {
      type: Number,
      required: [true, 'correct is required'],
      min: [0, 'correct must be at least 0']
    },
    incorrect: {
      type: Number,
      required: [true, 'incorrect is required'],
      min: [0, 'incorrect must be at least 0']
    },
    unanswered: {
      type: Number,
      required: [true, 'unanswered is required'],
      min: [0, 'unanswered must be at least 0']
    },
    percentage: {
      type: Number,
      required: [true, 'percentage is required'],
      min: [0, 'percentage must be at least 0'],
      max: [100, 'percentage cannot exceed 100']
    },
    proficiencyTier: {
      type: String,
      enum: {
        values: PROFICIENCY_TIERS,
        message: 'Invalid proficiencyTier: {VALUE}'
      },
      required: [true, 'proficiencyTier is required']
    },
    insightSummary: {
      type: String,
      required: [true, 'insightSummary is required']
    }
  },
  { _id: false }
);

const assessmentResultMongooseSchema = new Schema<IAssessmentResultDocument>(
  {
    resultId: {
      type: String,
      required: [true, 'resultId is required'],
      unique: true,
      trim: true,
      index: true
    },
    attemptId: {
      type: String,
      required: [true, 'attemptId is required'],
      unique: true,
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
    overallPercentage: {
      type: Number,
      required: [true, 'overallPercentage is required'],
      min: [0, 'overallPercentage must be at least 0'],
      max: [100, 'overallPercentage cannot exceed 100']
    },
    overallTier: {
      type: String,
      enum: {
        values: PROFICIENCY_TIERS,
        message: 'Invalid overallTier: {VALUE}'
      },
      required: [true, 'overallTier is required']
    },
    totalQuestions: {
      type: Number,
      required: [true, 'totalQuestions is required'],
      min: [0, 'totalQuestions must be at least 0']
    },
    attemptedCount: {
      type: Number,
      required: [true, 'attemptedCount is required'],
      min: [0, 'attemptedCount must be at least 0']
    },
    correctCount: {
      type: Number,
      required: [true, 'correctCount is required'],
      min: [0, 'correctCount must be at least 0']
    },
    incorrectCount: {
      type: Number,
      required: [true, 'incorrectCount is required'],
      min: [0, 'incorrectCount must be at least 0']
    },
    unansweredCount: {
      type: Number,
      required: [true, 'unansweredCount is required'],
      min: [0, 'unansweredCount must be at least 0']
    },
    dimensionBreakdown: {
      type: [dimensionResultDetailMongooseSchema],
      required: [true, 'dimensionBreakdown is required'],
      default: []
    },
    topStrengths: {
      type: [String],
      default: []
    },
    growthAreas: {
      type: [String],
      default: []
    },
    recommendedFocus: {
      type: [String],
      default: []
    },
    isIllustrative: {
      type: Boolean,
      default: false
    },
    generatedAt: {
      type: Date,
      default: Date.now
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

assessmentResultMongooseSchema.index({ overallTier: 1, ageGroup: 1 });

export const AssessmentResult: Model<IAssessmentResultDocument> =
  mongoose.models.AssessmentResult ||
  mongoose.model<IAssessmentResultDocument>('AssessmentResult', assessmentResultMongooseSchema);
