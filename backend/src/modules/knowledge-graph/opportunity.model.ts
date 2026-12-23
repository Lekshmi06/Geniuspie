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
  OpportunityBenefits,
  ProviderDetails,
  ExamDetails,
  StructuredEligibility,
  OpportunityTimeline,
  PROVIDER_TYPES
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
  providerDetails?: ProviderDetails;
  vacancies?: string | number | null;
  examRequired?: boolean;
  examDetails?: ExamDetails;
  selectionProcess?: string[];
  eligibility?: StructuredEligibility;
  requiredDocuments?: string[];
  timeline?: OpportunityTimeline;
  sourcePortalName?: string;
  officialUrl?: string;
  needsReview?: boolean;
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
      stipendMonthly: { type: Number, min: 0 },
      tuitionCovered: { type: String, trim: true },
      stipend: { type: String, trim: true },
      travelAllowance: { type: String, trim: true },
      otherBenefits: { type: [String], default: undefined }
    },
    eligibilityCriteria: { type: [eligibilityCriterionSubSchema], default: [] },
    examRequirements: { type: [examRequirementSubSchema], default: [] },
    documentRequirements: { type: [documentRequirementSubSchema], default: [] },
    applicationSteps: { type: [applicationStepSubSchema], default: [] },
    tags: { type: [String], default: [], index: true },
    providerDetails: {
      name: { type: String, trim: true },
      type: { type: String, enum: PROVIDER_TYPES },
      description: { type: String, trim: true },
      website: { type: String, trim: true }
    },
    vacancies: { type: Schema.Types.Mixed, default: null },
    examRequired: { type: Boolean },
    examDetails: {
      examName: { type: String, trim: true },
      pattern: { type: String, trim: true },
      syllabusSummary: { type: String, trim: true },
      examDate: { type: String, trim: true }
    },
    selectionProcess: { type: [String], default: undefined },
    eligibility: {
      nationality: { type: String, trim: true },
      ageLimit: { type: String, trim: true },
      minAcademicScore: { type: String, trim: true },
      incomeLimit: { type: String, trim: true },
      degreeLevels: { type: [String], default: undefined },
      fieldsOfStudy: { type: [String], default: undefined },
      languageRequirements: { type: String, trim: true }
    },
    requiredDocuments: { type: [String], default: undefined },
    timeline: {
      openDate: { type: String, trim: true },
      deadline: { type: String, trim: true },
      examDate: { type: String, trim: true },
      resultDate: { type: String, trim: true }
    },
    sourcePortalName: { type: String, trim: true },
    officialUrl: { type: String, trim: true },
    needsReview: { type: Boolean, default: false }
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
