import React, { useEffect, useState } from 'react';
import { PlanResult } from '@campuspilot/shared';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  BrainCircuit,
  ListOrdered,
  Lightbulb,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { formatTimeRange, formatShortDate, weekdayShort } from '../lib/datetime';

interface PlannerViewProps {
  onPlanApplied: () => void;
  onNotify: (kind: 'success' | 'error', message: string) => void;
}

interface Advice {
  strategySummary: string;
  actionablePointers: string[];
  riskMitigation: string;
  suggestedSequence: string[];
  source: 'gemini' | 'deterministic';
  sourceNote: string;
}

export const PlannerView: React.FC<PlannerViewProps> = ({ onPlanApplied, onNotify }) => {
  const [horizonDays, setHorizonDays] = useState(7);
  const [maxDailyFocus, setMaxDailyFocus] = useState(180);
  const [preferences, setPreferences] = useState<any>(null);

  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [loadingAdvice, setLoadingAdvice] = useState(false);

  useEffect(() => {
    api
      .getPreferences()
      .then(setPreferences)
      .catch(() => setPreferences(null));
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    setStale(false);
    try {
      const response = await api.previewPlan({
        horizonDays,
        maxDailyFocusMinutes: maxDailyFocus,
      });
      setPlan(response);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not generate a plan.');
      setPlan(null);
    } finally {
      setGenerating(false);
    }
  };

  const handleApply = async () => {
    if (!plan) return;
    setApplying(true);
    setError(null);
    try {
      const response = await api.applyPlan(plan.id, plan.inputRevision);
      onNotify(
        'success',
        response.alreadyApplied
          ? 'This plan was already applied — nothing was duplicated.'
          : `Applied ${response.appliedSessionsCount} focus session(s) to your calendar.`
      );
      setPlan(null);
      setStale(false);
      onPlanApplied();
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'PLAN_STALE' || err.code === 'REVISION_MISMATCH')) {
        setStale(true);
        setError(err.message);
      } else {
        setError(err instanceof ApiError ? err.message : 'Could not apply the plan.');
      }
    } finally {
      setApplying(false);
    }
  };

  const handleAdvice = async () => {
    setLoadingAdvice(true);
    setError(null);
    try {
      const response = await api.getStrategicAdvice();
      setAdvice(response);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load advisory.');
    } finally {
      setLoadingAdvice(false);
    }
  };

  const chunkSummary = preferences
    ? `${preferences.minChunkMinutes ?? 30}–${preferences.maxChunkMinutes ?? 60} min blocks · ${
        preferences.breakMinutes ?? 10
      } min breaks`
    : 'Loading preferences…';

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-teal-700">Step 3 of 3 · Plan your time</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink-900">Find time for your tasks</h1>
          <p className="text-sm text-ink-500 mt-1 max-w-2xl">
            We’ll suggest study blocks around the events on your calendar. Review the plan first; it only appears on your calendar when you apply it.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAdvice}
            disabled={loadingAdvice}
            className="px-3 py-2 rounded-md border border-ink-200 text-ink-700 font-semibold text-xs hover:bg-ink-50 disabled:opacity-50 flex items-center gap-1.5"
          >
            <BrainCircuit size={15} aria-hidden="true" />
            {loadingAdvice ? 'Preparing tips…' : 'Study tips'}
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-2 disabled:opacity-50"
          >
            <Sparkles size={15} aria-hidden="true" />
            {generating ? 'Making your plan…' : 'Make a study plan'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-ruby-200 bg-ruby-100 px-3 py-2 text-xs text-ruby-700"
        >
          <AlertTriangle size={15} className="mt-px shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <p>{error}</p>
            {stale && (
              <button
                type="button"
                onClick={handleGenerate}
                className="mt-1.5 inline-flex items-center gap-1 font-bold underline"
              >
                <RefreshCw size={12} aria-hidden="true" /> Regenerate with current data
              </button>
            )}
          </div>
        </div>
      )}

      {advice && (
        <section className="bg-ink-900 text-white rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700 pb-3">
            <div className="flex items-center gap-2">
              <BrainCircuit size={17} className="text-teal-300" aria-hidden="true" />
              <h2 className="font-bold text-sm">
                {advice.source === 'gemini' ? 'AI advisory (Gemini)' : 'Rule-based advisory'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setAdvice(null)}
              className="text-[11px] font-semibold text-ink-300 hover:text-white underline"
            >
              Dismiss
            </button>
          </div>

          <p className="text-xs text-ink-100 leading-relaxed">{advice.strategySummary}</p>

          <p className="text-[11px] text-ink-300 italic">{advice.sourceNote}</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-ink-800 p-3 rounded-lg border border-ink-700">
              <span className="font-semibold text-teal-200 flex items-center gap-1.5 mb-1.5">
                <ListOrdered size={13} aria-hidden="true" /> Suggested order
              </span>
              <ul className="space-y-1 text-ink-100">
                {advice.suggestedSequence.length === 0 ? (
                  <li className="text-ink-300">Nothing outstanding.</li>
                ) : (
                  advice.suggestedSequence.map((line, i) => (
                    <li key={i} className="text-[11px] font-mono leading-snug">
                      {line}
                    </li>
                  ))
                )}
              </ul>
            </div>

            <div className="bg-ink-800 p-3 rounded-lg border border-ink-700">
              <span className="font-semibold text-teal-200 flex items-center gap-1.5 mb-1.5">
                <Lightbulb size={13} aria-hidden="true" /> Pointers
              </span>
              <ul className="list-disc list-inside space-y-1 text-ink-100 text-[11px]">
                {advice.actionablePointers.map((pointer, i) => (
                  <li key={i}>{pointer}</li>
                ))}
              </ul>
            </div>

            <div className="bg-ink-800 p-3 rounded-lg border border-ink-700">
              <span className="font-semibold text-teal-200 flex items-center gap-1.5 mb-1.5">
                <AlertTriangle size={13} aria-hidden="true" /> Risk
              </span>
              <p className="text-ink-100 text-[11px] leading-relaxed">{advice.riskMitigation}</p>
            </div>
          </div>
        </section>
      )}

      <div className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
        <div>
          <label htmlFor="planner-horizon" className="font-semibold text-ink-700 block mb-1">
            Plan for
          </label>
          <select
            id="planner-horizon"
            value={horizonDays}
            onChange={(e) => setHorizonDays(Number(e.target.value))}
            className="w-full px-3 py-2 border border-ink-200 rounded-md bg-paper"
          >
            <option value={1}>Today only</option>
            <option value={3}>Next 3 days</option>
            <option value={7}>Next 7 days</option>
            <option value={14}>Next 14 days</option>
          </select>
          <p className="text-[11px] text-ink-500 mt-1">Work due beyond this window is reported, not forced in.</p>
        </div>

        <div>
          <label htmlFor="planner-cap" className="font-semibold text-ink-700 block mb-1">
            Study time limit per day
          </label>
          <select
            id="planner-cap"
            value={maxDailyFocus}
            onChange={(e) => setMaxDailyFocus(Number(e.target.value))}
            className="w-full px-3 py-2 border border-ink-200 rounded-md bg-paper"
          >
            <option value={120}>2 hours (120 min)</option>
            <option value={180}>3 hours (180 min)</option>
            <option value={240}>4 hours (240 min)</option>
            <option value={360}>6 hours (360 min)</option>
          </select>
          <p className="text-[11px] text-ink-500 mt-1">Hard ceiling — the planner never exceeds it.</p>
        </div>

        <div>
          <span className="font-semibold text-ink-700 block mb-1">Blocks &amp; breaks</span>
          <p className="px-3 py-2 border border-ink-100 rounded-md bg-offwhite text-ink-700 font-mono">
            {chunkSummary}
          </p>
          <p className="text-[11px] text-ink-500 mt-1">
            From your saved preferences. Edit them in Settings.
          </p>
        </div>
      </div>

      {plan && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-lavender-100 text-lavender-600">
              Preview — not on your calendar yet
            </span>
            <span className="text-[11px] text-ink-500">
              {plan.horizonDays}-day horizon · revision {plan.inputRevision.slice(0, 8)}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-paper p-4 rounded-xl border border-ink-100 shadow-card">
              <span className="text-[11px] font-semibold uppercase text-ink-500">Work remaining</span>
              <div className="text-2xl font-bold text-ink-900 mt-1">
                {plan.totalRemainingMinutes} min
              </div>
            </div>

            <div className="bg-paper p-4 rounded-xl border border-ink-100 shadow-card">
              <span className="text-[11px] font-semibold uppercase text-teal-700">Newly scheduled</span>
              <div className="text-2xl font-bold text-teal-700 mt-1">
                {plan.totalScheduledMinutes} min
              </div>
              <p className="text-[11px] text-ink-500 mt-0.5">{plan.sessions.length} session(s)</p>
            </div>

            <div className="bg-paper p-4 rounded-xl border border-ink-100 shadow-card">
              <span className="text-[11px] font-semibold uppercase text-lavender-600">
                Kept from locks
              </span>
              <div className="text-2xl font-bold text-lavender-600 mt-1">
                {plan.totalPreservedMinutes} min
              </div>
              <p className="text-[11px] text-ink-500 mt-0.5">
                {plan.preservedSessions.length} locked session(s) preserved
              </p>
            </div>

            <div
              className={`p-4 rounded-xl border shadow-card ${
                plan.totalUnscheduledMinutes > 0
                  ? 'bg-ruby-100/40 border-ruby-200'
                  : 'bg-paper border-ink-100'
              }`}
            >
              <span
                className={`text-[11px] font-semibold uppercase ${
                  plan.totalUnscheduledMinutes > 0 ? 'text-ruby-600' : 'text-ink-500'
                }`}
              >
                Could not fit
              </span>
              <div
                className={`text-2xl font-bold mt-1 ${
                  plan.totalUnscheduledMinutes > 0 ? 'text-ruby-600' : 'text-ink-900'
                }`}
              >
                {plan.totalUnscheduledMinutes} min
              </div>
              <p className="text-[11px] text-ink-500 mt-0.5">
                {plan.totalUnscheduledMinutes > 0
                  ? 'See the reasons below'
                  : 'Every remaining minute fits'}
              </p>
            </div>
          </div>

          {plan.taskSummaries.length > 0 && (
            <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6">
              <h2 className="font-bold text-sm text-ink-900 mb-3">Per-task breakdown</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <caption className="sr-only">
                    Remaining, scheduled, preserved and unscheduled minutes for each task
                  </caption>
                  <thead>
                    <tr className="text-left text-ink-500 border-b border-ink-100">
                      <th scope="col" className="py-2 pr-3 font-semibold">Task</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">Remaining</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">Scheduled</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">Locked</th>
                      <th scope="col" className="py-2 font-semibold">Unscheduled</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plan.taskSummaries.map((summary) => (
                      <tr key={summary.taskId} className="border-b border-ink-100 last:border-0">
                        <td className="py-2 pr-3">
                          <span className="font-medium text-ink-900">{summary.taskTitle}</span>
                          {summary.riskReason && (
                            <p className="text-[11px] text-ruby-600 mt-0.5">{summary.riskReason}</p>
                          )}
                        </td>
                        <td className="py-2 pr-3 font-mono text-ink-700">{summary.remainingMinutes}</td>
                        <td className="py-2 pr-3 font-mono text-teal-700">{summary.scheduledMinutes}</td>
                        <td className="py-2 pr-3 font-mono text-lavender-600">{summary.preservedMinutes}</td>
                        <td
                          className={`py-2 font-mono ${
                            summary.unscheduledMinutes > 0 ? 'text-ruby-600 font-bold' : 'text-ink-700'
                          }`}
                        >
                          {summary.unscheduledMinutes}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {plan.conflicts.length > 0 && (
            <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6 space-y-3">
              <h2 className="font-bold text-sm text-ink-900 flex items-center gap-2">
                <AlertTriangle size={16} className="text-ruby-600" aria-hidden="true" />
                Conflicts &amp; capacity risks
              </h2>
              <ul className="space-y-2">
                {plan.conflicts.map((conflict) => (
                  <li
                    key={conflict.id}
                    className="p-3 rounded-lg bg-offwhite border border-ink-100 text-xs space-y-1"
                  >
                    <div className="font-bold text-ink-900">{conflict.title}</div>
                    <div className="text-ink-700">{conflict.description}</div>
                    <div className="text-teal-700 font-semibold">
                      Suggested: {conflict.suggestedAction}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-ink-100 pb-3">
              <div>
                <h2 className="font-bold text-base text-ink-900">Proposed focus sessions</h2>
                <p className="text-xs text-ink-500">
                  Non-overlapping blocks with breaks, inside your availability
                </p>
              </div>

              <button
                type="button"
                onClick={handleApply}
                disabled={applying || plan.sessions.length === 0}
                className="px-4 py-2 rounded-md bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-2 disabled:opacity-50"
              >
                <ShieldCheck size={15} aria-hidden="true" />
                {applying ? 'Applying…' : 'Apply to calendar'}
              </button>
            </div>

            {plan.sessions.length === 0 ? (
              <p className="py-8 text-center text-xs text-ink-500">
                No new sessions were proposed. Everything outstanding is either already locked,
                overdue, or has no remaining capacity.
              </p>
            ) : (
              <ul className="space-y-2">
                {plan.sessions.map((session) => (
                  <li
                    key={session.id}
                    className="p-3.5 rounded-lg border border-lavender-200 bg-lavender-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-ink-900">{session.taskTitle}</div>
                      <div className="text-xs text-ink-700 mt-0.5">
                        {formatShortDate(session.startAt)} ({weekdayShort(session.startAt)}) ·{' '}
                        {formatTimeRange(session.startAt, session.endAt)} ·{' '}
                        <span className="font-mono">{session.minutes} min</span>
                      </div>
                      <p className="text-[11px] text-ink-500 mt-1 leading-snug">
                        {session.explanation}
                      </p>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-lavender-100 text-lavender-600 self-start sm:self-center">
                      Planned
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {!plan && !generating && (
        <div className="bg-paper rounded-xl border border-dashed border-ink-200 p-10 text-center space-y-2">
          <Clock size={22} className="mx-auto text-ink-400" aria-hidden="true" />
          <p className="text-sm text-ink-700">Ready when you are.</p>
          <p className="text-xs text-ink-500">
            Choose how far ahead to plan, then select “Make a study plan”. You can check every block before adding it to your calendar.
          </p>
        </div>
      )}
    </div>
  );
};
