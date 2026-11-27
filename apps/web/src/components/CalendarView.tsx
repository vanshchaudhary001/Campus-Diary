import React, { useState } from 'react';
import { Event, Conflict } from '@campuspilot/shared';
import { Calendar as CalendarIcon, Clock, AlertTriangle, MapPin } from 'lucide-react';

interface CalendarViewProps {
  events: Event[];
  conflicts: Conflict[];
}

export const CalendarView: React.FC<CalendarViewProps> = ({ events, conflicts }) => {
  const [selectedDayOffset, setSelectedDayOffset] = useState<number>(0);

  const now = new Date();
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // Generate 7 upcoming days
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    return {
      date: d,
      dateStr: d.toISOString().slice(0, 10),
      dayName: i === 0 ? 'Today' : dayNames[d.getDay()],
      formatted: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
  });

  const activeDay = days[selectedDayOffset];

  // Filter events for the active day
  const dayEvents = events.filter((e) => {
    const start = new Date(e.startAt).toISOString().slice(0, 10);
    return start === activeDay.dateStr;
  });

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">Week Calendar & Commitments</h1>
          <p className="text-xs text-ink-500 mt-0.5">
            Fixed classes, club meetings, and schedule conflict inspection
          </p>
        </div>
      </div>

      {/* Conflict Banner if Case B Collision Detected */}
      {conflicts.length > 0 && (
        <div className="bg-ruby-100/60 border border-ruby-600/30 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-ruby-600 font-bold text-xs uppercase tracking-wider">
            <AlertTriangle size={18} />
            <span>Schedule Collision Detected (Test Case B)</span>
          </div>
          <div className="space-y-2">
            {conflicts.map((c) => (
              <div key={c.id} className="text-xs text-ink-900 bg-white/80 p-3 rounded-lg border border-ruby-200">
                <div className="font-bold text-ruby-600">{c.title}</div>
                <div className="text-ink-700 mt-0.5">{c.description}</div>
                <div className="text-teal-700 font-semibold mt-1">Suggested: {c.suggestedAction}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7-Day Day Selector Bar */}
      <div className="grid grid-cols-7 gap-2 bg-white p-2 rounded-xl border border-ink-100 shadow-sm">
        {days.map((d, idx) => {
          const isSelected = selectedDayOffset === idx;
          const count = events.filter((e) => e.startAt.slice(0, 10) === d.dateStr).length;
          return (
            <button
              key={d.dateStr}
              onClick={() => setSelectedDayOffset(idx)}
              className={`p-3 rounded-lg text-center transition-all ${
                isSelected
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'hover:bg-ink-100/60 text-ink-700'
              }`}
            >
              <div className="text-[11px] font-semibold">{d.dayName}</div>
              <div className="text-sm font-bold mt-0.5">{d.formatted}</div>
              {count > 0 && (
                <div
                  className={`text-[10px] mt-1 font-mono px-1.5 py-0.5 rounded-full inline-block ${
                    isSelected ? 'bg-teal-700 text-white' : 'bg-ink-100 text-ink-700'
                  }`}
                >
                  {count} event{count > 1 ? 's' : ''}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Events for Selected Day */}
      <div className="bg-white rounded-xl border border-ink-100 p-6 shadow-sm space-y-4">
        <h2 className="font-bold text-ink-900 text-sm flex items-center gap-2">
          <CalendarIcon size={16} className="text-teal-600" />
          <span>
            Schedule for {activeDay.dayName}, {activeDay.formatted}
          </span>
        </h2>

        {dayEvents.length === 0 ? (
          <div className="py-12 text-center text-xs text-ink-500">
            No fixed events on this day. Open for study and focus time.
          </div>
        ) : (
          <div className="space-y-3">
            {dayEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-4 rounded-xl border border-ink-100 bg-offwhite/40 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-10 rounded-full bg-teal-600" />
                  <div>
                    <h3 className="font-bold text-sm text-ink-900">{ev.title}</h3>
                    {ev.description && <p className="text-xs text-ink-500 mt-0.5">{ev.description}</p>}
                    <div className="flex items-center gap-3 text-xs text-ink-700 font-medium mt-1">
                      <span className="flex items-center gap-1">
                        <Clock size={12} />
                        {new Date(ev.startAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} -{' '}
                        {new Date(ev.endAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {ev.location && (
                        <span className="flex items-center gap-1 text-ink-500">
                          <MapPin size={12} />
                          {ev.location}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded bg-teal-100 text-teal-700 font-mono">
                  {ev.category}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
