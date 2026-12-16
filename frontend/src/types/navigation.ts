import { LucideIcon } from 'lucide-react';

export type NavItemKey =
  | 'dashboard'
  | 'genius-test'
  | 'career-scholarships'
  | 'admissions'
  | 'tracker'
  | 'ai-counselor'
  | 'learn-practice'
  | 'concierge'
  | 'profile'
  | 'help-support'
  | 'admin-data-ops';

export type NavCategoryKey =
  | 'my-profile'
  | 'discover-apply'
  | 'services-prep'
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
