import { z } from 'zod';

export const AUTH_ROLES = ['USER', 'ADMIN'] as const;
export type AuthRole = (typeof AUTH_ROLES)[number];
export const authRoleSchema = z.enum(AUTH_ROLES);

export const ONBOARDING_PERSONAS = [
  'school_student',
  'college_student',
  'recent_graduate',
  'parent_guardian'
] as const;
export type OnboardingPersona = (typeof ONBOARDING_PERSONAS)[number];
export const onboardingPersonaSchema = z.enum(ONBOARDING_PERSONAS);

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(100, 'Full name cannot exceed 100 characters'),
    email: z
      .string()
      .trim()
      .email('Invalid email address format')
      .toLowerCase(),
    mobileNumber: z
      .string()
      .trim()
      .transform((val) => val.replace(/[\s\-()]/g, ''))
      .refine(
        (val) => /^\+?\d{10,15}$/.test(val),
        'Mobile number must be 10 to 15 digits with an optional leading +'
      ),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password cannot exceed 128 characters')
      .superRefine((val, ctx) => {
        if (!/[A-Z]/.test(val)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Password must include at least one uppercase letter'
          });
        }
        if (!/[a-z]/.test(val)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Password must include at least one lowercase letter'
          });
        }
        if (!/\d/.test(val)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Password must include at least one number'
          });
        }
        if (!/[^A-Za-z0-9]/.test(val)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Password must include at least one symbol (e.g. @, #, $, !)'
          });
        }
      }),
    acceptedTerms: z.boolean().optional().default(true)
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Email or mobile number is required'),
  password: z
    .string()
    .min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(true)
});

export type LoginInput = z.infer<typeof loginSchema>;

export const otpRequestSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Email or mobile number is required'),
  channel: z.enum(['email', 'mobile']).optional().default('email')
});

export type OtpRequestInput = z.infer<typeof otpRequestSchema>;

export const otpVerifySchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Email or mobile number is required'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
  parentalConsentConfirmed: z.boolean().optional().default(false)
});

export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;

export const onboardingProfileSchema = z.object({
  persona: onboardingPersonaSchema,
  institutionName: z
    .string()
    .trim()
    .min(2, 'Institution or organization name is required')
    .max(150),
  degreeOrFocus: z
    .string()
    .trim()
    .min(2, 'Degree, major, or focus area is required')
    .max(150),
  expectedYear: z
    .string()
    .trim()
    .min(2, 'Expected graduation or target year is required')
    .max(60),
  learningGoals: z.array(z.string().trim().min(1)).default([]),
  preferredLanguage: z.string().trim().min(2).max(60).default('English (US)'),
  targetCountries: z.array(z.string().trim().min(1)).optional(),
  state: z.string().trim().optional(),
  academicPercentage: z.number().min(0).max(100).optional(),
  familyIncome: z.number().min(0).optional()
});

export type OnboardingProfileInput = z.infer<typeof onboardingProfileSchema>;

export const authUserDTOSchema = z.object({
  id: z.string(),
  fullName: z.string(),
  email: z.string(),
  mobileNumber: z.string(),
  role: authRoleSchema,
  dateOfBirth: z.string().optional(),
  age: z.number().int().optional(),
  isVerified: z.boolean(),
  onboardingCompleted: z.boolean(),
  persona: onboardingPersonaSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string()
});

export type AuthUserDTO = z.infer<typeof authUserDTOSchema>;

export interface AuthSessionPayload {
  token: string;
  user: AuthUserDTO;
  requiresOtpVerification: boolean;
  devOtpPreview?: string;
}
