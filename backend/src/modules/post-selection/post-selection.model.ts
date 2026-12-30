import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  DOCUMENT_STATUSES,
  MILESTONE_STATUSES,
  MilestoneStatus,
  POST_SELECTION_STAGE_KEYS,
  PostSelectionDocumentStatus,
  PostSelectionStageTemplateDTO
} from '@geniuspie/shared';

export interface IPostSelectionTemplateDocument extends Document {
  _id: Types.ObjectId;
  country: string;
  displayName: string;
  currency: string;
  defaultIntakes: string[];
  stages: PostSelectionStageTemplateDTO[];
  createdAt: Date;
  updatedAt: Date;
}

const officialLinkSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true }
  },
  { _id: false }
);

const documentTemplateSchema = new Schema(
  {
    docId: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    formattingTip: { type: String, required: true, trim: true },
    templateUrl: { type: String, trim: true }
  },
  { _id: false }
);

const milestoneTemplateSchema = new Schema(
  {
    milestoneId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    estimatedCostLabel: { type: String, required: true, trim: true },
    processingTimeLabel: { type: String, required: true, trim: true },
    dependsOnMilestoneIds: { type: [String], default: [] },
    officialLinks: { type: [officialLinkSchema], default: [] },
    documents: { type: [documentTemplateSchema], default: [] }
  },
  { _id: false }
);

const stageTemplateSchema = new Schema(
  {
    stageKey: { type: String, enum: POST_SELECTION_STAGE_KEYS, required: true },
    title: { type: String, required: true, trim: true },
    timelineWindow: { type: String, required: true, trim: true },
    order: { type: Number, required: true },
    milestones: { type: [milestoneTemplateSchema], default: [] }
  },
  { _id: false }
);

const postSelectionTemplateSchema = new Schema<IPostSelectionTemplateDocument>(
  {
    country: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    displayName: { type: String, required: true, trim: true },
    currency: { type: String, required: true, trim: true },
    defaultIntakes: { type: [String], default: [] },
    stages: { type: [stageTemplateSchema], default: [] }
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

export const PostSelectionTemplateModel: Model<IPostSelectionTemplateDocument> =
  mongoose.models.PostSelectionTemplate ||
  mongoose.model<IPostSelectionTemplateDocument>(
    'PostSelectionTemplate',
    postSelectionTemplateSchema
  );

export interface IUserMilestoneProgressItem {
  milestoneId: string;
  status: MilestoneStatus;
  targetDate?: string | null;
  notes?: string | null;
  updatedAt: string;
}

export interface IUserDocumentProgressItem {
  docId: string;
  status: PostSelectionDocumentStatus;
  updatedAt: string;
}

export interface IStudentPostSelectionPlanDocument extends Document {
  _id: Types.ObjectId;
  userId: string;
  country: string;
  intake: string;
  universityName?: string | null;
  milestones: IUserMilestoneProgressItem[];
  documents: IUserDocumentProgressItem[];
  createdAt: Date;
  updatedAt: Date;
}

const userMilestoneProgressSchema = new Schema<IUserMilestoneProgressItem>(
  {
    milestoneId: { type: String, required: true, trim: true },
    status: { type: String, enum: MILESTONE_STATUSES, default: 'PENDING' },
    targetDate: { type: String, trim: true, default: null },
    notes: { type: String, trim: true, default: null },
    updatedAt: { type: String, required: true }
  },
  { _id: false }
);

const userDocumentProgressSchema = new Schema<IUserDocumentProgressItem>(
  {
    docId: { type: String, required: true, trim: true },
    status: { type: String, enum: DOCUMENT_STATUSES, default: 'PENDING' },
    updatedAt: { type: String, required: true }
  },
  { _id: false }
);

const studentPostSelectionPlanSchema = new Schema<IStudentPostSelectionPlanDocument>(
  {
    userId: { type: String, required: true, trim: true, index: true },
    country: { type: String, required: true, lowercase: true, trim: true },
    intake: { type: String, required: true, trim: true },
    universityName: { type: String, trim: true, default: null },
    milestones: { type: [userMilestoneProgressSchema], default: [] },
    documents: { type: [userDocumentProgressSchema], default: [] }
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret['id'] = ret['_id']?.toString();
        ret['planId'] = ret['id'];
        delete ret['_id'];
        delete ret['__v'];
        return ret;
      }
    }
  }
);

studentPostSelectionPlanSchema.index({ userId: 1, country: 1, intake: 1 }, { unique: true });
studentPostSelectionPlanSchema.index({ userId: 1, updatedAt: -1 });

export const StudentPostSelectionPlanModel: Model<IStudentPostSelectionPlanDocument> =
  mongoose.models.StudentPostSelectionPlan ||
  mongoose.model<IStudentPostSelectionPlanDocument>(
    'StudentPostSelectionPlan',
    studentPostSelectionPlanSchema
  );
