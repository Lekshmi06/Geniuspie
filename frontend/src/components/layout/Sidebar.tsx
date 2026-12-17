import React from 'react';
import { X, PieChart } from 'lucide-react';
import { NAVIGATION_ITEMS } from '../../config/navigation';
import { NavItemKey, NavCategoryKey } from '../../types/navigation';

interface SidebarProps {
  activeView: NavItemKey;
  onSelectView: (view: NavItemKey) => void;
  isOpen: boolean;
  onClose: () => void;
  eligibleCount?: number;
  candidateName?: string;
  candidateSubtitle?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  isOpen,
  onClose,
  eligibleCount,
  candidateName = 'Alex Rivera',
  candidateSubtitle = 'Class 12 • Science'
}) => {
  const categories: Array<{ key: NavCategoryKey; title: string }> = [
    { key: 'my-profile', title: 'My Profile' },
    { key: 'genius-test', title: 'Genius Test' },
    { key: 'discover-apply', title: 'Discover & Apply' },
    { key: 'admissions', title: 'Admissions' },
    { key: 'system', title: 'System' }
  ];

  const initials = candidateName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'GP';

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:static lg:z-auto shrink-0`}
      >
        {/* Brand Header */}
        <div className="h-16 px-6 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm">
              <PieChart className="w-5 h-5" />
            </div>
            <span className="text-xl font-extrabold text-slate-900 tracking-tight">
              GeniusPie
            </span>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 focus:outline-none"
            aria-label="Close navigation sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation list */}
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          {categories.map((category, idx) => {
            const items = NAVIGATION_ITEMS.filter((item) => item.category === category.key);
            if (items.length === 0) return null;

            return (
              <div key={category.key}>
                <div
                  className={`px-4 text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 ${
                    idx === 0 ? 'mt-4' : 'mt-6'
                  }`}
                >
                  {category.title}
                </div>
                <div className="space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeView === item.id;
                    const showEligibleBadge =
                      item.id === 'career-scholarships' && typeof eligibleCount === 'number';

                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          onSelectView(item.id);
                          onClose();
                        }}
                        className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-indigo-50 text-indigo-700 font-medium'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <div className="flex items-center space-x-3 truncate">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-indigo-600' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </div>
                        <div className="flex items-center space-x-1.5 shrink-0 ml-2">
                          {item.hasLiveIndicator && (
                            <span
                              className="w-2 h-2 bg-green-500 rounded-full animate-pulse"
                              title="AI Counselor Live"
                            />
                          )}
                          {showEligibleBadge && (
                            <span className="bg-indigo-100 text-indigo-600 text-xs font-bold px-2 py-0.5 rounded-full">
                              {eligibleCount}
                            </span>
                          )}
                          {!showEligibleBadge && item.badge && (
                            <span className="bg-slate-100 text-slate-600 text-[11px] font-semibold px-2 py-0.5 rounded-full">
                              {item.badge}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom User Profile Card */}
        <button
          onClick={() => {
            onSelectView('profile');
            onClose();
          }}
          className="p-4 border-t border-slate-100 bg-slate-50/50 hover:bg-slate-100/70 transition-colors flex items-center space-x-3 text-left cursor-pointer shrink-0"
        >
          <div className="w-9 h-9 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800 truncate">{candidateName}</p>
            <p className="text-xs text-slate-500 truncate">{candidateSubtitle}</p>
          </div>
        </button>
      </aside>
    </>
  );
};
