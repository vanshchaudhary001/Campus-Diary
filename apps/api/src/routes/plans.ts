import { Router } from 'express';
import { SchedulerService } from '../services/schedulerService.js';
import { TaskService } from '../services/taskService.js';
import { EventService } from '../services/eventService.js';
import { getDatabase } from '../db/connection.js';
import { GeneratePlanRequestSchema, ApplyPlanRequestSchema } from '@campuspilot/shared';

export const planRouter = Router();
const schedulerService = new SchedulerService();
const taskService = new TaskService();
const eventService = new EventService();
const db = getDatabase();
const DEFAULT_PROFILE = 'student-default-profile';

planRouter.post('/preview', (req, res) => {
  const parse = GeneratePlanRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }

  const { horizonDays, startDate, maxDailyFocusMinutes, minChunkMinutes, maxChunkMinutes, breakMinutes } = parse.data;

  const profileRow = db.prepare('SELECT * FROM profiles WHERE id = ?').get(DEFAULT_PROFILE) as any;
  if (!profileRow) {
    return res.status(404).json({ error: { code: 'PROFILE_NOT_FOUND', message: 'Profile not found' } });
  }

  const preferences = {
    id: profileRow.id,
    displayName: profileRow.displayName,
    timezone: profileRow.timezone,
    availability: JSON.parse(profileRow.availabilityJson),
    minChunkMinutes: minChunkMinutes || profileRow.minChunkMinutes,
    maxChunkMinutes: maxChunkMinutes || profileRow.maxChunkMinutes,
    breakMinutes: breakMinutes || profileRow.breakMinutes,
    maxDailyFocusedMinutes: maxDailyFocusMinutes || profileRow.maxDailyFocusedMinutes,
    quietHoursStart: profileRow.quietHoursStart,
    quietHoursEnd: profileRow.quietHoursEnd,
  };

  const tasks = taskService.getAll(DEFAULT_PROFILE);
  const events = eventService.getAll(DEFAULT_PROFILE);

  const start = startDate ? new Date(startDate) : new Date();
  const plan = schedulerService.generatePlan(DEFAULT_PROFILE, tasks, events, preferences, horizonDays, start);

  // Store plan preview
  db.prepare(`
    INSERT INTO plans (
      id, profileId, horizonStart, horizonEnd, timezone, inputRevision, state, generatedAt, diagnosticJson
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    plan.id,
    DEFAULT_PROFILE,
    plan.horizonStart,
    plan.horizonEnd,
    plan.timezone,
    plan.inputRevision,
    'preview',
    plan.generatedAt,
    JSON.stringify({
      conflicts: plan.conflicts,
      taskSummaries: plan.taskSummaries,
      totalRemainingMinutes: plan.totalRemainingMinutes,
      totalScheduledMinutes: plan.totalScheduledMinutes,
      totalUnscheduledMinutes: plan.totalUnscheduledMinutes,
    })
  );

  res.json({ data: plan });
});

planRouter.post('/apply', (req, res) => {
  const parse = ApplyPlanRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }

  const { planId } = parse.data;
  const planRow = db.prepare('SELECT * FROM plans WHERE id = ? AND profileId = ?').get(planId, DEFAULT_PROFILE) as any;
  if (!planRow) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Plan preview not found' } });
  }

  const sessions = req.body.sessions || [];

  db.exec('BEGIN TRANSACTION');
  try {
    // 1. Mark previous active plans as archived
    db.prepare('UPDATE plans SET state = ? WHERE profileId = ? AND state = ?').run('archived', DEFAULT_PROFILE, 'applied');

    // 2. Mark this plan as applied
    db.prepare('UPDATE plans SET state = ? WHERE id = ?').run('applied', planId);

    // 3. Clear existing unlocked future sessions
    const nowIso = new Date().toISOString();
    db.prepare(`
      DELETE FROM plan_sessions
      WHERE planId IN (SELECT id FROM plans WHERE profileId = ?)
        AND startAt >= ?
        AND locked = 0
    `).run(DEFAULT_PROFILE, nowIso);

    // 4. Insert new sessions
    const insertSession = db.prepare(`
      INSERT INTO plan_sessions (
        id, planId, taskId, taskTitle, courseOrOrganization, startAt, endAt, minutes, status, locked, explanation
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const s of sessions) {
      insertSession.run(
        s.id,
        planId,
        s.taskId,
        s.taskTitle,
        s.courseOrOrganization || null,
        s.startAt,
        s.endAt,
        s.minutes,
        s.status || 'planned',
        s.locked ? 1 : 0,
        s.explanation || ''
      );
    }

    db.exec('COMMIT');
    res.json({ data: { success: true, planId, appliedSessionsCount: sessions.length } });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: { code: 'APPLY_FAILED', message: err.message } });
  }
});

planRouter.get('/current', (req, res) => {
  const activePlan = db
    .prepare('SELECT * FROM plans WHERE profileId = ? AND state = ? ORDER BY generatedAt DESC LIMIT 1')
    .get(DEFAULT_PROFILE, 'applied') as any;

  if (!activePlan) {
    return res.json({ data: null });
  }

  const sessions = db
    .prepare('SELECT * FROM plan_sessions WHERE planId = ? ORDER BY startAt ASC')
    .all(activePlan.id) as any[];

  res.json({
    data: {
      ...activePlan,
      diagnostic: JSON.parse(activePlan.diagnosticJson || '{}'),
      sessions,
    },
  });
});
