import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  CONCIERGE_STAGES,
  ConciergeChecklistItemDTO,
  ConciergeStage
} from '@geniuspie/shared';

export interface IConciergeCaseDocument extends Document {
  _id: Types.ObjectId;
  caseId: string;
  userId: string;
  trackerItemId?: string;
  institutionName: string;
  programTitle: string;
  country: string;
  intake?: string;
  currentStage: ConciergeStage;
  checklist: ConciergeChecklistItemDTO[];
  createdAt: Date;
  updatedAt: Date;
}

const checklistItemSchema = new Schema<ConciergeChecklistItemDTO>(
  {
    itemId: { type: String, required: true, trim: true },
    stage: { type: String, enum: CONCIERGE_STAGES, required: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    required: { type: Boolean, default: true },
    completed: { type: Boolean, default: false },
    notes: { type: String, trim: true }
  },
  { _id: false }
);

const conciergeCaseSchema = new Schema<IConciergeCaseDocument>(
  {
    caseId: { type: String, required: true, unique: true, trim: true, index: true },
    userId: { type: String, required: true, trim: true, index: true },
    trackerItemId: { type: String, trim: true },
    institutionName: { type: String, required: true, trim: true },
    programTitle: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    intake: { type: String, trim: true },
    currentStage: {
      type: String,
      enum: CONCIERGE_STAGES,
      default: 'OFFER_ACCEPTED'
    },
    checklist: { type: [checklistItemSchema], default: [] }
  },
  {
    timestamps: true,
    collection: 'concierge_cases',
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

conciergeCaseSchema.index({ userId: 1, updatedAt: -1 });
conciergeCaseSchema.index(
  { userId: 1, trackerItemId: 1 },
  { unique: true, partialFilterExpression: { trackerItemId: { $type: 'string' } } }
);

export const ConciergeCase: Model<IConciergeCaseDocument> =
  mongoose.models.ConciergeCase ||
  mongoose.model<IConciergeCaseDocument>('ConciergeCase', conciergeCaseSchema);
