import React from 'react';
import { Bot, GraduationCap, KanbanSquare } from 'lucide-react';
import { NavItemKey } from '../types/navigation';
import { AiCounselorView } from './AiCounselorView';
import { CareerScholarshipsView } from './CareerScholarshipsView';
import { TrackerView } from './TrackerView';

interface ScholarshipsHubViewProps {
  onNavigate: (view: NavItemKey) => void;
  onEligibleCountChange?: (count: number) => void;
  onPrepForScholarship?: (examTag: string) => void;
  initialSearch?: string;
}

export const ScholarshipsHubView: React.FC<ScholarshipsHubViewProps> = ({
  onNavigate,
  onEligibleCountChange,
  onPrepForScholarship,
  initialSearch
}) => {
  return (
    <div className="space-y-10 max-w-7xl mx-auto">
      {/* Quick Section Jump Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-5 py-3 shadow-xs">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">Scholarships Hub</h2>
          <p className="text-xs text-slate-500">
            AI Counselor → Scholarship Matcher → Application Kanban Board
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <a
            href="#ai-counselor"
            className="px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 hover:bg-indigo-100 inline-flex items-center gap-1.5"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Counselor</span>
          </a>
          <a
            href="#scholarship-matcher"
            className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 inline-flex items-center gap-1.5"
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Scholarship Matcher</span>
          </a>
          <a
            href="#application-kanban"
            className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200 inline-flex items-center gap-1.5"
          >
            <KanbanSquare className="w-3.5 h-3.5" />
            <span>Kanban Board</span>
          </a>
        </div>
      </div>

      {/* 1. Top: AI Counselor */}
      <section id="ai-counselor" className="scroll-mt-20 space-y-3">
        <AiCounselorView compact scope="SCHOLARSHIPS" onNavigate={onNavigate} />
      </section>

      {/* 2. Middle: Scholarship Matcher */}
      <section id="scholarship-matcher" className="scroll-mt-20 pt-2 border-t border-slate-200/80">
        <CareerScholarshipsView
          compactHeader
          onNavigate={onNavigate}
          onEligibleCountChange={onEligibleCountChange}
          onPrepForScholarship={onPrepForScholarship}
          initialSearch={initialSearch}
        />
      </section>

      {/* 3. Bottom: Application Kanban Board */}
      <section id="application-kanban" className="scroll-mt-20 pt-2 border-t border-slate-200/80">
        <TrackerView
          compact
          initialFilter="SCHOLARSHIP"
          onNavigate={onNavigate}
          onOpenFullTracker={() => onNavigate('tracker')}
        />
      </section>
    </div>
  );
};
