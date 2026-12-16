import { z } from 'zod';
import { USER_ROLES, USER_STATUSES } from '../constants/user.js';

export const userRoleSchema = z.enum(USER_ROLES);
export const userStatusSchema = z.enum(USER_STATUSES);

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'Full name must be at least 2 characters')
  .max(100, 'Full name cannot exceed 100 characters');

export const emailSchema = z
  .string()
  .trim()
  .email('Invalid email address format')
  .toLowerCase();

export const createUserSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  role: userRoleSchema.default('student'),
  status: userStatusSchema.default('pending_verification')
});

export const userSchema = z.object({
  id: z.string().min(1, 'User ID is required'),
  fullName: fullNameSchema,
  email: emailSchema,
  role: userRoleSchema,
  status: userStatusSchema,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UserDTO = z.infer<typeof userSchema>;
