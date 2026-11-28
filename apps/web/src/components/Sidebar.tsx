import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  Inbox,
  CalendarDays,
  Route,
  Bot,
  BarChart3,
  Settings,
  RotateCcw,
  X,
  ChevronDown,
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onResetDemo: () => void;
  showReset: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const PRIMARY_ITEMS = [
  { id: 'dashboard', label: 'Today', icon: LayoutDashboard },
  { id: 'inbox', label: 'Add a notice', icon: Inbox },
  { id: 'tasks', label: 'My tasks', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
];

const MORE_ITEMS = [
  { id: 'planner', label: 'Plan study time', icon: Route },
  { id: 'copilot', label: 'Ask Campus Diary', icon: Bot },
  { id: 'analytics', label: 'Progress', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  onResetDemo,
  showReset,
  mobileOpen,
  onCloseMobile,
}) => {
  const [moreOpen, setMoreOpen] = useState(['planner', 'copilot', 'analytics', 'settings'].includes(currentTab));
  const items = moreOpen ? [...PRIMARY_ITEMS, ...MORE_ITEMS] : PRIMARY_ITEMS;

  useEffect(() => {
    if (MORE_ITEMS.some((item) => item.id === currentTab)) setMoreOpen(true);
  }, [currentTab]);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-ink-950/40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 bg-ink-900 text-offwhite flex flex-col border-r border-ink-800
          transform transition-transform duration-200 lg:static lg:translate-x-0 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        aria-label="Main navigation"
      >
        <div className="p-5 border-b border-ink-800 flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2.5">
              <img src="/brand/mark.svg" alt="Campus Diary Logo" className="w-8 h-8 rounded-lg shadow-sm" />
              <div className="flex flex-col">
                <span className="font-extrabold text-base tracking-tight text-white">Campus<span className="text-[#A7E6CF]"> Diary</span></span>
              </div>
            </div>
            <p className="text-xs text-ink-300 mt-1.5 leading-snug">
              A clearer week, one message at a time
            </p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden text-ink-300 hover:text-white p-1"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto" aria-label="Sections">
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCurrentTab(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'text-ink-300 hover:text-white hover:bg-ink-800'
                }`}
              >
                <Icon size={17} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium text-ink-300 hover:text-white hover:bg-ink-800"
          >
            <span>{moreOpen ? 'Fewer options' : 'More options'}</span>
            <ChevronDown size={15} aria-hidden="true" className={`transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
          </button>
        </nav>

        {showReset && <div className="p-3 border-t border-ink-800">
          <button
            type="button"
            onClick={onResetDemo}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-ink-300 hover:text-white hover:bg-ink-800 rounded-md transition-colors"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset sample data</span>
          </button>
        </div>}
      </aside>
    </>
  );
};
