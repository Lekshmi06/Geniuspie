import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IUserCourseProgressDocument extends Document {
  _id: Types.ObjectId;
  userId: string;
  courseId: string;
  completedModuleIds: string[];
  bestMockScore?: number;
  lastAttemptAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userCourseProgressSchema = new Schema<IUserCourseProgressDocument>(
  {
    userId: { type: String, required: true, trim: true, index: true },
    courseId: { type: String, required: true, trim: true, index: true },
    completedModuleIds: { type: [String], default: [] },
    bestMockScore: { type: Number, min: 0, max: 100 },
    lastAttemptAt: { type: Date }
  },
  {
    timestamps: true,
    collection: 'user_course_progress',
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

userCourseProgressSchema.index({ userId: 1, courseId: 1 }, { unique: true });

export const UserCourseProgress: Model<IUserCourseProgressDocument> =
  mongoose.models.UserCourseProgress ||
  mongoose.model<IUserCourseProgressDocument>('UserCourseProgress', userCourseProgressSchema);
