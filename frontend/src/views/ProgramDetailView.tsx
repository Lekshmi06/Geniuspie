import React, { useEffect, useMemo, useState } from 'react';
import type { UniversityProgramDTO } from '@geniuspie/shared';
import {
  ArrowLeft,
  Award,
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
  Loader2,
  RefreshCw,
  ShieldCheck,
  Square
} from 'lucide-react';
import { addToTracker, getAdmissionProgramById, refreshLiveProgram } from '../api/unified-os.api';

interface ProgramDetailViewProps {
  programIdOrCode: string;
  initialProgram?: UniversityProgramDTO | null;
  onBack: () => void;
  onAskAiCounselor: (program: UniversityProgramDTO) => void;
  onViewScholarships?: (country?: string, degreeLevel?: string) => void;
}

const DEFAULT_ADMISSION_DOCS = [
  { documentName: 'Valid Passport (minimum 6–12 months validity)', isMandatory: true, notes: '' },
  { documentName: 'Official Academic Transcripts & Marksheets', isMandatory: true, notes: '' },
  { documentName: 'Statement of Purpose (SOP) / Motivation Letter', isMandatory: true, notes: '' },
  { documentName: 'Letters of Recommendation (LORs)', isMandatory: false, notes: '' },
  { documentName: 'Updated CV / Resume', isMandatory: false, notes: '' }
];

export const ProgramDetailView: React.FC<ProgramDetailViewProps> = ({
  programIdOrCode,
  initialProgram = null,
  onBack,
  onAskAiCounselor,
  onViewScholarships
}) => {
  const [program, setProgram] = useState<UniversityProgramDTO | null>(initialProgram);
  const [loading, setLoading] = useState<boolean>(!initialProgram);
  const [savingTracker, setSavingTracker] = useState<boolean>(false);
  const [savedToTracker, setSavedToTracker] = useState<boolean>(false);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [refreshingLive, setRefreshingLive] = useState<boolean>(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(() => {
    const snap = initialProgram as unknown as Record<string, unknown> | null;
    return typeof snap?.lastCheckedAt === 'string' ? snap.lastCheckedAt : null;
  });

  useEffect(() => {
    let active = true;
    if (!programIdOrCode) return;

    const isUnsavedLive =
      programIdOrCode.toUpperCase().startsWith('LIVE-') ||
      Boolean(initialProgram?.programCode?.toUpperCase().startsWith('LIVE-'));

    if (isUnsavedLive && initialProgram) {
      setProgram(initialProgram);
      setLoading(false);
      setError(null);
      return;
    }

    if (!initialProgram) setLoading(true);
    setError(null);

    getAdmissionProgramById(programIdOrCode)
      .then((res) => {
        if (active) setProgram(res.program);
      })
      .catch((err) => {
        if (active && !initialProgram) {
          setError(
            err instanceof Error ? err.message : 'Unable to load university program details.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [programIdOrCode, initialProgram]);

  const docsChecklist = useMemo(() => {
    if (!program) return DEFAULT_ADMISSION_DOCS;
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
  }, [program]);

  const completedDocsCount = useMemo(
    () => docsChecklist.filter((d) => checkedDocs[d.documentName]).length,
    [docsChecklist, checkedDocs]
  );

  const handleSaveToTracker = async () => {
    if (!program) return;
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
      setError(err instanceof Error ? err.message : 'Unable to shortlist program.');
    } finally {
      setSavingTracker(false);
    }
  };

  const handleRefreshLive = async () => {
    if (!program || refreshingLive) return;
    setRefreshingLive(true);
    setRefreshError(null);
    try {
      const refreshed = await refreshLiveProgram({
        programCode: program.programCode,
        universityName: program.universityName,
        programName: program.programName,
        country: program.country,
        degreeLevel: program.degreeLevel,
        officialUrl: program.officialUrl || program.applicationUrl
      });
      setLastCheckedAt(refreshed.lastCheckedAt);
      setProgram((prev) =>
        prev
          ? {
              ...prev,
              ...refreshed.program,
              lastVerifiedAt: refreshed.lastCheckedAt
            }
          : refreshed.program
      );
    } catch (err) {
      setRefreshError(
        err instanceof Error ? err.message : 'Unable to refresh live program details.'
      );
    } finally {
      setRefreshingLive(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-violet-700" />
        <p className="text-sm font-medium">Loading verified program details...</p>
      </div>
    );
  }

  if (error || !program) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
        <p className="text-sm font-bold text-rose-700">{error || 'Program record not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-violet-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Admissions</span>
        </button>
      </div>
    );
  }

  const portalUrl = program.officialUrl || program.applicationUrl;
  const locationLabel = program.state ? `${program.state}, ${program.country}` : program.country;
  const tuitionText =
    program.tuitionFee.amount === 0
      ? 'Public / No Tuition'
      : `${program.tuitionFee.currency} ${program.tuitionFee.amount.toLocaleString()} / ${program.tuitionFee.period.replace('per_', '')}`;
  const livingCostText = program.estimatedLivingCost
    ? `${program.estimatedLivingCost.currency} ${program.estimatedLivingCost.amount.toLocaleString()} / ${program.estimatedLivingCost.period}`
    : 'Check country cost-of-living guide';
  const appFeeText = program.applicationFee
    ? `${program.applicationFee.currency} ${program.applicationFee.amount.toLocaleString()}`
    : 'Check official university portal';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Top Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-violet-300 text-xs font-bold text-slate-700 hover:text-violet-700 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Admissions</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <button
            type="button"
            onClick={handleRefreshLive}
            disabled={refreshingLive}
            className="px-3 py-1.5 rounded-lg bg-white border border-violet-200 hover:bg-violet-50 text-violet-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingLive ? 'animate-spin' : ''}`} />
            <span>{refreshingLive ? 'Refreshing...' : 'Refresh Details'}</span>
          </button>
          <ShieldCheck className="w-4 h-4 text-violet-700" />
          <span>
            Source:{' '}
            <strong className="text-slate-700">{program.sourcePortalName || program.source}</strong>
            {lastCheckedAt && (
              <span className="ml-1 text-slate-400">
                • Checked {new Date(lastCheckedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </span>
        </div>
      </div>

      {refreshError && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
          {refreshError}
        </div>
      )}

      {/* Hero Overview Card */}
      <div className="bg-white rounded-3xl border border-violet-200/80 shadow-xs overflow-hidden">
        <div className="bg-gradient-to-br from-violet-50/80 via-white to-indigo-50/50 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-violet-100 text-violet-800">
              {program.degreeLevel}
            </span>
            {program.qsRanking != null && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                QS Ranking #{program.qsRanking}
              </span>
            )}
            {program.nriQuotaAvailable && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                NRI Quota Available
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
        </div>
      </div>

      {/* Main 2-Column Layout with Sticky Right Action Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* upGrad Abroad-style Program Summary Table */}
          <section className="bg-white rounded-3xl border border-violet-200/80 shadow-xs overflow-hidden">
            <div className="px-6 py-4 bg-violet-50/70 border-b border-violet-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-violet-700" />
                <h2 className="text-base font-extrabold text-indigo-950">Program Summary Table</h2>
              </div>
              <span className="text-[11px] font-semibold text-slate-500">
                Verify latest fees/deadlines on official portal
              </span>
            </div>
            <div className="divide-y divide-slate-100 text-xs sm:text-sm">
              {[
                {
                  label: 'Duration',
                  value: program.duration || (program.degreeLevel === 'UG' ? '3–4 Years' : '1–2 Years')
                },
                { label: 'Tuition Fee', value: tuitionText },
                { label: 'Est. Living Cost', value: livingCostText },
                { label: 'Application Fee', value: appFeeText },
                {
                  label: 'Intake Cycles',
                  value: program.intakeMonths.length > 0 ? program.intakeMonths.join(', ') : 'Annual'
                },
                {
                  label: 'Language of Instruction',
                  value: program.languageOfInstruction || 'English'
                },
                {
                  label: 'Post-Study Work Visa',
                  value: program.postStudyWorkVisa || 'Check destination immigration portal'
                }
              ].map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-1 sm:grid-cols-3 px-6 py-3 gap-1 sm:gap-4"
                >
                  <span className="font-bold text-slate-500">{row.label}</span>
                  <span className="sm:col-span-2 font-semibold text-indigo-950">{row.value}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Eligibility & Academic Fit */}
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-violet-700" />
              <h2 className="text-base font-extrabold text-indigo-950">
                Eligibility &amp; Academic Fit
              </h2>
            </div>
            {program.eligibilityCriteria && program.eligibilityCriteria.length > 0 ? (
              <div className="space-y-2.5">
                {program.eligibilityCriteria.map((crit, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm text-slate-700">
                      <span className="font-semibold text-indigo-950">{crit.label}</span>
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
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 text-xs sm:text-sm text-slate-600 space-y-2">
                <p>
                  Designed for <strong>{program.degreeLevel}</strong> applicants targeting{' '}
                  <strong>{program.universityName}</strong> ({locationLabel}).
                </p>
                {program.acceptanceRate && (
                  <p>
                    <strong>Estimated Acceptance Rate:</strong> {program.acceptanceRate}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Exam Requirements */}
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-violet-700" />
              <h2 className="text-base font-extrabold text-indigo-950">
                Entrance &amp; Language Exams
              </h2>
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
              <p className="text-xs sm:text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                Standardized entrance or English/local language test requirements vary by applicant board. Check the official university admissions portal for current exemptions and cut-offs.
              </p>
            )}
          </section>

          {/* Document Checklist */}
          <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-violet-700" />
                <h2 className="text-base font-extrabold text-indigo-950">Document Checklist</h2>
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
                    className={`w-full text-left flex items-start gap-2.5 p-3 rounded-xl border transition-colors cursor-pointer ${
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
                      <span className={checked ? 'line-through font-medium' : 'font-semibold'}>
                        {doc.documentName}
                      </span>
                      {doc.notes && (
                        <span className="block text-[11px] text-slate-500 mt-0.5">{doc.notes}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky Right Action Panel */}
        <aside className="lg:col-span-1 lg:sticky lg:top-20 space-y-4">
          <div className="bg-white rounded-3xl border border-violet-200 p-6 shadow-sm space-y-4">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                Admissions Next Steps
              </span>
              <h3 className="text-lg font-extrabold text-indigo-950">Apply or Shortlist</h3>
              <p className="text-xs text-slate-500">
                Verify latest fees and deadlines on the official university portal before submitting.
              </p>
            </div>

            <div className="space-y-2.5">
              {portalUrl && (
                <a
                  href={portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full px-4 py-3 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <span>Apply on Official Site</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}

              <button
                type="button"
                onClick={handleSaveToTracker}
                disabled={savingTracker || savedToTracker}
                className={`w-full px-4 py-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 border transition-colors cursor-pointer ${
                  savedToTracker
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-white border-slate-200 hover:bg-slate-50 text-indigo-950'
                }`}
              >
                {savedToTracker ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4 text-violet-600" />}
                <span>{savedToTracker ? 'Shortlisted to Kanban' : 'Shortlist to Kanban'}</span>
              </button>

              <button
                type="button"
                onClick={() => onViewScholarships?.(program.country, program.degreeLevel)}
                className="w-full px-4 py-3 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Award className="w-4 h-4" />
                <span>View Matching Scholarships</span>
              </button>

              <button
                type="button"
                onClick={() => onAskAiCounselor(program)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Bot className="w-4 h-4 text-violet-700" />
                <span>Ask AI Counselor</span>
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Deadline
                </span>
                <span className="font-bold text-indigo-950">
                  {program.deadline || 'Rolling / Check Portal'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Program Code</span>
                <span className="font-semibold text-slate-600">{program.programCode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Verified</span>
                <span className="font-semibold text-slate-600">
                  {program.lastVerifiedAt
                    ? new Date(program.lastVerifiedAt).toLocaleDateString()
                    : 'Live'}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
