import React, { useMemo, useState } from 'react';
import type { UniversityProgramDTO } from '@geniuspie/shared';
import {
  ArrowLeft,
  BookmarkPlus,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  FileCheck2,
  Globe,
  GraduationCap,
  Landmark,
  ShieldCheck,
  Square
} from 'lucide-react';
import { addToTracker } from '../api/unified-os.api';

interface ProgramDetailViewProps {
  program: UniversityProgramDTO;
  onBack: () => void;
  onAskAiCounselor: (program: UniversityProgramDTO) => void;
}

const DEFAULT_ADMISSION_DOCS = [
  { documentName: 'Valid Passport (minimum 6–12 months validity)', isMandatory: true, notes: '' },
  { documentName: 'Official Academic Transcripts & Marksheets', isMandatory: true, notes: '' },
  { documentName: 'Statement of Purpose (SOP) / Motivation Letter', isMandatory: true, notes: '' },
  { documentName: 'Letters of Recommendation (LORs)', isMandatory: false, notes: '' },
  { documentName: 'Updated CV / Resume', isMandatory: false, notes: '' }
];

export const ProgramDetailView: React.FC<ProgramDetailViewProps> = ({
  program,
  onBack,
  onAskAiCounselor
}) => {
  const [savingTracker, setSavingTracker] = useState<boolean>(false);
  const [savedToTracker, setSavedToTracker] = useState<boolean>(false);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const portalUrl = program.officialUrl || program.applicationUrl;
  const locationLabel = program.state
    ? `${program.state}, ${program.country}`
    : program.country;

  const docsChecklist = useMemo(() => {
    if (program.documentRequirements && program.documentRequirements.length > 0) {
      return program.documentRequirements;
    }
    if (program.nriQuotaAvailable) {
      return [
        ...DEFAULT_ADMISSION_DOCS,
        {
          documentName: 'NRI Sponsor Relationship & Passport / Embassy Certificate',
          isMandatory: true,
          notes: 'Required for NRI Quota seats'
        }
      ];
    }
    return DEFAULT_ADMISSION_DOCS;
  }, [program.documentRequirements, program.nriQuotaAvailable]);

  const completedDocsCount = useMemo(
    () => docsChecklist.filter((d) => checkedDocs[d.documentName]).length,
    [docsChecklist, checkedDocs]
  );

  const handleSaveToTracker = async () => {
    setSavingTracker(true);
    setError(null);
    try {
      await addToTracker({
        itemType: 'ADMISSION',
        programId: program.programCode,
        programData: program,
        status: 'SAVED'
      });
      setSavedToTracker(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save program to tracker.');
    } finally {
      setSavingTracker(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Admissions</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-violet-700" />
          <span>
            Source: <strong className="text-slate-700">{program.sourcePortalName || program.source}</strong>
          </span>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Hero Overview Card */}
      <div className="bg-white rounded-2xl border border-violet-200/80 shadow-xs overflow-hidden">
        <div className="bg-gradient-to-r from-violet-50 via-white to-indigo-50/70 p-6 sm:p-8 border-b border-violet-100">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
              {program.degreeLevel}
            </span>
            {program.nriQuotaAvailable && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                NRI Quota Available
              </span>
            )}
            {program.source === 'LIVE_WEB_GROUNDED' && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Live Web Verified
              </span>
            )}
            {program.source === 'GEMINI_LIVE_KNOWLEDGE' && (
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                Live Gemini AI
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 inline-flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" />
              <span>{locationLabel}</span>
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-indigo-950 tracking-tight">
            {program.programName}
          </h1>
          <p className="mt-1.5 text-base font-semibold text-violet-800 flex items-center gap-2">
            <Landmark className="w-4 h-4 shrink-0" />
            <span>{program.universityName}</span>
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {portalUrl && (
              <a
                href={portalUrl}
                target="_blank"
                rel="noreferrer"
                className="px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs transition-colors"
              >
                <span>Apply on Official Portal</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            <button
              type="button"
              onClick={handleSaveToTracker}
              disabled={savingTracker || savedToTracker}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 border transition-colors cursor-pointer ${
                savedToTracker
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              {savedToTracker ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
              <span>{savedToTracker ? 'Saved to Admissions Tracker' : 'Save to Tracker'}</span>
            </button>
            <button
              type="button"
              onClick={() => onAskAiCounselor(program)}
              className="px-4 py-2.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Bot className="w-4 h-4" />
              <span>Ask AI Counselor</span>
            </button>
          </div>
        </div>

        {/* Key Snapshot Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-white">
          <div className="p-4 sm:p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Tuition Fee
            </span>
            <span className="mt-1 text-base font-extrabold text-slate-900 block">
              {program.tuitionFee.amount === 0
                ? 'Public / No Tuition'
                : `${program.tuitionFee.currency} ${program.tuitionFee.amount.toLocaleString()}`}
            </span>
            <span className="text-xs text-slate-500">
              {program.tuitionFee.period.replace('per_', 'per ')}
            </span>
          </div>
          <div className="p-4 sm:p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Intakes
            </span>
            <span className="mt-1 text-base font-extrabold text-slate-900 block">
              {program.intakeMonths.length > 0 ? program.intakeMonths.join(', ') : 'Annual'}
            </span>
            <span className="text-xs text-slate-500">Admission cycles</span>
          </div>
          <div className="p-4 sm:p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Application Deadline
            </span>
            <span className="mt-1 text-base font-extrabold text-slate-900 block">
              {program.deadline || 'Rolling / Check Portal'}
            </span>
            <span className="text-xs text-slate-500">Verify intake cut-off</span>
          </div>
          <div className="p-4 sm:p-5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Program Code
            </span>
            <span className="mt-1 text-sm font-bold text-slate-800 block break-all">
              {program.programCode}
            </span>
            <span className="text-xs text-slate-500">Status: {program.status}</span>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Eligibility & Exams */}
        <div className="lg:col-span-2 space-y-6">
          {/* Eligibility Criteria */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-violet-700" />
              <h2 className="text-lg font-bold text-slate-900">Eligibility &amp; Academic Fit</h2>
            </div>
            {program.eligibilityCriteria && program.eligibilityCriteria.length > 0 ? (
              <div className="space-y-2.5">
                {program.eligibilityCriteria.map((crit, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-sm text-slate-700">
                      <span className="font-semibold text-slate-900">{crit.label}</span>
                      {crit.isMandatory && (
                        <span className="ml-2 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-violet-100 text-violet-700">
                          Mandatory
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-sm text-slate-600 space-y-2">
                <p>
                  Designed for <strong>{program.degreeLevel}</strong> applicants targeting{' '}
                  <strong>{program.universityName}</strong> ({locationLabel}).
                </p>
                {program.nriQuotaAvailable && (
                  <p className="text-emerald-700 font-medium">
                    NRI Quota seats are available for eligible international/NRI-sponsored candidates.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Exam Requirements */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-violet-700" />
              <h2 className="text-lg font-bold text-slate-900">Entrance &amp; Language Exams</h2>
            </div>
            {program.examRequirements && program.examRequirements.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {program.examRequirements.map((exam, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-violet-50/60 border border-violet-100 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-indigo-950">{exam.examName}</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white text-violet-700 border border-violet-200">
                        {exam.isMandatory ? 'Required' : 'Optional'}
                      </span>
                    </div>
                    {exam.minScore && (
                      <p className="text-xs text-slate-600">Minimum Score: {exam.minScore}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                Standardized entrance or English/local language test requirements vary by applicant board. Check the official admissions portal for current exemptions and cut-offs.
              </p>
            )}
          </section>
        </div>

        {/* Right Column: Interactive Documents Checklist & Timeline */}
        <div className="space-y-6">
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-violet-700" />
                <h2 className="text-base font-bold text-slate-900">Document Checklist</h2>
              </div>
              <span className="text-xs font-bold text-violet-700 bg-violet-50 px-2.5 py-0.5 rounded-full">
                {completedDocsCount}/{docsChecklist.length}
              </span>
            </div>
            <div className="space-y-2">
              {docsChecklist.map((doc) => {
                const checked = Boolean(checkedDocs[doc.documentName]);
                return (
                  <button
                    key={doc.documentName}
                    type="button"
                    onClick={() =>
                      setCheckedDocs((prev) => ({
                        ...prev,
                        [doc.documentName]: !prev[doc.documentName]
                      }))
                    }
                    className={`w-full text-left flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      checked
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : 'bg-slate-50 border-slate-200/70 text-slate-700 hover:bg-slate-100/70'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="text-xs">
                      <span className={checked ? 'line-through font-medium' : 'font-medium'}>
                        {doc.documentName}
                      </span>
                      {doc.notes && (
                        <span className="block text-[11px] text-slate-500 mt-0.5">
                          {doc.notes}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-violet-700" />
              <h2 className="text-base font-bold text-slate-900">Data Lineage</h2>
            </div>
            <div className="text-xs text-slate-600 space-y-1.5">
              <p>
                <span className="text-slate-400">Source:</span>{' '}
                <strong className="text-slate-800">{program.source}</strong>
              </p>
              <p>
                <span className="text-slate-400">Last Verified:</span>{' '}
                <strong className="text-slate-800">
                  {program.lastVerifiedAt
                    ? new Date(program.lastVerifiedAt).toLocaleDateString()
                    : 'Live Lookup'}
                </strong>
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
