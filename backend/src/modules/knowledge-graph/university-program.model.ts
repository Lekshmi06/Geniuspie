import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  OPPORTUNITY_LEVELS,
  OPPORTUNITY_STATUSES,
  CRITERION_OPERATORS,
  OpportunityLevel,
  OpportunityStatus,
  EligibilityCriterion,
  ExamRequirement,
  DocumentRequirement
} from '@geniuspie/shared';

export interface IUniversityProgramDocument extends Document {
  _id: Types.ObjectId;
  schemaVersion: number;
  programCode: string;
  source: string;
  lastVerifiedAt: Date;
  verifiedBy?: string;
  status: OpportunityStatus;
  universityName: string;
  programName: string;
  country: string;
  state?: string;
  degreeLevel: OpportunityLevel;
  nriQuotaAvailable: boolean;
  intakeMonths: string[];
  tuitionFee: {
    amount: number;
    currency: string;
    period: 'per_year' | 'per_semester' | 'total';
  };
  duration?: string | null;
  studyMode?: 'ON_CAMPUS' | 'HYBRID' | 'ONLINE' | null;
  languageOfInstruction?: string | null;
  applicationFee?: { amount: number; currency: string } | null;
  qsRanking?: number | string | null;
  nirfRank?: number | null;
  overallRank?: string | number | null;
  courseRank?: string | null;
  institutionType?: string | null;
  accreditationLabel?: string | null;
  naacGrade?: string | null;
  hostelAvailable?: boolean | null;
  stream?: string | null;
  placementStats?: {
    avgPackage?: string;
    placementRate?: string;
    topRecruiters?: string[];
  } | null;
  meritVsManagement?: {
    meritFee?: string;
    managementFee?: string;
    entranceExam?: string;
  } | null;
  scholarshipOdds?: 'High' | 'Medium' | 'Low' | null;
  acceptanceRate?: string | null;
  estimatedLivingCost?: { amount: number; currency: string; period: string } | null;
  postStudyWorkVisa?: string | null;
  scholarshipsAvailable?: boolean;
  applicationUrl?: string;
  officialUrl?: string;
  sourcePortalName?: string;
  deadline?: string;
  needsReview?: boolean;
  eligibilityCriteria: EligibilityCriterion[];
  examRequirements: ExamRequirement[];
  documentRequirements: DocumentRequirement[];
  createdAt: Date;
  updatedAt: Date;
}

const universityProgramSchema = new Schema<IUniversityProgramDocument>(
  {
    schemaVersion: { type: Number, default: 1, min: 1 },
    programCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    source: { type: String, required: true, trim: true },
    lastVerifiedAt: { type: Date, default: () => new Date() },
    verifiedBy: { type: String, trim: true },
    status: {
      type: String,
      enum: OPPORTUNITY_STATUSES,
      default: 'ACTIVE',
      index: true
    },
    universityName: { type: String, required: true, trim: true, index: true },
    programName: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true, index: true },
    state: { type: String, trim: true },
    degreeLevel: {
      type: String,
      enum: OPPORTUNITY_LEVELS,
      required: true,
      index: true
    },
    nriQuotaAvailable: { type: Boolean, default: false, index: true },
    intakeMonths: { type: [String], default: [] },
    tuitionFee: {
      amount: { type: Number, required: true, min: 0 },
      currency: { type: String, required: true, trim: true },
      period: {
        type: String,
        enum: ['per_year', 'per_semester', 'total'],
        default: 'per_year'
      }
    },
    duration: { type: String, trim: true, default: null },
    studyMode: {
      type: String,
      enum: ['ON_CAMPUS', 'HYBRID', 'ONLINE'],
      default: null
    },
    languageOfInstruction: { type: String, trim: true, default: null },
    applicationFee: { type: Schema.Types.Mixed, default: null },
    qsRanking: { type: Schema.Types.Mixed, default: null },
    nirfRank: { type: Number, default: null },
    overallRank: { type: Schema.Types.Mixed, default: null },
    courseRank: { type: String, trim: true, default: null },
    institutionType: { type: String, trim: true, default: null },
    accreditationLabel: { type: String, trim: true, default: null },
    naacGrade: { type: String, trim: true, default: null },
    hostelAvailable: { type: Boolean, default: null },
    stream: { type: String, trim: true, default: null },
    placementStats: { type: Schema.Types.Mixed, default: null },
    meritVsManagement: { type: Schema.Types.Mixed, default: null },
    scholarshipOdds: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: null
    },
    acceptanceRate: { type: String, trim: true, default: null },
    estimatedLivingCost: { type: Schema.Types.Mixed, default: null },
    postStudyWorkVisa: { type: String, trim: true, default: null },
    scholarshipsAvailable: { type: Boolean, default: false },
    applicationUrl: { type: String, trim: true },
    officialUrl: { type: String, trim: true },
    sourcePortalName: { type: String, trim: true },
    deadline: { type: String, trim: true },
    needsReview: { type: Boolean, default: false },
    eligibilityCriteria: {
      type: [
        new Schema(
          {
            field: { type: String, required: true },
            operator: { type: String, enum: CRITERION_OPERATORS, required: true },
            value: { type: Schema.Types.Mixed, required: true },
            isMandatory: { type: Boolean, default: true },
            label: { type: String }
          },
          { _id: false }
        )
      ],
      default: []
    },
    examRequirements: {
      type: [
        new Schema(
          {
            examName: { type: String, required: true },
            minScore: { type: String },
            isMandatory: { type: Boolean, default: true }
          },
          { _id: false }
        )
      ],
      default: []
    },
    documentRequirements: {
      type: [
        new Schema(
          {
            documentName: { type: String, required: true },
            isMandatory: { type: Boolean, default: true },
            notes: { type: String }
          },
          { _id: false }
        )
      ],
      default: []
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

universityProgramSchema.index({ status: 1, country: 1, degreeLevel: 1, nriQuotaAvailable: 1 });

export const UniversityProgram: Model<IUniversityProgramDocument> =
  mongoose.models.UniversityProgram ||
  mongoose.model<IUniversityProgramDocument>('UniversityProgram', universityProgramSchema);
