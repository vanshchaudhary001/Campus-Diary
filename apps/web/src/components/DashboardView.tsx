import React from 'react';
import {
  Calendar,
  Clock,
  AlertTriangle,
  FileCheck,
  ArrowRight,
  CheckCircle2,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { DashboardMetrics } from '@campuspilot/shared';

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
      <div className="p-8 flex items-center justify-center text-ink-500 text-sm">
        Loading real-time campus metrics...
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigate('tasks')}
          className="bg-white p-5 rounded-xl border border-ink-100 shadow-sm hover:border-teal-500 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between text-ink-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Due Today</span>
            <Clock size={18} className="text-teal-600" />
          </div>
          <div className="text-3xl font-extrabold text-ink-900">{metrics.dueTodayCount}</div>
          <p className="text-xs text-ink-500 mt-1">Assignments / tasks due before midnight</p>
        </div>

        <div
          onClick={() => onNavigate('tasks')}
          className="bg-white p-5 rounded-xl border border-ink-100 shadow-sm hover:border-teal-500 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between text-ink-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Next 7 Days</span>
            <Calendar size={18} className="text-teal-600" />
          </div>
          <div className="text-3xl font-extrabold text-ink-900">{metrics.nextSevenDaysCount}</div>
          <p className="text-xs text-ink-500 mt-1">Upcoming deadlines this week</p>
        </div>

        <div
          onClick={() => onNavigate('inbox')}
          className="bg-white p-5 rounded-xl border border-ink-100 shadow-sm hover:border-teal-500 cursor-pointer transition-all"
        >
          <div className="flex items-center justify-between text-ink-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Pending Review</span>
            <FileCheck size={18} className="text-lavender-500" />
          </div>
          <div className="text-3xl font-extrabold text-ink-900">{metrics.pendingReviewCount}</div>
          <p className="text-xs text-ink-500 mt-1">Extracted notice drafts awaiting confirmation</p>
        </div>

        <div
          onClick={() => onNavigate('calendar')}
          className={`p-5 rounded-xl border shadow-sm cursor-pointer transition-all ${
            metrics.scheduleConflictsCount > 0
              ? 'bg-ruby-100/40 border-ruby-600/30 hover:border-ruby-600'
              : 'bg-white border-ink-100 hover:border-teal-500'
          }`}
        >
          <div className="flex items-center justify-between text-ink-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Schedule Conflicts</span>
            <AlertTriangle
              size={18}
              className={metrics.scheduleConflictsCount > 0 ? 'text-ruby-600' : 'text-teal-600'}
            />
          </div>
          <div
            className={`text-3xl font-extrabold ${
              metrics.scheduleConflictsCount > 0 ? 'text-ruby-600' : 'text-ink-900'
            }`}
          >
            {metrics.scheduleConflictsCount}
          </div>
          <p className="text-xs text-ink-500 mt-1">
            {metrics.scheduleConflictsCount > 0
              ? 'Colliding meetings or tight deadlines detected'
              : 'All scheduled commitments conflict-free'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Attention Items & Today's Timeline */}
        <div className="lg:col-span-2 space-y-6">
          {/* What Needs Your Attention */}
          <div className="bg-white rounded-xl border border-ink-100 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-ink-900 flex items-center gap-2">
                <span>What Needs Your Attention</span>
                <span className="text-xs font-normal text-ink-500">
                  ({metrics.urgentTasks.length} urgent obligations)
                </span>
              </h2>
              <button
                onClick={() => onNavigate('tasks')}
                className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1"
              >
                <span>View all tasks</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="space-y-3">
              {metrics.urgentTasks.length === 0 ? (
                <div className="py-6 text-center text-xs text-ink-500">
                  No urgent or overdue tasks. Great job staying ahead!
                </div>
              ) : (
                metrics.urgentTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-lg border border-ink-100 hover:border-teal-200 bg-offwhite/50 flex items-center justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-ink-900">{t.title}</span>
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-ruby-100 text-ruby-600">
                          {t.priority}
                        </span>
                      </div>
                      <div className="text-xs text-ink-500 flex items-center gap-3">
                        {t.courseOrOrganization && (
                          <span className="font-medium text-ink-700">{t.courseOrOrganization}</span>
                        )}
                        <span>Est: {t.estimatedMinutes}m</span>
                        {t.dueAt && (
                          <span className="text-ruby-600 font-medium">
                            Due: {new Date(t.dueAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => onNavigate('planner')}
                      className="shrink-0 px-3 py-1.5 text-xs font-medium rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 border border-teal-200 transition-colors"
                    >
                      Plan Focus
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Today's Timeline */}
          <div className="bg-white rounded-xl border border-ink-100 p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-ink-900">Today's Schedule & Timeline</h2>
              <button
                onClick={() => onNavigate('calendar')}
                className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1"
              >
                <span>Full week calendar</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="space-y-3">
              {metrics.todayTimeline.length === 0 ? (
                <div className="py-8 text-center text-xs text-ink-500">
                  No classes or study sessions scheduled for today yet. Use Smart Planner to generate today's schedule!
                </div>
              ) : (
                metrics.todayTimeline.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-lg border flex items-center justify-between gap-4 ${
                      item.kind === 'event'
                        ? 'bg-teal-50/40 border-teal-200/70'
                        : 'bg-lavender-50/50 border-lavender-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-2.5 h-10 rounded-full ${
                          item.kind === 'event' ? 'bg-teal-600' : 'bg-lavender-500'
                        }`}
                      />
                      <div>
                        <div className="font-semibold text-sm text-ink-900">{item.title}</div>
                        <div className="text-xs text-ink-500 flex items-center gap-2 mt-0.5">
                          <span className="font-medium text-ink-700">
                            {new Date(item.startAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} -{' '}
                            {new Date(item.endAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span>•</span>
                          <span className="capitalize">{item.category}</span>
                          {item.location && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1">
                                <MapPin size={12} />
                                {item.location}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        item.kind === 'event'
                          ? 'bg-teal-100 text-teal-700'
                          : 'bg-lavender-100 text-lavender-500'
                      }`}
                    >
                      {item.kind === 'event' ? 'Fixed Class' : 'Focus Session'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Col: Weekly Workload & Quick Hero Scanner CTA */}
        <div className="space-y-6">
          {/* Quick Notice Scanner Hero Card */}
          <div className="bg-gradient-to-br from-teal-700 to-ink-900 rounded-xl p-6 text-white shadow-md">
            <div className="w-10 h-10 rounded-lg bg-teal-500/20 border border-teal-400/30 flex items-center justify-center mb-3">
              <Sparkles size={20} className="text-teal-200" />
            </div>
            <h3 className="font-bold text-base tracking-tight">AI Notice Scanner</h3>
            <p className="text-xs text-teal-100/90 mt-1.5 leading-relaxed">
              Don't manually retype notices from WhatsApp or portal screenshots. Paste or upload, let DeepSeek extract obligations, verify them, and save!
            </p>
            <button
              onClick={onScanNotice}
              className="mt-4 w-full py-2.5 px-4 bg-teal-500 hover:bg-teal-400 text-ink-900 font-bold text-xs rounded-lg shadow transition-colors flex items-center justify-center gap-2"
            >
              <span>Scan Notice Now</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* 7-Day Workload Bar Breakdown */}
          <div className="bg-white rounded-xl border border-ink-100 p-6 shadow-sm">
            <h3 className="font-bold text-ink-900 text-sm mb-4">7-Day Academic Workload</h3>
            <div className="space-y-3">
              {metrics.weeklyWorkloadMinutes.map((day) => {
                const max = 300;
                const pct = Math.min(100, Math.round((day.minutes / max) * 100));
                return (
                  <div key={day.date} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-ink-700">{day.dayName}</span>
                      <span className="text-ink-500 font-mono">{day.minutes} min</span>
                    </div>
                    <div className="w-full bg-ink-100 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-teal-600 h-2 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-ink-500 mt-4 leading-normal">
              Computed from pending assignment durations due across the upcoming week.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
