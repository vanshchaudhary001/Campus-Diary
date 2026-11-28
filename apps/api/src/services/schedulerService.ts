import crypto from 'node:crypto';
import type {
  Conflict,
  Event,
  PlanResult,
  PreservedSession,
  ProfilePreferences,
  ProposedSession,
  RiskReasonCode,
  Task,
  TaskAllocationSummary,
} from '@campuspilot/shared';
import { ConflictService } from './conflictService.js';
import {
  dayOfWeekForKey,
  endOfLocalDate,
  localDateKey,
  startOfLocalDayPlus,
  zonedTimeToUtc,
} from './timezone.js';

interface Interval {
  start: number; // epoch ms, inclusive
  end: number; // epoch ms, exclusive
}

interface FreeWindow extends Interval {
  cursor: number; // earliest instant the next session may start
}

interface DayPlan {
  dateKey: string;
  dayStartMs: number;
  dayEndMs: number;
  windows: FreeWindow[];
  capLeftMinutes: number;
  preservedMinutes: number;
}

export class SchedulerInvariantError extends Error {
  constructor(message: string) {
    super(`Scheduler produced an invalid plan: ${message}`);
    this.name = 'SchedulerInvariantError';
  }
}

export interface SchedulerInput {
  profileId: string;
  tasks: Task[];
  events: Event[];
  preferences: ProfilePreferences;
  /** Locked, still-planned sessions from an already applied plan. */
  preservedSessions?: PreservedSession[];
  horizonDays: number;
  /** Injected clock — tests pass a fixed date. */
  now: Date;
}

const PRIORITY_WEIGHT: Record<string, number> = { urgent: 4, high: 3, normal: 2, low: 1 };
const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/**
 * Deterministic, dependency-free study planner.
 *
 * Heuristic, not an optimiser: earliest-deadline-first with priority tie-breaks,
 * greedy earliest-fit placement inside declared availability, minus fixed
 * commitments and preserved (locked) sessions. Every task gets an explicit
 * scheduled / preserved / unscheduled breakdown and a plain-English reason.
 *
 * The same inputs always produce the same plan.
 */
export class SchedulerService {
  private conflictService = new ConflictService();

  generatePlan(input: SchedulerInput): PlanResult {
    const { profileId, tasks, events, preferences, horizonDays, now } = input;

    if (!Number.isInteger(horizonDays) || horizonDays < 1 || horizonDays > 14) {
      throw new Error('Planning horizon must be between 1 and 14 days.');
    }

    const tz = preferences.timezone || 'Asia/Kolkata';
    const nowMs = now.getTime();
    const horizonEndExclusive = startOfLocalDayPlus(now, horizonDays, tz).getTime();
    const horizonEndMs = horizonEndExclusive - 1;

    const maxDailyFocus = Math.max(1, preferences.maxDailyFocusedMinutes || 180);
    const minChunk = Math.max(1, preferences.minChunkMinutes || 30);
    const maxChunk = Math.max(minChunk, preferences.maxChunkMinutes || 60);
    const breakMs = Math.max(0, preferences.breakMinutes ?? 10) * MINUTE_MS;

    const conflicts: Conflict[] = [];

    // ---- Fixed commitments -------------------------------------------------
    const blocked: Interval[] = events
      .filter((e) => e.status !== 'cancelled')
      .map((e) => ({
        start: Math.max(nowMs, new Date(e.startAt).getTime()),
        end: Math.min(horizonEndExclusive, new Date(e.endAt).getTime()),
      }))
      .filter((i) => Number.isFinite(i.start) && Number.isFinite(i.end) && i.end > i.start);

    const mergedBlocked = mergeIntervals(blocked);

    // ---- Preserved sessions (locked from an applied plan) ------------------
    const preserved = (input.preservedSessions ?? []).filter((s) => {
      if (s.status !== 'planned') return false;
      const end = new Date(s.endAt).getTime();
      return Number.isFinite(end) && end > nowMs;
    });

    const preservedEffortByTask = new Map<string, number>();
    const preservedMinutesByDay = new Map<string, number>();
    const preservedIntervals: Interval[] = [];

    for (const session of preserved) {
      const start = new Date(session.startAt).getTime();
      const end = new Date(session.endAt).getTime();
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
        conflicts.push(
          lockedConflict(
            session,
            'A locked session has invalid start/end times and was ignored for planning.'
          )
        );
        continue;
      }

      // Report, never silently move, a locked session that clashes with a fixed event.
      const clash = findOverlap({ start, end }, mergedBlocked);
      if (clash) {
        conflicts.push(
          lockedConflict(
            session,
            `This locked session overlaps "${describeInterval(clash, tz)}" by ${Math.round(
              (Math.min(end, clash.end) - Math.max(start, clash.start)) / MINUTE_MS
            )} minutes. It was kept where you locked it — resolve the clash yourself.`
          )
        );
      }

      preservedEffortByTask.set(
        session.taskId,
        (preservedEffortByTask.get(session.taskId) ?? 0) + session.minutes
      );

      if (end > nowMs) {
        preservedIntervals.push({ start: Math.max(start, nowMs), end });
        const key = localDateKey(new Date(start), tz);
        preservedMinutesByDay.set(key, (preservedMinutesByDay.get(key) ?? 0) + session.minutes);
      }
    }

    const preservedMerged = mergeIntervals(preservedIntervals);

    // ---- Build the day grid ------------------------------------------------
    const days: DayPlan[] = [];

    for (let d = 0; d < horizonDays; d++) {
      const dayStartMs = startOfLocalDayPlus(now, d, tz).getTime();
      const dayEndMs = startOfLocalDayPlus(now, d + 1, tz).getTime();
      const dateKey = localDateKey(new Date(dayStartMs), tz);
      const dow = dayOfWeekForKey(dateKey);

      const dayPref = preferences.availability.find((a) => a.dayOfWeek === dow);
      if (!dayPref || !dayPref.enabled) continue;

      const effectiveStart = Math.max(dayStartMs, nowMs);
      if (effectiveStart >= dayEndMs) continue;

      let windows: Interval[] = [];

      for (const win of dayPref.windows) {
        const [y, m, dd] = dateKey.split('-').map(Number);

        const winStart = zonedTimeToUtc(y, m, dd, win.startHour, win.startMinute, tz).getTime();
        let winEnd = zonedTimeToUtc(y, m, dd, win.endHour, win.endMinute, tz).getTime();

        // An end time at or before the start means the window crosses midnight.
        if (winEnd <= winStart) winEnd += DAY_MS;

        const clippedStart = Math.max(winStart, effectiveStart, dayStartMs);
        const clippedEnd = Math.min(winEnd, dayEndMs);

        if (clippedEnd > clippedStart) windows.push({ start: clippedStart, end: clippedEnd });
      }

      windows = mergeIntervals(windows);

      // Subtract fixed commitments and preserved sessions.
      for (const blk of [...mergedBlocked, ...preservedMerged]) {
        windows = subtractInterval(windows, blk);
      }

      const preservedToday = preservedMinutesByDay.get(dateKey) ?? 0;

      days.push({
        dateKey,
        dayStartMs,
        dayEndMs,
        windows: windows.map((w) => ({ ...w, cursor: w.start })),
        preservedMinutes: preservedToday,
        capLeftMinutes: Math.max(0, maxDailyFocus - preservedToday),
      });
    }

    const totalAvailableMinutes = days.reduce(
      (sum, day) => sum + day.windows.reduce((s, w) => s + Math.floor((w.end - w.start) / MINUTE_MS), 0),
      0
    );

    // ---- Candidate tasks ---------------------------------------------------
    const candidates = tasks
      .filter((t) => t.status !== 'done' && t.status !== 'cancelled')
      .map((task) => {
        const remaining = Math.max(0, task.estimatedMinutes - task.completedMinutes);
        const deadlineMs = effectiveDeadlineMs(task, tz) ?? horizonEndMs;
        const deadlineBeyondHorizon = deadlineMs > horizonEndMs;
        return { task, remaining, deadlineMs, deadlineBeyondHorizon };
      })
      .filter((c) => c.remaining > 0)
      .sort((a, b) => {
        if (a.deadlineMs !== b.deadlineMs) return a.deadlineMs - b.deadlineMs;
        const p = (PRIORITY_WEIGHT[b.task.priority] ?? 1) - (PRIORITY_WEIGHT[a.task.priority] ?? 1);
        if (p !== 0) return p;
        return a.task.id.localeCompare(b.task.id);
      });

    // ---- Allocation --------------------------------------------------------
    const sessions: ProposedSession[] = [];
    const taskSummaries: TaskAllocationSummary[] = [];
    const dailyScheduled = new Map<string, number>();

    for (const candidate of candidates) {
      const { task, remaining, deadlineMs, deadlineBeyondHorizon } = candidate;

      const preservedForTask = preservedEffortByTask.get(task.id) ?? 0;
      let needed = remaining - preservedForTask;

      let status: TaskAllocationSummary['status'] = 'fully_scheduled';
      let riskCode: RiskReasonCode | undefined;
      let riskReason: string | undefined;

      const isOverdue = deadlineMs < nowMs;

      if (isOverdue) {
        // Never quietly schedule work after its own deadline.
        status = 'overdue';
        riskCode = 'DEADLINE_PASSED';
        riskReason = `The deadline passed on ${fmt(deadlineMs, tz)} and ${remaining} minutes of work remain. Submit or revise the deadline, then regenerate.`;
        taskSummaries.push({
          taskId: task.id,
          taskTitle: task.title,
          remainingMinutes: remaining,
          scheduledMinutes: 0,
          preservedMinutes: preservedForTask,
          unscheduledMinutes: remaining,
          status,
          riskCode,
          riskReason,
        });
        continue;
      }

      if (needed < 0) {
        // More locked time than work left: report the over-allocation honestly.
        conflicts.push({
          id: crypto.randomUUID(),
          type: 'LOCKED_SESSION_CONFLICT',
          severity: 'medium',
          title: `Locked time exceeds remaining work: "${task.title}"`,
          description: `${preservedForTask} minutes are already locked for this task, but only ${remaining} minutes of work remain. Nothing was moved automatically.`,
          entitiesInvolved: [{ kind: 'task', id: task.id, title: task.title }],
          suggestedAction: 'Unlock or shorten the surplus sessions for this task.',
        });
        needed = 0;
      }

      let scheduledForTask = 0;

      for (const day of days) {
        if (needed <= 0) break;
        if (day.capLeftMinutes <= 0) continue;

        for (const window of day.windows) {
          if (needed <= 0) break;
          if (day.capLeftMinutes <= 0) break;

          let placedInWindow = false;

          // Fill this window, respecting the break buffer between sessions.
          for (;;) {
            if (needed <= 0 || day.capLeftMinutes <= 0) break;

            const startMs = window.cursor;
            const hardEnd = Math.min(window.end, deadlineMs);

            if (hardEnd - startMs < MINUTE_MS) break;

            const availableMinutes = Math.floor((hardEnd - startMs) / MINUTE_MS);
            if (availableMinutes <= 0) break;

            let duration = Math.min(maxChunk, needed, day.capLeftMinutes, availableMinutes);

            if (duration < minChunk) {
              // Allow a short block only when it finishes the task outright.
              if (needed <= availableMinutes && needed <= day.capLeftMinutes) {
                duration = needed;
              } else {
                break;
              }
            }

            if (duration <= 0) break;

            const startAt = startMs;
            const endAt = startAt + duration * MINUTE_MS;

            sessions.push({
              id: crypto.randomUUID(),
              planId: '', // filled in by the caller
              taskId: task.id,
              taskTitle: task.title,
              courseOrOrganization: task.courseOrOrganization,
              startAt: new Date(startAt).toISOString(),
              endAt: new Date(endAt).toISOString(),
              minutes: duration,
              status: 'planned',
              locked: false,
              explanation: buildExplanation({
                taskTitle: task.title,
                duration,
                startAt,
                deadlineMs,
                deadlineBeyondHorizon,
                tz,
              }),
            });

            scheduledForTask += duration;
            needed -= duration;
            day.capLeftMinutes -= duration;
            dailyScheduled.set(day.dateKey, (dailyScheduled.get(day.dateKey) ?? 0) + duration);
            window.cursor = endAt + breakMs;
            placedInWindow = true;
          }

          if (!placedInWindow) continue;
        }
      }

      const unscheduled = Math.max(0, needed);

      if (unscheduled > 0) {
        status = scheduledForTask > 0 || preservedForTask > 0 ? 'partially_scheduled' : 'unscheduled';

        if (totalAvailableMinutes === 0) {
          riskCode = 'NO_AVAILABILITY';
          riskReason = `No usable availability was found in this ${horizonDays}-day horizon. Enable more availability windows in Settings.`;
        } else if (deadlineBeyondHorizon) {
          riskCode = 'HORIZON_LIMITED';
          riskReason = `The deadline (${fmt(deadlineMs, tz)}) is beyond this ${horizonDays}-day horizon. ${unscheduled} minutes remain unplanned inside the horizon — this is not a deadline risk yet, just work to carry forward.`;
        } else {
          riskCode = 'INSUFFICIENT_CAPACITY_BEFORE_DUE';
          const allocatedBeforeDeadline = scheduledForTask;
          riskReason = `${remaining} minutes of work are due by ${fmt(deadlineMs, tz)}, but only ${allocatedBeforeDeadline + preservedForTask} minutes fit before then, leaving ${unscheduled} minutes unscheduled.`;
        }

        conflicts.push({
          id: crypto.randomUUID(),
          type: riskCode === 'HORIZON_LIMITED' ? 'HORIZON_LIMITED' : 'INSUFFICIENT_CAPACITY_BEFORE_DUE',
          severity: riskCode === 'HORIZON_LIMITED' ? 'warning' : 'high',
          title:
            riskCode === 'HORIZON_LIMITED'
              ? `Work beyond horizon: "${task.title}"`
              : `Capacity shortage: "${task.title}"`,
          description: riskReason!,
          entitiesInvolved: [{ kind: 'task', id: task.id, title: task.title }],
          suggestedAction:
            riskCode === 'HORIZON_LIMITED'
              ? 'Extend the planning horizon when you want to plan this work.'
              : 'Add availability before the deadline, lower the effort estimate if it was too high, or drop a conflicting commitment manually.',
        });
      }

      taskSummaries.push({
        taskId: task.id,
        taskTitle: task.title,
        remainingMinutes: remaining,
        scheduledMinutes: scheduledForTask,
        preservedMinutes: preservedForTask,
        unscheduledMinutes: unscheduled,
        status,
        riskCode,
        riskReason,
      });
    }

    // ---- Invariants --------------------------------------------------------
    this.assertInvariants({
      sessions,
      blocked: mergedBlocked,
      preserved: preservedIntervals,
      dailyCap: maxDailyFocus,
      preservedMinutesByDay,
      tz,
    });

    // Fixed-event collisions and already-passed deadlines are independent of allocation.
    conflicts.unshift(
      ...this.conflictService.detectEventConflicts(events),
      ...this.conflictService.detectTaskDeadlines(tasks, now)
    );

    const planId = crypto.randomUUID();
    for (const session of sessions) session.planId = planId;

    const totalRemaining = taskSummaries.reduce((a, t) => a + t.remainingMinutes, 0);
    const totalScheduled = taskSummaries.reduce((a, t) => a + t.scheduledMinutes, 0);
    const totalPreserved = taskSummaries.reduce((a, t) => a + t.preservedMinutes, 0);
    const totalUnscheduled = taskSummaries.reduce((a, t) => a + t.unscheduledMinutes, 0);

    const inputRevision = computeInputRevision({
      tasks,
      events,
      preferences,
      horizonDays,
      nowMs,
      tz,
      preserved,
    });

    return {
      id: planId,
      profileId,
      horizonStart: now.toISOString(),
      horizonEnd: new Date(horizonEndMs).toISOString(),
      horizonDays,
      timezone: tz,
      inputRevision,
      state: 'preview',
      sessions,
      preservedSessions: preserved,
      conflicts,
      taskSummaries,
      totalRemainingMinutes: totalRemaining,
      totalScheduledMinutes: totalScheduled,
      totalPreservedMinutes: totalPreserved,
      totalUnscheduledMinutes: totalUnscheduled,
      generatedAt: now.toISOString(),
    };
  }

  /**
   * Fails loudly rather than persisting a plan that overlaps, overflows a daily
   * cap, or schedules a non-positive block.
   */
  private assertInvariants(args: {
    sessions: ProposedSession[];
    blocked: Interval[];
    preserved: Interval[];
    dailyCap: number;
    preservedMinutesByDay: Map<string, number>;
    tz: string;
  }) {
    const sorted = [...args.sessions].sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
    );

    for (const session of sorted) {
      const start = new Date(session.startAt).getTime();
      const end = new Date(session.endAt).getTime();

      if (end <= start) {
        throw new SchedulerInvariantError(`session for "${session.taskTitle}" has no duration`);
      }
      if (Math.round((end - start) / MINUTE_MS) !== session.minutes) {
        throw new SchedulerInvariantError(
          `session for "${session.taskTitle}" has mismatched minutes`
        );
      }
      if (findOverlap({ start, end }, args.blocked)) {
        throw new SchedulerInvariantError(
          `session for "${session.taskTitle}" overlaps a fixed commitment`
        );
      }
      if (findOverlap({ start, end }, args.preserved)) {
        throw new SchedulerInvariantError(
          `session for "${session.taskTitle}" overlaps a locked session`
        );
      }
    }

    for (let i = 1; i < sorted.length; i++) {
      const previousEnd = new Date(sorted[i - 1].endAt).getTime();
      const currentStart = new Date(sorted[i].startAt).getTime();
      if (currentStart < previousEnd) {
        throw new SchedulerInvariantError('two new sessions overlap each other');
      }
    }

    const perDay = new Map<string, number>();
    for (const session of args.sessions) {
      const key = localDateKey(new Date(session.startAt), args.tz);
      perDay.set(key, (perDay.get(key) ?? 0) + session.minutes);
    }

    for (const [key, minutes] of perDay) {
      const preserved = args.preservedMinutesByDay.get(key) ?? 0;
      if (minutes + preserved > args.dailyCap) {
        throw new SchedulerInvariantError(
          `daily focus cap exceeded on ${key} (${minutes + preserved} > ${args.dailyCap})`
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function effectiveDeadlineMs(task: Task, tz: string): number | null {
  if (task.dueAt) {
    const ms = new Date(task.dueAt).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  if (task.dueLocalDate) {
    // Documented boundary: a date-only deadline runs to the end of that local day.
    return endOfLocalDate(task.dueLocalDate, tz)?.getTime() ?? null;
  }
  return null;
}

function mergeIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const current = sorted[i];
    if (current.start <= prev.end) {
      prev.end = Math.max(prev.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }

  return merged;
}

function subtractInterval(intervals: Interval[], block: Interval): Interval[] {
  const out: Interval[] = [];

  for (const interval of intervals) {
    if (block.end <= interval.start || block.start >= interval.end) {
      out.push(interval);
      continue;
    }
    if (block.start > interval.start) {
      out.push({ start: interval.start, end: Math.min(block.start, interval.end) });
    }
    if (block.end < interval.end) {
      out.push({ start: Math.max(block.end, interval.start), end: interval.end });
    }
  }

  return out.filter((i) => i.end > i.start);
}

function findOverlap(target: Interval, others: Interval[]): Interval | null {
  for (const other of others) {
    if (other.start < target.end && target.start < other.end) return other;
  }
  return null;
}

function fmt(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(ms));
}

function describeInterval(interval: Interval, tz: string): string {
  return `${fmt(interval.start, tz)}–${new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    timeStyle: 'short',
  }).format(new Date(interval.end))}`;
}

function buildExplanation(args: {
  taskTitle: string;
  duration: number;
  startAt: number;
  deadlineMs: number;
  deadlineBeyondHorizon: boolean;
  tz: string;
}): string {
  const when = fmt(args.startAt, args.tz);
  if (args.deadlineBeyondHorizon) {
    return `${args.duration} minute focus block on "${args.taskTitle}" starting ${when}. Its deadline is past this planning horizon, so this is a head start rather than a deadline-constrained block.`;
  }
  return `${args.duration} minute focus block on "${args.taskTitle}" starting ${when}, placed inside your declared availability, before its deadline (${fmt(args.deadlineMs, args.tz)}), and clear of fixed commitments and locked sessions.`;
}

function lockedConflict(session: PreservedSession, message: string): Conflict {
  return {
    id: crypto.randomUUID(),
    type: 'LOCKED_SESSION_CONFLICT',
    severity: 'high',
    title: `Locked session conflict: "${session.taskTitle}"`,
    description: message,
    entitiesInvolved: [{ kind: 'session', id: session.id, title: session.taskTitle }],
    suggestedAction: 'Unlock the session and regenerate, or move the clashing commitment.',
  };
}

/**
 * Stable fingerprint of every input that changes the plan. Two previews of the
 * same data share a revision, so apply can detect a stale preview with a 409.
 */
export function computeInputRevision(args: {
  tasks: Task[];
  events: Event[];
  preferences: ProfilePreferences;
  horizonDays: number;
  nowMs: number;
  tz: string;
  preserved: PreservedSession[];
}): string {
  const canonical = {
    horizonDays: args.horizonDays,
    tz: args.tz,
    horizonStartDay: localDateKey(new Date(args.nowMs), args.tz),
    prefs: {
      availability: args.preferences.availability,
      minChunkMinutes: args.preferences.minChunkMinutes,
      maxChunkMinutes: args.preferences.maxChunkMinutes,
      breakMinutes: args.preferences.breakMinutes,
      maxDailyFocusedMinutes: args.preferences.maxDailyFocusedMinutes,
    },
    tasks: args.tasks
      .map((t) => ({
        id: t.id,
        status: t.status,
        estimatedMinutes: t.estimatedMinutes,
        completedMinutes: t.completedMinutes,
        dueAt: t.dueAt,
        dueLocalDate: t.dueLocalDate,
        priority: t.priority,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    events: args.events
      .map((e) => ({ id: e.id, startAt: e.startAt, endAt: e.endAt, status: e.status }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    preserved: args.preserved
      .map((s) => ({ id: s.id, taskId: s.taskId, startAt: s.startAt, endAt: s.endAt, minutes: s.minutes }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  };

  return crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex').slice(0, 32);
}
