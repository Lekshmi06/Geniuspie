export type JourneyStage = 'welcome' | 'profile-setup' | 'app';

export interface UserProfile {
  fullName: string;
  dateOfBirth: string;
  calculatedAge: number | null;
  educationLevel: string;
  isProfileCompleted: boolean;
  assessmentStatus: 'not_started' | 'demo_completed';
  demoAnswers: Record<string, string>;
}

export const INITIAL_USER_PROFILE: UserProfile = {
  fullName: 'Alex Rivera',
  dateOfBirth: '2008-04-15',
  calculatedAge: 18,
  educationLevel: 'Grade 11 (Junior)',
  isProfileCompleted: false,
  assessmentStatus: 'not_started',
  demoAnswers: {}
};

/**
 * Calculates current age in full years from an ISO date string (YYYY-MM-DD).
 */
export function calculateAgeFromDob(dobString: string): number | null {
  if (!dobString) return null;
  const birthDate = new Date(dobString);
  if (isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }

  return age >= 0 && age <= 120 ? age : null;
}
