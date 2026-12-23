import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  CANDIDATE_SITUATIONS,
  CandidateSituation,
  CreatePreTestIntakeInput
} from '@geniuspie/shared';

export interface IPreTestIntakeDocument extends Document {
  _id: Types.ObjectId;
  intakeId: string;
  userId: string;
  attemptId?: string;
  assessmentId: 'genius_test_v1';
  ageGroup: '7-12' | '13-plus';
  profile: CreatePreTestIntakeInput['profile'];
  goals: string[];
  situation: CandidateSituation;
  situationDetails?: CreatePreTestIntakeInput['situationDetails'];
  preferences: CreatePreTestIntakeInput['preferences'];
  consent: CreatePreTestIntakeInput['consent'];
  createdAt: Date;
  updatedAt: Date;
}

const preTestIntakeSchema = new Schema<IPreTestIntakeDocument>(
  {
    intakeId: { type: String, required: true, unique: true, trim: true, index: true },
    userId: { type: String, required: true, trim: true, index: true },
    attemptId: { type: String, trim: true },
    assessmentId: { type: String, enum: ['genius_test_v1'], default: 'genius_test_v1' },
    ageGroup: { type: String, enum: ['7-12', '13-plus'], default: '13-plus' },
    profile: {
      firstName: { type: String, required: true, trim: true },
      lastName: { type: String, required: true, trim: true },
      dateOfBirth: { type: String, required: true, trim: true },
      age: { type: Number, required: true, min: 3, max: 100 },
      gender: { type: String, required: true, trim: true },
      bloodGroup: { type: String, trim: true },
      ethnicity: { type: String, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      phone: { type: String, trim: true }
    },
    goals: { type: [String], default: [] },
    situation: { type: String, enum: CANDIDATE_SITUATIONS, required: true },
    situationDetails: {
      institutionOrOrg: { type: String, trim: true },
      programOrRole: { type: String, trim: true },
      yearOrExperience: { type: String, trim: true },
      specialization: { type: String, trim: true }
    },
    preferences: {
      takenBefore: { type: String, enum: ['YES', 'NO', 'NOT_SURE'], default: 'NO' },
      lastTaken: { type: String, trim: true },
      preferredLanguage: { type: String, trim: true, default: 'English' },
      comfortableTimed: { type: String, enum: ['YES', 'NO', 'NOT_SURE'], default: 'YES' },
      accessibilityNeeds: { type: String, trim: true, default: 'No assistance required' }
    },
    consent: {
      processingConsent: { type: Boolean, required: true },
      mediaConsent: { type: Boolean, default: false },
      institutionalShareConsent: { type: Boolean, default: false },
      consentedAt: { type: String, required: true }
    }
  },
  {
    timestamps: true,
    collection: 'pretest_intakes',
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

preTestIntakeSchema.index({ userId: 1, updatedAt: -1 });

export const PreTestIntake: Model<IPreTestIntakeDocument> =
  mongoose.models.PreTestIntake ||
  mongoose.model<IPreTestIntakeDocument>('PreTestIntake', preTestIntakeSchema);
