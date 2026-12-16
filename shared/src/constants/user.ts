export const USER_ROLES = [
  'student',
  'parent_guardian',
  'college_student',
  'adult_learner',
  'counselor',
  'admin'
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = [
  'active',
  'pending_verification',
  'suspended'
] as const;

export type UserStatus = (typeof USER_STATUSES)[number];
