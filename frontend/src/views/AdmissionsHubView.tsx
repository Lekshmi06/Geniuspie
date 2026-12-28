import React, { useState } from 'react';
import type { UniversityProgramDTO } from '@geniuspie/shared';
import { Bot, Landmark, KanbanSquare, Briefcase } from 'lucide-react';
import { NavItemKey } from '../types/navigation';
import { AiCounselorView, CounselorResultsSyncPayload } from './AiCounselorView';
import { AdmissionsView } from './AdmissionsView';
import { TrackerView } from './TrackerView';
import { AdmissionsFunnelSection } from '../components/admissions/AdmissionsFunnelSection';

import { AdmissionsPortalView } from './AdmissionsPortalView';
import type { PortalAdmissionScope } from '../utils/admissionsMappers';

interface AdmissionsHubViewProps {
  onNavigate: (view: NavItemKey) => void;
  initialSearch?: string;
  initialScope?: PortalAdmissionScope;
  onScopeChange?: (scope: PortalAdmissionScope) => void;
  onSelectProgram?: (program: UniversityProgramDTO) => void;
  onSelectProgramCode?: (code: string, snapshot?: UniversityProgramDTO | null) => void;
  onCheckScholarships?: (country?: string, degreeLevel?: string) => void;
}

export const AdmissionsHubView: React.FC<AdmissionsHubViewProps> = ({
  onNavigate,
  initialSearch,
  initialScope,
  onScopeChange,
  onSelectProgram,
  onSelectProgramCode,
  onCheckScholarships
}) => {
  const [counselorSync, setCounselorSync] = useState<{
    syncId: number;
    query: string;
    programs: UniversityProgramDTO[];
    aiMode?: 'gemini' | 'rule-fallback';
  } | null>(null);

  const handleCounselorResults = (payload: CounselorResultsSyncPayload) => {
    setCounselorSync({
      syncId: Date.now(),
      query: payload.query,
      programs: payload.matchedPrograms,
      aiMode: payload.aiMode
    });
  };
  return (
    <div className="space-y-10 max-w-7xl mx-auto">
      {/* Quick Section Jump Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-5 py-3 shadow-xs">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Admissions Hub</h2>
          <p className="text-xs text-slate-500">
            AI Counselor → Admission Recommendations → Application Kanban Board
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <a
            href="#admissions-counselor"
            className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 inline-flex items-center gap-1.5"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Counselor</span>
          </a>
          <a
            href="#admission-recommendations"
            className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 inline-flex items-center gap-1.5"
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>Recommendations</span>
          </a>
          <a
            href="#admissions-kanban"
            className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 inline-flex items-center gap-1.5"
          >
            <KanbanSquare className="w-3.5 h-3.5" />
            <span>Kanban Board</span>
          </a>
          <button
            type="button"
            onClick={() => onNavigate('concierge')}
            className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Post-Selection</span>
          </button>
        </div>
      </div>

      {/* 1. Top: AI Counselor */}
      <section id="admissions-counselor" className="scroll-mt-20 space-y-3">
        <AiCounselorView
          compact
          scope="ADMISSIONS"
          onNavigate={onNavigate}
          onCounselorResults={handleCounselorResults}
          onSelectProgram={onSelectProgram}
        />
      </section>

      {/* 2. Stitch Admissions Portal: Domestic (India) & Abroad Admission */}
      <section id="admissions-portal" className="scroll-mt-20">
        <AdmissionsPortalView
          initialScope={initialScope}
          onScopeChange={onScopeChange}
          onNavigate={onNavigate}
          onSelectProgram={onSelectProgram}
        />
      </section>

      {/* 3. Decision Funnel: Domestic (Kerala / Outside Kerala) vs. Abroad */}
      <section id="admissions-funnel" className="scroll-mt-20">
        <AdmissionsFunnelSection onSelectProgram={onSelectProgram} />
      </section>

      {/* 4. Middle: Admission Recommendations */}
      <section id="admission-recommendations" className="scroll-mt-20 pt-2 border-t border-slate-200/80">
        <AdmissionsView
          compactHeader
          initialSearch={initialSearch}
          externalSync={counselorSync}
          onSelectProgram={onSelectProgram}
          onCheckScholarships={onCheckScholarships}
        />
      </section>

      {/* 3. Bottom: Application Kanban Board */}
      <section id="admissions-kanban" className="scroll-mt-20 pt-2 border-t border-slate-200/80">
        <TrackerView
          compact
          initialFilter="ADMISSION"
          onNavigate={onNavigate}
          onOpenFullTracker={() => onNavigate('admissions-tracker')}
          onSelectProgramCode={onSelectProgramCode}
        />
      </section>
    </div>
  );
};
