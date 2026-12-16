import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { STAGING_REVIEW_STATUSES, StagingReviewStatus } from '@geniuspie/shared';

export interface IRawOpportunityStagingDocument extends Document {
  _id: Types.ObjectId;
  sourceName: string;
  sourceUrl?: string;
  rawPayload: Record<string, unknown>;
  extractedOpportunity: Record<string, unknown>;
  confidenceScore: number;
  missingFields: string[];
  reviewStatus: StagingReviewStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  promotedOpportunityId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const rawOpportunityStagingSchema = new Schema<IRawOpportunityStagingDocument>(
  {
    sourceName: { type: String, required: true, trim: true, index: true },
    sourceUrl: { type: String, trim: true },
    rawPayload: { type: Schema.Types.Mixed, default: {} },
    extractedOpportunity: { type: Schema.Types.Mixed, required: true },
    confidenceScore: { type: Number, required: true, min: 0, max: 1, index: true },
    missingFields: { type: [String], default: [] },
    reviewStatus: {
      type: String,
      enum: STAGING_REVIEW_STATUSES,
      default: 'PENDING',
      index: true
    },
    rejectionReason: { type: String, trim: true },
    reviewedBy: { type: String, trim: true },
    reviewedAt: { type: Date },
    promotedOpportunityId: { type: String, trim: true }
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

rawOpportunityStagingSchema.index({ reviewStatus: 1, confidenceScore: 1, createdAt: -1 });
rawOpportunityStagingSchema.index({ reviewStatus: 1, createdAt: -1 });

export const RawOpportunityStaging: Model<IRawOpportunityStagingDocument> =
  mongoose.models.RawOpportunityStaging ||
  mongoose.model<IRawOpportunityStagingDocument>(
    'RawOpportunityStaging',
    rawOpportunityStagingSchema
  );
