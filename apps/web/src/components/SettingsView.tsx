import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { api, ApiError } from '../api';

interface DayAvailability {
  dayOfWeek: number;
  enabled: boolean;
  windows: Array<{ startHour: number; startMinute: number; endHour: number; endMinute: number }>;
}

interface SettingsViewProps {
  preferences: any;
  onSaved: () => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function toTime(hour: number, minute: number) {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function fromTime(value: string) {
  const [hour, minute] = value.split(':').map(Number);
  return { hour: hour || 0, minute: minute || 0 };
}

const INPUT_CLASS =
  'w-full px-3 py-2 border border-ink-200 rounded-md text-sm focus:border-teal-500 focus:outline-none';

export const SettingsView: React.FC<SettingsViewProps> = ({ preferences, onSaved, onNotify }) => {
  const [displayName, setDisplayName] = useState('');
  const [availability, setAvailability] = useState<DayAvailability[]>([]);
  const [minChunkMinutes, setMinChunkMinutes] = useState(30);
  const [maxChunkMinutes, setMaxChunkMinutes] = useState(60);
  const [breakMinutes, setBreakMinutes] = useState(10);
  const [maxDailyFocusedMinutes, setMaxDailyFocusedMinutes] = useState(180);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!preferences) return;
    setDisplayName(preferences.displayName ?? '');
    setAvailability(
      (preferences.availability ?? []).map((day: DayAvailability) => ({
        dayOfWeek: day.dayOfWeek,
        enabled: Boolean(day.enabled),
        windows:
          day.windows && day.windows.length > 0
            ? day.windows
            : [{ startHour: 9, startMinute: 0, endHour: 21, endMinute: 0 }],
      }))
    );
    setMinChunkMinutes(preferences.minChunkMinutes ?? 30);
    setMaxChunkMinutes(preferences.maxChunkMinutes ?? 60);
    setBreakMinutes(preferences.breakMinutes ?? 10);
    setMaxDailyFocusedMinutes(preferences.maxDailyFocusedMinutes ?? 180);
  }, [preferences]);

  const updateDay = (dayOfWeek: number, patch: Partial<DayAvailability>) => {
    setAvailability((previous) =>
      previous.map((day) => (day.dayOfWeek === dayOfWeek ? { ...day, ...patch } : day))
    );
  };

  const updateWindow = (
    dayOfWeek: number,
    windowIndex: number,
    edge: 'start' | 'end',
    value: string
  ) => {
    const parsed = fromTime(value);
    setAvailability((previous) =>
      previous.map((day) => {
        if (day.dayOfWeek !== dayOfWeek) return day;
        const windows = day.windows.map((window, index) => {
          if (index !== windowIndex) return window;
          return edge === 'start'
            ? { ...window, startHour: parsed.hour, startMinute: parsed.minute }
            : { ...window, endHour: parsed.hour, endMinute: parsed.minute };
        });
        return { ...day, windows };
      })
    );
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSavedAt(null);

    if (maxChunkMinutes < minChunkMinutes) {
      setError('Maximum session length cannot be smaller than the minimum.');
      return;
    }

    setSaving(true);
    try {
      await api.updatePreferences({
        displayName: displayName.trim() || undefined,
        availability,
        minChunkMinutes,
        maxChunkMinutes,
        breakMinutes,
        maxDailyFocusedMinutes,
      });
      setSavedAt(new Date().toLocaleTimeString());
      onNotify('success', 'Preferences saved. Regenerate any plan preview to use them.');
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  };

  if (!preferences) {
    return (
      <div className="p-6">
        <div className="rounded-md border border-ruby-200 bg-ruby-100 p-4 text-xs text-ruby-700">
          Could not load your profile preferences. Reload the page to try again.
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-ink-900 tracking-tight">Settings</h1>
        <p className="text-xs text-ink-500 mt-0.5">
          Availability and focus limits drive the planner. Saving here invalidates any plan preview
          you have not applied yet.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 space-y-4">
          <h2 className="font-bold text-sm text-ink-900">Profile</h2>

          <div>
            <label htmlFor="display-name" className="block text-xs font-semibold text-ink-700 mb-1">
              Display name
            </label>
            <input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <p className="text-[11px] text-ink-500">
            Timezone is fixed to Asia/Kolkata in this build; all dates and times use it.
          </p>
        </section>

        <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 space-y-4">
          <h2 className="font-bold text-sm text-ink-900">Weekly availability</h2>
          <p className="text-[11px] text-ink-500">
            The planner only ever schedules work inside these windows, and never across midnight.
          </p>

          <ul className="space-y-2">
            {DAY_NAMES.map((name, dayOfWeek) => {
              const day = availability.find((d) => d.dayOfWeek === dayOfWeek);
              const enabled = Boolean(day?.enabled);
              const window = day?.windows[0];

              return (
                <li
                  key={dayOfWeek}
                  className="flex flex-wrap items-center gap-3 p-2.5 rounded-md border border-ink-100 bg-offwhite"
                >
                  <div className="flex items-center gap-2 min-w-[130px]">
                    <input
                      type="checkbox"
                      id={`day-${dayOfWeek}`}
                      checked={enabled}
                      onChange={(event) => {
                        if (!day) {
                          setAvailability((previous) => [
                            ...previous,
                            {
                              dayOfWeek,
                              enabled: event.target.checked,
                              windows: [{ startHour: 9, startMinute: 0, endHour: 21, endMinute: 0 }],
                            },
                          ]);
                        } else {
                          updateDay(dayOfWeek, { enabled: event.target.checked });
                        }
                      }}
                      className="w-4 h-4 accent-teal-600"
                    />
                    <label htmlFor={`day-${dayOfWeek}`} className="text-xs font-medium text-ink-800">
                      {name}
                    </label>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <label htmlFor={`start-${dayOfWeek}`} className="sr-only">
                      {name} availability start
                    </label>
                    <input
                      id={`start-${dayOfWeek}`}
                      type="time"
                      disabled={!enabled}
                      value={toTime(window?.startHour ?? 9, window?.startMinute ?? 0)}
                      onChange={(event) => updateWindow(dayOfWeek, 0, 'start', event.target.value)}
                      className="px-2 py-1 border border-ink-200 rounded-md disabled:opacity-50"
                    />
                    <span className="text-ink-500">to</span>
                    <label htmlFor={`end-${dayOfWeek}`} className="sr-only">
                      {name} availability end
                    </label>
                    <input
                      id={`end-${dayOfWeek}`}
                      type="time"
                      disabled={!enabled}
                      value={toTime(window?.endHour ?? 21, window?.endMinute ?? 0)}
                      onChange={(event) => updateWindow(dayOfWeek, 0, 'end', event.target.value)}
                      className="px-2 py-1 border border-ink-200 rounded-md disabled:opacity-50"
                    />
                  </div>

                  {!enabled && (
                    <span className="text-[11px] text-ink-500">Unavailable — no work will be placed</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 space-y-4">
          <h2 className="font-bold text-sm text-ink-900 flex items-center gap-2">
            <Clock size={15} className="text-teal-600" aria-hidden="true" />
            Focus limits
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="min-chunk" className="block text-xs font-semibold text-ink-700 mb-1">
                Min block (min)
              </label>
              <input
                id="min-chunk"
                type="number"
                min={15}
                max={120}
                value={minChunkMinutes}
                onChange={(event) => setMinChunkMinutes(Number(event.target.value))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="max-chunk" className="block text-xs font-semibold text-ink-700 mb-1">
                Max block (min)
              </label>
              <input
                id="max-chunk"
                type="number"
                min={30}
                max={240}
                value={maxChunkMinutes}
                onChange={(event) => setMaxChunkMinutes(Number(event.target.value))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="break-minutes" className="block text-xs font-semibold text-ink-700 mb-1">
                Break (min)
              </label>
              <input
                id="break-minutes"
                type="number"
                min={5}
                max={60}
                value={breakMinutes}
                onChange={(event) => setBreakMinutes(Number(event.target.value))}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="daily-cap" className="block text-xs font-semibold text-ink-700 mb-1">
                Daily cap (min)
              </label>
              <input
                id="daily-cap"
                type="number"
                min={30}
                max={720}
                value={maxDailyFocusedMinutes}
                onChange={(event) => setMaxDailyFocusedMinutes(Number(event.target.value))}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <p className="text-[11px] text-ink-500">
            Session length is capped at the maximum block, the remaining work, and the rest of your
            daily cap — whichever is smallest.
          </p>
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-ruby-200 bg-ruby-100 px-3 py-2 text-xs text-ruby-700"
          >
            <AlertCircle size={15} className="mt-px shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {savedAt && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-700"
          >
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>Saved at {savedAt}.</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-md bg-teal-600 text-white font-bold text-xs hover:bg-teal-700 disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save preferences'}
          </button>
        </div>
      </form>
    </div>
  );
};
