import { getDatabase } from '../db/connection.js';
import { DashboardMetrics, Task, Event } from '@campuspilot/shared';
import { ConflictService } from './conflictService.js';
import { TaskService } from './taskService.js';
import { EventService } from './eventService.js';

export class DashboardService {
  private db = getDatabase();
  private taskService = new TaskService();
  private eventService = new EventService();
  private conflictService = new ConflictService();

  getMetrics(profileId: string): DashboardMetrics {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const in7Days = new Date(now.getTime() + 7 * 86400000);

    const allTasks = this.taskService.getAll(profileId);
    const allEvents = this.eventService.getAll(profileId);

    // Active tasks
    const activeTasks = allTasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled');

    // Due today
    const dueTodayCount = activeTasks.filter((t) => {
      if (t.dueLocalDate === todayStr) return true;
      if (t.dueAt && t.dueAt.slice(0, 10) === todayStr) return true;
      return false;
    }).length;

    // Due next 7 days
    const nextSevenDaysCount = activeTasks.filter((t) => {
      if (!t.dueAt) return false;
      const due = new Date(t.dueAt);
      return due >= now && due <= in7Days;
    }).length;

    // Pending review notices
    const pendingReviewRow = this.db
      .prepare('SELECT COUNT(*) as count FROM notices WHERE profileId = ? AND state = ?')
      .get(profileId, 'draft') as any;
    const pendingReviewCount = Number(pendingReviewRow?.count || 0);

    // Conflicts
    const eventConflicts = this.conflictService.detectEventConflicts(allEvents);
    const deadlineConflicts = this.conflictService.detectTaskDeadlines(allTasks, now);
    const scheduleConflictsCount = eventConflicts.length + deadlineConflicts.length;

    // Urgent tasks
    const urgentTasks = activeTasks
      .filter((t) => t.priority === 'urgent' || t.priority === 'high')
      .slice(0, 5);

    // Today timeline (Events + Planned Sessions for today)
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);

    const todayEvents = allEvents.filter((e) => {
      const start = new Date(e.startAt);
      return start >= todayStart && start <= todayEnd;
    });

    // Query active plan sessions for today
    const activePlan = this.db
      .prepare('SELECT id FROM plans WHERE profileId = ? AND state = ? ORDER BY generatedAt DESC LIMIT 1')
      .get(profileId, 'applied') as any;

    let todaySessions: any[] = [];
    if (activePlan) {
      todaySessions = this.db
        .prepare(`
          SELECT * FROM plan_sessions
          WHERE planId = ? AND startAt >= ? AND startAt <= ?
          ORDER BY startAt ASC
        `)
        .all(activePlan.id, todayStart.toISOString(), todayEnd.toISOString()) as any[];
    }

    const timelineItems = [
      ...todayEvents.map((e) => ({
        kind: 'event' as const,
        id: e.id,
        title: e.title,
        category: e.category,
        startAt: e.startAt,
        endAt: e.endAt,
        location: e.location,
        status: e.status,
      })),
      ...todaySessions.map((s) => ({
        kind: 'session' as const,
        id: s.id,
        title: s.taskTitle,
        category: 'Focus Session',
        startAt: s.startAt,
        endAt: s.endAt,
        location: null,
        status: s.status,
      })),
    ].sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

    // Weekly workload breakdown (next 7 days)
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weeklyWorkloadMinutes: Array<{ date: string; dayName: string; minutes: number }> = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      const dStr = d.toISOString().slice(0, 10);

      // Sum task minutes due on this date
      const minutesOnDay = activeTasks
        .filter((t) => t.dueLocalDate === dStr || (t.dueAt && t.dueAt.slice(0, 10) === dStr))
        .reduce((sum, t) => sum + Math.max(0, t.estimatedMinutes - t.completedMinutes), 0);

      weeklyWorkloadMinutes.push({
        date: dStr,
        dayName: i === 0 ? 'Today' : dayNames[d.getDay()],
        minutes: minutesOnDay,
      });
    }

    return {
      dueTodayCount,
      nextSevenDaysCount,
      pendingReviewCount,
      scheduleConflictsCount,
      urgentTasks,
      todayTimeline: timelineItems,
      weeklyWorkloadMinutes,
    };
  }
}
