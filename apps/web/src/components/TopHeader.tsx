import React, { useState } from 'react';
import { Plus, ScanText, Bell, Menu, Timer, Search, User, LogOut, Settings as SettingsIcon } from 'lucide-react';

interface TopHeaderProps {
  displayName: string | null;
  userEmail?: string | null;
  userRole?: string | null;
  onQuickAdd: () => void;
  onScanNotice: () => void;
  onOpenNav: () => void;
  onOpenNotifications: () => void;
  onOpenFocus: () => void;
  onOpenSearch: () => void;
  onLogout: () => void;
  onOpenSettings: () => void;
  notificationCount: number;
  hasActiveTasks: boolean;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  displayName,
  userEmail,
  userRole,
  onQuickAdd,
  onScanNotice,
  onOpenNav,
  onOpenNotifications,
  onOpenFocus,
  onOpenSearch,
  onLogout,
  onOpenSettings,
  notificationCount,
  hasActiveTasks,
}) => {
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

  const greeting = (() => {
    const hour = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        hour12: false,
      }).format(new Date())
    );
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  const today = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const initials = displayName
    ? displayName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'CP';

  return (
    <header className="min-h-16 bg-paper border-b border-ink-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 relative">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenNav}
          aria-label="Open navigation"
          className="lg:hidden p-2 -ml-2 rounded-md text-ink-700 hover:bg-ink-100 shrink-0"
        >
          <Menu size={20} aria-hidden="true" />
        </button>

        <div className="min-w-0">
          <h1 className="text-base sm:text-lg font-bold text-ink-900 tracking-tight truncate">
            {greeting}
            {displayName ? `, ${displayName.split(' ')[0]}` : ''}
          </h1>
          <p className="text-xs text-ink-500 truncate">{today} · Asia/Kolkata</p>
        </div>
      </div>

      {/* Center Search Pill (Cmd+K trigger) */}
      <button
        type="button"
        onClick={onOpenSearch}
        className="hidden md:flex items-center gap-2 px-3 py-1.5 text-xs text-gray-500 bg-gray-100 hover:bg-gray-200/70 border border-gray-200 rounded-lg transition"
      >
        <Search className="w-3.5 h-3.5 text-gray-400" />
        <span>Search tasks and events</span>
        <kbd className="ml-2 font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-gray-300 text-gray-500">⌘K</kbd>
      </button>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          className="md:hidden p-2 rounded-md text-ink-700 hover:bg-ink-100 transition-colors"
          aria-label="Search"
        >
          <Search size={18} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onOpenFocus}
          disabled={!hasActiveTasks}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md text-ink-700 border border-ink-200 hover:bg-ink-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          title={hasActiveTasks ? 'Start a focus session' : 'Add a task before starting a focus session'}
        >
          <Timer size={15} aria-hidden="true" />
          <span className="hidden md:inline">Focus</span>
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          className="relative p-2 rounded-md text-ink-700 hover:bg-ink-100 transition-colors"
          aria-label={
            notificationCount > 0
              ? `Alerts, ${notificationCount} active`
              : 'Alerts, none active'
          }
        >
          <Bell size={18} aria-hidden="true" />
          {notificationCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-ruby-600 text-white text-[10px] font-bold flex items-center justify-center">
              {notificationCount > 9 ? '9+' : notificationCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onScanNotice}
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 transition-colors"
        >
          <ScanText size={16} aria-hidden="true" />
          Add a notice
        </button>

        <button
          type="button"
          onClick={onQuickAdd}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-teal-600 hover:bg-teal-700 text-white shadow-sm transition-colors"
        >
          <Plus size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Add task</span>
        </button>

        {/* User Profile Avatar with Dropdown */}
        <div className="relative ml-1">
          <button
            type="button"
            onClick={() => setProfileDropdownOpen((prev) => !prev)}
            className="w-8 h-8 rounded-full bg-[#142B40] text-[#A7E6CF] text-xs font-bold flex items-center justify-center border-2 border-white shadow-sm hover:ring-2 hover:ring-[#245D50] transition"
          >
            {initials}
          </button>

          {profileDropdownOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-200 py-1 z-50 animate-fade-in text-xs">
              <div className="px-4 py-2.5 border-b border-gray-100">
                <p className="font-bold text-gray-900 truncate">{displayName || 'Student'}</p>
                <p className="text-gray-500 truncate text-[11px]">{userEmail || 'demo@campus.edu'}</p>
                <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {userRole === 'demo' ? 'Demo Sandbox' : 'Verified Student'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setProfileDropdownOpen(false);
                  onOpenSettings();
                }}
                className="w-full text-left px-4 py-2 hover:bg-gray-50 text-gray-700 flex items-center gap-2"
              >
                <SettingsIcon className="w-3.5 h-3.5 text-gray-400" />
                Settings & Preferences
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileDropdownOpen(false);
                  onLogout();
                }}
                className="w-full text-left px-4 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2 border-t border-gray-100"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

