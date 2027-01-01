import crypto from 'crypto';
import {
  PreTestIntakeDTO,
  createPreTestIntakeSchema
} from '@geniuspie/shared';
import { formatZodError } from '../questions/response.helper';
import { PreTestIntake, IPreTestIntakeDocument } from './pretest-intake.model';
import { AuthAccount } from '../auth/auth-account.model';
import { StudentProfile } from '../knowledge-graph/student-profile.model';

export class PreTestServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Array<{ field: string; message: string }>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: Array<{ field: string; message: string }>
  ) {
    super(message);
    this.name = 'PreTestServiceError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function toPreTestIntakeDTO(doc: IPreTestIntakeDocument): PreTestIntakeDTO {
  return {
    intakeId: doc.intakeId,
    userId: doc.userId,
    attemptId: doc.attemptId,
    assessmentId: doc.assessmentId,
    ageGroup: doc.ageGroup,
    profile: doc.profile,
    goals: doc.goals,
    situation: doc.situation,
    situationDetails: doc.situationDetails,
    preferences: doc.preferences,
    consent: doc.consent,
    updatedAt: doc.updatedAt.toISOString()
  };
}

export async function getPreTestIntakeForUser(userId: string): Promise<{
  intake: PreTestIntakeDTO | null;
  prefill: {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    age?: number;
    email: string;
    phone: string;
    institutionOrOrg: string;
    programOrRole: string;
    preferredLanguage: string;
  };
}> {
  const [latest, account, studentProfile] = await Promise.all([
    PreTestIntake.findOne({ userId }).sort({ updatedAt: -1 }),
    AuthAccount.findById(userId).catch(() => null),
    StudentProfile.findOne({ userId }).catch(() => null)
  ]);

  const fullName = account?.fullName || studentProfile?.fullName || '';
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ') || '';

  return {
    intake: latest ? toPreTestIntakeDTO(latest) : null,
    prefill: {
      firstName,
      lastName,
      dateOfBirth: account?.dateOfBirth || '',
      age: studentProfile?.age,
      email: account?.email || '',
      phone: account?.mobileNumber || '',
      institutionOrOrg: studentProfile?.institutionName || '',
      programOrRole: studentProfile?.degreeOrFocus || studentProfile?.stream || '',
      preferredLanguage: studentProfile?.preferredLanguage || 'English'
    }
  };
}

export async function savePreTestIntake(
  userId: string,
  rawBody: unknown
): Promise<PreTestIntakeDTO> {
  const parsed = createPreTestIntakeSchema.safeParse(rawBody);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    throw new PreTestServiceError(
      400,
      'VALIDATION_ERROR',
      formatted.message,
      formatted.details
    );
  }

  const input = parsed.data;
  const intakeId = `PTI-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const created = await PreTestIntake.create({
    intakeId,
    userId,
    assessmentId: input.assessmentId,
    ageGroup: input.ageGroup,
    profile: input.profile,
    goals: input.goals,
    situation: input.situation,
    situationDetails: input.situationDetails,
    preferences: input.preferences,
    consent: input.consent
  });

  // Sync core candidate context back to StudentProfile for downstream personalization & 65-page PDF
  const fullName = `${input.profile.firstName} ${input.profile.lastName}`.trim();
  await StudentProfile.findOneAndUpdate(
    { userId },
    {
      $set: {
        fullName,
        age: input.profile.age,
        ...(input.situationDetails?.institutionOrOrg
          ? { institutionName: input.situationDetails.institutionOrOrg }
          : {}),
        ...(input.situationDetails?.programOrRole
          ? {
              degreeOrFocus: input.situationDetails.programOrRole,
              stream: input.situationDetails.programOrRole
            }
          : {}),
        preferredLanguage: input.preferences.preferredLanguage
      }
    },
    { upsert: true, setDefaultsOnInsert: true }
  );

  return toPreTestIntakeDTO(created);
}
