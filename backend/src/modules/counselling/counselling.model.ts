import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  AI_COUNSELLING_FOCUS_AREAS,
  AiCounsellingFocusArea,
  BOOKING_STATUSES,
  CAREER_QUIZ_TRAITS,
  CareerQuizPathDTO,
  CareerQuizTrait,
  COUNSELLING_MODES,
  CounsellingBookingStatus,
  CounsellingConsultMode,
  EXPERT_CATEGORIES,
  ExpertCategory
} from '@geniuspie/shared';

export interface IExpertCounselorDocument extends Document {
  _id: Types.ObjectId;
  expertId: string;
  category: ExpertCategory;
  name: string;
  title: string;
  credential: string;
  affiliation: string;
  specializations: string[];
  languages: string[];
  rating: number;
  ratingPercent: number;
  reviewCount: number;
  consultCount: number;
  mrpInr: number;
  feeInr: number;
  discountPercent: number;
  experienceYears: number;
  nextAvailable: string;
  bio: string;
  avatarUrl?: string | null;
  avatarBg?: string;
  availableSlots: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const expertCounselorSchema = new Schema<IExpertCounselorDocument>(
  {
    expertId: { type: String, required: true, unique: true, trim: true, index: true },
    category: { type: String, enum: EXPERT_CATEGORIES, required: true, index: true },
    name: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    credential: { type: String, required: true, trim: true },
    affiliation: { type: String, required: true, trim: true },
    specializations: { type: [String], default: [], index: true },
    languages: { type: [String], default: [] },
    rating: { type: Number, required: true, min: 0, max: 5 },
    ratingPercent: { type: Number, required: true, min: 0, max: 100 },
    reviewCount: { type: Number, required: true, min: 0 },
    consultCount: { type: Number, required: true, min: 0 },
    mrpInr: { type: Number, required: true, min: 0 },
    feeInr: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, required: true, min: 0, max: 100 },
    experienceYears: { type: Number, required: true, min: 0 },
    nextAvailable: { type: String, required: true, trim: true },
    bio: { type: String, required: true, trim: true },
    avatarUrl: { type: String, trim: true, default: null },
    avatarBg: { type: String, trim: true },
    availableSlots: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true }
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

export const ExpertCounselorModel: Model<IExpertCounselorDocument> =
  mongoose.models.ExpertCounselor ||
  mongoose.model<IExpertCounselorDocument>('ExpertCounselor', expertCounselorSchema);

export interface ICounsellingBookingDocument extends Document {
  _id: Types.ObjectId;
  bookingId: string;
  userId: string;
  expertId: string;
  expertName: string;
  expertRole: string;
  category: ExpertCategory;
  slotDate: string;
  slotTime: string;
  mode: CounsellingConsultMode;
  status: CounsellingBookingStatus;
  originalFeeInr: number;
  discountInr: number;
  finalFeeInr: number;
  promoCodeApplied?: string | null;
  topic?: string | null;
  notes?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const counsellingBookingSchema = new Schema<ICounsellingBookingDocument>(
  {
    bookingId: { type: String, required: true, unique: true, trim: true, index: true },
    userId: { type: String, required: true, trim: true, index: true },
    expertId: { type: String, required: true, trim: true, index: true },
    expertName: { type: String, required: true, trim: true },
    expertRole: { type: String, required: true, trim: true },
    category: { type: String, enum: EXPERT_CATEGORIES, required: true },
    slotDate: { type: String, required: true, trim: true },
    slotTime: { type: String, required: true, trim: true },
    mode: { type: String, enum: COUNSELLING_MODES, required: true },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'CONFIRMED',
      index: true
    },
    originalFeeInr: { type: Number, required: true, min: 0 },
    discountInr: { type: Number, required: true, min: 0 },
    finalFeeInr: { type: Number, required: true, min: 0 },
    promoCodeApplied: { type: String, trim: true, default: null },
    topic: { type: String, trim: true, default: null },
    notes: { type: String, trim: true, default: null }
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

counsellingBookingSchema.index({ userId: 1, createdAt: -1 });
counsellingBookingSchema.index({ expertId: 1, slotDate: 1, slotTime: 1, status: 1 });

export const CounsellingBookingModel: Model<ICounsellingBookingDocument> =
  mongoose.models.CounsellingBooking ||
  mongoose.model<ICounsellingBookingDocument>('CounsellingBooking', counsellingBookingSchema);

export interface ISavedExpertDocument extends Document {
  _id: Types.ObjectId;
  userId: string;
  expertId: string;
  createdAt: Date;
  updatedAt: Date;
}

const savedExpertSchema = new Schema<ISavedExpertDocument>(
  {
    userId: { type: String, required: true, trim: true, index: true },
    expertId: { type: String, required: true, trim: true }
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

savedExpertSchema.index({ userId: 1, expertId: 1 }, { unique: true });

export const SavedExpertModel: Model<ISavedExpertDocument> =
  mongoose.models.SavedExpert ||
  mongoose.model<ISavedExpertDocument>('SavedExpert', savedExpertSchema);

export interface IPromoCodeDocument extends Document {
  _id: Types.ObjectId;
  code: string;
  type: 'FLAT' | 'PERCENT';
  value: number;
  label: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const promoCodeSchema = new Schema<IPromoCodeDocument>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    type: { type: String, enum: ['FLAT', 'PERCENT'], required: true },
    value: { type: Number, required: true, min: 0 },
    label: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const PromoCodeModel: Model<IPromoCodeDocument> =
  mongoose.models.PromoCode ||
  mongoose.model<IPromoCodeDocument>('PromoCode', promoCodeSchema);

export interface IAiCounsellingMessageItem {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface IAiCounsellingSessionDocument extends Document {
  _id: Types.ObjectId;
  userId: string;
  focusArea: AiCounsellingFocusArea;
  messages: IAiCounsellingMessageItem[];
  lastHandoffSuggestedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const aiCounsellingMessageSchema = new Schema<IAiCounsellingMessageItem>(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    timestamp: { type: String, required: true }
  },
  { _id: false }
);

const aiCounsellingSessionSchema = new Schema<IAiCounsellingSessionDocument>(
  {
    userId: { type: String, required: true, trim: true, index: true },
    focusArea: {
      type: String,
      enum: AI_COUNSELLING_FOCUS_AREAS,
      default: 'GENERAL'
    },
    messages: { type: [aiCounsellingMessageSchema], default: [] },
    lastHandoffSuggestedAt: { type: Date, default: null }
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

aiCounsellingSessionSchema.index({ userId: 1, updatedAt: -1 });

export const AiCounsellingSessionModel: Model<IAiCounsellingSessionDocument> =
  mongoose.models.AiCounsellingSession ||
  mongoose.model<IAiCounsellingSessionDocument>(
    'AiCounsellingSession',
    aiCounsellingSessionSchema
  );

export interface ICareerQuizResultDocument extends Document {
  _id: Types.ObjectId;
  userId: string;
  traits: Array<{ trait: CareerQuizTrait; score: number }>;
  topPaths: CareerQuizPathDTO[];
  uniformProfileNote?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const careerQuizResultSchema = new Schema<ICareerQuizResultDocument>(
  {
    userId: { type: String, required: true, trim: true, index: true },
    traits: {
      type: [
        new Schema(
          {
            trait: { type: String, enum: CAREER_QUIZ_TRAITS, required: true },
            score: { type: Number, required: true, min: 1, max: 100 }
          },
          { _id: false }
        )
      ],
      default: []
    },
    topPaths: { type: Schema.Types.Mixed, default: [] },
    uniformProfileNote: { type: String, default: null }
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

careerQuizResultSchema.index({ userId: 1, createdAt: -1 });

export const CareerQuizResultModel: Model<ICareerQuizResultDocument> =
  mongoose.models.CareerQuizResult ||
  mongoose.model<ICareerQuizResultDocument>('CareerQuizResult', careerQuizResultSchema);
