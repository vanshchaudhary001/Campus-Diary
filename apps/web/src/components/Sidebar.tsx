import React from 'react';
import {
  LayoutDashboard,
  CheckSquare,
  Inbox,
  Calendar,
  Sparkles,
  Bot,
  RotateCcw,
  Zap,
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  onResetDemo: () => void;
  aiMode: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  onResetDemo,
  aiMode,
}) => {
  const navItems = [
    { id: 'dashboard', label: 'Today / Dashboard', icon: LayoutDashboard },
    { id: 'tasks', label: 'Tasks & Deadlines', icon: CheckSquare },
    { id: 'inbox', label: 'Notice Inbox', icon: Inbox, badge: 'Hero' },
    { id: 'calendar', label: 'Week Calendar', icon: Calendar },
    { id: 'planner', label: 'Smart Planner', icon: Sparkles },
    { id: 'copilot', label: 'Campus AI Copilot', icon: Bot },
  ];

  return (
    <aside className="w-64 bg-ink-900 text-offwhite flex flex-col h-screen border-r border-ink-800 select-none">
      {/* Brand Header */}
      <div className="p-6 border-b border-ink-800 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center font-bold text-white shadow-md">
              CP
            </div>
            <span className="font-bold text-lg tracking-tight text-white">CampusPilot</span>
            <span className="text-xs px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-100 font-mono">AI</span>
          </div>
          <p className="text-xs text-ink-300 mt-1">Your campus life, organized</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-ink-300 hover:text-white hover:bg-ink-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon size={18} className={isActive ? 'text-white' : 'text-ink-300'} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-teal-500/30 text-teal-100">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* AI Token Status Pill */}
      <div className="p-3 mx-3 mb-3 rounded-lg bg-ink-800/80 border border-ink-700/60 text-xs">
        <div className="flex items-center justify-between font-semibold text-teal-100 mb-1">
          <span className="flex items-center gap-1.5">
            <Zap size={14} className="text-teal-400" />
            CovexCode Tokens
          </span>
          <span className="text-[10px] px-1 rounded bg-teal-600 text-white font-mono">ACTIVE</span>
        </div>
        <div className="text-[11px] text-ink-300">
          Model: <span className="text-white font-mono">deepseek-v4-flash</span>
        </div>
      </div>

      {/* Reset Demo Footer */}
      <div className="p-3 border-t border-ink-800">
        <button
          onClick={onResetDemo}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-ink-300 hover:text-white hover:bg-ink-800 rounded-lg transition-colors"
          title="Reset sample data for Case A and Case B demo testing"
        >
          <RotateCcw size={14} />
          <span>Reset Sample Demo Data</span>
        </button>
      </div>
    </aside>
  );
};
