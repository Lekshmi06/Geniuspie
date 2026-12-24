import React, { useEffect, useState, useCallback } from 'react';
import type {
  ApplicationTrackerDTO,
  OpportunityDTO,
  TrackerStatus,
  UniversityProgramDTO
} from '@geniuspie/shared';
import { AlertTriangle, RefreshCw, ArrowRight, Plane } from 'lucide-react';
import {
  getTrackerItems,
  updateTrackerStatus,
  createConciergeCase,
  ApiClientError
} from '../api/unified-os.api';
import { NavItemKey } from '../types/navigation';

interface TrackerViewProps {
  onNavigate?: (view: NavItemKey) => void;
  initialFilter?: 'ALL' | 'SCHOLARSHIP' | 'ADMISSION';
  compact?: boolean;
  onOpenFullTracker?: () => void;
  onSelectScholarshipCode?: (code: string, snapshot?: OpportunityDTO | null) => void;
  onSelectProgramCode?: (code: string, snapshot?: UniversityProgramDTO | null) => void;
}

const COLUMNS: Array<{
  id: string;
  title: string;
  statuses: TrackerStatus[];
  containerClass: string;
  cardAccent: string;
}> = [
  {
    id: 'saved',
    title: 'Saved',
    statuses: ['SAVED'],
    containerClass: 'bg-slate-100/50 border border-slate-200/80',
    cardAccent: ''
  },
  {
    id: 'submitted',
    title: 'Drafting / Submitted',
    statuses: ['DRAFTING', 'SUBMITTED'],
    containerClass: 'bg-slate-100/50 border border-slate-200/80',
    cardAccent: 'border-l-4 border-l-indigo-500'
  },
  {
    id: 'interview',
    title: 'Interview',
    statuses: ['INTERVIEW'],
    containerClass: 'bg-slate-100/50 border border-slate-200/80',
    cardAccent: 'border-l-4 border-l-yellow-400'
  },
  {
    id: 'offers',
    title: 'Offers',
    statuses: ['OFFERED'],
    containerClass: 'bg-green-50/50 border border-green-200/60',
    cardAccent: 'border-l-4 border-l-green-500'
  }
];

const NEXT_STATUS_OPTIONS: Array<{ value: TrackerStatus; label: string }> = [
  { value: 'SAVED', label: 'Saved' },
  { value: 'DRAFTING', label: 'Drafting' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'INTERVIEW', label: 'Interview' },
  { value: 'OFFERED', label: 'Offered' }
];

export const TrackerView: React.FC<TrackerViewProps> = ({
  onNavigate,
  initialFilter = 'ALL',
  compact = false,
  onOpenFullTracker,
  onSelectScholarshipCode,
  onSelectProgramCode
}) => {
  const [items, setItems] = useState<ApplicationTrackerDTO[]>([]);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'SCHOLARSHIP' | 'ADMISSION'>(initialFilter);
  const [loading, setLoading] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    setTypeFilter(initialFilter);
  }, [initialFilter]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getTrackerItems();
      setItems(res.items);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to load tracker.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleStatusChange = async (trackerId: string, newStatus: TrackerStatus) => {
    setUpdatingId(trackerId);
    setBannerError(null);
    try {
      await updateTrackerStatus(trackerId, newStatus);
      await loadItems();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'MISSING_MANDATORY_DOCUMENTS') {
        setBannerError(err.message);
      } else {
        setBannerError(err instanceof Error ? err.message : 'Failed to update status.');
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const visibleItems = items.filter((item) => {
    if (typeFilter === 'ALL') return true;
    return item.itemType === typeFilter;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className={`${compact ? 'text-xl' : 'text-2xl'} font-extrabold text-slate-900 tracking-tight`}>
            {compact ? 'Application Kanban Board' : 'Application Tracker'}
          </h2>
          <p className="text-sm text-slate-500">
            {compact
              ? 'Move saved cards across stages or open the detailed tracker for document checklists.'
              : 'Detailed scholarship & university application pipeline with document checklists and stage history.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadItems}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {compact && onOpenFullTracker ? (
            <button
              onClick={onOpenFullTracker}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Open Full Application Tracker</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={() =>
                onNavigate?.(typeFilter === 'ADMISSION' ? 'admissions' : 'career-scholarships')
              }
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{typeFilter === 'ADMISSION' ? 'Browse Admissions' : 'Browse Scholarships'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {!compact && (
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'ALL', label: `All Applications (${items.length})` },
              {
                id: 'SCHOLARSHIP',
                label: `Scholarships (${items.filter((i) => i.itemType !== 'ADMISSION').length})`
              },
              {
                id: 'ADMISSION',
                label: `Admissions (${items.filter((i) => i.itemType === 'ADMISSION').length})`
              }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTypeFilter(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                typeFilter === tab.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {bannerError && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start space-x-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-red-900">
                Submission Blocked — Missing Mandatory Documents
              </p>
              <p className="text-xs text-red-700 mt-0.5">{bannerError}</p>
            </div>
          </div>
          <button
            onClick={() => onNavigate?.('profile')}
            className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Upload Documents
          </button>
        </div>
      )}

      {/* Horizontal 4-Column Kanban */}
      <div className="flex gap-5 overflow-x-auto pb-4">
        {COLUMNS.map((col) => {
          const colItems = visibleItems.filter((item) => col.statuses.includes(item.status));
          return (
            <div
              key={col.id}
              className={`w-80 shrink-0 rounded-2xl p-4 ${
                compact ? 'min-h-[320px]' : 'min-h-[500px]'
              } space-y-3 ${col.containerClass}`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/70">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {col.title}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-600">
                  {colItems.length}
                </span>
              </div>

              {colItems.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">No applications here</p>
              ) : (
                <div className="space-y-3">
                  {colItems.map((item) => (
                    <div
                      key={item.id}
                      className={`bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3 ${col.cardAccent}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            item.itemType === 'ADMISSION'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-purple-50 text-purple-700 border border-purple-200'
                          }`}
                        >
                          {item.itemType === 'ADMISSION' ? 'Admission' : 'Scholarship'}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                          {item.status}
                        </span>
                      </div>
                      {item.itemType === 'SCHOLARSHIP' && item.opportunityId && onSelectScholarshipCode ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectScholarshipCode(
                              item.opportunityId!,
                              (item.opportunitySnapshot as unknown as OpportunityDTO) ?? null
                            )
                          }
                          className="text-left text-sm font-bold text-indigo-950 hover:text-violet-700 hover:underline break-words cursor-pointer"
                        >
                          {String(
                            (item.opportunitySnapshot as Record<string, unknown> | undefined)
                              ?.title || item.opportunityId
                          )}
                        </button>
                      ) : item.itemType === 'ADMISSION' && item.programId && onSelectProgramCode ? (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectProgramCode(
                              item.programId!,
                              (item.programSnapshot as unknown as UniversityProgramDTO) ?? null
                            )
                          }
                          className="text-left text-sm font-bold text-indigo-950 hover:text-violet-700 hover:underline break-words cursor-pointer"
                        >
                          {String(
                            (item.programSnapshot as Record<string, unknown> | undefined)
                              ?.programName ||
                              (item.programSnapshot as Record<string, unknown> | undefined)
                                ?.universityName ||
                              item.programId
                          )}
                        </button>
                      ) : (
                        <p className="text-sm font-bold text-slate-900 break-all">
                          {item.programId || item.opportunityId}
                        </p>
                      )}
                      <div>
                        <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                          Move Stage
                        </label>
                        <select
                          value={item.status}
                          disabled={updatingId === item.id}
                          onChange={(e) =>
                            handleStatusChange(item.id, e.target.value as TrackerStatus)
                          }
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          {NEXT_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      {item.status === 'OFFERED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await createConciergeCase({
                                trackerItemId: item.id,
                                institutionName:
                                  item.itemType === 'ADMISSION'
                                    ? 'Admitting University'
                                    : 'Scholarship Sponsor',
                                programTitle: item.programId || item.opportunityId || 'Accepted Offer',
                                country: 'Germany'
                              });
                            } catch (err) {
                              if (!(err instanceof ApiClientError && err.code === 'DUPLICATE_TRACKER_CASE')) {
                                setBannerError(err instanceof Error ? err.message : 'Could not open concierge.');
                                return;
                              }
                            }
                            onNavigate?.('concierge');
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Plane className="w-3.5 h-3.5" />
                          <span>Start Post-Selection Concierge</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
