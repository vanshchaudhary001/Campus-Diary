import { getDatabase } from '../db/connection.js';
import { TaskService } from './taskService.js';
import { EventService } from './eventService.js';
import { generateAiJson, isAiConfigured, getAiProviderInfo } from '../providers/aiClient.js';
import { localDateKey } from './timezone.js';

export type ForecastSource = 'gemini' | 'covexcode' | 'deterministic';

export class AnalyticsService {
  private db = getDatabase();
  private taskService = new TaskService();
  private eventService = new EventService();
  private timezone = 'Asia/Kolkata';

  getComprehensiveAnalytics(profileId: string) {
    const tasks = this.taskService.getAll(profileId);
    const events = this.eventService.getAll(profileId);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => t.status === 'done').length;
    const activeTasks = tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled').length;
    // Denominator is explicitly the number of tasks, shown in the UI next to the value.
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : null;

    const totalEstimatedMinutes = tasks.reduce((acc, t) => acc + t.estimatedMinutes, 0);
    const totalCompletedMinutes = tasks.reduce((acc, t) => acc + t.completedMinutes, 0);
    const remainingMinutes = tasks
      .filter((t) => t.status !== 'done' && t.status !== 'cancelled')
      .reduce((acc, t) => acc + Math.max(0, t.estimatedMinutes - t.completedMinutes), 0);

    const focusRows = this.db
      .prepare('SELECT * FROM focus_sessions WHERE profileId = ? ORDER BY completedAt DESC')
      .all(profileId) as any[];

    const focusSessionMinutes = focusRows.reduce((acc, f) => acc + f.minutesSpent, 0);

    const categoryCounts: Record<string, number> = {};
    const categoryMinutes: Record<string, number> = {};

    for (const t of tasks) {
      if (t.status === 'done' || t.status === 'cancelled') continue;
      categoryCounts[t.category] = (categoryCounts[t.category] || 0) + 1;
      categoryMinutes[t.category] =
        (categoryMinutes[t.category] || 0) + Math.max(0, t.estimatedMinutes - t.completedMinutes);
    }

    const priorityCounts: Record<string, number> = { urgent: 0, high: 0, normal: 0, low: 0 };
    for (const t of tasks) {
      if (t.status !== 'done' && t.status !== 'cancelled') {
        priorityCounts[t.priority] = (priorityCounts[t.priority] || 0) + 1;
      }
    }

    const now = new Date();
    const overdueCount = tasks.filter(
      (t) =>
        t.status !== 'done' &&
        t.status !== 'cancelled' &&
        ((t.dueAt && new Date(t.dueAt) < now) ||
          (t.dueLocalDate && t.dueLocalDate < localDateKey(now, this.timezone)))
    ).length;

    const dailyWorkload = this.buildDailyWorkload(tasks);
    const peakDayMinutes = dailyWorkload.reduce((max, d) => Math.max(max, d.minutes), 0);

    return {
      totalTasks,
      completedTasks,
      activeTasks,
      completionRate,
      completionRateLabel:
        totalTasks > 0 ? `${completedTasks} of ${totalTasks} tasks completed` : 'No tasks yet',
      totalEstimatedMinutes,
      totalCompletedMinutes,
      remainingMinutes,
      focusSessionMinutes,
      focusSessionCount: focusRows.length,
      categoryCounts,
      categoryMinutes,
      priorityCounts,
      overdueCount,
      eventCount: events.length,
      dailyWorkload,
      peakDayMinutes,
      recentFocusSessions: focusRows.slice(0, 5),
    };
  }

  /** Remaining minutes bucketed by the local due date, next 7 days. */
  private buildDailyWorkload(tasks: ReturnType<TaskService['getAll']>) {
    const now = new Date();
    const tz = this.timezone;
    const buckets = new Map<string, number>();
    const labels = new Map<string, string>();

    for (let offset = 0; offset < 7; offset++) {
      const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset, 12));
      // Derive the local date string from the current instant shifted by whole days.
      const shifted = new Date(now.getTime() + offset * 86_400_000);
      const key = localDateKey(shifted, tz);
      buckets.set(key, 0);
      labels.set(
        key,
        new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short' }).format(shifted)
      );
    }

    for (const task of tasks) {
      if (task.status === 'done' || task.status === 'cancelled') continue;
      const key = task.dueAt ? localDateKey(new Date(task.dueAt), tz) : task.dueLocalDate;
      if (!key || !buckets.has(key)) continue;
      buckets.set(key, (buckets.get(key) ?? 0) + Math.max(0, task.estimatedMinutes - task.completedMinutes));
    }

    return [...buckets.entries()].map(([date, minutes]) => ({
      date,
      dayName: labels.get(date) ?? date,
      minutes,
    }));
  }

  /**
   * Workload forecast. Every field is derived from real rows; Gemini is used only
   * to rephrase when configured, and the response always states its source.
   */
  async getAiWorkloadForecast(profileId: string) {
    const stats = this.getComprehensiveAnalytics(profileId);

    const crunchDays = stats.dailyWorkload
      .filter((d) => d.minutes > 0)
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 3)
      .map((d) => ({ date: d.date, dayName: d.dayName, minutes: d.minutes }));

    const burnoutRisk =
      stats.remainingMinutes === 0
        ? 'LOW'
        : stats.peakDayMinutes > 240 || stats.overdueCount > 1
          ? 'HIGH'
          : stats.peakDayMinutes > 120
            ? 'MODERATE'
            : 'LOW';

    const deterministic = {
      forecastSummary:
        stats.remainingMinutes === 0
          ? 'No outstanding work is recorded right now.'
          : `${stats.remainingMinutes} minutes of work remain across ${stats.activeTasks} open task${stats.activeTasks === 1 ? '' : 's'}. The busiest upcoming day carries ${stats.peakDayMinutes} minutes of work${crunchDays[0] ? ` (${crunchDays[0].dayName}, ${crunchDays[0].date})` : ''}.`,
      crunchDays,
      burnoutRisk,
      overdueCount: stats.overdueCount,
      recommendation:
        stats.overdueCount > 0
          ? `Resolve ${stats.overdueCount} overdue task${stats.overdueCount === 1 ? '' : 's'} first — either submit late or move the deadline to a date you can hit.`
          : stats.peakDayMinutes > 240
            ? 'Spread work off the peak day: add availability on a lighter day and regenerate the plan.'
            : 'Workload is spread reasonably; no action is required right now.',
      source: 'deterministic' as ForecastSource,
      sourceNote: 'Derived from your saved tasks and deadlines. No AI model was called.',
    };

    if (!isAiConfigured() || stats.remainingMinutes === 0) return deterministic;

    const providerInfo = getAiProviderInfo();

    try {
      const raw = (await generateAiJson({
        system: `Rewrite a workload forecast using ONLY the supplied numbers. Do not invent tasks, days or figures.
Return JSON: {"forecastSummary": string, "recommendation": string, "burnoutRisk": "LOW"|"MODERATE"|"HIGH"}.`,
        user: JSON.stringify({
          remainingMinutes: stats.remainingMinutes,
          activeTasks: stats.activeTasks,
          overdueCount: stats.overdueCount,
          peakDayMinutes: stats.peakDayMinutes,
          dailyWorkload: stats.dailyWorkload,
        }),
        maxOutputTokens: 400,
      })) as any;

      if (typeof raw?.forecastSummary !== 'string') return deterministic;

      return {
        ...deterministic,
        forecastSummary: String(raw.forecastSummary).slice(0, 600),
        recommendation:
          typeof raw.recommendation === 'string'
            ? raw.recommendation.slice(0, 600)
            : deterministic.recommendation,
        source: (providerInfo.provider === 'covexcode' ? 'covexcode' : 'gemini') as ForecastSource,
        sourceNote: `Rephrased by ${providerInfo.provider === 'covexcode' ? 'CovexCode DeepSeek' : 'Gemini'} from computed numbers. The figures themselves are deterministic.`,
      };
    } catch {
      return deterministic;
    }
  }
}
