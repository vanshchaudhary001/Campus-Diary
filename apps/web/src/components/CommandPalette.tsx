import React, { useState, useEffect, useRef } from 'react';
import { Search, Calendar, CheckSquare, FileText, ArrowRight, Sparkles, X, Clock, Compass } from 'lucide-react';
import { Task, Event } from '@campuspilot/shared';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  events: Event[];
  onNavigateTab: (tab: string) => void;
  onOpenAddTask: () => void;
  onOpenFocusTimer: () => void;
  onExportIcs: () => void;
}

interface CommandItem {
  id: string;
  label: string;
  sublabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  group: string;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  tasks,
  events,
  onNavigateTab,
  onOpenAddTask,
  onOpenFocusTimer,
  onExportIcs,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Global Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Filter actions, navigation items, tasks, and events
  const actions: CommandItem[] = [
    { id: 'act-add-task', label: 'Create New Task', icon: CheckSquare, action: onOpenAddTask, group: 'Actions' },
    { id: 'act-focus', label: 'Start Focus Timer (Pomodoro)', icon: Clock, action: onOpenFocusTimer, group: 'Actions' },
    { id: 'act-export-ics', label: 'Export Calendar Schedule (.ICS)', icon: Calendar, action: onExportIcs, group: 'Actions' },
    { id: 'nav-inbox', label: 'Go to Notice Inbox', icon: FileText, action: () => onNavigateTab('inbox'), group: 'Navigation' },
    { id: 'nav-planner', label: 'Go to Smart Planner', icon: Compass, action: () => onNavigateTab('planner'), group: 'Navigation' },
    { id: 'nav-calendar', label: 'Go to Calendar', icon: Calendar, action: () => onNavigateTab('calendar'), group: 'Navigation' },
    { id: 'nav-copilot', label: 'Ask AI Copilot', icon: Sparkles, action: () => onNavigateTab('copilot'), group: 'Navigation' },
  ];

  const matchedTasks: CommandItem[] = tasks
    .filter((t) => t.title.toLowerCase().includes(query.toLowerCase()) || (t.courseOrOrganization?.toLowerCase().includes(query.toLowerCase())))
    .slice(0, 4)
    .map((t) => ({
      id: `task-${t.id}`,
      label: t.title,
      sublabel: `${t.courseOrOrganization || t.category} · Due ${t.dueLocalDate || 'Upcoming'}`,
      icon: CheckSquare,
      action: () => onNavigateTab('tasks'),
      group: 'Tasks',
    }));

  const matchedEvents: CommandItem[] = events
    .filter((e) => e.title.toLowerCase().includes(query.toLowerCase()) || (e.location?.toLowerCase().includes(query.toLowerCase())))
    .slice(0, 3)
    .map((e) => ({
      id: `event-${e.id}`,
      label: e.title,
      sublabel: `${e.location || 'Campus'} · ${new Date(e.startAt).toLocaleDateString()}`,
      icon: Calendar,
      action: () => onNavigateTab('calendar'),
      group: 'Events',
    }));

  const filteredActions = actions.filter((a) => a.label.toLowerCase().includes(query.toLowerCase()));
  const allResults: CommandItem[] = [...filteredActions, ...matchedTasks, ...matchedEvents];

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, allResults.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + allResults.length) % Math.max(1, allResults.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = allResults[selectedIndex];
      if (selected) {
        selected.action();
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-gray-200 overflow-hidden">
        {/* Search Input Bar */}
        <div className="p-4 border-b border-gray-200 flex items-center gap-3 bg-gray-50/50">
          <Search className="w-5 h-5 text-gray-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a command, search tasks, events or notices... (Esc to exit)"
            className="w-full bg-transparent text-sm text-gray-900 placeholder-gray-400 focus:outline-none"
          />
          <span className="text-[10px] bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded font-mono">ESC</span>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2">
          {allResults.length === 0 ? (
            <div className="p-6 text-center text-xs text-gray-400">
              No matching commands, tasks, or events found.
            </div>
          ) : (
            allResults.map((item, index) => {
              const Icon = item.icon;
              const isSelected = index === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    item.action();
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`flex items-center justify-between p-3 rounded-xl cursor-pointer text-xs transition ${
                    isSelected ? 'bg-[#245D50] text-white' : 'hover:bg-gray-100 text-gray-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-[#A7E6CF]' : 'text-gray-400'}`} />
                    <div>
                      <p className="font-semibold">{item.label}</p>
                      {item.sublabel && (
                        <p className={`text-[10px] ${isSelected ? 'text-gray-200' : 'text-gray-500'}`}>
                          {item.sublabel}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className={`text-[10px] font-mono ${isSelected ? 'text-gray-200' : 'text-gray-400'}`}>
                    {item.group}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts helper */}
        <div className="p-3 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
          <div className="flex items-center gap-3">
            <span><kbd className="px-1 py-0.5 bg-white border border-gray-200 rounded font-mono">↑</kbd> <kbd className="px-1 py-0.5 bg-white border border-gray-200 rounded font-mono">↓</kbd> Navigate</span>
            <span><kbd className="px-1 py-0.5 bg-white border border-gray-200 rounded font-mono">↵</kbd> Select</span>
          </div>
          <span className="font-semibold text-[#245D50]">Campus Diary Command Palette</span>
        </div>
      </div>
    </div>
  );
};
