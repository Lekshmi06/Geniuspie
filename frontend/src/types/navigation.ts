import { LucideIcon } from 'lucide-react';

export type NavItemKey =
  | 'dashboard'
  | 'genius-test'
  | 'my-reports'
  | 'career-scholarships'
  | 'tracker'
  | 'ai-counselor'
  | 'learn-practice'
  | 'admissions'
  | 'admissions-tracker'
  | 'admissions-ai-counselor'
  | 'concierge'
  | 'counselling-ai'
  | 'counselling-expert'
  | 'counselling-career'
  | 'profile'
  | 'help-support'
  | 'admin-data-ops';

export type NavCategoryKey =
  | 'my-profile'
  | 'genius-test'
  | 'discover-apply'
  | 'admissions'
  | 'counselling'
  | 'system';

export interface NavItemConfig {
  id: NavItemKey;
  label: string;
  description: string;
  icon: LucideIcon;
  badge?: string;
  hasLiveIndicator?: boolean;
  category: NavCategoryKey;
}
