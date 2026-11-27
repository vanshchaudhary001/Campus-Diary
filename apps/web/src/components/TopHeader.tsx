import React from 'react';
import { Plus, ScanText, Sparkles } from 'lucide-react';

interface TopHeaderProps {
  onQuickAdd: () => void;
  onScanNotice: () => void;
  currentTab: string;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  onQuickAdd,
  onScanNotice,
  currentTab,
}) => {
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <header className="h-16 bg-white border-b border-ink-100 px-8 flex items-center justify-between select-none">
      <div>
        <h1 className="text-lg font-bold text-ink-900 tracking-tight flex items-center gap-2">
          {getGreeting()}, Aarav
          <span className="text-xs font-normal text-ink-500 font-mono">({todayFormatted})</span>
        </h1>
        <p className="text-xs text-ink-500">Your campus commitments, intelligently organized</p>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={onScanNotice}
          className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 transition-colors"
        >
          <ScanText size={15} />
          <span>Scan Notice (AI)</span>
        </button>

        <button
          onClick={onQuickAdd}
          className="flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-teal-600 text-white hover:bg-teal-700 shadow-sm transition-colors"
        >
          <Plus size={15} />
          <span>Quick Add Task</span>
        </button>
      </div>
    </header>
  );
};
