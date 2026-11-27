import React, { useState } from 'react';
import { PlanResult } from '@campuspilot/shared';
import { Sparkles, CheckCircle2, Clock, AlertTriangle, ArrowRight, ShieldCheck } from 'lucide-react';
import { api } from '../api';

interface PlannerViewProps {
  onPlanApplied: () => void;
}

export const PlannerView: React.FC<PlannerViewProps> = ({ onPlanApplied }) => {
  const [horizonDays, setHorizonDays] = useState(7);
  const [maxDailyFocus, setMaxDailyFocus] = useState(180);
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [plan, setPlan] = useState<PlanResult | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleGenerate = async () => {
    setGenerating(true);
    setSuccessMessage(null);
    try {
      const res = await api.previewPlan({
        horizonDays,
        maxDailyFocusMinutes: maxDailyFocus,
      });
      setPlan(res);
    } catch (err: any) {
      alert(`Planning failed: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleApply = async () => {
    if (!plan) return;
    setApplying(true);
    try {
      await api.applyPlan(plan.id, plan.inputRevision, plan.sessions);
      setSuccessMessage(`Successfully applied ${plan.sessions.length} study sessions to your calendar!`);
      onPlanApplied();
    } catch (err: any) {
      alert(`Apply failed: ${err.message}`);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="bg-white rounded-xl border border-ink-100 p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-ink-900 tracking-tight">Deterministic Smart Planner</h1>
            <span className="text-xs px-2 py-0.5 rounded bg-lavender-100 text-lavender-500 font-bold">
              Constraint Engine
            </span>
          </div>
          <p className="text-xs text-ink-500 mt-1">
            Computes a realistic, conflict-free study schedule respecting classes, deadlines, and daily focus limits.
          </p>
        </div>

        <button
          onClick={handleGenerate}
          disabled={generating}
          className="px-6 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-2 disabled:opacity-50"
        >
          <Sparkles size={16} />
          <span>{generating ? 'Computing Constraints...' : 'Generate Plan'}</span>
        </button>
      </div>

      {/* Configuration Controls */}
      <div className="bg-white rounded-xl border border-ink-100 p-6 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
        <div>
          <label className="font-semibold text-ink-700 block mb-1">Planning Horizon</label>
          <select
            value={horizonDays}
            onChange={(e) => setHorizonDays(Number(e.target.value))}
            className="w-full px-3 py-2 border border-ink-100 rounded-lg bg-white"
          >
            <option value={1}>Today Only (1 Day)</option>
            <option value={3}>Next 3 Days</option>
            <option value={7}>Full Week (7 Days)</option>
            <option value={14}>Two Weeks (14 Days)</option>
          </select>
          <p className="text-[11px] text-ink-500 mt-1">Allocates tasks falling due inside this window.</p>
        </div>

        <div>
          <label className="font-semibold text-ink-700 block mb-1">Max Daily Focus Time</label>
          <select
            value={maxDailyFocus}
            onChange={(e) => setMaxDailyFocus(Number(e.target.value))}
            className="w-full px-3 py-2 border border-ink-100 rounded-lg bg-white"
          >
            <option value={120}>2 Hours (120 min)</option>
            <option value={180}>3 Hours (180 min - Standard)</option>
            <option value={240}>4 Hours (240 min)</option>
            <option value={360}>6 Hours (360 min - Intensive)</option>
          </select>
          <p className="text-[11px] text-ink-500 mt-1">Hard cap to prevent burnout and respect sleep.</p>
        </div>

        <div>
          <label className="font-semibold text-ink-700 block mb-1">Focus Session Chunking</label>
          <div className="p-2 border border-ink-100 rounded-lg bg-offwhite/50 text-ink-700 font-mono">
            30m - 60m chunks + 10m breaks
          </div>
          <p className="text-[11px] text-ink-500 mt-1">Enforces cognitive rest between study sessions.</p>
        </div>
      </div>

      {successMessage && (
        <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 size={18} className="text-teal-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Plan Output Preview */}
      {plan && (
        <div className="space-y-6">
          {/* Diagnostics Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-xl border border-ink-100 shadow-sm">
              <span className="text-xs font-semibold text-ink-500 uppercase">Total Work Needed</span>
              <div className="text-2xl font-bold text-ink-900 mt-1">{plan.totalRemainingMinutes} min</div>
              <p className="text-xs text-ink-500 mt-0.5">Sum of pending assignment work</p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-ink-100 shadow-sm">
              <span className="text-xs font-semibold text-teal-600 uppercase">Feasibly Scheduled</span>
              <div className="text-2xl font-bold text-teal-600 mt-1">{plan.totalScheduledMinutes} min</div>
              <p className="text-xs text-ink-500 mt-0.5">{plan.sessions.length} focus sessions allocated</p>
            </div>

            <div className={`p-5 rounded-xl border shadow-sm ${plan.totalUnscheduledMinutes > 0 ? 'bg-ruby-100/40 border-ruby-200' : 'bg-white border-ink-100'}`}>
              <span className={`text-xs font-semibold uppercase ${plan.totalUnscheduledMinutes > 0 ? 'text-ruby-600' : 'text-ink-500'}`}>
                Unscheduled Minutes
              </span>
              <div className={`text-2xl font-bold mt-1 ${plan.totalUnscheduledMinutes > 0 ? 'text-ruby-600' : 'text-ink-900'}`}>
                {plan.totalUnscheduledMinutes} min
              </div>
              <p className="text-xs text-ink-500 mt-0.5">
                {plan.totalUnscheduledMinutes > 0 ? 'Exceeds availability or due date passed' : 'All obligations fully scheduled!'}
              </p>
            </div>
          </div>

          {/* Actionable Risk Explanations if any */}
          {plan.conflicts.length > 0 && (
            <div className="bg-white rounded-xl border border-ink-100 p-6 shadow-sm space-y-3">
              <h3 className="font-bold text-sm text-ink-900 flex items-center gap-2">
                <AlertTriangle size={16} className="text-ruby-600" />
                <span>Detected Bottlenecks & Capacity Risks</span>
              </h3>
              <div className="space-y-2">
                {plan.conflicts.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg bg-offwhite border border-ink-100 text-xs space-y-1">
                    <div className="font-bold text-ink-900">{c.title}</div>
                    <div className="text-ink-600">{c.description}</div>
                    <div className="text-teal-700 font-semibold">Recommended: {c.suggestedAction}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Proposed Sessions List & Apply Button */}
          <div className="bg-white rounded-xl border border-ink-100 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-ink-100 pb-4">
              <div>
                <h3 className="font-bold text-base text-ink-900">Proposed Focus Work Sessions</h3>
                <p className="text-xs text-ink-500">Non-overlapping, break-buffered study blocks</p>
              </div>

              <button
                onClick={handleApply}
                disabled={applying || plan.sessions.length === 0}
                className="px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-sm transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                <ShieldCheck size={16} />
                <span>{applying ? 'Applying...' : 'Apply Plan to Calendar'}</span>
              </button>
            </div>

            {plan.sessions.length === 0 ? (
              <div className="py-8 text-center text-xs text-ink-500">
                No new sessions needed or no tasks can fit within current parameters.
              </div>
            ) : (
              <div className="space-y-2.5">
                {plan.sessions.map((s, sIdx) => (
                  <div
                    key={s.id || sIdx}
                    className="p-3.5 rounded-lg border border-lavender-100 bg-lavender-50/40 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="font-semibold text-sm text-ink-900">{s.taskTitle}</div>
                      <div className="text-xs text-ink-500 flex items-center gap-3">
                        <span className="font-medium text-ink-700">
                          {new Date(s.startAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })} -{' '}
                          {new Date(s.endAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <span className="font-mono text-lavender-600 font-bold">{s.minutes} min</span>
                        <span>•</span>
                        <span className="italic">{s.explanation}</span>
                      </div>
                    </div>

                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-lavender-100 text-lavender-500">
                      Planned
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
