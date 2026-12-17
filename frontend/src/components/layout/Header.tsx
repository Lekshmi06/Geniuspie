import React from 'react';
import { Menu, Search, Bell, Crown, LogOut } from 'lucide-react';
import { NavItemConfig } from '../../types/navigation';
import { useAuth } from '../../context/AuthContext';

interface HeaderProps {
  currentNav: NavItemConfig;
  onOpenSidebar: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onQuickNavigateScholarships?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentNav,
  onOpenSidebar,
  searchQuery = '',
  onSearchChange,
  onQuickNavigateScholarships
}) => {
  const { logout } = useAuth();
  return (
    <header className="h-16 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 lg:px-8 sticky top-0 z-30 flex items-center justify-between shrink-0">
      {/* Left: Mobile hamburger & Page Title */}
      <div className="flex items-center space-x-3">
        <button
          onClick={onOpenSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-slate-200 focus:outline-none"
          aria-label="Open navigation sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        <h1 className="text-lg font-bold text-slate-800 tracking-tight">
          {currentNav.label}
        </h1>
      </div>

      {/* Right: Global Search, Notification Bell & Premium CTA */}
      <div className="flex items-center space-x-3 sm:space-x-4">
        <div className="relative hidden md:block">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && onQuickNavigateScholarships) {
                onQuickNavigateScholarships();
              }
            }}
            placeholder="Search scholarships, universities..."
            className="bg-slate-100 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 w-64 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
          />
        </div>

        <button
          type="button"
          className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
          <span className="w-2.5 h-2.5 bg-red-500 rounded-full absolute top-1.5 right-1.5 border-2 border-white" />
        </button>

        <button
          type="button"
          className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-semibold inline-flex items-center space-x-1.5 transition-colors cursor-pointer shadow-xs"
        >
          <Crown className="w-4 h-4 text-amber-400" />
          <span>Premium</span>
        </button>

        <button
          type="button"
          onClick={logout}
          title="Log Out"
          className="px-3 py-2 rounded-lg border border-slate-200 hover:border-red-200 hover:bg-red-50 text-slate-600 hover:text-red-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Log Out</span>
        </button>
      </div>
    </header>
  );
};
