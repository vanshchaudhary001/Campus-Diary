import { Router } from 'express';
import { SchedulerService, SchedulerInvariantError, computeInputRevision } from '../services/schedulerService.js';
import { TaskService } from '../services/taskService.js';
import { EventService } from '../services/eventService.js';
import { AdvisorService } from '../services/advisorService.js';
import { getDatabase } from '../db/connection.js';
import { GeneratePlanRequestSchema } from '@campuspilot/shared';
import type { PreservedSession, ProfilePreferences } from '@campuspilot/shared';
import { z } from 'zod';

export const planRouter = Router();
const schedulerService = new SchedulerService();
const taskService = new TaskService();
const eventService = new EventService();
const advisorService = new AdvisorService();
const db = getDatabase();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

const ApplyPlanBodySchema = z.object({
  planId: z.string().uuid(),
  inputRevision: z.string().min(8).max(128),
});

const SessionActionBodySchema = z.object({
  status: z.enum(['completed', 'skipped', 'planned']),
  minutes: z.number().int().min(1).max(600).optional(),
});

function loadPreferences(profileId: string = 'student-default-profile'): ProfilePreferences & { id: string } {
  const row = db.prepare('SELECT * FROM profiles WHERE id = ?').get(profileId) as any;
  if (!row) throw new Error('Profile not found');

  return {
    id: row.id,
    displayName: row.displayName,
    timezone: row.timezone,
    availability: JSON.parse(row.availabilityJson),
    minChunkMinutes: row.minChunkMinutes,
    maxChunkMinutes: row.maxChunkMinutes,
    breakMinutes: row.breakMinutes,
    maxDailyFocusedMinutes: row.maxDailyFocusedMinutes,
    quietHoursStart: row.quietHoursStart,
    quietHoursEnd: row.quietHoursEnd,
  };
}

/**
 * Locked, still-planned sessions from the currently applied plan. These are the
 * commitments the next generation must not move.
 */
function loadPreservedSessions(profileId: string = 'student-default-profile'): PreservedSession[] {
  const rows = db
    .prepare(`
      SELECT s.* FROM plan_sessions s
      JOIN plans p ON p.id = s.planId
      WHERE p.profileId = ?
        AND p.state = 'applied'
        AND s.locked = 1
        AND s.status = 'planned'
        AND s.endAt >= ?
    `)
    .all(profileId, new Date().toISOString()) as any[];

  return rows.map((r) => ({
    id: r.id,
    taskId: r.taskId,
    taskTitle: r.taskTitle,
    courseOrOrganization: r.courseOrOrganization,
    startAt: r.startAt,
    endAt: r.endAt,
    minutes: r.minutes,
    status: r.status,
    locked: Boolean(r.locked),
  }));
}

planRouter.post('/advise', async (req, res) => {
  try {
    const profileId = getProfileId(req);
    const tasks = taskService.getAll(profileId);
    const events = eventService.getAll(profileId);
    const activePlan = db
      .prepare('SELECT * FROM plans WHERE profileId = ? AND state = ? ORDER BY generatedAt DESC LIMIT 1')
      .get(profileId, 'applied') as any;

    const sessions = activePlan
      ? (db.prepare('SELECT * FROM plan_sessions WHERE planId = ?').all(activePlan.id) as any[])
      : [];

    const diag = activePlan ? JSON.parse(activePlan.diagnosticJson || '{}') : {};

    const advice = await advisorService.generateStrategicAdvice({
      tasks,
      events,
      conflicts: diag.conflicts || [],
      planSessions: sessions,
      totalRemainingMinutes: diag.totalRemainingMinutes || 0,
      totalScheduledMinutes: diag.totalScheduledMinutes || 0,
      totalUnscheduledMinutes: diag.totalUnscheduledMinutes || 0,
    });

    res.json({ data: advice });
  } catch (err: any) {
    res.status(500).json({ error: { code: 'ADVISOR_ERROR', message: err.message } });
  }
});

planRouter.post('/preview', (req, res) => {
  const parse = GeneratePlanRequestSchema.safeParse(req.body ?? {});
  if (!parse.success) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Plan options were not valid.',
        fieldErrors: parse.error.issues.map((i) => ({
          field: i.path.join('.') || 'body',
          message: i.message,
        })),
      },
    });
  }

  const { horizonDays, startDate, maxDailyFocusMinutes, minChunkMinutes, maxChunkMinutes, breakMinutes } =
    parse.data;

  const profileId = getProfileId(req);
  let basePreferences: ProfilePreferences & { id: string };
  try {
    basePreferences = loadPreferences(profileId);
  } catch {
    return res.status(404).json({ error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found' } });
  }

  const preferences: ProfilePreferences = {
    ...basePreferences,
    minChunkMinutes: minChunkMinutes ?? basePreferences.minChunkMinutes,
    maxChunkMinutes: maxChunkMinutes ?? basePreferences.maxChunkMinutes,
    breakMinutes: breakMinutes ?? basePreferences.breakMinutes,
    maxDailyFocusedMinutes: maxDailyFocusMinutes ?? basePreferences.maxDailyFocusedMinutes,
  };

  const now = startDate ? new Date(startDate) : new Date();
  const tasks = taskService.getAll(profileId);
  const events = eventService.getAll(profileId);
  const preservedSessions = loadPreservedSessions(profileId);

  let plan;
  try {
    plan = schedulerService.generatePlan({
      profileId,
      tasks,
      events,
      preferences,
      preservedSessions,
      horizonDays,
      now,
    });
  } catch (err) {
    if (err instanceof SchedulerInvariantError) {
      // Fail safe and visible rather than storing a broken plan.
      return res.status(500).json({
        error: {
          code: 'PLANNER_INVARIANT_VIOLATION',
          message: 'The planner produced an unsafe plan and refused to save it. Please report this.',
        },
      });
    }
    throw err;
  }

  const diagnostic = {
    conflicts: plan.conflicts,
    taskSummaries: plan.taskSummaries,
    totalRemainingMinutes: plan.totalRemainingMinutes,
    totalScheduledMinutes: plan.totalScheduledMinutes,
    totalPreservedMinutes: plan.totalPreservedMinutes,
    totalUnscheduledMinutes: plan.totalUnscheduledMinutes,
    generatedForMs: now.getTime(),
    horizonDays,
  };

  db.prepare(`
    INSERT INTO plans (
      id, profileId, horizonStart, horizonEnd, timezone, inputRevision, state, generatedAt,
      diagnosticJson, sessionsJson, summaryJson, horizonDays
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    plan.id,
    profileId,
    plan.horizonStart,
    plan.horizonEnd,
    plan.timezone,
    plan.inputRevision,
    'preview',
    plan.generatedAt,
    JSON.stringify(diagnostic),
    JSON.stringify(plan.sessions),
    JSON.stringify({ taskSummaries: plan.taskSummaries, preservedSessions: plan.preservedSessions }),
    horizonDays
  );

  res.json({ data: plan });
});

planRouter.post('/apply', (req, res) => {
  const parse = ApplyPlanBodySchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid apply request.' } });
  }

  const { planId, inputRevision } = parse.data;
  const profileId = getProfileId(req);
  const planRow = db
    .prepare('SELECT * FROM plans WHERE id = ? AND profileId = ?')
    .get(planId, profileId) as any;

  if (!planRow) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Plan preview not found.' } });
  }

  // Idempotent: applying the same plan twice changes nothing.
  if (planRow.state === 'applied') {
    const count = db
      .prepare('SELECT COUNT(*) AS n FROM plan_sessions WHERE planId = ?')
      .get(planId) as any;
    return res.json({
      data: {
        success: true,
        alreadyApplied: true,
        planId,
        appliedSessionsCount: Number(count?.n ?? 0),
        message: 'This plan was already applied — nothing was duplicated.',
      },
    });
  }

  if (planRow.state !== 'preview') {
    return res.status(409).json({
      error: { code: 'PLAN_ARCHIVED', message: 'This preview is no longer active. Generate a new plan.' },
    });
  }

  if (planRow.inputRevision !== inputRevision) {
    return res.status(409).json({
      error: {
        code: 'REVISION_MISMATCH',
        message: 'The preview you are applying is out of date. Generate it again.',
      },
    });
  }

  // Recompute the fingerprint from current data to catch edits made since preview.
  const diagnostic = JSON.parse(planRow.diagnosticJson || '{}');
  const generatedForMs = Number(diagnostic.generatedForMs) || new Date(planRow.generatedAt).getTime();

  let currentRevision: string;
  try {
    const preferences = loadPreferences(profileId);
    currentRevision = computeInputRevision({
      tasks: taskService.getAll(profileId),
      events: eventService.getAll(profileId),
      preferences,
      horizonDays: Number(planRow.horizonDays) || 7,
      nowMs: generatedForMs,
      tz: preferences.timezone,
      preserved: loadPreservedSessions(profileId),
    });
  } catch {
    return res.status(500).json({
      error: { code: 'APPLY_FAILED', message: 'Could not re-validate the plan. Nothing was changed.' },
    });
  }

  if (currentRevision !== planRow.inputRevision) {
    return res.status(409).json({
      error: {
        code: 'PLAN_STALE',
        message:
          'Your tasks, events or preferences changed after this preview was generated. Regenerate the plan to apply it.',
      },
    });
  }

  const sessions = JSON.parse(planRow.sessionsJson || '[]') as any[];
  const nowIso = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    // Archive any previously applied plan, then activate this one.
    db.prepare("UPDATE plans SET state = 'archived' WHERE profileId = ? AND state = 'applied'").run(
      profileId
    );
    db.prepare("UPDATE plans SET state = 'applied', appliedAt = ? WHERE id = ?").run(nowIso, planId);

    // Replace only future, unlocked, still-planned work. History and locked
    // sessions from other plans survive.
    db.prepare(`
      DELETE FROM plan_sessions
      WHERE locked = 0
        AND status = 'planned'
        AND startAt >= ?
        AND planId IN (SELECT id FROM plans WHERE profileId = ?)
    `).run(nowIso, profileId);

    const insertSession = db.prepare(`
      INSERT INTO plan_sessions (
        id, planId, taskId, taskTitle, courseOrOrganization, startAt, endAt, minutes, status, locked, explanation
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const session of sessions) {
      insertSession.run(
        session.id,
        planId,
        session.taskId,
        session.taskTitle,
        session.courseOrOrganization ?? null,
        session.startAt,
        session.endAt,
        session.minutes,
        'planned',
        0,
        session.explanation ?? ''
      );
    }

    db.exec('COMMIT');

    res.json({
      data: {
        success: true,
        planId,
        appliedSessionsCount: sessions.length,
        message: `Applied ${sessions.length} focus sessions to your calendar.`,
      },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Plan apply failed:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({
      error: { code: 'APPLY_FAILED', message: 'Applying the plan failed, so nothing was changed.' },
    });
  }
});

planRouter.get('/current', (req, res) => {
  const profileId = getProfileId(req);
  const activePlan = db
    .prepare("SELECT * FROM plans WHERE profileId = ? AND state = 'applied' ORDER BY appliedAt DESC, generatedAt DESC LIMIT 1")
    .get(profileId) as any;

  if (!activePlan) return res.json({ data: null });

  const sessions = db
    .prepare('SELECT * FROM plan_sessions WHERE planId = ? ORDER BY startAt ASC')
    .all(activePlan.id) as any[];

  res.json({
    data: {
      id: activePlan.id,
      profileId: activePlan.profileId,
      horizonStart: activePlan.horizonStart,
      horizonEnd: activePlan.horizonEnd,
      timezone: activePlan.timezone,
      inputRevision: activePlan.inputRevision,
      state: activePlan.state,
      generatedAt: activePlan.generatedAt,
      appliedAt: activePlan.appliedAt,
      diagnostic: JSON.parse(activePlan.diagnosticJson || '{}'),
      sessions,
    },
  });
});

planRouter.post('/sessions/:id/status', (req, res) => {
  const parse = SessionActionBodySchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid session action.' } });
  }

  const profileId = getProfileId(req);
  const session = db
    .prepare(`
      SELECT s.*, p.profileId FROM plan_sessions s
      JOIN plans p ON p.id = s.planId
      WHERE s.id = ? AND p.profileId = ?
    `)
    .get(req.params.id, profileId) as any;

  if (!session) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } });
  }

  const { status, minutes } = parse.data;

  db.exec('BEGIN IMMEDIATE');
  try {
    if (status === 'completed') {
      if (session.status === 'completed') {
        db.exec('ROLLBACK');
        return res.json({
          data: { success: true, alreadyCompleted: true, message: 'This session was already completed.' },
        });
      }

      const credited = minutes ?? session.minutes;

      // Credit effort exactly once, capped at the task's remaining estimate.
      const task = db
        .prepare('SELECT * FROM tasks WHERE id = ? AND profileId = ?')
        .get(session.taskId, profileId) as any;

      if (task) {
        const nextCompleted = Math.min(
          Number(task.estimatedMinutes),
          Number(task.completedMinutes) + credited
        );
        const isDone = nextCompleted >= Number(task.estimatedMinutes);
        db.prepare('UPDATE tasks SET completedMinutes = ?, status = ?, updatedAt = ? WHERE id = ?').run(
          nextCompleted,
          isDone ? 'done' : 'in_progress',
          new Date().toISOString(),
          task.id
        );
      }

      db.prepare("UPDATE plan_sessions SET status = 'completed', completedAt = ? WHERE id = ?").run(
        new Date().toISOString(),
        session.id
      );
    } else {
      db.prepare('UPDATE plan_sessions SET status = ? WHERE id = ?').run(status, session.id);
    }

    db.exec('COMMIT');
    res.json({ data: { success: true, sessionId: session.id, status } });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Session update failed:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ error: { code: 'SESSION_UPDATE_FAILED', message: 'Nothing was changed.' } });
  }
});

planRouter.patch('/sessions/:id/lock', (req, res) => {
  const locked = Boolean(req.body?.locked);
  const profileId = getProfileId(req);

  const session = db
    .prepare(`
      SELECT s.id FROM plan_sessions s
      JOIN plans p ON p.id = s.planId
      WHERE s.id = ? AND p.profileId = ?
    `)
    .get(req.params.id, profileId) as any;

  if (!session) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } });
  }

  db.prepare('UPDATE plan_sessions SET locked = ? WHERE id = ?').run(locked ? 1 : 0, session.id);
  res.json({ data: { success: true, sessionId: session.id, locked } });
});
