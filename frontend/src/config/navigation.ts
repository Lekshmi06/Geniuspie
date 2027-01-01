import {
  LayoutDashboard,
  Sparkles,
  FileText,
  GraduationCap,
  Landmark,
  KanbanSquare,
  Bot,
  BookOpen,
  Briefcase,
  Compass,
  Users,
  Settings,
  HelpCircle,
  DatabaseZap
} from 'lucide-react';
import { NavItemConfig } from '../types/navigation';

export const NAVIGATION_ITEMS: NavItemConfig[] = [
  // My Profile
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'AI match summary, action items & live status',
    icon: LayoutDashboard,
    category: 'my-profile'
  },

  // Genius Test
  {
    id: 'genius-test',
    label: 'Genius Test',
    description: 'Cognitive & aptitude assessment runner',
    icon: Sparkles,
    badge: 'Core',
    category: 'genius-test'
  },
  {
    id: 'my-reports',
    label: 'Past Tests & Results',
    description: 'History of Genius Tests, Career Quizzes & LMS mock scores',
    icon: FileText,
    category: 'genius-test'
  },

  // Discover & Apply (Scholarships)
  {
    id: 'career-scholarships',
    label: 'Scholarships',
    description: 'Unified Scholarship Hub: AI Counselor, Matcher & Kanban',
    icon: GraduationCap,
    category: 'discover-apply'
  },
  {
    id: 'tracker',
    label: 'Application Tracker',
    description: 'Detailed scholarship application tracker & document checklists',
    icon: KanbanSquare,
    category: 'discover-apply'
  },
  {
    id: 'ai-counselor',
    label: 'AI Counselor',
    description: 'Scholarship AI Counselor & live eligibility matcher',
    icon: Bot,
    hasLiveIndicator: true,
    category: 'discover-apply'
  },
  {
    id: 'learn-practice',
    label: 'LMS & Coaching',
    description: 'Exam & scholarship syllabus, prep modules & results',
    icon: BookOpen,
    category: 'discover-apply'
  },

  // Admissions
  {
    id: 'admissions',
    label: 'Admissions',
    description: 'Unified Admissions Hub: AI Counselor, Programs & Kanban',
    icon: Landmark,
    category: 'admissions'
  },
  {
    id: 'admissions-tracker',
    label: 'Application Tracker',
    description: 'Detailed university admissions tracker & checklists',
    icon: KanbanSquare,
    category: 'admissions'
  },
  {
    id: 'admissions-ai-counselor',
    label: 'AI Counselor',
    description: 'Admissions AI Counselor & university program finder',
    icon: Bot,
    hasLiveIndicator: true,
    category: 'admissions'
  },
  {
    id: 'concierge',
    label: 'Post-Selection',
    description: 'Ongoing admissions, onboarding, visa checklist & accommodation',
    icon: Briefcase,
    category: 'admissions'
  },

  // Counselling
  {
    id: 'counselling-ai',
    label: 'AI Counselling',
    description: 'Instant 5-step intake & AI analytics report',
    icon: Sparkles,
    badge: 'Instant',
    category: 'counselling'
  },
  {
    id: 'counselling-expert',
    label: 'Expert Counselling',
    description: '1-on-1 specialist booking & post-session readiness report',
    icon: Users,
    category: 'counselling'
  },
  {
    id: 'counselling-career',
    label: 'Career Guidance',
    description: 'Aptitude & interest quiz with career & salary analytics',
    icon: Compass,
    category: 'counselling'
  },

  // System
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
    description: 'Admin staging queue & automated portal health worker',
    icon: DatabaseZap,
    badge: 'Admin',
    category: 'system'
  }
];
