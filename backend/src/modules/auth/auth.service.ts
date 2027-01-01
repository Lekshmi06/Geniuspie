import {
  AuthRole,
  AuthSessionPayload,
  AuthUserDTO,
  loginSchema,
  onboardingProfileSchema,
  OpportunityLevel,
  otpRequestSchema,
  otpVerifySchema,
  registerSchema,
  ValidationErrorDetail
} from '@geniuspie/shared';
import { formatZodError } from '../questions/response.helper';
import {
  AuthAccount,
  computeAgeFromDob,
  IAuthAccountDocument
} from './auth-account.model';
import {
  generateSixDigitOtp,
  hashOtp,
  hashPassword,
  signJwt,
  verifyPassword
} from './jwt.util';
import {
  getStudentProfileWithResult,
  upsertStudentProfile
} from '../knowledge-graph/profile.service';
import { StudentProfile } from '../knowledge-graph/student-profile.model';

export class AuthServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ValidationErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ValidationErrorDetail[]
  ) {
    super(message);
    this.name = 'AuthServiceError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function toAuthUserDTO(doc: IAuthAccountDocument): AuthUserDTO {
  const age = computeAgeFromDob(doc.dateOfBirth);
  return {
    id: doc._id.toString(),
    fullName: doc.fullName,
    email: doc.email,
    mobileNumber: doc.mobileNumber,
    role: doc.role,
    dateOfBirth: doc.dateOfBirth,
    age,
    isVerified: doc.isVerified,
    onboardingCompleted: doc.onboardingCompleted,
    persona: doc.persona,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString()
  };
}

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

function shouldExposeDevOtp(): boolean {
  return !isProduction() || process.env.EXPOSE_DEV_OTP === 'true';
}

function normalizeMobile(raw: string): string {
  return raw.replace(/[\s\-()]/g, '').trim();
}

async function findByIdentifier(identifier: string): Promise<IAuthAccountDocument | null> {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    return AuthAccount.findOne({ email: trimmed.toLowerCase() });
  }
  const normalized = normalizeMobile(trimmed);
  return AuthAccount.findOne({
    $or: [{ mobileNumber: trimmed }, { mobileNumber: normalized }]
  });
}

export async function registerAccount(rawBody: unknown): Promise<AuthSessionPayload> {
  const parsed = registerSchema.safeParse(rawBody);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    throw new AuthServiceError(400, 'VALIDATION_ERROR', formatted.message, formatted.details);
  }

  const input = parsed.data;
  if (!input.acceptedTerms) {
    throw new AuthServiceError(
      400,
      'TERMS_REQUIRED',
      'You must agree to the Terms of Service and Privacy Policy.'
    );
  }

  const normalizedMobile = normalizeMobile(input.mobileNumber);
  const existing = await AuthAccount.findOne({
    $or: [{ email: input.email }, { mobileNumber: normalizedMobile }]
  });

  if (existing) {
    const field = existing.email === input.email ? 'email address' : 'mobile number';
    throw new AuthServiceError(
      409,
      'ACCOUNT_EXISTS',
      `An account with this ${field} already exists.`
    );
  }

  const otp = generateSixDigitOtp();
  const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  const role: AuthRole = 'USER'; // Public signup always creates a standard USER account

  let account: IAuthAccountDocument;
  try {
    account = await AuthAccount.create({
      fullName: input.fullName,
      email: input.email,
      mobileNumber: normalizedMobile,
      passwordHash: hashPassword(input.password),
      role,
      isVerified: false,
      otpCodeHash: hashOtp(otp),
      otpExpiresAt,
      onboardingCompleted: false
    });
  } catch (err) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      throw new AuthServiceError(
        409,
        'ACCOUNT_EXISTS',
        'An account with this email address or mobile number already exists.'
      );
    }
    throw err;
  }

  await upsertStudentProfile(account._id.toString(), {
    userId: account._id.toString(),
    fullName: account.fullName,
    educationLevel: 'SCHOOL',
    nationality: 'India',
    targetCountries: [],
    uploadedDocuments: [],
    parentalConsentVerified: false
  });

  const token = signJwt({
    sub: account._id.toString(),
    email: account.email,
    role: account.role
  });

  return {
    token,
    user: toAuthUserDTO(account),
    requiresOtpVerification: true,
    ...(shouldExposeDevOtp() ? { devOtpPreview: otp } : {})
  };
}

export async function loginAccount(rawBody: unknown): Promise<AuthSessionPayload> {
  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    throw new AuthServiceError(400, 'VALIDATION_ERROR', formatted.message, formatted.details);
  }

  const input = parsed.data;
  const account = await findByIdentifier(input.identifier);
  if (!account || !verifyPassword(input.password, account.passwordHash)) {
    throw new AuthServiceError(
      401,
      'INVALID_CREDENTIALS',
      'Invalid email/mobile number or password.'
    );
  }

  const expiresIn = input.rememberMe ? 30 * 24 * 60 * 60 : 24 * 60 * 60;
  const token = signJwt(
    {
      sub: account._id.toString(),
      email: account.email,
      role: account.role
    },
    expiresIn
  );

  return {
    token,
    user: toAuthUserDTO(account),
    requiresOtpVerification: !account.isVerified
  };
}

export async function requestOtp(rawBody: unknown): Promise<{
  sent: boolean;
  expiresInMinutes: number;
  channel: string;
  devOtpPreview?: string;
}> {
  const parsed = otpRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    throw new AuthServiceError(400, 'VALIDATION_ERROR', formatted.message, formatted.details);
  }

  const account = await findByIdentifier(parsed.data.identifier);
  if (!account) {
    throw new AuthServiceError(404, 'ACCOUNT_NOT_FOUND', 'No account found for that identifier.');
  }

  const otp = generateSixDigitOtp();
  account.otpCodeHash = hashOtp(otp);
  account.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await account.save();

  return {
    sent: true,
    expiresInMinutes: 10,
    channel: parsed.data.channel,
    ...(shouldExposeDevOtp() ? { devOtpPreview: otp } : {})
  };
}

export async function verifyOtp(rawBody: unknown): Promise<AuthSessionPayload> {
  const parsed = otpVerifySchema.safeParse(rawBody);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    throw new AuthServiceError(400, 'VALIDATION_ERROR', formatted.message, formatted.details);
  }

  const account = await findByIdentifier(parsed.data.identifier);
  if (!account) {
    throw new AuthServiceError(404, 'ACCOUNT_NOT_FOUND', 'No account found for that identifier.');
  }

  if (!account.otpCodeHash || !account.otpExpiresAt) {
    throw new AuthServiceError(
      400,
      'OTP_NOT_REQUESTED',
      'No active verification code found. Please request a new OTP.'
    );
  }

  if (account.otpExpiresAt.getTime() < Date.now()) {
    throw new AuthServiceError(
      400,
      'OTP_EXPIRED',
      'Your verification code has expired. Please request a new OTP.'
    );
  }

  if (hashOtp(parsed.data.otp) !== account.otpCodeHash) {
    throw new AuthServiceError(400, 'OTP_INVALID', 'Incorrect 6-digit verification code.');
  }

  account.isVerified = true;
  account.otpCodeHash = undefined;
  account.otpExpiresAt = undefined;
  await account.save();

  const age = computeAgeFromDob(account.dateOfBirth);
  if (parsed.data.parentalConsentConfirmed && (age === undefined || age < 18)) {
    await StudentProfile.findOneAndUpdate(
      { userId: account._id.toString() },
      { $set: { parentalConsentVerified: true } }
    );
  }

  const token = signJwt({
    sub: account._id.toString(),
    email: account.email,
    role: account.role
  });

  return {
    token,
    user: toAuthUserDTO(account),
    requiresOtpVerification: false
  };
}

export async function getAuthMe(userId: string) {
  const account = await AuthAccount.findById(userId);
  if (!account) {
    throw new AuthServiceError(404, 'ACCOUNT_NOT_FOUND', 'Authenticated user not found.');
  }

  const profileData = await getStudentProfileWithResult(userId);
  return {
    user: toAuthUserDTO(account),
    profile: profileData.profile.toJSON(),
    assessmentResult: profileData.assessmentResult
      ? profileData.assessmentResult.toJSON()
      : null,
    requiresParentalConsent: profileData.requiresParentalConsent
  };
}

function mapPersonaLevels(persona: string): {
  educationLevel: OpportunityLevel;
  targetLevel: OpportunityLevel;
} {
  switch (persona) {
    case 'college_student':
      return { educationLevel: 'UG', targetLevel: 'PG' };
    case 'recent_graduate':
      return { educationLevel: 'PG', targetLevel: 'PG' };
    case 'parent_guardian':
      return { educationLevel: 'SCHOOL', targetLevel: 'UG' };
    case 'school_student':
    default:
      return { educationLevel: 'SCHOOL', targetLevel: 'UG' };
  }
}

export async function saveOnboardingProfile(userId: string, rawBody: unknown) {
  const parsed = onboardingProfileSchema.safeParse(rawBody);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    throw new AuthServiceError(400, 'VALIDATION_ERROR', formatted.message, formatted.details);
  }

  const account = await AuthAccount.findById(userId);
  if (!account) {
    throw new AuthServiceError(404, 'ACCOUNT_NOT_FOUND', 'Authenticated user not found.');
  }

  const input = parsed.data;
  const levels = mapPersonaLevels(input.persona);

  account.persona = input.persona;
  account.onboardingCompleted = true;
  await account.save();

  const existing = await StudentProfile.findOne({ userId });
  const age = computeAgeFromDob(account.dateOfBirth) ?? existing?.age;

  const profileResult = await upsertStudentProfile(userId, {
    userId,
    fullName: account.fullName,
    age,
    educationLevel: levels.educationLevel,
    targetLevel: levels.targetLevel,
    stream: input.degreeOrFocus,
    ...(input.academicPercentage !== undefined
      ? { academicPercentage: input.academicPercentage }
      : existing?.academicPercentage !== undefined
        ? { academicPercentage: existing.academicPercentage }
        : {}),
    ...(existing?.familyIncome !== undefined ? { familyIncome: existing.familyIncome } : {}),
    nationality: existing?.nationality || 'India',
    ...(existing?.state ? { state: existing.state } : {}),
    targetCountries: existing?.targetCountries ?? [],
    uploadedDocuments: existing?.uploadedDocuments ?? [],
    parentalConsentVerified: existing?.parentalConsentVerified ?? false,
    persona: input.persona,
    institutionName: input.institutionName,
    degreeOrFocus: input.degreeOrFocus,
    expectedYear: input.expectedYear,
    learningGoals: input.learningGoals,
    preferredLanguage: input.preferredLanguage
  });

  return {
    user: toAuthUserDTO(account),
    profile: profileResult.profile.toJSON(),
    requiresParentalConsent: profileResult.requiresParentalConsent
  };
}
