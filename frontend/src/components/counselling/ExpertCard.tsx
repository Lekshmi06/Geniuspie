import React from 'react';
import { Heart, Star, ThumbsUp } from 'lucide-react';
import type { ExpertCounselor } from '../../data/mockCounselling';

interface ExpertCardProps {
  expert: ExpertCounselor;
  onSelectSlot: (expert: ExpertCounselor) => void;
  isSaved?: boolean;
  onToggleSave?: (expertId: string) => void;
}

function getInitials(name: string): string {
  return name
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export const ExpertCard: React.FC<ExpertCardProps> = ({
  expert,
  onSelectSlot,
  isSaved = false,
  onToggleSave
}) => {
  const initials = getInitials(expert.name);
  const visibleTags = expert.specializationTags.slice(0, 5);

  return (
    <div className="bg-white rounded-2xl border border-violet-200/90 hover:border-violet-400 p-4 sm:p-5 shadow-xs flex flex-col justify-between gap-4 transition-colors relative">
      {/* Top Section: Avatar + Info + Heart */}
      <div className="flex items-start gap-3.5 sm:gap-4">
        <div
          className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-violet-200/70 flex items-center justify-center font-extrabold text-lg sm:text-xl shrink-0 ${
            expert.avatarBg || 'bg-violet-100 text-violet-800'
          }`}
          aria-hidden="true"
        >
          {initials}
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug truncate">
                {expert.name}
              </h3>
              <p className="text-xs font-medium text-slate-600 truncate">{expert.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {expert.experienceYears}+ yrs exp. &bull; {expert.credential}
              </p>
            </div>
            {onToggleSave && (
              <button
                type="button"
                onClick={() => onToggleSave(expert.id)}
                aria-label={isSaved ? `Remove ${expert.name} from saved` : `Save ${expert.name} for later`}
                aria-pressed={isSaved}
                className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                  isSaved
                    ? 'bg-violet-50 border-violet-300 text-violet-700'
                    : 'bg-white border-slate-200 text-slate-400 hover:text-violet-700 hover:border-violet-200 hover:bg-violet-50/50'
                }`}
              >
                <Heart className={`w-4 h-4 ${isSaved ? 'fill-violet-600 text-violet-600' : ''}`} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700"
              >
                {tag}
              </span>
            ))}
          </div>

          <p className="text-[11px] text-slate-500 pt-0.5">
            Speaks:{' '}
            <span className="font-medium text-slate-700">{expert.languages.join(', ')}</span>
          </p>
        </div>
      </div>

      {/* Social Proof Strip */}
      <div className="rounded-lg bg-emerald-50/90 border border-emerald-200/80 px-3 py-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs font-semibold text-emerald-800 text-center">
        <span className="inline-flex items-center gap-1 font-extrabold text-slate-900">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
          <span>{expert.starRating.toFixed(1)}</span>
        </span>
        <span className="text-emerald-400">&bull;</span>
        <span className="inline-flex items-center gap-1">
          <ThumbsUp className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>{expert.ratingPercent}% Positive Reviews</span>
        </span>
        <span className="text-emerald-400">&bull;</span>
        <span>{expert.consultCount.toLocaleString()}+ Consultations</span>
      </div>

      {/* Pricing & CTA Footer */}
      <div className="flex items-end justify-between gap-3 pt-1">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="line-through text-slate-400 font-medium">
              ₹{expert.mrp.toLocaleString()}
            </span>
            <span className="text-rose-600 font-bold">{expert.discountPercent}% Off</span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-none">
            ₹{expert.price.toLocaleString()}
          </div>
        </div>

        <div className="text-right space-y-1 shrink-0">
          <button
            type="button"
            onClick={() => onSelectSlot(expert)}
            className="px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-colors"
          >
            Select Slot
          </button>
          <p className="text-[11px] text-slate-500 font-medium">{expert.nextAvailable}</p>
        </div>
      </div>
    </div>
  );
};
