import React, { useEffect, useState } from 'react';
import { AlertTriangle, Sparkles, Info, RefreshCw } from 'lucide-react';
import { api, ApiError } from '../api';

interface Forecast {
  forecastSummary: string;
  crunchDays: Array<{ date: string; dayName: string; minutes: number }>;
  burnoutRisk: 'LOW' | 'MODERATE' | 'HIGH';
  overdueCount: number;
  recommendation: string;
  source: 'gemini' | 'deterministic';
  sourceNote: string;
}

export const AnalyticsView: React.FC = () => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingForecast, setLoadingForecast] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setAnalytics(await api.getAnalytics());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const runForecast = async () => {
    setLoadingForecast(true);
    setError(null);
    try {
      setForecast(await api.getAiWorkloadForecast());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not build a forecast.');
    } finally {
      setLoadingForecast(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 space-y-4" aria-busy="true">
        <div className="h-24 rounded-xl bg-ink-100/70 animate-pulse" />
        <div className="h-40 rounded-xl bg-ink-100/70 animate-pulse" />
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="p-6">
        <div className="rounded-md border border-ruby-200 bg-ruby-100 p-4 text-xs text-ruby-700">
          <p className="font-semibold">Could not load analytics</p>
          <p className="mt-1">{error}</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 px-3 py-1.5 rounded-md bg-ruby-600 text-white font-semibold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const categoryEntries = Object.entries(analytics.categoryMinutes ?? {}) as Array<[string, number]>;
  const peakMinutes = Math.max(1, ...categoryEntries.map(([, minutes]) => minutes));

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink-900 tracking-tight">Analytics</h1>
          <p className="text-xs text-ink-500 mt-0.5">
            Every figure is computed from your saved tasks, sessions and deadlines.
          </p>
        </div>

        <button
          type="button"
          onClick={runForecast}
          disabled={loadingForecast}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-md text-xs font-bold disabled:opacity-50 shrink-0"
        >
          {loadingForecast ? (
            <RefreshCw size={15} className="animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles size={15} aria-hidden="true" />
          )}
          {loadingForecast ? 'Building forecast…' : 'Build workload forecast'}
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-ruby-200 bg-ruby-100 px-3 py-2 text-xs text-ruby-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-paper p-4 rounded-xl border border-ink-100 shadow-card">
          <span className="text-[11px] font-semibold uppercase text-ink-500">Completion rate</span>
          <div className="text-2xl font-bold text-teal-700 mt-1">
            {analytics.completionRate === null ? '—' : `${analytics.completionRate}%`}
          </div>
          <p className="text-[11px] text-ink-500 mt-0.5">{analytics.completionRateLabel}</p>
        </div>

        <div className="bg-paper p-4 rounded-xl border border-ink-100 shadow-card">
          <span className="text-[11px] font-semibold uppercase text-ink-500">Open tasks</span>
          <div className="text-2xl font-bold text-ink-900 mt-1">{analytics.activeTasks}</div>
          <p className="text-[11px] text-ink-500 mt-0.5">
            {analytics.completedTasks} completed of {analytics.totalTasks} total
          </p>
        </div>

        <div className="bg-paper p-4 rounded-xl border border-ink-100 shadow-card">
          <span className="text-[11px] font-semibold uppercase text-ink-500">Remaining effort</span>
          <div className="text-2xl font-bold text-ink-900 mt-1">{analytics.remainingMinutes} min</div>
          <p className="text-[11px] text-ink-500 mt-0.5">Estimated − completed, open tasks only</p>
        </div>

        <div
          className={`p-4 rounded-xl border shadow-card ${
            analytics.overdueCount > 0 ? 'bg-ruby-100/40 border-ruby-200' : 'bg-paper border-ink-100'
          }`}
        >
          <span
            className={`text-[11px] font-semibold uppercase ${
              analytics.overdueCount > 0 ? 'text-ruby-600' : 'text-ink-500'
            }`}
          >
            Overdue tasks
          </span>
          <div
            className={`text-2xl font-bold mt-1 ${
              analytics.overdueCount > 0 ? 'text-ruby-600' : 'text-ink-900'
            }`}
          >
            {analytics.overdueCount}
          </div>
          <p className="text-[11px] text-ink-500 mt-0.5">
            {analytics.overdueCount > 0 ? 'Past their deadline and still open' : 'Nothing overdue'}
          </p>
        </div>
      </div>

      {forecast && (
        <section className="bg-ink-900 text-white rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700 pb-3">
            <h2 className="font-bold text-sm">
              Workload forecast ·{' '}
              <span className="font-normal text-ink-300">
                {forecast.source === 'gemini' ? 'phrasing by Gemini' : 'rule-based'}
              </span>
            </h2>
            <span
              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                forecast.burnoutRisk === 'HIGH'
                  ? 'bg-ruby-600 text-white'
                  : 'bg-teal-600 text-white'
              }`}
            >
              Load: {forecast.burnoutRisk}
            </span>
          </div>

          <p className="text-xs text-ink-100 leading-relaxed">{forecast.forecastSummary}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-ink-800 p-3 rounded-lg border border-ink-700">
              <span className="font-semibold text-teal-200 block mb-1.5">Busiest upcoming days</span>
              {forecast.crunchDays.length === 0 ? (
                <p className="text-ink-300">No work is due in the next week.</p>
              ) : (
                <ul className="space-y-1 text-ink-100">
                  {forecast.crunchDays.map((day) => (
                    <li key={day.date} className="flex justify-between gap-3">
                      <span>
                        {day.dayName} · {day.date}
                      </span>
                      <span className="font-mono">{day.minutes} min</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="bg-ink-800 p-3 rounded-lg border border-ink-700">
              <span className="font-semibold text-teal-200 block mb-1.5">Recommendation</span>
              <p className="text-ink-100 leading-relaxed">{forecast.recommendation}</p>
            </div>
          </div>

          <p className="text-[11px] text-ink-300 italic flex items-start gap-1">
            <Info size={11} className="mt-0.5 shrink-0" aria-hidden="true" />
            {forecast.sourceNote}
          </p>
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5">
          <h2 className="font-bold text-sm text-ink-900 mb-3">Remaining work by category</h2>
          {categoryEntries.length === 0 ? (
            <p className="py-6 text-center text-xs text-ink-500">
              No open tasks with a category yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {categoryEntries
                .sort((a, b) => b[1] - a[1])
                .map(([category, minutes]) => {
                  const pct = Math.round((minutes / peakMinutes) * 100);
                  return (
                    <li key={category} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-ink-700 capitalize">
                          {category.replace('_', ' ')}
                        </span>
                        <span className="text-ink-500 font-mono">{minutes} min</span>
                      </div>
                      <div
                        className="w-full bg-ink-100 rounded-full h-2 overflow-hidden"
                        role="img"
                        aria-label={`${category}: ${minutes} minutes remaining`}
                      >
                        <div className="bg-teal-600 h-2 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}
        </section>

        <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5">
          <h2 className="font-bold text-sm text-ink-900 mb-3">Open tasks by priority</h2>
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-ruby-100/60 border border-ruby-200">
              <dt className="font-semibold text-ruby-700">Urgent</dt>
              <dd className="text-2xl font-bold text-ruby-700 mt-1">
                {analytics.priorityCounts.urgent}
              </dd>
            </div>
            <div className="p-3 rounded-lg bg-gold-100/70 border border-gold-200">
              <dt className="font-semibold text-gold-700">High</dt>
              <dd className="text-2xl font-bold text-gold-700 mt-1">
                {analytics.priorityCounts.high}
              </dd>
            </div>
            <div className="p-3 rounded-lg bg-teal-50 border border-teal-200">
              <dt className="font-semibold text-teal-700">Normal</dt>
              <dd className="text-2xl font-bold text-teal-700 mt-1">
                {analytics.priorityCounts.normal}
              </dd>
            </div>
            <div className="p-3 rounded-lg bg-offwhite border border-ink-100">
              <dt className="font-semibold text-ink-600">Low</dt>
              <dd className="text-2xl font-bold text-ink-800 mt-1">
                {analytics.priorityCounts.low}
              </dd>
            </div>
          </dl>

          <div className="mt-4 pt-3 border-t border-ink-100 text-[11px] text-ink-500 space-y-1">
            <p className="flex items-start gap-1.5">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
              Session minutes are only counted when you complete a focus block.
            </p>
            <p>Focus sessions logged: {analytics.focusSessionCount}</p>
          </div>
        </section>
      </div>
    </div>
  );
};
