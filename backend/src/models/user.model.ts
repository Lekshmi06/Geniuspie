import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { USER_ROLES, USER_STATUSES, UserRole, UserStatus } from '@geniuspie/shared';

export interface IUserDocument extends Document {
  _id: Types.ObjectId;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

const userMongooseSchema = new Schema<IUserDocument>(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [100, 'Full name cannot exceed 100 characters']
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      trim: true,
      lowercase: true,
      unique: true,
      index: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address format']
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Invalid user role: {VALUE}'
      },
      default: 'student',
      index: true
    },
    status: {
      type: String,
      enum: {
        values: USER_STATUSES,
        message: 'Invalid user status: {VALUE}'
      },
      default: 'pending_verification',
      index: true
    }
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

export const User: Model<IUserDocument> =
  mongoose.models.User || mongoose.model<IUserDocument>('User', userMongooseSchema);
