import {
  Event,
  Task,
  ProfilePreferences,
  PlanResult,
  ProposedSession,
  TaskAllocationSummary,
  Conflict,
} from '@campuspilot/shared';
import { ConflictService } from './conflictService.js';
import crypto from 'node:crypto';

interface Interval {
  start: number; // epoch ms
  end: number; // epoch ms
}

export class SchedulerService {
  private conflictService = new ConflictService();

  /**
   * Deterministically generates a conflict-free study and work plan
   */
  generatePlan(
    profileId: string,
    tasks: Task[],
    events: Event[],
    preferences: ProfilePreferences,
    horizonDays: number = 7,
    startDate: Date = new Date()
  ): PlanResult {
    const planId = crypto.randomUUID();
    const now = startDate;
    const nowMs = now.getTime();

    // Horizon definition [now, now + horizonDays]
    const horizonEnd = new Date(now);
    horizonEnd.setDate(horizonEnd.getDate() + horizonDays);
    horizonEnd.setHours(23, 59, 59, 999);
    const horizonEndMs = horizonEnd.getTime();

    // 1. Detect pairwise fixed event collisions
    const eventConflicts = this.conflictService.detectEventConflicts(events);
    const taskDeadlineConflicts = this.conflictService.detectTaskDeadlines(tasks, now);

    // 2. Blocked intervals (Fixed events inside the horizon)
    const blockedIntervals: Interval[] = events
      .filter((e) => e.status !== 'cancelled')
      .map((e) => ({
        start: Math.max(nowMs, new Date(e.startAt).getTime()),
        end: Math.min(horizonEndMs, new Date(e.endAt).getTime()),
      }))
      .filter((i) => i.end > i.start);

    // Merge overlapping blocked intervals to avoid double-subtraction
    const mergedBlocked = this.mergeIntervals(blockedIntervals);

    // 3. Compute daily availability windows
    const dailyFreeWindows = this.computeDailyFreeWindows(
      now,
      horizonDays,
      preferences,
      mergedBlocked
    );

    // 4. Filter & sort actionable tasks:
    // Sort primarily by:
    //  a) Has deadline vs undated
    //  b) Earlier deadline first
    //  c) Urgency/Priority (urgent > high > normal > low)
    //  d) Tie-break by stable task ID
    const priorityWeights: Record<string, number> = { urgent: 4, high: 3, normal: 2, low: 1 };

    const candidates = tasks
      .filter((t) => t.status !== 'done' && t.status !== 'cancelled')
      .map((t) => ({
        ...t,
        remainingMinutes: Math.max(0, t.estimatedMinutes - t.completedMinutes),
      }))
      .filter((t) => t.remainingMinutes > 0)
      .sort((a, b) => {
        if (a.dueAt && b.dueAt) {
          const diff = new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
          if (diff !== 0) return diff;
        } else if (a.dueAt && !b.dueAt) {
          return -1;
        } else if (!a.dueAt && b.dueAt) {
          return 1;
        }

        const prioDiff = (priorityWeights[b.priority] || 1) - (priorityWeights[a.priority] || 1);
        if (prioDiff !== 0) return prioDiff;

        return a.id.localeCompare(b.id);
      });

    // 5. Allocation parameters
    const minChunk = preferences.minChunkMinutes || 30;
    const maxChunk = preferences.maxChunkMinutes || 60;
    const breakBuffer = preferences.breakMinutes || 10;
    const maxDailyFocus = preferences.maxDailyFocusedMinutes || 180;

    const proposedSessions: ProposedSession[] = [];
    const taskSummaries: TaskAllocationSummary[] = [];
    const capacityConflicts: Conflict[] = [];

    // Track daily allocated minutes to respect maxDailyFocusedMinutes
    const dailyAllocatedMinutes = new Map<string, number>();

    for (const task of candidates) {
      let needed = task.remainingMinutes;
      let scheduledForTask = 0;
      const taskDueMs = task.dueAt ? new Date(task.dueAt).getTime() : horizonEndMs;

      // Iterate through free windows
      for (const daySlot of dailyFreeWindows) {
        if (needed <= 0) break;

        const dayKey = daySlot.dateKey;
        const currentDayAllocated = dailyAllocatedMinutes.get(dayKey) || 0;
        if (currentDayAllocated >= maxDailyFocus) continue;

        const dailyAllowanceLeft = maxDailyFocus - currentDayAllocated;

        for (let wIdx = 0; wIdx < daySlot.windows.length; wIdx++) {
          if (needed <= 0) break;

          const window = daySlot.windows[wIdx];
          // Can only schedule before task deadline
          const effectiveEnd = Math.min(window.end, taskDueMs);
          const availableWindowMs = effectiveEnd - window.start;
          const availableWindowMinutes = Math.floor(availableWindowMs / 60000);

          if (availableWindowMinutes < minChunk) continue;

          // Determine session duration
          const chunkLimit = Math.min(maxChunk, dailyAllowanceLeft, needed);
          const sessionMinutes = Math.min(availableWindowMinutes, chunkLimit);

          if (sessionMinutes >= minChunk) {
            const sessionStartMs = window.start;
            const sessionEndMs = sessionStartMs + sessionMinutes * 60000;

            proposedSessions.push({
              id: crypto.randomUUID(),
              planId,
              taskId: task.id,
              taskTitle: task.title,
              courseOrOrganization: task.courseOrOrganization,
              startAt: new Date(sessionStartMs).toISOString(),
              endAt: new Date(sessionEndMs).toISOString(),
              minutes: sessionMinutes,
              status: 'planned',
              locked: false,
              explanation: `Allocated ${sessionMinutes}m focus session for "${task.title}" before deadline.`,
            });

            scheduledForTask += sessionMinutes;
            needed -= sessionMinutes;
            dailyAllocatedMinutes.set(dayKey, currentDayAllocated + sessionMinutes);

            // Advance window start with break buffer
            window.start = sessionEndMs + breakBuffer * 60000;
          }
        }
      }

      const unscheduled = needed;
      let status: 'fully_scheduled' | 'partially_scheduled' | 'unscheduled' | 'overdue' =
        'fully_scheduled';
      let riskReason: string | undefined;

      if (task.dueAt && new Date(task.dueAt).getTime() < nowMs) {
        status = 'overdue';
        riskReason = 'Deadline has already passed.';
      } else if (unscheduled > 0) {
        status = scheduledForTask > 0 ? 'partially_scheduled' : 'unscheduled';
        riskReason = `Insufficient free capacity before deadline (${unscheduled}m unallocated).`;

        capacityConflicts.push({
          id: crypto.randomUUID(),
          type: 'INSUFFICIENT_CAPACITY_BEFORE_DUE',
          severity: 'high',
          title: `Capacity Shortage: "${task.title}"`,
          description: `Requires ${task.remainingMinutes} minutes of work before ${task.dueAt ? new Date(task.dueAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'target'}, but schedule could only fit ${scheduledForTask} minutes (${unscheduled}m remaining).`,
          entitiesInvolved: [{ kind: 'task', id: task.id, title: task.title }],
          suggestedAction: 'Increase daily focus hours, clear conflicting meetings, or start earlier.',
        });
      }

      taskSummaries.push({
        taskId: task.id,
        taskTitle: task.title,
        remainingMinutes: task.remainingMinutes,
        scheduledMinutes: scheduledForTask,
        unscheduledMinutes: unscheduled,
        status,
        riskReason,
      });
    }

    const totalRemaining = taskSummaries.reduce((acc, t) => acc + t.remainingMinutes, 0);
    const totalScheduled = taskSummaries.reduce((acc, t) => acc + t.scheduledMinutes, 0);
    const totalUnscheduled = taskSummaries.reduce((acc, t) => acc + t.unscheduledMinutes, 0);

    const allConflicts = [...eventConflicts, ...taskDeadlineConflicts, ...capacityConflicts];

    return {
      id: planId,
      profileId,
      horizonStart: now.toISOString(),
      horizonEnd: horizonEnd.toISOString(),
      timezone: preferences.timezone || 'Asia/Kolkata',
      inputRevision: crypto.randomUUID(),
      state: 'preview',
      sessions: proposedSessions,
      conflicts: allConflicts,
      taskSummaries,
      totalRemainingMinutes: totalRemaining,
      totalScheduledMinutes: totalScheduled,
      totalUnscheduledMinutes: totalUnscheduled,
      generatedAt: new Date().toISOString(),
    };
  }

  private computeDailyFreeWindows(
    startDate: Date,
    days: number,
    prefs: ProfilePreferences,
    blocked: Interval[]
  ) {
    const result: Array<{ dateKey: string; windows: Interval[] }> = [];

    for (let d = 0; d < days; d++) {
      const current = new Date(startDate);
      current.setDate(current.getDate() + d);
      const dayOfWeek = current.getDay();
      const dateKey = current.toISOString().slice(0, 10);

      const dayPref = prefs.availability.find((a) => a.dayOfWeek === dayOfWeek);
      if (!dayPref || !dayPref.enabled) continue;

      for (const win of dayPref.windows) {
        const winStart = new Date(current);
        winStart.setHours(win.startHour, win.startMinute, 0, 0);

        const winEnd = new Date(current);
        winEnd.setHours(win.endHour, win.endMinute, 0, 0);

        let currentIntervals: Interval[] = [{
          start: Math.max(startDate.getTime(), winStart.getTime()),
          end: winEnd.getTime(),
        }].filter((i) => i.end > i.start);

        // Subtract blocked intervals from this day's availability
        for (const blk of blocked) {
          const nextIntervals: Interval[] = [];
          for (const cur of currentIntervals) {
            if (blk.end <= cur.start || blk.start >= cur.end) {
              // No overlap
              nextIntervals.push(cur);
            } else {
              // Subtraction: piece before block
              if (blk.start > cur.start) {
                nextIntervals.push({ start: cur.start, end: blk.start });
              }
              // Piece after block
              if (blk.end < cur.end) {
                nextIntervals.push({ start: blk.end, end: cur.end });
              }
            }
          }
          currentIntervals = nextIntervals;
        }

        if (currentIntervals.length > 0) {
          result.push({ dateKey, windows: currentIntervals });
        }
      }
    }

    return result;
  }

  private mergeIntervals(intervals: Interval[]): Interval[] {
    if (intervals.length === 0) return [];
    const sorted = [...intervals].sort((a, b) => a.start - b.start);
    const merged: Interval[] = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
      const prev = merged[merged.length - 1];
      const cur = sorted[i];

      if (cur.start <= prev.end) {
        prev.end = Math.max(prev.end, cur.end);
      } else {
        merged.push(cur);
      }
    }

    return merged;
  }
}
