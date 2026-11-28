import { TaskService } from './taskService.js';
import { EventService } from './eventService.js';
import { ConflictService } from './conflictService.js';
import { getDatabase } from '../db/connection.js';

export interface CampusNotification {
  id: string;
  type: 'conflict' | 'overdue' | 'due_soon' | 'draft_review' | 'exam_alert';
  severity: 'urgent' | 'warning' | 'info';
  title: string;
  message: string;
  actionTab: 'calendar' | 'tasks' | 'inbox' | 'planner';
  timestamp: string;
}

export class NotificationService {
  private taskService = new TaskService();
  private eventService = new EventService();
  private conflictService = new ConflictService();
  private db = getDatabase();

  getDerivedNotifications(profileId: string): CampusNotification[] {
    const notifications: CampusNotification[] = [];
    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 3600000);

    const tasks = this.taskService.getAll(profileId);
    const events = this.eventService.getAll(profileId);

    // 1. Conflict Notifications
    const conflicts = this.conflictService.detectEventConflicts(events);
    for (const c of conflicts) {
      notifications.push({
        id: `notif-conflict-${c.id}`,
        type: 'conflict',
        severity: 'urgent',
        title: 'Meeting Collision Detected',
        message: `${c.title} — ${c.description}`,
        actionTab: 'calendar',
        timestamp: now.toISOString(),
      });
    }

    // 2. Overdue & Due Soon Tasks
    for (const t of tasks) {
      if (t.status === 'done' || t.status === 'cancelled') continue;
      if (!t.dueAt) continue;

      const due = new Date(t.dueAt);
      if (due < now) {
        notifications.push({
          id: `notif-overdue-${t.id}`,
          type: 'overdue',
          severity: 'urgent',
          title: `Overdue Assignment: ${t.title}`,
          message: `Due date passed on ${due.toLocaleDateString([], { month: 'short', day: 'numeric' })}. Submit as soon as possible.`,
          actionTab: 'tasks',
          timestamp: now.toISOString(),
        });
      } else if (due <= in24h) {
        notifications.push({
          id: `notif-due24-${t.id}`,
          type: 'due_soon',
          severity: 'warning',
          title: `Due in 24 Hours: ${t.title}`,
          message: `Due at ${due.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Make sure your focus session is scheduled!`,
          actionTab: 'planner',
          timestamp: now.toISOString(),
        });
      }
    }

    // 3. Pending Review Notice Drafts
    const pendingDrafts = this.db
      .prepare('SELECT id, fileLabel, createdAt FROM notices WHERE profileId = ? AND state = ?')
      .all(profileId, 'draft') as any[];

    if (pendingDrafts.length > 0) {
      notifications.push({
        id: `notif-drafts-${pendingDrafts[0].id}`,
        type: 'draft_review',
        severity: 'info',
        title: `${pendingDrafts.length} Unconfirmed Notice Draft${pendingDrafts.length > 1 ? 's' : ''}`,
        message: 'You have extracted announcements waiting for your human verification and save.',
        actionTab: 'inbox',
        timestamp: pendingDrafts[0].createdAt,
      });
    }

    // 4. Upcoming Exams within 72 hours
    const upcomingExams = events.filter((e) => {
      if (e.category !== 'exam') return false;
      const start = new Date(e.startAt);
      return start >= now && start <= new Date(now.getTime() + 72 * 3600000);
    });

    for (const ex of upcomingExams) {
      notifications.push({
        id: `notif-exam-${ex.id}`,
        type: 'exam_alert',
        severity: 'urgent',
        title: `Upcoming Examination: ${ex.title}`,
        message: `Scheduled on ${new Date(ex.startAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} in ${ex.location || 'campus auditorium'}.`,
        actionTab: 'calendar',
        timestamp: now.toISOString(),
      });
    }

    return notifications;
  }
}
