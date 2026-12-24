import React, { useEffect, useMemo, useState } from 'react';
import type { OpportunityDTO } from '@geniuspie/shared';
import {
  ArrowLeft,
  Award,
  BookmarkPlus,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Square
} from 'lucide-react';
import {
  addToTracker,
  getOpportunityById,
  refreshLiveOpportunity
} from '../api/unified-os.api';

interface ScholarshipDetailViewProps {
  opportunityIdOrCode: string;
  initialOpportunity?: OpportunityDTO | null;
  onBack: () => void;
  onAskAiCounselor: (opportunity: OpportunityDTO) => void;
}

function getDeadlineStatus(deadline?: string): {
  label: string;
  tone: 'green' | 'amber' | 'red' | 'slate';
} {
  if (!deadline) return { label: 'Open / Rolling', tone: 'green' };
  const parsed = new Date(deadline);
  if (Number.isNaN(parsed.getTime())) return { label: 'Open', tone: 'green' };
  const diffDays = Math.ceil((parsed.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: 'Expired', tone: 'red' };
  if (diffDays <= 21) return { label: `Closing Soon (${diffDays}d)`, tone: 'amber' };
  return { label: `Open (${diffDays}d left)`, tone: 'green' };
}

export const ScholarshipDetailView: React.FC<ScholarshipDetailViewProps> = ({
  opportunityIdOrCode,
  initialOpportunity = null,
  onBack,
  onAskAiCounselor
}) => {
  const [opportunity, setOpportunity] = useState<OpportunityDTO | null>(initialOpportunity);
  const [loading, setLoading] = useState<boolean>(!initialOpportunity);
  const [error, setError] = useState<string | null>(null);
  const [savingTracker, setSavingTracker] = useState<boolean>(false);
  const [savedToTracker, setSavedToTracker] = useState<boolean>(false);
  const [refreshingLive, setRefreshingLive] = useState<boolean>(false);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(() => {
    const snap = initialOpportunity as unknown as Record<string, unknown> | null;
    return typeof snap?.lastCheckedAt === 'string' ? snap.lastCheckedAt : null;
  });
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    if (!opportunityIdOrCode) return;

    const isUnsavedLive =
      opportunityIdOrCode.toUpperCase().startsWith('LIVE-') ||
      Boolean(initialOpportunity?.code?.toUpperCase().startsWith('LIVE-'));

    if (isUnsavedLive && initialOpportunity) {
      setOpportunity(initialOpportunity);
      setLoading(false);
      setError(null);
      return;
    }

    if (!initialOpportunity) setLoading(true);
    setError(null);

    getOpportunityById(opportunityIdOrCode)
      .then((res) => {
        if (active) setOpportunity(res.opportunity);
      })
      .catch((err) => {
        if (active && !initialOpportunity) {
          setError(
            err instanceof Error ? err.message : 'Unable to load scholarship details.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [opportunityIdOrCode, initialOpportunity]);

  const docsChecklist = useMemo(() => {
    if (!opportunity) return [];
    const list: Array<{ name: string; mandatory: boolean; notes?: string }> = [];
    const seen = new Set<string>();

    for (const d of opportunity.documentRequirements || []) {
      const key = d.documentName.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push({ name: d.documentName, mandatory: d.isMandatory, notes: d.notes });
      }
    }
    for (const docName of opportunity.requiredDocuments || []) {
      const key = docName.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push({ name: docName, mandatory: true });
      }
    }
    return list;
  }, [opportunity]);

  const selectionSteps = useMemo(() => {
    if (!opportunity) return [];
    if (opportunity.selectionProcess && opportunity.selectionProcess.length > 0) {
      return opportunity.selectionProcess.map((title, idx) => ({
        stepNumber: idx + 1,
        title,
        description: undefined as string | undefined
      }));
    }
    if (opportunity.applicationSteps && opportunity.applicationSteps.length > 0) {
      return opportunity.applicationSteps;
    }
    return [
      { stepNumber: 1, title: 'Online Application Submission', description: 'Submit form & documents on official portal.' },
      { stepNumber: 2, title: 'Eligibility & Document Verification', description: 'Review by awarding committee.' },
      { stepNumber: 3, title: 'Final Award Selection', description: 'Disbursement or offer confirmation.' }
    ];
  }, [opportunity]);

  const fundingTypeText = useMemo(() => {
    if (!opportunity) return 'See Official Portal';
    const b = opportunity.benefits;
    const text = `${b?.summary ?? ''} ${b?.amountText ?? ''} ${b?.tuitionCovered ?? ''} ${b?.stipend ?? ''}`.toLowerCase();
    const isFull =
      (Boolean(b?.coversTuition) && (b?.stipendMonthly ?? 0) > 0) ||
      text.includes('full') ||
      text.includes('100%');
    const amount =
      b?.stipend || b?.amountText || b?.tuitionCovered || (b?.coversTuition ? 'Tuition Covered' : 'See Official Portal');
    return `${isFull ? 'Full Funding' : b?.coversTuition ? 'Tuition Support' : 'Partial Funding'} — ${amount}`;
  }, [opportunity]);

  const handleSaveToTracker = async () => {
    if (!opportunity) return;
    setSavingTracker(true);
    try {
      await addToTracker({
        itemType: 'SCHOLARSHIP',
        opportunityId: opportunity.code,
        opportunityData: opportunity
      });
      setSavedToTracker(true);
    } catch {
      // Ignore duplicate or transient error
    } finally {
      setSavingTracker(false);
    }
  };

  const isLiveSnapshot = Boolean(
    opportunity?.code?.toUpperCase().startsWith('LIVE-') ||
      opportunityIdOrCode.toUpperCase().startsWith('LIVE-')
  );

  const handleRefreshLive = async () => {
    if (!opportunity || refreshingLive) return;
    setRefreshingLive(true);
    try {
      const refreshed = await refreshLiveOpportunity({
        code: opportunity.code,
        title: opportunity.title,
        provider: opportunity.provider,
        officialUrl: opportunity.officialUrl || opportunity.applicationUrl
      });
      setLastCheckedAt(refreshed.lastCheckedAt);
      setOpportunity((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          lastVerifiedAt: refreshed.lastCheckedAt,
          ...(refreshed.deadline ? { deadline: refreshed.deadline } : {}),
          ...(refreshed.status ? { status: refreshed.status } : {}),
          ...(refreshed.verifiedSourceUrl
            ? {
                officialUrl: refreshed.verifiedSourceUrl,
                applicationUrl: refreshed.verifiedSourceUrl
              }
            : {}),
          ...(refreshed.amount
            ? {
                benefits: {
                  ...prev.benefits,
                  amountText: refreshed.amount
                }
              }
            : {})
        };
      });
    } catch {
      // Keep existing snapshot if refresh fails
    } finally {
      setRefreshingLive(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-violet-700" />
        <p className="text-sm font-medium">Loading verified scholarship details...</p>
      </div>
    );
  }

  if (error || !opportunity) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
        <p className="text-sm font-bold text-rose-700">
          {error || 'Scholarship record not found.'}
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl bg-violet-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Scholarships</span>
        </button>
      </div>
    );
  }

  const deadlineStatus = getDeadlineStatus(opportunity.timeline?.deadline || opportunity.deadline);
  const officialUrl = opportunity.officialUrl || opportunity.applicationUrl;
  const providerName = opportunity.providerDetails?.name || opportunity.provider;
  const providerType = opportunity.providerDetails?.type || 'VERIFIED PROVIDER';
  const examRequired =
    typeof opportunity.examRequired === 'boolean'
      ? opportunity.examRequired
      : (opportunity.examRequirements?.length ?? 0) > 0;
  const primaryExamName =
    opportunity.examDetails?.examName || opportunity.examRequirements?.[0]?.examName;

  const badgeToneClass =
    deadlineStatus.tone === 'green'
      ? 'bg-emerald-100 text-emerald-800'
      : deadlineStatus.tone === 'amber'
        ? 'bg-amber-100 text-amber-800'
        : deadlineStatus.tone === 'red'
          ? 'bg-rose-100 text-rose-800'
          : 'bg-slate-100 text-slate-700';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12 font-sans text-slate-800">
      {/* Back Navigation */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-violet-300 text-xs font-bold text-slate-700 hover:text-violet-700 cursor-pointer transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Scholarships</span>
      </button>

      {/* Hero Card */}
      <div className="rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50/70 via-white to-white p-6 sm:p-8 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-violet-100 text-violet-800 text-xs font-bold">
              {providerType}
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" />
              {opportunity.country}
              {opportunity.state ? ` • ${opportunity.state}` : ''}
            </span>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-bold ${badgeToneClass}`}>
            {deadlineStatus.label}
          </span>
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-indigo-950 tracking-tight">
            {opportunity.title}
          </h1>
          <p className="text-sm font-semibold text-violet-700 mt-1">{providerName}</p>
          <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
            {opportunity.benefits?.summary}
          </p>
        </div>
      </div>

      {/* Main 2-Column Layout with Sticky Right Action Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* WeMakeScholars-Style Scholarship Summary Table */}
          <div className="bg-white rounded-3xl border border-violet-200/80 shadow-xs overflow-hidden">
            <div className="px-6 py-4 bg-violet-50/70 border-b border-violet-100 flex items-center gap-2">
              <Award className="w-4 h-4 text-violet-700" />
              <h2 className="text-base font-extrabold text-indigo-950">
                Scholarship Summary Table
              </h2>
            </div>
            <div className="divide-y divide-slate-100 text-xs sm:text-sm">
              {[
                { label: 'Provider & Type', value: `${providerName} (${providerType})` },
                {
                  label: 'Level of Study',
                  value: opportunity.eligibility?.degreeLevels?.join(', ') || opportunity.level
                },
                {
                  label: 'Destination Country / Institution',
                  value: `${opportunity.country}${opportunity.state ? ` (${opportunity.state})` : ''}`
                },
                { label: 'Funding Type & Amount', value: fundingTypeText },
                {
                  label: 'Vacancies / Awards',
                  value:
                    opportunity.vacancies != null && String(opportunity.vacancies).trim() !== ''
                      ? String(opportunity.vacancies)
                      : 'Not disclosed'
                },
                {
                  label: 'Exam Required',
                  value: examRequired
                    ? `Yes${primaryExamName ? ` — ${primaryExamName}` : ''}`
                    : 'No Exam'
                },
                {
                  label: 'Application Deadline',
                  value: opportunity.timeline?.deadline || opportunity.deadline || 'Rolling'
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
          </div>

          {/* About & Provider */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-violet-600" />
              <h2 className="text-base font-extrabold text-indigo-950">About &amp; Who Provides It</h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {opportunity.providerDetails?.description ||
                `${providerName} administers ${opportunity.title} for eligible ${opportunity.level} applicants in ${opportunity.country}.`}
            </p>
            {opportunity.benefits?.tuitionCovered && (
              <p className="text-xs text-slate-700">
                <strong>Tuition Coverage:</strong> {opportunity.benefits.tuitionCovered}
              </p>
            )}
            {opportunity.benefits?.travelAllowance && (
              <p className="text-xs text-slate-700">
                <strong>Travel Allowance:</strong> {opportunity.benefits.travelAllowance}
              </p>
            )}
            {opportunity.benefits?.otherBenefits && opportunity.benefits.otherBenefits.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {opportunity.benefits.otherBenefits.map((b) => (
                  <span
                    key={b}
                    className="px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-100 text-[11px] font-semibold text-violet-800"
                  >
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Eligibility Criteria */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-extrabold text-indigo-950">Eligibility Criteria</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {[
                { label: 'Nationality', val: opportunity.eligibility?.nationality },
                { label: 'Age Limit', val: opportunity.eligibility?.ageLimit },
                { label: 'Min Academic Score', val: opportunity.eligibility?.minAcademicScore },
                { label: 'Income Limit', val: opportunity.eligibility?.incomeLimit },
                {
                  label: 'Fields of Study',
                  val: opportunity.eligibility?.fieldsOfStudy?.join(', ')
                },
                {
                  label: 'Language Requirement',
                  val: opportunity.eligibility?.languageRequirements
                }
              ].map((row) => (
                <div key={row.label} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    {row.label}
                  </span>
                  <span className="font-semibold text-indigo-950 mt-0.5 block">
                    {row.val || 'Check official portal'}
                  </span>
                </div>
              ))}
            </div>

            {opportunity.eligibilityCriteria && opportunity.eligibilityCriteria.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {opportunity.eligibilityCriteria.map((c, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full bg-violet-50 border border-violet-100 text-[11px] font-semibold text-violet-800"
                  >
                    {c.label || `${c.field} ${c.operator} ${String(c.value)}`}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Exam & Selection Process */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-extrabold text-indigo-950">
              Exam &amp; Selection Process
            </h2>

            {examRequired && opportunity.examDetails && (
              <div className="p-3.5 rounded-2xl bg-violet-50 border border-violet-100 text-xs space-y-1">
                <div className="font-bold text-violet-900">
                  Required Exam: {opportunity.examDetails.examName || primaryExamName}
                </div>
                {opportunity.examDetails.pattern && (
                  <p className="text-slate-600">Pattern: {opportunity.examDetails.pattern}</p>
                )}
                {opportunity.examDetails.syllabusSummary && (
                  <p className="text-slate-600">Syllabus: {opportunity.examDetails.syllabusSummary}</p>
                )}
              </div>
            )}

            <div className="space-y-3">
              {selectionSteps.map((step) => (
                <div key={step.stepNumber} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-violet-700 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {step.stepNumber}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-indigo-950">{step.title}</div>
                    {step.description && (
                      <p className="text-[11px] text-slate-500 mt-0.5">{step.description}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Required Documents Checklist */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-extrabold text-indigo-950">
              Required Documents Checklist
            </h2>
            {docsChecklist.length === 0 ? (
              <p className="text-xs text-slate-500">
                Refer to the official portal for the complete document checklist.
              </p>
            ) : (
              <div className="space-y-2.5">
                {docsChecklist.map((doc) => {
                  const done = Boolean(checkedDocs[doc.name]);
                  return (
                    <button
                      key={doc.name}
                      type="button"
                      onClick={() =>
                        setCheckedDocs((prev) => ({ ...prev, [doc.name]: !prev[doc.name] }))
                      }
                      className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        done
                          ? 'bg-emerald-50/50 border-emerald-200'
                          : 'bg-slate-50 border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 text-xs">
                        {done ? (
                          <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <span className={done ? 'line-through text-slate-500' : 'font-semibold text-indigo-950'}>
                          {doc.name}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                        {doc.mandatory ? 'Mandatory' : 'Optional'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Important Dates Timeline */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-violet-600" />
              <h2 className="text-base font-extrabold text-indigo-950">Important Dates Timeline</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {[
                { label: 'Applications Open', value: opportunity.timeline?.openDate || 'Check portal' },
                {
                  label: 'Application Deadline',
                  value: opportunity.timeline?.deadline || opportunity.deadline || 'Rolling'
                },
                {
                  label: 'Exam / Screening Date',
                  value: opportunity.timeline?.examDate || opportunity.examDetails?.examDate || 'N/A'
                },
                { label: 'Result Announcement', value: opportunity.timeline?.resultDate || 'Check portal' }
              ].map((t) => (
                <div key={t.label} className="p-3.5 rounded-2xl bg-violet-50/50 border border-violet-100">
                  <span className="text-[10px] font-bold uppercase text-violet-700 block">
                    {t.label}
                  </span>
                  <span className="font-bold text-indigo-950 mt-1 block">{t.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Official Source & Last Verified Footer */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div>
                  <strong>Source:</strong> {opportunity.sourcePortalName || opportunity.source} •{' '}
                  <strong>Last Verified:</strong>{' '}
                  {opportunity.lastVerifiedAt
                    ? new Date(opportunity.lastVerifiedAt).toLocaleDateString()
                    : 'Verified'}
                </div>
                {isLiveSnapshot && (
                  <p className="text-[11px] text-slate-500">
                    Saved on{' '}
                    {new Date(
                      ((opportunity as unknown as Record<string, unknown>).savedAt as string) ||
                        opportunity.lastVerifiedAt ||
                        Date.now()
                    ).toLocaleDateString()}{' '}
                    — verify latest deadline on official portal.
                    {lastCheckedAt && (
                      <span> (Last checked {new Date(lastCheckedAt).toLocaleDateString()})</span>
                    )}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {isLiveSnapshot && (
                <button
                  type="button"
                  onClick={handleRefreshLive}
                  disabled={refreshingLive}
                  className="px-3 py-1.5 rounded-lg bg-white border border-violet-200 hover:bg-violet-50 text-violet-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingLive ? 'animate-spin' : ''}`} />
                  <span>{refreshingLive ? 'Refreshing...' : 'Refresh Details'}</span>
                </button>
              )}
              {officialUrl && (
                <a
                  href={officialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-violet-700 hover:underline inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Official Portal</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Right-Side Action Card (Desktop) */}
        <aside className="lg:col-span-1 lg:sticky lg:top-20 space-y-4">
          <div className="bg-white rounded-3xl border border-violet-200 p-6 shadow-sm space-y-4">
            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                Take Action
              </span>
              <h3 className="text-lg font-extrabold text-indigo-950">Ready to Apply?</h3>
              <p className="text-xs text-slate-500">
                Verify your eligibility with AI, shortlist this award, or proceed to the official portal.
              </p>
            </div>

            <div className="space-y-2.5">
              {officialUrl && (
                <a
                  href={officialUrl}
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
                disabled={savingTracker || savedToTracker}
                onClick={handleSaveToTracker}
                className="w-full px-4 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-indigo-950 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 transition-colors"
              >
                {savedToTracker ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Shortlisted to Kanban Board</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-4 h-4 text-violet-600" />
                    <span>{savingTracker ? 'Saving...' : 'Shortlist to Kanban Board'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onAskAiCounselor(opportunity)}
                className="w-full px-4 py-3 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Bot className="w-4 h-4" />
                <span>Check My Eligibility (AI Counselor)</span>
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Deadline</span>
                <span className="font-bold text-indigo-950">
                  {opportunity.timeline?.deadline || opportunity.deadline || 'Rolling'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Degree Level</span>
                <span className="font-bold text-indigo-950">
                  {opportunity.eligibility?.degreeLevels?.join(', ') || opportunity.level}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Code</span>
                <span className="font-semibold text-slate-600">{opportunity.code}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
