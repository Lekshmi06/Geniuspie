import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  OPPORTUNITY_LEVELS,
  OPPORTUNITY_STATUSES,
  OPPORTUNITY_TYPES,
  CRITERION_OPERATORS,
  OpportunityLevel,
  OpportunityStatus,
  OpportunityType,
  EligibilityCriterion,
  ExamRequirement,
  DocumentRequirement,
  ApplicationStep,
  OpportunityBenefits
} from '@geniuspie/shared';

export interface IOpportunityDocument extends Document {
  _id: Types.ObjectId;
  schemaVersion: number;
  code: string;
  source: string;
  lastVerifiedAt: Date;
  verifiedBy?: string;
  status: OpportunityStatus;
  level: OpportunityLevel;
  type: OpportunityType;
  title: string;
  provider: string;
  country: string;
  state?: string;
  deadline?: string;
  applicationUrl?: string;
  benefits: OpportunityBenefits;
  eligibilityCriteria: EligibilityCriterion[];
  examRequirements: ExamRequirement[];
  documentRequirements: DocumentRequirement[];
  applicationSteps: ApplicationStep[];
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
}

const eligibilityCriterionSubSchema = new Schema<EligibilityCriterion>(
  {
    field: { type: String, required: true, trim: true },
    operator: { type: String, enum: CRITERION_OPERATORS, required: true },
    value: { type: Schema.Types.Mixed, required: true },
    isMandatory: { type: Boolean, default: true },
    label: { type: String, trim: true }
  },
  { _id: false }
);

const examRequirementSubSchema = new Schema<ExamRequirement>(
  {
    examName: { type: String, required: true, trim: true },
    minScore: { type: String, trim: true },
    isMandatory: { type: Boolean, default: true }
  },
  { _id: false }
);

const documentRequirementSubSchema = new Schema<DocumentRequirement>(
  {
    documentName: { type: String, required: true, trim: true },
    isMandatory: { type: Boolean, default: true },
    notes: { type: String, trim: true }
  },
  { _id: false }
);

const applicationStepSubSchema = new Schema<ApplicationStep>(
  {
    stepNumber: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true }
  },
  { _id: false }
);

const opportunitySchema = new Schema<IOpportunityDocument>(
  {
    schemaVersion: { type: Number, default: 1, min: 1 },
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    source: { type: String, required: true, trim: true },
    lastVerifiedAt: { type: Date, default: () => new Date(), index: true },
    verifiedBy: { type: String, trim: true },
    status: {
      type: String,
      enum: OPPORTUNITY_STATUSES,
      default: 'ACTIVE',
      index: true
    },
    level: {
      type: String,
      enum: OPPORTUNITY_LEVELS,
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: OPPORTUNITY_TYPES,
      required: true,
      index: true
    },
    title: { type: String, required: true, trim: true },
    provider: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true, index: true },
    state: { type: String, trim: true, index: true },
    deadline: { type: String, trim: true },
    applicationUrl: { type: String, trim: true },
    benefits: {
      summary: { type: String, required: true, trim: true },
      amountText: { type: String, trim: true },
      currency: { type: String, trim: true },
      coversTuition: { type: Boolean },
      stipendMonthly: { type: Number, min: 0 }
    },
    eligibilityCriteria: { type: [eligibilityCriterionSubSchema], default: [] },
    examRequirements: { type: [examRequirementSubSchema], default: [] },
    documentRequirements: { type: [documentRequirementSubSchema], default: [] },
    applicationSteps: { type: [applicationStepSubSchema], default: [] },
    tags: { type: [String], default: [], index: true }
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

opportunitySchema.index({ status: 1, level: 1, type: 1, country: 1 });
opportunitySchema.index({ status: 1, country: 1, level: 1 });

export const Opportunity: Model<IOpportunityDocument> =
  mongoose.models.Opportunity ||
  mongoose.model<IOpportunityDocument>('Opportunity', opportunitySchema);
