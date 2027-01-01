import React, { useState, useEffect, useCallback, useRef } from 'react';
import type {
  HealthCheckResponse,
  OpportunityDTO,
  StudentProfileDTO,
  UniversityProgramDTO
} from '@geniuspie/shared';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { NavItemKey } from '../../types/navigation';
import { JourneyStage, UserProfile, INITIAL_USER_PROFILE } from '../../types/journey';
import { WelcomeView } from '../../views/WelcomeView';
import { ProfileSetupView } from '../../views/ProfileSetupView';
import { DashboardView } from '../../views/DashboardView';
import { GeniusTestView } from '../../views/GeniusTestView';
import { MyReportsView } from '../../views/MyReportsView';
import { ScholarshipsHubView } from '../../views/ScholarshipsHubView';
import { AdmissionsHubView } from '../../views/AdmissionsHubView';
import { TrackerView } from '../../views/TrackerView';
import { AiCounselorView } from '../../views/AiCounselorView';
import { LearnPracticeView } from '../../views/LearnPracticeView';
import { ConciergeView } from '../../views/ConciergeView';
import { ConsultationView } from '../../views/ConsultationView';
import { ProfileSettingsView } from '../../views/ProfileSettingsView';
import { HelpSupportView } from '../../views/HelpSupportView';
import { AdminIngestionView } from '../../views/AdminIngestionView';
import { ScholarshipDetailView } from '../../views/ScholarshipDetailView';
import { ProgramDetailView } from '../../views/ProgramDetailView';
import { getMatchedOpportunities, getMyProfile } from '../../api/unified-os.api';
import { useAuth } from '../../context/AuthContext';

export const AppShell: React.FC = () => {
  const { user } = useAuth();
  const [journeyStage, setJourneyStage] = useState<JourneyStage>('app');
  const [userProfile, setUserProfile] = useState<UserProfile>(INITIAL_USER_PROFILE);
  const [liveProfile, setLiveProfile] = useState<StudentProfileDTO | null>(null);
  const [activeView, setActiveView] = useState<NavItemKey>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [eligibleCount, setEligibleCount] = useState<number | undefined>(undefined);
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [lmsExamTag, setLmsExamTag] = useState<string | undefined>(undefined);
  const [admissionsScope, setAdmissionsScope] = useState<'DOMESTIC' | 'ABROAD'>('DOMESTIC');
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    if (typeof window !== 'undefined') {
      window.scrollTo(0, 0);
    }
  }, [activeView]);
  const [selectedScholarship, setSelectedScholarship] = useState<{
    idOrCode: string;
    preview?: OpportunityDTO | null;
  } | null>(null);
  const [selectedProgram, setSelectedProgram] = useState<{
    idOrCode: string;
    preview?: UniversityProgramDTO | null;
  } | null>(null);
  const [counselorPrefill, setCounselorPrefill] = useState<string>('');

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
      .catch(() => { });
    getMatchedOpportunities()
      .then((res) => setEligibleCount(res.eligibleCount))
      .catch(() => { });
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
    if (selectedScholarship) {
      return (
        <ScholarshipDetailView
          opportunityIdOrCode={selectedScholarship.idOrCode}
          initialOpportunity={selectedScholarship.preview}
          onBack={() => setSelectedScholarship(null)}
          onAskAiCounselor={(opp) => {
            setCounselorPrefill(`Check my eligibility for ${opp.title}`);
            setSelectedScholarship(null);
            setActiveView('ai-counselor');
          }}
        />
      );
    }

    if (selectedProgram) {
      return (
        <ProgramDetailView
          programIdOrCode={selectedProgram.idOrCode}
          initialProgram={selectedProgram.preview}
          onBack={() => setSelectedProgram(null)}
          onAskAiCounselor={() => {
            setSelectedProgram(null);
            setActiveView('admissions-ai-counselor');
          }}
          onViewScholarships={(country, degreeLevel) => {
            const parts = [degreeLevel, country].filter(Boolean);
            setGlobalSearch(parts.join(' '));
            setSelectedProgram(null);
            setActiveView('career-scholarships');
          }}
        />
      );
    }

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
      case 'my-reports':
        return <MyReportsView />;
      case 'career-scholarships':
        return (
          <ScholarshipsHubView
            onNavigate={(view) => setActiveView(view)}
            onEligibleCountChange={setEligibleCount}
            onPrepForScholarship={(examTag) => {
              setLmsExamTag(examTag);
              setActiveView('learn-practice');
            }}
            onSelectScholarship={(opp) =>
              setSelectedScholarship({ idOrCode: opp.code || opp.id, preview: opp })
            }
            onSelectScholarshipCode={(code, snapshot) =>
              setSelectedScholarship({ idOrCode: code, preview: snapshot ?? null })
            }
            initialSearch={globalSearch}
          />
        );
      case 'tracker':
        return (
          <TrackerView
            initialFilter="SCHOLARSHIP"
            onNavigate={(view) => setActiveView(view)}
            onSelectScholarshipCode={(code, snapshot) =>
              setSelectedScholarship({ idOrCode: code, preview: snapshot ?? null })
            }
          />
        );
      case 'ai-counselor':
        return (
          <AiCounselorView
            scope="SCHOLARSHIPS"
            initialPrompt={counselorPrefill}
            onClearInitialPrompt={() => setCounselorPrefill('')}
            onNavigate={(view) => setActiveView(view)}
            onSelectScholarship={(opp) =>
              setSelectedScholarship({ idOrCode: opp.code || opp.id, preview: opp })
            }
          />
        );
      case 'admissions':
        return (
          <AdmissionsHubView
            onNavigate={(view) => setActiveView(view)}
            initialSearch={globalSearch}
            initialScope={admissionsScope}
            onScopeChange={setAdmissionsScope}
            onSelectProgram={(prog) =>
              setSelectedProgram({ idOrCode: prog.programCode || prog.id, preview: prog })
            }
            onSelectProgramCode={(code, snapshot) =>
              setSelectedProgram({ idOrCode: code, preview: snapshot ?? null })
            }
            onCheckScholarships={(country, degreeLevel) => {
              const parts = [degreeLevel, country].filter(Boolean);
              setGlobalSearch(parts.join(' '));
              setActiveView('career-scholarships');
            }}
          />
        );
      case 'admissions-tracker':
        return (
          <TrackerView
            initialFilter="ADMISSION"
            onNavigate={(view) => setActiveView(view)}
            onSelectProgramCode={(code, snapshot) =>
              setSelectedProgram({ idOrCode: code, preview: snapshot ?? null })
            }
          />
        );
      case 'admissions-ai-counselor':
        return (
          <AiCounselorView
            scope="ADMISSIONS"
            onNavigate={(view) => setActiveView(view)}
            onSelectProgram={(prog) =>
              setSelectedProgram({ idOrCode: prog.programCode || prog.id, preview: prog })
            }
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
      case 'counselling-ai':
        return (
          <ConsultationView
            key="counselling-ai"
            initialMode="ai"
            onNavigate={(view) => setActiveView(view)}
          />
        );
      case 'counselling-expert':
        return (
          <ConsultationView
            key="counselling-expert"
            initialMode="expert"
            onNavigate={(view) => setActiveView(view)}
          />
        );
      case 'counselling-career':
        return (
          <ConsultationView
            key="counselling-career"
            initialMode="career"
            onNavigate={(view) => setActiveView(view)}
          />
        );
      case 'profile':
        return <ProfileSettingsView />;
      case 'help-support':
        return <HelpSupportView />;
      case 'admin-data-ops':
        return user?.role === 'ADMIN' ? (
          <AdminIngestionView />
        ) : (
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
        onSelectView={(view) => {
          setSelectedScholarship(null);
          setSelectedProgram(null);
          setActiveView(view);
        }}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        eligibleCount={eligibleCount}
        candidateName={candidateName}
        candidateSubtitle={candidateSubtitle}
        userRole={user?.role}
        admissionsScope={admissionsScope}
        onSelectAdmissionsScope={(scope) => {
          setSelectedScholarship(null);
          setSelectedProgram(null);
          setAdmissionsScope(scope);
          setActiveView('admissions');
        }}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <Header
          currentNav={currentNav}
          onOpenSidebar={() => setSidebarOpen(true)}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          onQuickNavigateScholarships={() => setActiveView('career-scholarships')}
        />

        <main ref={mainRef} className="flex-1 p-4 lg:p-8 overflow-y-auto">
          {renderActiveView()}
        </main>
      </div>
    </div>
  );
};
