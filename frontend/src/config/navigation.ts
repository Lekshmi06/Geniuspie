import {
  LayoutDashboard,
  Sparkles,
  GraduationCap,
  Landmark,
  KanbanSquare,
  Bot,
  BookOpen,
  Briefcase,
  Settings,
  HelpCircle,
  DatabaseZap
} from 'lucide-react';
import { NavItemConfig } from '../types/navigation';

export const NAVIGATION_ITEMS: NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'AI match summary, action items & live status',
    icon: LayoutDashboard,
    category: 'my-profile'
  },
  {
    id: 'genius-test',
    label: 'Genius Test',
    description: 'Cognitive & aptitude assessment runner',
    icon: Sparkles,
    badge: 'Core',
    category: 'my-profile'
  },
  {
    id: 'career-scholarships',
    label: 'Scholarships',
    description: 'Verified scholarships & deterministic match %',
    icon: GraduationCap,
    category: 'discover-apply'
  },
  {
    id: 'admissions',
    label: 'Admissions',
    description: 'University programs, NRI quotas & deadlines',
    icon: Landmark,
    category: 'discover-apply'
  },
  {
    id: 'tracker',
    label: 'Application Tracker',
    description: 'Kanban pipeline with document verification',
    icon: KanbanSquare,
    category: 'discover-apply'
  },
  {
    id: 'ai-counselor',
    label: 'AI Counselor',
    description: 'Conversational scholarship matcher & guidance',
    icon: Bot,
    hasLiveIndicator: true,
    category: 'services-prep'
  },
  {
    id: 'learn-practice',
    label: 'LMS & Coaching',
    description: 'Exam prep modules & adaptive practice',
    icon: BookOpen,
    category: 'services-prep'
  },
  {
    id: 'concierge',
    label: 'Post-Selection',
    description: 'Visa, housing, forex & mentor concierge',
    icon: Briefcase,
    category: 'services-prep'
  },
  {
    id: 'profile',
    label: 'Profile Settings',
    description: 'Academic profile, documents & guardian consent',
    icon: Settings,
    category: 'system'
  },
  {
    id: 'help-support',
    label: 'Help & Support',
    description: 'FAQs, methodology & support channels',
    icon: HelpCircle,
    category: 'system'
  },
  {
    id: 'admin-data-ops',
    label: 'Data Ops',
    description: 'Admin staging queue & human verification',
    icon: DatabaseZap,
    badge: 'Admin',
    category: 'system'
  }
];
