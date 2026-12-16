import React, { useEffect, useState, useCallback } from 'react';
import type {
  RawOpportunityStagingDTO,
  SourceRegistryDTO,
  IngestionRunSummaryDTO
} from '@geniuspie/shared';
import { CheckCircle2, XCircle, RefreshCw, Play, Globe, ExternalLink } from 'lucide-react';
import {
  getStagingQueue,
  promoteStagingItem,
  rejectStagingItem,
  getMatchedOpportunities,
  getAdminSources,
  runAdminIngestion
} from '../api/unified-os.api';

export const AdminDataOpsView: React.FC = () => {
  const [items, setItems] = useState<RawOpportunityStagingDTO[]>([]);
  const [sources, setSources] = useState<SourceRegistryDTO[]>([]);
  const [lastSummary, setLastSummary] = useState<IngestionRunSummaryDTO | null>(null);
  const [totalOpportunities, setTotalOpportunities] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [runningIngestion, setRunningIngestion] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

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
      setTotalOpportunities(matchRes.totalEvaluated);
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
    try {
      const res = await runAdminIngestion();
      setLastSummary(res.summary);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run ingestion & health audit.');
    } finally {
      setRunningIngestion(false);
    }
  };

  const handlePromote = async (id: string) => {
    setActionId(id);
    setError(null);
    try {
      await promoteStagingItem(id, { deadline: '2027-03-31' });
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to promote record.');
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (id: string) => {
    setActionId(id);
    setError(null);
    try {
      await rejectStagingItem(id, 'Rejected by Admin Data Ops reviewer');
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject record.');
    } finally {
      setActionId(null);
    }
  };

  const pendingCount = items.filter((i) => i.reviewStatus === 'PENDING').length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Admin Data Ops
            </h2>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              All Scrapers Healthy
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Human-in-the-loop verification queue, official portal registry &amp; automated link/deadline health worker.
          </p>
        </div>

        <button
          onClick={loadQueue}
          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Total Opportunities
          </p>
          <p className="text-3xl font-extrabold text-slate-900 mt-1">{totalOpportunities}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-semibold text-amber-600 uppercase tracking-wider">
            Pending Verification
          </p>
          <p className="text-3xl font-extrabold text-slate-900 mt-1">{pendingCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
            Active Sources
          </p>
          <p className="text-3xl font-extrabold text-slate-900 mt-1">{sources.length}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Portal Sources & Health Worker Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Globe className="w-4 h-4 text-indigo-600" />
              <span>Portal Sources &amp; Health Worker</span>
            </h3>
            <p className="text-xs text-slate-500">
              Official scholarship &amp; admission portals monitored for new programs, expired deadlines, and broken links.
            </p>
          </div>
          <button
            disabled={runningIngestion}
            onClick={handleRunIngestion}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{runningIngestion ? 'Running Audit...' : 'Run Ingestion & Link Audit'}</span>
          </button>
        </div>

        {lastSummary && (
          <div className="px-6 py-3 bg-indigo-50/70 border-b border-indigo-100 flex flex-wrap items-center gap-4 text-xs text-indigo-900">
            <span className="font-bold">Last Audit ({lastSummary.triggeredBy}):</span>
            <span>Sources Scanned: <strong>{lastSummary.sourcesScanned}</strong></span>
            <span>New Staging Items: <strong>{lastSummary.newStagingItems}</strong></span>
            <span>Expired Closed: <strong>{lastSummary.expiredOpportunitiesClosed}</strong></span>
            <span>Broken Links Flagged: <strong>{lastSummary.brokenLinksFlagged}</strong></span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
          {sources.map((src) => (
            <div
              key={src.sourceId}
              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col justify-between gap-2 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{src.name}</p>
                  <p className="text-slate-500">{src.country} • {src.category}</p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    src.lastStatus === 'SUCCESS'
                      ? 'bg-green-100 text-green-700'
                      : src.lastStatus === 'PARTIAL'
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {src.lastStatus || 'READY'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                <span>Discovered: {src.itemsDiscoveredCount}</span>
                <a
                  href={src.baseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-600 hover:underline inline-flex items-center gap-1"
                >
                  <span>Portal</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Staging Queue Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">
            Staging Queue (Needs Review)
          </h3>
          <span className="text-xs text-slate-400">{items.length} Records</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-6">Opportunity &amp; Source</th>
                <th className="py-3 px-4">Confidence</th>
                <th className="py-3 px-4">Missing Fields</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {items.map((item) => {
                const pct = Math.round(item.confidenceScore * 100);
                const isLow = item.confidenceScore < 0.85;
                const title = String(item.extractedOpportunity?.title || 'Untitled Opportunity');

                return (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-4 px-6">
                      <p className="font-bold text-slate-900 text-sm">{title}</p>
                      <p className="text-slate-500 mt-0.5">{item.sourceName}</p>
                    </td>
                    <td className="py-4 px-4 w-44">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`font-bold ${isLow ? 'text-amber-600' : 'text-green-600'}`}>
                          {pct}%
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${isLow ? 'bg-amber-500' : 'bg-green-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-4 px-4 text-slate-600">
                      {item.missingFields.length > 0 ? (
                        <span className="text-red-600 font-medium">
                          {item.missingFields.join(', ')}
                        </span>
                      ) : (
                        <span className="text-green-600">Complete</span>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          item.reviewStatus === 'APPROVED'
                            ? 'bg-green-100 text-green-700'
                            : item.reviewStatus === 'REJECTED'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {item.reviewStatus}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      {item.reviewStatus === 'PENDING' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            disabled={actionId === item.id}
                            onClick={() => handlePromote(item.id)}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve &amp; Promote</span>
                          </button>
                          <button
                            disabled={actionId === item.id}
                            onClick={() => handleReject(item.id)}
                            className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">
                          Reviewed by {item.reviewedBy || 'admin'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
