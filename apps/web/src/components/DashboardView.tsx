import React from 'react';
import {
  Calendar,
  Clock,
  AlertTriangle,
  FileCheck,
  ArrowRight,
  MapPin,
  ScanText,
  Check,
} from 'lucide-react';
import { DashboardMetrics } from '@campuspilot/shared';
import { describeDue, formatTime, formatTimeRange, remainingMinutes } from '../lib/datetime';

interface DashboardViewProps {
  metrics: DashboardMetrics | null;
  onNavigate: (tab: string) => void;
  onScanNotice: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  metrics,
  onNavigate,
  onScanNotice,
}) => {
  if (!metrics) {
    return (
      <div className="p-8 text-sm text-ink-500">
        No dashboard data yet. Add a task or scan a notice to get started.
      </div>
    );
  }

  const cards = [
    {
      id: 'due-today',
      label: 'Due today',
      value: metrics.dueTodayCount,
      hint: 'Things to finish today',
      icon: Clock,
      tab: 'tasks',
    },
    {
      id: 'next-seven',
      label: 'Due this week',
      value: metrics.nextSevenDaysCount,
      hint: 'Tasks due in the next 7 days',
      icon: Calendar,
      tab: 'tasks',
    },
    {
      id: 'pending-review',
      label: 'Needs review',
      value: metrics.pendingReviewCount,
      hint: 'Notice details waiting for your check',
      icon: FileCheck,
      tab: 'inbox',
    },
    {
      id: 'conflicts',
      label: 'Time clashes',
      value: metrics.scheduleConflictsCount,
      hint:
        metrics.scheduleConflictsCount > 0
          ? 'Two events overlap'
          : 'Nothing overlaps',
      icon: AlertTriangle,
      tab: 'calendar',
      alert: metrics.scheduleConflictsCount > 0,
    },
  ];

  // Bars need a stated scale; use the peak of the week (min 60) so the axis is real.
  const peak = Math.max(60, ...metrics.weeklyWorkloadMinutes.map((d) => d.minutes));
  const roundedPeak = Math.ceil(peak / 30) * 30;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <section className="rounded-2xl bg-[#fffdf7] border border-ink-100 p-5 sm:p-7 shadow-card">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-teal-700">Start here</p>
        <div className="mt-2 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink-900">From campus message to a calmer week.</h2>
            <p className="mt-2 text-sm text-ink-500">Three steps. You review everything before it is saved.</p>
          </div>
          <button type="button" onClick={onScanNotice} className="shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800">
            Add a notice <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
        <ol className="mt-6 grid sm:grid-cols-3 gap-3">
          {[
            { n: '1', title: 'Add a message', detail: 'Paste a class announcement.', icon: ScanText, action: onScanNotice, actionLabel: 'Add notice' },
            { n: '2', title: 'Check the details', detail: 'Review dates and edit them.', icon: Check, action: () => onNavigate('inbox'), actionLabel: 'Review items' },
            { n: '3', title: 'Plan your time', detail: 'Choose study blocks that fit.', icon: Calendar, action: () => onNavigate('planner'), actionLabel: 'Make a plan' },
          ].map(({ n, title, detail, icon: Icon, action, actionLabel }) => (
            <li key={n} className="rounded-xl border border-ink-100 bg-white p-4 flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e9c56a]/35 text-sm font-bold text-ink-900">{n}</span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-ink-900">{title}</h3>
                <p className="mt-1 text-xs text-ink-500">{detail}</p>
                <button type="button" onClick={action} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800">{actionLabel} <ArrowRight size={13} aria-hidden="true" /></button>
              </div>
              <Icon className="hidden xl:block text-teal-700" size={18} aria-hidden="true" />
            </li>
          ))}
        </ol>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onNavigate(card.tab)}
              className={`text-left bg-paper p-5 rounded-xl border shadow-card transition-colors ${
                card.alert
                  ? 'border-ruby-200 bg-ruby-100/30 hover:border-ruby-600'
                  : 'border-ink-100 hover:border-teal-500'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-500">
                  {card.label}
                </span>
                <Icon
                  size={18}
                  aria-hidden="true"
                  className={card.alert ? 'text-ruby-600' : 'text-teal-600'}
                />
              </div>
              <div
                className={`text-3xl font-extrabold ${
                  card.alert ? 'text-ruby-600' : 'text-ink-900'
                }`}
              >
                {card.value}
              </div>
              <p className="text-xs text-ink-500 mt-1 leading-snug">{card.hint}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-bold text-ink-900">
                What needs your attention
                <span className="ml-2 text-xs font-normal text-ink-500">
                  {metrics.urgentTasks.length} item{metrics.urgentTasks.length === 1 ? '' : 's'}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1 shrink-0"
              >
                All tasks <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            {metrics.urgentTasks.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-500">
                No urgent or overdue tasks right now.
              </p>
            ) : (
              <ul className="space-y-3">
                {metrics.urgentTasks.map((task) => (
                  <li
                    key={task.id}
                    className="p-3.5 rounded-lg border border-ink-100 bg-offwhite flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-ink-900 break-words">
                          {task.title}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                            task.priority === 'urgent'
                              ? 'bg-ruby-100 text-ruby-600'
                              : 'bg-gold-100 text-gold-700'
                          }`}
                        >
                          {task.priority}
                        </span>
                      </div>
                      <div className="text-xs text-ink-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {task.courseOrOrganization && (
                          <span className="font-medium text-ink-700">
                            {task.courseOrOrganization}
                          </span>
                        )}
                        <span>{remainingMinutes(task)} min remaining</span>
                        <span>{describeDue(task)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate('planner')}
                      className="shrink-0 self-start sm:self-auto px-3 py-1.5 text-xs font-medium rounded-md bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200"
                    >
                      Plan this
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="font-bold text-ink-900">Today’s schedule</h2>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1 shrink-0"
              >
                Week view <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>

            {metrics.todayTimeline.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-500">
                Nothing scheduled today. Apply a plan from Smart Planner to fill this.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {metrics.todayTimeline.map((item) => (
                  <li
                    key={`${item.kind}-${item.id}`}
                    className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
                      item.kind === 'event'
                        ? 'bg-teal-50 border-teal-200'
                        : 'bg-lavender-50 border-lavender-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-2.5 h-10 rounded-full shrink-0 ${
                          item.kind === 'event' ? 'bg-teal-600' : 'bg-lavender-500'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-ink-900 break-words">
                          {item.title}
                        </div>
                        <div className="text-xs text-ink-700 flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5">
                          <span className="font-medium">
                            {formatTimeRange(item.startAt, item.endAt)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{item.category}</span>
                          {item.location && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="flex items-center gap-1 text-ink-500">
                                <MapPin size={12} aria-hidden="true" />
                                {item.location}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        item.kind === 'event'
                          ? 'bg-teal-100 text-teal-700'
                          : 'bg-lavender-100 text-lavender-600'
                      }`}
                    >
                      {item.kind === 'event' ? 'Fixed' : 'Focus'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="bg-ink-900 rounded-xl p-5 sm:p-6 text-white shadow-card">
            <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center mb-3">
              <ScanText size={20} aria-hidden="true" />
            </div>
            <h2 className="font-bold text-base">Turn a notice into tasks</h2>
            <p className="text-xs text-ink-300 mt-1.5 leading-relaxed">
              Paste an announcement or upload a screenshot. Review every extracted field before
              anything is saved — nothing is written automatically.
            </p>
            <button
              type="button"
              onClick={onScanNotice}
              className="mt-4 w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs rounded-md transition-colors flex items-center justify-center gap-2"
            >
              Open notice inbox <ArrowRight size={14} aria-hidden="true" />
            </button>
          </section>

          <section className="bg-paper rounded-xl border border-ink-100 shadow-card p-5 sm:p-6">
            <h2 className="font-bold text-ink-900 text-sm">7-day workload</h2>
            <p className="text-[11px] text-ink-500 mt-0.5 mb-4">
              Remaining minutes due each day · scale 0–{roundedPeak} min
            </p>

            {metrics.weeklyWorkloadMinutes.every((d) => d.minutes === 0) ? (
              <p className="py-4 text-center text-xs text-ink-500">
                No pending work is due this week.
              </p>
            ) : (
              <ul className="space-y-3">
                {metrics.weeklyWorkloadMinutes.map((day) => {
                  const pct = Math.min(100, Math.round((day.minutes / roundedPeak) * 100));
                  return (
                    <li key={day.date} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-ink-700">{day.dayName}</span>
                        <span className="text-ink-500 font-mono">{day.minutes} min</span>
                      </div>
                      <div
                        className="w-full bg-ink-100 rounded-full h-2 overflow-hidden"
                        role="img"
                        aria-label={`${day.dayName}: ${day.minutes} minutes of remaining work`}
                      >
                        <div
                          className="bg-teal-600 h-2 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
