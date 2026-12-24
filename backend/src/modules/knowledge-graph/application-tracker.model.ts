import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  TRACKER_ITEM_TYPES,
  TRACKER_STATUSES,
  TrackerItemType,
  TrackerStatus,
  TrackerHistoryItem
} from '@geniuspie/shared';

export interface IApplicationTrackerDocument extends Document {
  _id: Types.ObjectId;
  userId: string;
  itemType: TrackerItemType;
  opportunityId?: string;
  programId?: string;
  status: TrackerStatus;
  notes?: string;
  opportunitySnapshot?: Record<string, unknown>;
  programSnapshot?: Record<string, unknown>;
  history: TrackerHistoryItem[];
  createdAt: Date;
  updatedAt: Date;
}

const trackerHistorySubSchema = new Schema<TrackerHistoryItem>(
  {
    status: { type: String, enum: TRACKER_STATUSES, required: true },
    changedAt: { type: String, required: true },
    note: { type: String, trim: true }
  },
  { _id: false }
);

const applicationTrackerSchema = new Schema<IApplicationTrackerDocument>(
  {
    userId: { type: String, required: true, trim: true, index: true },
    itemType: {
      type: String,
      enum: TRACKER_ITEM_TYPES,
      default: 'SCHOLARSHIP',
      index: true
    },
    opportunityId: { type: String, required: false, trim: true, index: true },
    programId: { type: String, required: false, trim: true, index: true },
    status: {
      type: String,
      enum: TRACKER_STATUSES,
      default: 'SAVED',
      index: true
    },
    notes: { type: String, trim: true },
    opportunitySnapshot: { type: Schema.Types.Mixed, required: false },
    programSnapshot: { type: Schema.Types.Mixed, required: false },
    history: { type: [trackerHistorySubSchema], default: [] }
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

applicationTrackerSchema.index({ userId: 1, itemType: 1, opportunityId: 1, programId: 1 });
applicationTrackerSchema.index({ userId: 1, status: 1 });

export const ApplicationTracker: Model<IApplicationTrackerDocument> =
  mongoose.models.ApplicationTracker ||
  mongoose.model<IApplicationTrackerDocument>('ApplicationTracker', applicationTrackerSchema);
