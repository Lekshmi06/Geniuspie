import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { OPPORTUNITY_LEVELS, OpportunityLevel } from '@geniuspie/shared';

export interface IStudentProfileDocument extends Document {
  _id: Types.ObjectId;
  userId: string;
  attemptId?: string;
  fullName?: string;
  age?: number;
  educationLevel: OpportunityLevel;
  stream?: string;
  academicPercentage?: number;
  familyIncome?: number;
  nationality: string;
  state?: string;
  targetCountries: string[];
  targetLevel?: OpportunityLevel;
  uploadedDocuments: string[];
  parentalConsentVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const studentProfileSchema = new Schema<IStudentProfileDocument>(
  {
    userId: { type: String, required: true, unique: true, trim: true, index: true },
    attemptId: { type: String, trim: true, index: true },
    fullName: { type: String, trim: true },
    age: { type: Number, min: 3, max: 100 },
    educationLevel: {
      type: String,
      enum: OPPORTUNITY_LEVELS,
      default: 'SCHOOL',
      index: true
    },
    stream: { type: String, trim: true },
    academicPercentage: { type: Number, min: 0, max: 100 },
    familyIncome: { type: Number, min: 0 },
    nationality: { type: String, trim: true, default: 'India' },
    state: { type: String, trim: true },
    targetCountries: { type: [String], default: [] },
    targetLevel: { type: String, enum: OPPORTUNITY_LEVELS },
    uploadedDocuments: { type: [String], default: [] },
    parentalConsentVerified: { type: Boolean, default: false }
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

export const StudentProfile: Model<IStudentProfileDocument> =
  mongoose.models.StudentProfile ||
  mongoose.model<IStudentProfileDocument>('StudentProfile', studentProfileSchema);
