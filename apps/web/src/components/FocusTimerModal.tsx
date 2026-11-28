import React, { useEffect, useMemo, useState } from 'react';
import { Play, Pause, CheckCircle2, RotateCcw, Zap, AlertCircle } from 'lucide-react';
import { Task } from '@campuspilot/shared';
import { Dialog } from './Dialog';
import { api, ApiError } from '../api';

interface FocusTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  onSessionRecorded: () => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

const PRESETS = [15, 25, 45, 60];

/**
 * Focus timer. Hooks run unconditionally — the open/closed branch lives inside
 * <Dialog>, which fixes the "rendered more hooks than during the previous render"
 * crash in the earlier version of this component.
 */
export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  isOpen,
  onClose,
  tasks,
  onSessionRecorded,
  onNotify,
}) => {
  const activeTasks = useMemo(
    () => tasks.filter((task) => task.status !== 'done' && task.status !== 'cancelled'),
    [tasks]
  );

  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [secondsRemaining, setSecondsRemaining] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Default the selector once tasks are available.
  useEffect(() => {
    if (!selectedTaskId && activeTasks[0]) setSelectedTaskId(activeTasks[0].id);
  }, [activeTasks, selectedTaskId]);

  // Reset the clock whenever the modal is (re)opened.
  useEffect(() => {
    if (isOpen) {
      setIsRunning(false);
      setSecondsRemaining(durationMinutes * 60);
      setNotes('');
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isRunning) return;

    const interval = setInterval(() => {
      setSecondsRemaining((seconds) => {
        if (seconds <= 1) {
          setIsRunning(false);
          return 0;
        }
        return seconds - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRunning]);

  const elapsedMinutes = Math.max(
    1,
    Math.round((durationMinutes * 60 - secondsRemaining) / 60)
  );

  const resetTo = (minutes: number) => {
    setIsRunning(false);
    setDurationMinutes(minutes);
    setSecondsRemaining(minutes * 60);
  };

  const handleFinish = async () => {
    if (!selectedTaskId) {
      setError('Pick a task to credit this session to.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await api.recordFocusSession(selectedTaskId, elapsedMinutes, notes.trim() || undefined);
      onSessionRecorded();
      onNotify('success', `Recorded ${elapsedMinutes} focused minutes.`);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not record this session.');
    } finally {
      setSaving(false);
    }
  };

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const progress = ((durationMinutes * 60 - secondsRemaining) / (durationMinutes * 60)) * 100;

  return (
    <Dialog
      open={isOpen}
      onClose={() => {
        setIsRunning(false);
        onClose();
      }}
      title="Focus session"
      description="Recorded effort is credited to the task and counts toward analytics."
    >
      <div className="p-6 space-y-5">
        {activeTasks.length === 0 ? (
          <p className="py-6 text-center text-xs text-ink-500">
            Add a task first — a session has to belong to something.
          </p>
        ) : (
          <>
            <div>
              <label htmlFor="focus-task" className="block text-xs font-bold text-ink-700 mb-1.5">
                Task to focus on
              </label>
              <select
                id="focus-task"
                value={selectedTaskId}
                onChange={(event) => setSelectedTaskId(event.target.value)}
                disabled={isRunning}
                className="w-full px-3 py-2 border border-ink-200 rounded-md text-xs bg-paper focus:border-teal-500 focus:outline-none"
              >
                {activeTasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title} ({Math.max(0, task.estimatedMinutes - task.completedMinutes)} min
                    left)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-center gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => resetTo(preset)}
                  disabled={isRunning}
                  aria-pressed={durationMinutes === preset}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold disabled:opacity-50 ${
                    durationMinutes === preset
                      ? 'bg-teal-600 text-white'
                      : 'bg-offwhite text-ink-700 border border-ink-200 hover:bg-ink-100'
                  }`}
                >
                  {preset}m
                </button>
              ))}
            </div>

            <div className="text-center">
              <div
                className="text-5xl font-extrabold text-ink-900 font-mono tracking-tight"
                role="timer"
                aria-live="off"
              >
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </div>
              <p className="text-xs text-ink-500 mt-2">
                {isRunning ? 'Focus in progress' : 'Paused — start when ready'}
              </p>
              <div className="w-full bg-ink-100 rounded-full h-2 mt-3 overflow-hidden">
                <div
                  className="bg-teal-600 h-2 rounded-full transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="focus-notes" className="block text-xs font-semibold text-ink-700 mb-1">
                Notes <span className="font-normal text-ink-500">(optional)</span>
              </label>
              <input
                id="focus-notes"
                type="text"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="What did you get done?"
                className="w-full px-3 py-2 border border-ink-200 rounded-md text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-ruby-200 bg-ruby-100 px-3 py-2 text-xs text-ruby-700"
              >
                <AlertCircle size={14} className="mt-px shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2">
              {isRunning ? (
                <button
                  type="button"
                  onClick={() => setIsRunning(false)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-md bg-ink-800 hover:bg-ink-900 text-white font-bold text-xs"
                >
                  <Pause size={15} aria-hidden="true" /> Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsRunning(true)}
                  disabled={secondsRemaining === 0}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-md bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs disabled:opacity-50"
                >
                  <Play size={15} aria-hidden="true" /> Start
                </button>
              )}

              <button
                type="button"
                onClick={() => resetTo(durationMinutes)}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-md border border-ink-200 text-ink-700 text-xs font-semibold hover:bg-ink-50"
              >
                <RotateCcw size={14} aria-hidden="true" /> Reset
              </button>

              <button
                type="button"
                onClick={handleFinish}
                disabled={saving}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-md bg-teal-600 text-white text-xs font-bold hover:bg-teal-700 disabled:opacity-50"
              >
                {saving ? (
                  <Zap size={15} aria-hidden="true" />
                ) : (
                  <CheckCircle2 size={15} aria-hidden="true" />
                )}
                {saving ? 'Saving…' : `Record ${elapsedMinutes} min`}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};
