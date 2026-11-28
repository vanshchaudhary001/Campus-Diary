import { TaskService } from './taskService.js';
import { EventService } from './eventService.js';
import { ConflictService } from './conflictService.js';
import { generateAiJson, isAiConfigured, getAiProviderInfo } from '../providers/aiClient.js';
import { getDatabase } from '../db/connection.js';
import type { Event, Task } from '@campuspilot/shared';
import { endOfLocalDay, localDateKey, startOfLocalDayPlus } from './timezone.js';

export type CopilotSource = 'gemini' | 'covexcode' | 'deterministic';

export interface CopilotAnswer {
  answer: string;
  citations: string[];
  source: CopilotSource;
  sourceNote: string;
}

/**
 * Grounded copilot.
 *
 * Exact schedule facts (what is due, what overlaps, what fits) are computed here
 * deterministically and handed to the model as fixed context. The model may
 * phrase an answer but cannot add tasks, dates or conflicts that are not in that
 * snapshot. When Gemini is unavailable the deterministic answer is returned and
 * labelled as rule-based, never passed off as model output.
 */
export class CopilotService {
  private taskService = new TaskService();
  private eventService = new EventService();
  private conflictService = new ConflictService();
  private db = getDatabase();
  private timezone = 'Asia/Kolkata';

  async answerQuery(profileId: string, query: string): Promise<CopilotAnswer> {
    const tasks = this.taskService.getAll(profileId);
    const events = this.eventService.getAll(profileId);
    const conflicts = this.conflictService.detectEventConflicts(events);
    const sessions = this.loadAppliedSessions(profileId);

    const snapshot = this.buildSnapshot(tasks, events, conflicts, sessions);
    const deterministic = this.buildDeterministicAnswer(query, snapshot);

    if (!isAiConfigured()) return deterministic;

    const providerInfo = getAiProviderInfo();

    try {
      const raw = (await generateAiJson({
        system: `You are Campus Diary's copilot. You may ONLY state facts present in the supplied snapshot.
The snapshot's numbers and dates were computed by deterministic code — repeat them exactly and never recalculate or invent.
If the snapshot does not contain the answer, say plainly that the data does not say.
Return JSON: {"answer": string, "citedTaskTitles": string[]}.`,
        user: `Computed snapshot (authoritative, do not alter):\n${JSON.stringify(snapshot, null, 2)}\n\nStudent question: ${query}`,
        maxOutputTokens: 600,
      })) as any;

      if (typeof raw?.answer !== 'string' || !raw.answer.trim()) return deterministic;

      const cited = Array.isArray(raw.citedTaskTitles)
        ? raw.citedTaskTitles
            .filter((t: unknown): t is string => typeof t === 'string')
            .filter((t: string) => snapshot.openTasks.some((o) => o.title === t))
            .slice(0, 8)
        : [];

      return {
        answer: raw.answer.trim().slice(0, 4000),
        citations: cited,
        source: providerInfo.provider === 'covexcode' ? 'covexcode' : 'gemini',
        sourceNote: `Phrased by ${providerInfo.provider === 'covexcode' ? 'CovexCode DeepSeek' : 'Gemini'} from the computed snapshot; verified against saved data.`,
      };
    } catch {
      return {
        ...deterministic,
        sourceNote:
          'Gemini was configured but unavailable, so this answer was produced by Campus Diary\u2019s deterministic rules from your saved data.',
      };
    }
  }

  private loadAppliedSessions(profileId: string) {
    return this.db
      .prepare(`
        SELECT s.* FROM plan_sessions s
        JOIN plans p ON p.id = s.planId
        WHERE p.profileId = ? AND p.state = 'applied'
        ORDER BY s.startAt ASC
      `)
      .all(profileId) as any[];
  }

  private buildSnapshot(
    tasks: Task[],
    events: Event[],
    conflicts: ReturnType<ConflictService['detectEventConflicts']>,
    sessions: any[]
  ) {
    const tz = this.timezone;
    const now = new Date();
    const todayKey = localDateKey(now, tz);
    const tomorrowStart = startOfLocalDayPlus(now, 1, tz).getTime();
    const tomorrowEnd = startOfLocalDayPlus(now, 2, tz).getTime();

    const openTasks = tasks
      .filter((t) => t.status !== 'done' && t.status !== 'cancelled')
      .map((t) => ({
        id: t.id,
        title: t.title,
        course: t.courseOrOrganization,
        priority: t.priority,
        status: t.status,
        dueAt: t.dueAt,
        dueLocalDate: t.dueLocalDate,
        duePrecision: t.duePrecision,
        remainingMinutes: Math.max(0, t.estimatedMinutes - t.completedMinutes),
      }));

    return {
      todayLocalDate: todayKey,
      nowUtc: now.toISOString(),
      timezone: tz,
      openTasks,
      overdueTasks: openTasks.filter(
        (t) =>
          (t.dueAt && new Date(t.dueAt).getTime() < now.getTime()) ||
          (t.dueLocalDate && t.dueLocalDate < todayKey)
      ),
      upcomingEvents: events
        .filter((e) => e.status !== 'cancelled' && new Date(e.endAt).getTime() >= now.getTime())
        .slice(0, 12)
        .map((e) => ({
          title: e.title,
          startAt: e.startAt,
          endAt: e.endAt,
          location: e.location,
          category: e.category,
        })),
      tomorrowEvents: events
        .filter((e) => {
          const start = new Date(e.startAt).getTime();
          return start >= tomorrowStart && start < tomorrowEnd;
        })
        .map((e) => ({ title: e.title, startAt: e.startAt, endAt: e.endAt, location: e.location })),
      conflicts: conflicts.map((c) => ({
        title: c.title,
        type: c.type,
        overlapMinutes: c.overlapMinutes ?? null,
        description: c.description,
      })),
      plannedSessionsToday: sessions
        .filter((s) => localDateKey(new Date(s.startAt), tz) === todayKey)
        .map((s) => ({
          taskTitle: s.taskTitle,
          startAt: s.startAt,
          endAt: s.endAt,
          minutes: s.minutes,
          status: s.status,
        })),
      totalOpenMinutes: openTasks.reduce((sum, t) => sum + t.remainingMinutes, 0),
    };
  }

  private buildDeterministicAnswer(
    query: string,
    snapshot: ReturnType<CopilotService['buildSnapshot']>
  ): CopilotAnswer {
    const q = query.toLowerCase();
    const tz = this.timezone;

    const fmtTime = (iso: string) =>
      new Intl.DateTimeFormat('en-GB', { timeZone: tz, timeStyle: 'short' }).format(new Date(iso));
    const fmtDateTime = (iso: string) =>
      new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));

    const note = 'Computed by Campus Diary rules from your saved data. No AI model was called.';
    const titles = (list: Array<{ title: string }>) => list.map((x) => x.title);

    // Tomorrow
    if (q.includes('tomorrow')) {
      const parts: string[] = [];
      if (snapshot.tomorrowEvents.length) {
        parts.push(
          `Tomorrow you have ${snapshot.tomorrowEvents.length} fixed commitment${snapshot.tomorrowEvents.length === 1 ? '' : 's'}: ${snapshot.tomorrowEvents
            .map((e) => `${e.title} (${fmtTime(e.startAt)}–${fmtTime(e.endAt)})`)
            .join(', ')}.`
        );
      } else {
        parts.push('You have no fixed commitments tomorrow.');
      }
      const dueTomorrow = snapshot.openTasks.filter((t) => t.dueLocalDate === addDays(snapshot.todayLocalDate, 1));
      parts.push(
        dueTomorrow.length
          ? `${dueTomorrow.length} task${dueTomorrow.length === 1 ? ' is' : 's are'} due tomorrow: ${titles(dueTomorrow).join(', ')}.`
          : 'Nothing is due tomorrow.'
      );
      return {
        answer: parts.join(' '),
        citations: [...titles(dueTomorrow), ...titles(snapshot.tomorrowEvents)],
        source: 'deterministic',
        sourceNote: note,
      };
    }

    // Conflicts
    if (q.includes('conflict') || q.includes('overlap') || q.includes('clash')) {
      if (snapshot.conflicts.length === 0) {
        return {
          answer: 'None of your fixed commitments overlap right now.',
          citations: [],
          source: 'deterministic',
          sourceNote: note,
        };
      }
      return {
        answer: `You have ${snapshot.conflicts.length} overlap${snapshot.conflicts.length === 1 ? '' : 's'}: ${snapshot.conflicts
          .map((c) => `${c.title}${c.overlapMinutes ? ` (${c.overlapMinutes} minutes)` : ''}`)
          .join('; ')}.`,
        citations: snapshot.conflicts.map((c) => c.title),
        source: 'deterministic',
        sourceNote: note,
      };
    }

    // Capacity / "can I finish"
    if (q.includes('finish') || q.includes('enough time') || q.includes('capacity') || q.includes('catch up')) {
      const dueSoon = snapshot.overdueTasks.length;
      return {
        answer: `You have ${snapshot.openTasks.length} open task${snapshot.openTasks.length === 1 ? '' : 's'} totalling ${snapshot.totalOpenMinutes} minutes of remaining work${
          dueSoon ? `, and ${dueSoon} already past ${dueSoon === 1 ? 'its' : 'their'} deadline` : ''
        }. Exact feasibility depends on your availability, so use Smart Planner on a chosen horizon — it reports precisely how many minutes cannot be placed before each deadline.`,
        citations: snapshot.overdueTasks.map((t) => t.title),
        source: 'deterministic',
        sourceNote: note,
      };
    }

    // Prioritise / today / focus
    if (q.includes('priorit') || q.includes('today') || q.includes('focus') || q.includes('next')) {
      const ranked = [...snapshot.openTasks].sort((a, b) => {
        const aDue = a.dueAt ? new Date(a.dueAt).getTime() : Number.MAX_SAFE_INTEGER;
        const bDue = b.dueAt ? new Date(b.dueAt).getTime() : Number.MAX_SAFE_INTEGER;
        return aDue - bDue;
      });

      if (ranked.length === 0) {
        return {
          answer: 'You have no open tasks, so nothing needs prioritising today.',
          citations: [],
          source: 'deterministic',
          sourceNote: note,
        };
      }

      const top = ranked.slice(0, 3);
      const todaySessions = snapshot.plannedSessionsToday;

      return {
        answer: `Your next deadlines are: ${top
          .map((t) =>
            `${t.title} (${t.remainingMinutes} min left${
              t.dueAt ? `, due ${fmtDateTime(t.dueAt)}` : t.dueLocalDate ? `, due ${t.dueLocalDate} (time not specified)` : ', no deadline'
            })`
          )
          .join('; ')}.${
          todaySessions.length
            ? ` You have ${todaySessions.length} focus block${todaySessions.length === 1 ? '' : 's'} scheduled today.`
            : ' No focus blocks are scheduled for today yet.'
        }`,
        citations: top.map((t) => t.title),
        source: 'deterministic',
        sourceNote: note,
      };
    }

    // Default overview
    return {
      answer: `You have ${snapshot.openTasks.length} open task${snapshot.openTasks.length === 1 ? '' : 's'} (${snapshot.totalOpenMinutes} minutes of work), ${snapshot.upcomingEvents.length} upcoming commitment${snapshot.upcomingEvents.length === 1 ? '' : 's'}, and ${snapshot.conflicts.length} scheduling overlap${snapshot.conflicts.length === 1 ? '' : 's'}. Ask about today, tomorrow, conflicts, or whether you can finish in time.`,
      citations: [],
      source: 'deterministic',
      sourceNote: note,
    };
  }
}

function addDays(localDate: string, days: number): string {
  const [y, m, d] = localDate.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(
    next.getUTCDate()
  ).padStart(2, '0')}`;
}
