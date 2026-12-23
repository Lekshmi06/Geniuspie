import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  IngestionRunSummaryDTO,
  RawOpportunityStagingDTO,
  SourceRegistryDTO
} from '@geniuspie/shared';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  Globe,
  Link2,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  XCircle
} from 'lucide-react';
import {
  bulkApproveStagingItems,
  getAdminSources,
  getMatchedOpportunities,
  getStagingQueue,
  promoteStagingItem,
  rejectStagingItem,
  runAdminIngestion,
  sweepExpiredAdmin,
  verifyActiveLinksAdmin
} from '../api/unified-os.api';

type StagingFilterTab = 'ALL_PENDING' | 'SCHOLARSHIPS' | 'ADMISSIONS' | 'NEEDS_REVIEW';

export const AdminIngestionView: React.FC = () => {
  const [items, setItems] = useState<RawOpportunityStagingDTO[]>([]);
  const [sources, setSources] = useState<SourceRegistryDTO[]>([]);
  const [lastSummary, setLastSummary] = useState<IngestionRunSummaryDTO | null>(null);
  const [totalActiveOpportunities, setTotalActiveOpportunities] = useState<number>(0);

  const [activeTab, setActiveTab] = useState<StagingFilterTab>('ALL_PENDING');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [runningIngestion, setRunningIngestion] = useState<boolean>(false);
  const [sweepingExpired, setSweepingExpired] = useState<boolean>(false);
  const [verifyingLinks, setVerifyingLinks] = useState<boolean>(false);
  const [bulkApproving, setBulkApproving] = useState<boolean>(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [queueRes, matchRes, sourcesRes] = await Promise.all([
        getStagingQueue(),
        getMatchedOpportunities().catch(() => ({ totalEvaluated: 0 })),
        getAdminSources().catch(() => ({ sources: [], recentJobs: [] }))
      ]);
      setItems(queueRes.items);
      setTotalActiveOpportunities(matchRes.totalEvaluated);
      setSources(sourcesRes.sources);
      if (sourcesRes.recentJobs.length > 0 && !lastSummary) {
        setLastSummary(sourcesRes.recentJobs[0] ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load staging queue.');
    } finally {
      setLoading(false);
    }
  }, [lastSummary]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleRunIngestion = async () => {
    setRunningIngestion(true);
    setError(null);
    setBannerMsg(null);
    try {
      const res = await runAdminIngestion();
      setLastSummary(res.summary);
      setBannerMsg(
        `Live Ingestion finished: ${res.summary.sourcesScanned} sources scanned, ${res.summary.newStagingItems} new items staged.`
      );
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run live ingestion.');
    } finally {
      setRunningIngestion(false);
    }
  };

  const handleSweepExpired = async () => {
    setSweepingExpired(true);
    setError(null);
    setBannerMsg(null);
    try {
      const res = await sweepExpiredAdmin();
      setBannerMsg(
        `Expired sweep complete: ${res.opportunitiesExpired} opportunities and ${res.programsExpired} programs marked EXPIRED.`
      );
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sweep expired listings.');
    } finally {
      setSweepingExpired(false);
    }
  };

  const handleVerifyLinks = async () => {
    setVerifyingLinks(true);
    setError(null);
    setBannerMsg(null);
    try {
      const res = await verifyActiveLinksAdmin();
      setBannerMsg(
        `Link health check complete: ${res.checkedCount} links checked, ${res.brokenCount} broken/unreachable flagged.`
      );
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify active links.');
    } finally {
      setVerifyingLinks(false);
    }
  };

  const handleApproveSingle = async (id: string) => {
    setActionId(id);
    setError(null);
    setBannerMsg(null);
    try {
      await promoteStagingItem(id, {});
      setSelectedIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setBannerMsg('Staging record approved and promoted to production.');
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to approve staging item.');
    } finally {
      setActionId(null);
    }
  };

  const handleRejectSingle = async (id: string) => {
    setActionId(id);
    setError(null);
    setBannerMsg(null);
    try {
      await rejectStagingItem(id, 'Rejected by Admin reviewer');
      setSelectedIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setBannerMsg('Staging record rejected.');
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject staging item.');
    } finally {
      setActionId(null);
    }
  };

  const pendingItems = useMemo(
    () => items.filter((i) => i.reviewStatus === 'PENDING'),
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const ext = item.extractedOpportunity as unknown as Record<string, unknown>;
      const isAdmission = ext?.type === 'ADMISSION' || Boolean(ext?.programCode);
      const needsReview =
        item.confidenceScore < 0.85 || (item.missingFields && item.missingFields.length > 0);

      if (activeTab === 'ALL_PENDING') return item.reviewStatus === 'PENDING';
      if (activeTab === 'SCHOLARSHIPS') return item.reviewStatus === 'PENDING' && !isAdmission;
      if (activeTab === 'ADMISSIONS') return item.reviewStatus === 'PENDING' && isAdmission;
      if (activeTab === 'NEEDS_REVIEW') return item.reviewStatus === 'PENDING' && needsReview;
      return true;
    });
  }, [items, activeTab]);

  const selectedVisibleIds = useMemo(
    () => filteredItems.map((i) => i.id).filter((id) => selectedIds[id]),
    [filteredItems, selectedIds]
  );

  const handleBulkApprove = async () => {
    if (selectedVisibleIds.length === 0) return;
    setBulkApproving(true);
    setError(null);
    setBannerMsg(null);
    try {
      const res = await bulkApproveStagingItems(selectedVisibleIds);
      setSelectedIds({});
      const errNote =
        res.failedCount > 0
          ? ` (${res.failedCount} skipped/failed: ${res.errors.map((e) => e.message).slice(0, 2).join('; ')})`
          : '';
      setBannerMsg(`Bulk approved ${res.approvedCount} record(s) to production.${errNote}`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk approve failed.');
    } finally {
      setBulkApproving(false);
    }
  };

  const toggleSelectAllVisible = () => {
    if (selectedVisibleIds.length === filteredItems.length && filteredItems.length > 0) {
      setSelectedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const item of filteredItems) next[item.id] = true;
      setSelectedIds(next);
    }
  };

  const needsReviewCount = pendingItems.filter(
    (i) => i.confidenceScore < 0.85 || (i.missingFields?.length ?? 0) > 0
  ).length;
  const admissionsPendingCount = pendingItems.filter((i) => {
    const ext = i.extractedOpportunity as unknown as Record<string, unknown>;
    return ext?.type === 'ADMISSION' || Boolean(ext?.programCode);
  }).length;
  const scholarshipsPendingCount = pendingItems.length - admissionsPendingCount;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header + Sync Controls Bar */}
      <div className="bg-white rounded-3xl border border-violet-200/80 p-6 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-2xl font-extrabold text-indigo-950 tracking-tight">
                Live Ingestion &amp; Staging Review
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-xs font-bold">
                ADMIN OPS
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Trigger multi-source ingestion, inspect confidence scores, verify links, and bulk-promote records to production.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunIngestion}
              disabled={runningIngestion}
              className="px-4 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningIngestion ? 'Running Live Ingestion...' : 'Run Live Ingestion'}</span>
            </button>

            <button
              type="button"
              onClick={handleSweepExpired}
              disabled={sweepingExpired}
              className="px-3.5 py-2.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{sweepingExpired ? 'Sweeping...' : 'Sweep Expired'}</span>
            </button>

            <button
              type="button"
              onClick={handleVerifyLinks}
              disabled={verifyingLinks}
              className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-indigo-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Link2 className="w-3.5 h-3.5 text-violet-700" />
              <span>{verifyingLinks ? 'Checking Links...' : 'Verify Active Links'}</span>
            </button>

            <button
              type="button"
              onClick={loadQueue}
              className="p-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Refresh queue"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div className="rounded-2xl bg-violet-50/70 border border-violet-100 p-4">
            <span className="text-[11px] font-bold uppercase text-violet-700 block">
              Pending Staging Queue
            </span>
            <span className="text-2xl font-extrabold text-indigo-950 mt-1 block">
              {pendingItems.length}
            </span>
          </div>
          <div className="rounded-2xl bg-amber-50/70 border border-amber-100 p-4">
            <span className="text-[11px] font-bold uppercase text-amber-700 block">
              Needs Review
            </span>
            <span className="text-2xl font-extrabold text-amber-900 mt-1 block">
              {needsReviewCount}
            </span>
          </div>
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-100 p-4">
            <span className="text-[11px] font-bold uppercase text-emerald-700 block">
              Active Production Catalog
            </span>
            <span className="text-2xl font-extrabold text-emerald-900 mt-1 block">
              {totalActiveOpportunities}
            </span>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4">
            <span className="text-[11px] font-bold uppercase text-slate-500 block">
              Registered Portals
            </span>
            <span className="text-2xl font-extrabold text-indigo-950 mt-1 block">
              {sources.length}
            </span>
          </div>
        </div>

        {/* Last Ingestion Run Status */}
        {lastSummary && (
          <div className="rounded-2xl bg-violet-50/60 border border-violet-100 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-indigo-950 font-semibold">
              <Sparkles className="w-4 h-4 text-violet-700" />
              <span>
                Last Sync ({lastSummary.triggeredBy}): {lastSummary.sourcesScanned} sources scanned,{' '}
                {lastSummary.newStagingItems} staged, {lastSummary.expiredOpportunitiesClosed} expired closed,{' '}
                {lastSummary.brokenLinksFlagged} broken links
              </span>
            </div>
            {lastSummary.errors && lastSummary.errors.length > 0 && (
              <span className="text-rose-700 font-semibold">
                Errors: {lastSummary.errors.slice(0, 2).join(' | ')}
              </span>
            )}
          </div>
        )}
      </div>

      {bannerMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Registered Sources Strip */}
      {sources.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Globe className="w-3.5 h-3.5 text-violet-700" />
            <span>Official Source Registry ({sources.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {sources.map((src) => (
              <a
                key={src.sourceId}
                href={src.baseUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-violet-50/60 border border-violet-100 hover:border-violet-300 text-xs font-semibold text-indigo-950 inline-flex items-center gap-1.5"
              >
                <span>{src.name}</span>
                <span className="text-[10px] text-slate-500">({src.country})</span>
                <ExternalLink className="w-3 h-3 text-violet-700" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Filter Tabs & Bulk Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'ALL_PENDING' as const, label: `All Pending (${pendingItems.length})` },
            { id: 'SCHOLARSHIPS' as const, label: `Scholarships (${scholarshipsPendingCount})` },
            { id: 'ADMISSIONS' as const, label: `Admissions (${admissionsPendingCount})` },
            { id: 'NEEDS_REVIEW' as const, label: `Needs Review (${needsReviewCount})` }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-violet-700 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-violet-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSelectAllVisible}
            disabled={filteredItems.length === 0}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {selectedVisibleIds.length === filteredItems.length && filteredItems.length > 0 ? (
              <CheckSquare className="w-3.5 h-3.5 text-violet-700" />
            ) : (
              <Square className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>
              {selectedVisibleIds.length === filteredItems.length && filteredItems.length > 0
                ? 'Deselect All'
                : 'Select All'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleBulkApprove}
            disabled={selectedVisibleIds.length === 0 || bulkApproving}
            className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {bulkApproving
                ? 'Bulk Approving...'
                : `Bulk Approve Selected (${selectedVisibleIds.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Staging Queue Cards */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          Loading pending staging items...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          No pending staging records match the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const ext = item.extractedOpportunity as unknown as Record<string, unknown>;
            const title = String(ext?.title || ext?.programName || 'Untitled Opportunity');
            const provider = String(ext?.provider || ext?.universityName || 'Unknown Provider');
            const country = String(ext?.country || 'Global');
            const deadline = String(
              (ext?.timeline as Record<string, unknown> | undefined)?.deadline ||
                ext?.deadline ||
                'Not specified'
            );
            const officialUrl = String(
              ext?.officialUrl || ext?.applicationUrl || item.sourceUrl || ''
            );
            const isAdmission = ext?.type === 'ADMISSION' || Boolean(ext?.programCode);
            const isSelected = Boolean(selectedIds[item.id]);

            const hasVacancies = ext?.vacancies !== undefined && ext?.vacancies !== null;
            const hasExamInfo = typeof ext?.examRequired === 'boolean';
            const hasDocs =
              (Array.isArray(ext?.requiredDocuments) && ext.requiredDocuments.length > 0) ||
              (Array.isArray(ext?.documentRequirements) && ext.documentRequirements.length > 0);

            return (
              <div
                key={item.id}
                className={`bg-white rounded-2xl border p-4 sm:p-5 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isSelected ? 'border-violet-400 bg-violet-50/30' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className="mt-1 text-slate-500 hover:text-violet-700 cursor-pointer shrink-0"
                    aria-label={`Select ${title}`}
                  >
                    {isSelected ? (
                      <CheckSquare className="w-5 h-5 text-violet-700" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-300" />
                    )}
                  </button>

                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-100 text-violet-800">
                        {isAdmission ? 'ADMISSION' : 'SCHOLARSHIP'}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.confidenceScore >= 0.85
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        Confidence: {Math.round(item.confidenceScore * 100)}%
                      </span>
                      {item.missingFields && item.missingFields.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          Missing: {item.missingFields.join(', ')}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-extrabold text-indigo-950 leading-snug">
                      {title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      <strong className="text-slate-700">{provider}</strong> • {country} •
                      Deadline: <strong className="text-slate-700">{deadline}</strong> • Source:{' '}
                      {item.sourceName}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                      {officialUrl && (
                        <a
                          href={officialUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-violet-700 font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span className="truncate max-w-xs">{officialUrl}</span>
                        </a>
                      )}
                      <span className="text-slate-300">|</span>
                      <span className={hasVacancies ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                        {hasVacancies ? '✓ Vacancies' : '○ Vacancies'}
                      </span>
                      <span className={hasExamInfo ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                        {hasExamInfo ? '✓ Exam Flag' : '○ Exam Flag'}
                      </span>
                      <span className={hasDocs ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                        {hasDocs ? '✓ Documents' : '○ Documents'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 pl-8 lg:pl-0">
                  <button
                    type="button"
                    disabled={actionId === item.id}
                    onClick={() => handleApproveSingle(item.id)}
                    className="px-3.5 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{actionId === item.id ? 'Working...' : 'Approve'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionId === item.id}
                    onClick={() => handleRejectSingle(item.id)}
                    className="px-3.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
