import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Event, Task, Conflict } from '@campuspilot/shared';
import {
  CalendarDays,
  Clock,
  AlertTriangle,
  MapPin,
  Download,
  Check,
  SkipForward,
  Lock,
  Unlock,
  Loader2,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { addDaysToKey, formatTimeRange, localDateKey, todayKey, weekdayOfKey } from '../lib/datetime';

interface PlanSession {
  id: string;
  taskId: string;
  taskTitle: string;
  startAt: string;
  endAt: string;
  minutes: number;
  status: 'planned' | 'completed' | 'skipped' | 'cancelled';
  locked: number | boolean;
}

interface CalendarViewProps {
  events: Event[];
  tasks: Task[];
  conflicts: Conflict[];
  onRefresh: () => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  tasks,
  conflicts,
  onRefresh,
  onNotify,
}) => {
  const [selectedDay, setSelectedDay] = useState(todayKey());
  const [sessions, setSessions] = useState<PlanSession[]>([]);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPlan = useCallback(async () => {
    try {
      const plan = await api.getCurrentPlan();
      setSessions(Array.isArray(plan?.sessions) ? plan.sessions : []);
    } catch {
      setSessions([]);
    }
  }, []);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  const days = useMemo(() => {
    const start = todayKey();
    return Array.from({ length: 7 }, (_, index) => {
      const key = addDaysToKey(start, index);
      return {
        key,
        label: index === 0 ? 'Today' : weekdayOfKey(key).slice(0, 3),
        dayNumber: key.slice(8),
        month: new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(
          new Date(`${key}T12:00:00Z`)
        ),
      };
    });
  }, []);

  const dayEvents = events
    .filter((event) => event.status !== 'cancelled' && localDateKey(event.startAt) === selectedDay)
    .sort((a, b) => a.startAt.localeCompare(b.startAt));

  const daySessions = sessions
    .filter((session) => localDateKey(session.startAt) === selectedDay)
    .sort((a, b) => a.startAt.localeCompare(b.startAt));

  const handleSessionAction = async (
    session: PlanSession,
    action: 'completed' | 'skipped' | 'lock' | 'unlock'
  ) => {
    setBusySessionId(session.id);
    setError(null);
    try {
      if (action === 'lock' || action === 'unlock') {
        await api.setSessionLock(session.id, action === 'lock');
        onNotify('success', action === 'lock' ? 'Session locked.' : 'Session unlocked.');
      } else {
        await api.setSessionStatus(session.id, action);
        onNotify(
          'success',
          action === 'completed'
            ? `Recorded ${session.minutes} minutes on "${session.taskTitle}".`
            : 'Session marked as skipped.'
        );
      }
      await loadPlan();
      onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update the session.');
    } finally {
      setBusySessionId(null);
    }
  };

  const totalItems = dayEvents.length + daySessions.length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">Week calendar</h1>
          <p className="text-xs text-ink-500 mt-0.5">
            Fixed commitments, deadlines and applied focus blocks · Asia/Kolkata
          </p>
        </div>

        <a
          href={api.getIcsExportUrl()}
          download="campus-diary-schedule.ics"
          className="inline-flex items-center gap-2 px-3 py-2 bg-paper hover:bg-ink-50 border border-ink-200 text-ink-700 rounded-md text-xs font-bold shrink-0"
        >
          <Download size={14} aria-hidden="true" />
          Export .ics
        </a>

        <a
          href="/api/v1/events/export.ics"
          download="campus-diary-schedule.ics"
          className="flex items-center gap-2 px-4 py-2 bg-white hover:bg-offwhite border border-ink-200 text-ink-800 rounded-lg text-xs font-bold shadow-sm transition-colors"
          title="Download RFC 5545 calendar to sync with Google Calendar or Apple Calendar"
        >
          <CalendarDays size={15} className="text-teal-600" />
          <span>Export iCal (.ics)</span>
        </a>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-ruby-200 bg-ruby-100 px-3 py-2 text-xs text-ruby-700"
        >
          <AlertTriangle size={15} className="mt-px shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {conflicts.length > 0 && (
        <section className="bg-ruby-100/60 border border-ruby-200 rounded-xl p-4 space-y-2">
          <h2 className="flex items-center gap-2 text-ruby-700 font-bold text-xs uppercase tracking-wider">
            <AlertTriangle size={16} aria-hidden="true" />
            {conflicts.length} scheduling conflict{conflicts.length === 1 ? '' : 's'}
          </h2>
          <ul className="space-y-2">
            {conflicts.map((conflict) => (
              <li
                key={conflict.id}
                className="text-xs text-ink-900 bg-paper p-3 rounded-lg border border-ruby-200"
              >
                <div className="font-bold text-ruby-700">{conflict.title}</div>
                <div className="text-ink-700 mt-0.5">{conflict.description}</div>
                <div className="text-teal-700 font-semibold mt-1">
                  Suggested: {conflict.suggestedAction}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-7 gap-1.5 bg-paper p-2 rounded-xl border border-ink-100 shadow-card">
        {days.map((day) => {
          const isSelected = selectedDay === day.key;
          const count =
            events.filter((e) => localDateKey(e.startAt) === day.key).length +
            sessions.filter((s) => localDateKey(s.startAt) === day.key).length;

          return (
            <button
              key={day.key}
              type="button"
              onClick={() => setSelectedDay(day.key)}
              aria-pressed={isSelected}
              aria-label={`${weekdayOfKey(day.key)} ${day.key}, ${count} scheduled item${count === 1 ? '' : 's'}`}
              className={`p-2 rounded-md text-center transition-colors ${
                isSelected ? 'bg-teal-600 text-white' : 'hover:bg-ink-50 text-ink-700'
              }`}
            >
              <div className="text-[10px] font-semibold uppercase">{day.label}</div>
              <div className="text-sm font-bold">{day.dayNumber}</div>
              <div className={`text-[10px] ${isSelected ? 'text-teal-100' : 'text-ink-500'}`}>
                {day.month}
              </div>
              {count > 0 && (
                <div
                  className={`text-[9px] mt-0.5 font-mono px-1 rounded-full inline-block ${
                    isSelected ? 'bg-teal-700 text-white' : 'bg-ink-100 text-ink-700'
                  }`}
                >
                  {count}
                </div>
              )}
            </button>
          );
        })}
      </div>

      <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6 space-y-4">
        <h2 className="font-bold text-ink-900 text-sm flex items-center gap-2">
          <CalendarDays size={16} className="text-teal-600" aria-hidden="true" />
          {weekdayOfKey(selectedDay)}, {selectedDay}
        </h2>

        {totalItems === 0 ? (
          <p className="py-10 text-center text-xs text-ink-500">
            Nothing scheduled on this day.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {dayEvents.map((event) => (
              <li
                key={`event-${event.id}`}
                className="p-3.5 rounded-lg border border-teal-200 bg-teal-50 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span aria-hidden="true" className="w-2.5 h-10 rounded-full bg-teal-600 shrink-0" />
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm text-ink-900 break-words">{event.title}</h3>
                    {event.description && (
                      <p className="text-xs text-ink-600 mt-0.5">{event.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-700 mt-1">
                      <span className="flex items-center gap-1 font-medium">
                        <Clock size={12} aria-hidden="true" />
                        {formatTimeRange(event.startAt, event.endAt)}
                      </span>
                      {event.location && (
                        <span className="flex items-center gap-1 text-ink-600">
                          <MapPin size={12} aria-hidden="true" />
                          {event.location}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-teal-100 text-teal-700">
                  {event.category}
                </span>
              </li>
            ))}

            {daySessions.map((session) => {
              const locked = Boolean(session.locked);
              const isDone = session.status === 'completed';
              const isSkipped = session.status === 'skipped';

              return (
                <li
                  key={`session-${session.id}`}
                  className={`p-3.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isDone
                      ? 'border-ink-100 bg-offwhite'
                      : 'border-lavender-200 bg-lavender-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`font-bold text-sm break-words ${
                          isDone || isSkipped ? 'text-ink-500 line-through' : 'text-ink-900'
                        }`}
                      >
                        {session.taskTitle}
                      </h3>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-lavender-100 text-lavender-600">
                        {isDone ? 'Completed' : isSkipped ? 'Skipped' : 'Focus'}
                      </span>
                      {locked && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-ink-100 text-ink-700">
                          Locked
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-ink-700 mt-0.5 flex flex-wrap items-center gap-2">
                      <span className="flex items-center gap-1 font-medium">
                        <Clock size={12} aria-hidden="true" />
                        {formatTimeRange(session.startAt, session.endAt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{session.minutes} min</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isDone && !isSkipped && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleSessionAction(session, 'completed')}
                          disabled={busySessionId === session.id}
                          className="flex items-center gap-1 px-2 py-1 rounded-md bg-teal-600 text-white text-[11px] font-semibold hover:bg-teal-700 disabled:opacity-50"
                        >
                          {busySessionId === session.id ? (
                            <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                          ) : (
                            <Check size={12} aria-hidden="true" />
                          )}
                          Done
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSessionAction(session, 'skipped')}
                          disabled={busySessionId === session.id}
                          className="flex items-center gap-1 px-2 py-1 rounded-md border border-ink-200 text-ink-700 text-[11px] font-semibold hover:bg-ink-50 disabled:opacity-50"
                        >
                          <SkipForward size={12} aria-hidden="true" />
                          Skip
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        handleSessionAction(session, locked ? 'unlock' : 'lock')
                      }
                      disabled={busySessionId === session.id}
                      aria-label={locked ? 'Unlock this session' : 'Lock this session'}
                      className="p-1.5 rounded-md border border-ink-200 text-ink-700 hover:bg-ink-50 disabled:opacity-50"
                    >
                      {locked ? (
                        <Unlock size={12} aria-hidden="true" />
                      ) : (
                        <Lock size={12} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="text-[11px] text-ink-500">
        Locked sessions stay in place when you regenerate a plan. Completing a session credits its
        minutes to the task exactly once.
      </p>
    </div>
  );
};
