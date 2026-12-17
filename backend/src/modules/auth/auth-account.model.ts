import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  AUTH_ROLES,
  AuthRole,
  ONBOARDING_PERSONAS,
  OnboardingPersona
} from '@geniuspie/shared';

export interface IAuthAccountDocument extends Document {
  _id: Types.ObjectId;
  fullName: string;
  email: string;
  mobileNumber: string;
  passwordHash: string;
  role: AuthRole;
  dateOfBirth?: string;
  isVerified: boolean;
  otpCodeHash?: string;
  otpExpiresAt?: Date;
  onboardingCompleted: boolean;
  persona?: OnboardingPersona;
  createdAt: Date;
  updatedAt: Date;
}

const authAccountSchema = new Schema<IAuthAccountDocument>(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true
    },
    mobileNumber: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: AUTH_ROLES,
      default: 'USER',
      index: true
    },
    dateOfBirth: { type: String, trim: true },
    isVerified: { type: Boolean, default: false, index: true },
    otpCodeHash: { type: String },
    otpExpiresAt: { type: Date },
    onboardingCompleted: { type: Boolean, default: false },
    persona: { type: String, enum: ONBOARDING_PERSONAS }
  },
  {
    timestamps: true,
    collection: 'auth_accounts',
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        ret['id'] = ret['_id']?.toString();
        delete ret['_id'];
        delete ret['__v'];
        delete ret['passwordHash'];
        delete ret['otpCodeHash'];
        delete ret['otpExpiresAt'];
        return ret;
      }
    }
  }
);

export const AuthAccount: Model<IAuthAccountDocument> =
  mongoose.models.AuthAccount ||
  mongoose.model<IAuthAccountDocument>('AuthAccount', authAccountSchema);

export function computeAgeFromDob(dob?: string): number | undefined {
  if (!dob) return undefined;
  const trimmed = dob.trim();
  if (!trimmed) return undefined;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return undefined;

  const today = new Date();
  let age = today.getUTCFullYear() - parsed.getUTCFullYear();
  const m = today.getUTCMonth() - parsed.getUTCMonth();
  if (m < 0 || (m === 0 && today.getUTCDate() < parsed.getUTCDate())) {
    age -= 1;
  }
  if (age < 3 || age > 100) return undefined;
  return age;
}
