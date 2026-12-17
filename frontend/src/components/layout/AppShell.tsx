import React, { useState, useEffect, useCallback } from 'react';
import type { HealthCheckResponse, StudentProfileDTO } from '@geniuspie/shared';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { NavItemKey } from '../../types/navigation';
import { JourneyStage, UserProfile, INITIAL_USER_PROFILE } from '../../types/journey';
import { WelcomeView } from '../../views/WelcomeView';
import { ProfileSetupView } from '../../views/ProfileSetupView';
import { DashboardView } from '../../views/DashboardView';
import { GeniusTestView } from '../../views/GeniusTestView';
import { ScholarshipsHubView } from '../../views/ScholarshipsHubView';
import { AdmissionsHubView } from '../../views/AdmissionsHubView';
import { TrackerView } from '../../views/TrackerView';
import { AiCounselorView } from '../../views/AiCounselorView';
import { LearnPracticeView } from '../../views/LearnPracticeView';
import { ConciergeView } from '../../views/ConciergeView';
import { ProfileSettingsView } from '../../views/ProfileSettingsView';
import { HelpSupportView } from '../../views/HelpSupportView';
import { AdminDataOpsView } from '../../views/AdminDataOpsView';
import { getMatchedOpportunities, getMyProfile } from '../../api/unified-os.api';

export const AppShell: React.FC = () => {
  const [journeyStage, setJourneyStage] = useState<JourneyStage>('app');
  const [userProfile, setUserProfile] = useState<UserProfile>(INITIAL_USER_PROFILE);
  const [liveProfile, setLiveProfile] = useState<StudentProfileDTO | null>(null);
  const [activeView, setActiveView] = useState<NavItemKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [eligibleCount, setEligibleCount] = useState<number | undefined>(undefined);
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [lmsExamTag, setLmsExamTag] = useState<string | undefined>(undefined);

  const [healthData, setHealthData] = useState<HealthCheckResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(false);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [healthLatency, setHealthLatency] = useState<number | null>(null);

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

  const checkHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError(null);
    const startTime = performance.now();
    try {
      const response = await fetch(`${apiUrl}/health`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      const data: HealthCheckResponse = await response.json();
      setHealthLatency(Math.round(performance.now() - startTime));
      setHealthData(data);
    } catch (err: unknown) {
      setHealthLatency(null);
      setHealthData(null);
      setHealthError(
        err instanceof Error ? err.message : 'Failed to connect to backend server'
      );
    } finally {
      setHealthLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    checkHealth();
    getMyProfile()
      .then((res) => setLiveProfile(res.profile))
      .catch(() => {});
    getMatchedOpportunities()
      .then((res) => setEligibleCount(res.eligibleCount))
      .catch(() => {});
  }, [checkHealth]);

  const handleSaveProfile = (updatedFields: Partial<UserProfile>) => {
    setUserProfile((prev) => ({
      ...prev,
      ...updatedFields,
      isProfileCompleted: true
    }));
    setActiveView('dashboard');
    setJourneyStage('app');
  };

  const handleCompleteDemo = (demoAnswers: Record<string, string>) => {
    setUserProfile((prev) => ({
      ...prev,
      assessmentStatus: 'demo_completed',
      demoAnswers
    }));
  };

  if (journeyStage === 'welcome') {
    return (
      <WelcomeView
        onGetStarted={() => setJourneyStage('profile-setup')}
        onExploreDemo={() => {
          setUserProfile((prev) => ({ ...prev, isProfileCompleted: true }));
          setJourneyStage('app');
        }}
      />
    );
  }

  if (journeyStage === 'profile-setup') {
    return (
      <ProfileSetupView
        initialProfile={userProfile}
        onSaveProfile={handleSaveProfile}
        onBackToWelcome={() => setJourneyStage('welcome')}
      />
    );
  }

  const currentNav =
    NAVIGATION_ITEMS.find((item) => item.id === activeView) || NAVIGATION_ITEMS[0]!;

  const candidateName = liveProfile?.fullName || userProfile.fullName || 'Student';
  const candidateSubtitle = liveProfile
    ? `${liveProfile.educationLevel}${liveProfile.stream ? ` • ${liveProfile.stream}` : ''}`
    : userProfile.educationLevel;

  const renderActiveView = () => {
    switch (activeView) {
      case 'dashboard':
        return (
          <DashboardView
            onNavigate={(view) => setActiveView(view)}
            healthData={healthData}
            healthLoading={healthLoading}
            healthError={healthError}
            healthLatency={healthLatency}
            onRefreshHealth={checkHealth}
            userProfile={userProfile}
            onEligibleCountChange={setEligibleCount}
          />
        );
      case 'genius-test':
        return (
          <GeniusTestView
            apiUrl={apiUrl}
            userProfile={userProfile}
            onCompleteDemo={handleCompleteDemo}
            onNavigateView={(view) => setActiveView(view)}
          />
        );
      case 'career-scholarships':
        return (
          <ScholarshipsHubView
            onNavigate={(view) => setActiveView(view)}
            onEligibleCountChange={setEligibleCount}
            onPrepForScholarship={(examTag) => {
              setLmsExamTag(examTag);
              setActiveView('learn-practice');
            }}
            initialSearch={globalSearch}
          />
        );
      case 'tracker':
        return (
          <TrackerView
            initialFilter="SCHOLARSHIP"
            onNavigate={(view) => setActiveView(view)}
          />
        );
      case 'ai-counselor':
        return (
          <AiCounselorView
            scope="SCHOLARSHIPS"
            onNavigate={(view) => setActiveView(view)}
          />
        );
      case 'admissions':
        return (
          <AdmissionsHubView
            onNavigate={(view) => setActiveView(view)}
            initialSearch={globalSearch}
          />
        );
      case 'admissions-tracker':
        return (
          <TrackerView
            initialFilter="ADMISSION"
            onNavigate={(view) => setActiveView(view)}
          />
        );
      case 'admissions-ai-counselor':
        return (
          <AiCounselorView
            scope="ADMISSIONS"
            onNavigate={(view) => setActiveView(view)}
          />
        );
      case 'learn-practice':
        return (
          <LearnPracticeView
            initialExamTag={lmsExamTag}
            onClearExamTag={() => setLmsExamTag(undefined)}
          />
        );
      case 'concierge':
        return <ConciergeView />;
      case 'profile':
        return <ProfileSettingsView />;
      case 'help-support':
        return <HelpSupportView />;
      case 'admin-data-ops':
        return <AdminDataOpsView />;
      default:
        return (
          <DashboardView
            onNavigate={(view) => setActiveView(view)}
            healthData={healthData}
            healthLoading={healthLoading}
            healthError={healthError}
            healthLatency={healthLatency}
            onRefreshHealth={checkHealth}
            userProfile={userProfile}
            onEligibleCountChange={setEligibleCount}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col lg:flex-row antialiased">
      <Sidebar
        activeView={activeView}
        onSelectView={(view) => setActiveView(view)}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        eligibleCount={eligibleCount}
        candidateName={candidateName}
        candidateSubtitle={candidateSubtitle}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <Header
          currentNav={currentNav}
          onOpenSidebar={() => setSidebarOpen(true)}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          onQuickNavigateScholarships={() => setActiveView('career-scholarships')}
        />

        <main className="flex-1 p-4 lg:p-8 overflow-y-auto">
          {renderActiveView()}
        </main>
      </div>
    </div>
  );
};
