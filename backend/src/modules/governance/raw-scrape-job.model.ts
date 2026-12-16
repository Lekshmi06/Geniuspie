import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { INGESTION_TRIGGERS, IngestionTrigger } from '@geniuspie/shared';

export interface IRawScrapeJobDocument extends Document {
  _id: Types.ObjectId;
  jobId: string;
  triggeredBy: IngestionTrigger;
  startedAt: Date;
  finishedAt: Date;
  sourcesScanned: number;
  newStagingItems: number;
  expiredOpportunitiesClosed: number;
  brokenLinksFlagged: number;
  jobErrors: string[];
  createdAt: Date;
  updatedAt: Date;
}

const rawScrapeJobSchema = new Schema<IRawScrapeJobDocument>(
  {
    jobId: { type: String, required: true, unique: true, trim: true, index: true },
    triggeredBy: {
      type: String,
      enum: INGESTION_TRIGGERS,
      required: true
    },
    startedAt: { type: Date, required: true },
    finishedAt: { type: Date, required: true },
    sourcesScanned: { type: Number, default: 0, min: 0 },
    newStagingItems: { type: Number, default: 0, min: 0 },
    expiredOpportunitiesClosed: { type: Number, default: 0, min: 0 },
    brokenLinksFlagged: { type: Number, default: 0, min: 0 },
    jobErrors: { type: [String], default: [] }
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret['id'] = ret['_id']?.toString();
        ret['errors'] = ret['jobErrors'] ?? [];
        delete ret['jobErrors'];
        delete ret['_id'];
        delete ret['__v'];
        return ret;
      }
    }
  }
);

rawScrapeJobSchema.index({ createdAt: -1 });

export const RawScrapeJob: Model<IRawScrapeJobDocument> =
  mongoose.models.RawScrapeJob ||
  mongoose.model<IRawScrapeJobDocument>('RawScrapeJob', rawScrapeJobSchema);
