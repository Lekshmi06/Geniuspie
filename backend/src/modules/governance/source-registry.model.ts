import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  SOURCE_CATEGORIES,
  SOURCE_TRUST_LEVELS,
  SOURCE_RUN_STATUSES,
  SourceCategory,
  SourceTrustLevel,
  SourceRunStatus
} from '@geniuspie/shared';

export interface ISourceRegistryDocument extends Document {
  _id: Types.ObjectId;
  sourceId: string;
  name: string;
  baseUrl: string;
  country: string;
  category: SourceCategory;
  trustLevel: SourceTrustLevel;
  enabled: boolean;
  lastRunAt?: Date;
  lastStatus?: SourceRunStatus;
  itemsDiscoveredCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const sourceRegistrySchema = new Schema<ISourceRegistryDocument>(
  {
    sourceId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true
    },
    name: { type: String, required: true, trim: true },
    baseUrl: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true, index: true },
    category: {
      type: String,
      enum: SOURCE_CATEGORIES,
      default: 'BOTH'
    },
    trustLevel: {
      type: String,
      enum: SOURCE_TRUST_LEVELS,
      default: 'OFFICIAL_GOV'
    },
    enabled: { type: Boolean, default: true, index: true },
    lastRunAt: { type: Date },
    lastStatus: { type: String, enum: SOURCE_RUN_STATUSES },
    itemsDiscoveredCount: { type: Number, default: 0, min: 0 }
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

export const SourceRegistry: Model<ISourceRegistryDocument> =
  mongoose.models.SourceRegistry ||
  mongoose.model<ISourceRegistryDocument>('SourceRegistry', sourceRegistrySchema);
