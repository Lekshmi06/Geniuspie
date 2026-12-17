import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import {
  COURSE_LEVELS,
  CourseLevel,
  SCHOLARSHIP_COURSE_CATEGORIES,
  ScholarshipCourseCategory
} from '@geniuspie/shared';

export interface ICourseModule {
  moduleId: string;
  title: string;
  summary: string;
  durationMinutes: number;
  syllabusTopics: string[];
  resourceUrl?: string;
}

export interface IMockQuestion {
  questionId: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic: string;
}

export interface IScholarshipCourseDocument extends Document {
  _id: Types.ObjectId;
  courseId: string;
  title: string;
  category: ScholarshipCourseCategory;
  examTag: string;
  level: CourseLevel;
  country: string;
  linkedScholarshipIds: string[];
  description: string;
  modules: ICourseModule[];
  mockQuestions: IMockQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

const courseModuleSchema = new Schema<ICourseModule>(
  {
    moduleId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    summary: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, required: true, min: 1 },
    syllabusTopics: { type: [String], default: [] },
    resourceUrl: { type: String, trim: true }
  },
  { _id: false }
);

const mockQuestionSchema = new Schema<IMockQuestion>(
  {
    questionId: { type: String, required: true, trim: true },
    prompt: { type: String, required: true, trim: true },
    options: { type: [String], required: true },
    correctIndex: { type: Number, required: true, min: 0 },
    explanation: { type: String, required: true, trim: true },
    topic: { type: String, required: true, trim: true }
  },
  { _id: false }
);

const scholarshipCourseSchema = new Schema<IScholarshipCourseDocument>(
  {
    courseId: { type: String, required: true, unique: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: SCHOLARSHIP_COURSE_CATEGORIES,
      required: true,
      index: true
    },
    examTag: { type: String, required: true, trim: true, index: true },
    level: { type: String, enum: COURSE_LEVELS, default: 'ALL', index: true },
    country: { type: String, required: true, trim: true, index: true },
    linkedScholarshipIds: { type: [String], default: [] },
    description: { type: String, required: true, trim: true },
    modules: { type: [courseModuleSchema], default: [] },
    mockQuestions: { type: [mockQuestionSchema], default: [] }
  },
  {
    timestamps: true,
    collection: 'scholarship_courses',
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

export const ScholarshipCourse: Model<IScholarshipCourseDocument> =
  mongoose.models.ScholarshipCourse ||
  mongoose.model<IScholarshipCourseDocument>('ScholarshipCourse', scholarshipCourseSchema);
