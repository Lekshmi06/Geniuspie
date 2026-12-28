import {
  upsertStudentProfileSchema,
  UpsertStudentProfileInput,
  ValidationErrorDetail
} from '@geniuspie/shared';
import { formatZodError } from '../questions/response.helper';
import { StudentProfile, IStudentProfileDocument } from './student-profile.model';
import { AssessmentResult, IAssessmentResultDocument } from '../results/result.model';
import { computeAgeFromDob } from '../auth/auth-account.model';

export class ProfileValidationError extends Error {
  public readonly code = 'VALIDATION_ERROR';
  public readonly details: ValidationErrorDetail[];
  constructor(message: string, details: ValidationErrorDetail[] = []) {
    super(message);
    this.name = 'ProfileValidationError';
    this.details = details;
  }
}

export function computeRequiresParentalConsent(profile: {
  age?: number;
  parentalConsentVerified?: boolean;
}): boolean {
  return (
    typeof profile.age === 'number' &&
    profile.age < 18 &&
    profile.parentalConsentVerified !== true
  );
}

export async function getStudentProfileWithResult(
  userId: string,
  explicitAttemptId?: string
): Promise<{
  profile: IStudentProfileDocument;
  assessmentResult: IAssessmentResultDocument | null;
  requiresParentalConsent: boolean;
}> {
  let profile = await StudentProfile.findOne({ userId });
  if (!profile) {
    profile = await StudentProfile.create({
      userId,
      educationLevel: 'SCHOOL',
      nationality: 'India',
      targetCountries: [],
      uploadedDocuments: [],
      parentalConsentVerified: false
    });
  }

  const attemptIdToLookup = explicitAttemptId || profile.attemptId;
  let assessmentResult: IAssessmentResultDocument | null = null;
  if (attemptIdToLookup) {
    assessmentResult = await AssessmentResult.findOne({ attemptId: attemptIdToLookup });
  }

  return {
    profile,
    assessmentResult,
    requiresParentalConsent: computeRequiresParentalConsent(profile)
  };
}

export async function upsertStudentProfile(
  userId: string,
  input: Partial<UpsertStudentProfileInput>
): Promise<{
  profile: IStudentProfileDocument;
  assessmentResult: IAssessmentResultDocument | null;
  requiresParentalConsent: boolean;
}> {
  const existing = await StudentProfile.findOne({ userId });

  const mergedPayload: Record<string, unknown> = {
    ...(existing ? existing.toJSON() : {}),
    ...input,
    userId
  };
  delete mergedPayload.id;
  delete mergedPayload.createdAt;
  delete mergedPayload.updatedAt;

  const parsed = upsertStudentProfileSchema.safeParse(mergedPayload);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    throw new ProfileValidationError(formatted.message, formatted.details);
  }

  const updateData = { ...parsed.data };
  if (updateData.dateOfBirth && input.age === undefined) {
    const computedAge = computeAgeFromDob(updateData.dateOfBirth);
    if (computedAge !== undefined) {
      updateData.age = computedAge;
    }
  }

  const profile = await StudentProfile.findOneAndUpdate(
    { userId },
    { $set: updateData },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );

  if (!profile) {
    throw new Error('Failed to upsert StudentProfile.');
  }

  let assessmentResult: IAssessmentResultDocument | null = null;
  if (profile.attemptId) {
    assessmentResult = await AssessmentResult.findOne({ attemptId: profile.attemptId });
  }

  return {
    profile,
    assessmentResult,
    requiresParentalConsent: computeRequiresParentalConsent(profile)
  };
}
