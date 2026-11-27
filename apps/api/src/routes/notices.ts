import { Router } from 'express';
import { ExtractionService } from '../services/extractionService.js';
import { TaskService } from '../services/taskService.js';
import { EventService } from '../services/eventService.js';
import { getDatabase } from '../db/connection.js';
import { NoticeExtractRequestSchema, NoticeConfirmRequestSchema } from '@campuspilot/shared';
import crypto from 'node:crypto';

export const noticeRouter = Router();
const extractionService = new ExtractionService();
const taskService = new TaskService();
const eventService = new EventService();
const db = getDatabase();
const DEFAULT_PROFILE = 'student-default-profile';

noticeRouter.get('/', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM notices WHERE profileId = ? ORDER BY createdAt DESC')
    .all(DEFAULT_PROFILE) as any[];

  const notices = rows.map((r) => ({
    id: r.id,
    profileId: r.profileId,
    inputType: r.inputType,
    fileLabel: r.fileLabel,
    rawText: r.rawText,
    contentHash: r.contentHash,
    extractionMode: r.extractionMode,
    provider: r.provider,
    state: r.state,
    items: JSON.parse(r.itemsJson || '[]'),
    warnings: JSON.parse(r.warningsJson || '[]'),
    createdAt: r.createdAt,
  }));

  res.json({ data: notices });
});

noticeRouter.post('/extract', async (req, res) => {
  const parse = NoticeExtractRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }

  const { text = '', referenceDate, referenceTimezone, courseContext, mode } = parse.data;
  if (!text.trim()) {
    return res.status(400).json({ error: { code: 'EMPTY_NOTICE', message: 'Notice text cannot be empty' } });
  }

  try {
    const extraction = await extractionService.extractNotice(
      text,
      referenceDate || new Date().toISOString(),
      referenceTimezone || 'Asia/Kolkata',
      courseContext,
      mode
    );

    const noticeId = crypto.randomUUID();
    const contentHash = crypto.createHash('sha256').update(text.trim()).digest('hex');

    // Check duplicate notice
    const existing = db
      .prepare('SELECT id, state FROM notices WHERE profileId = ? AND contentHash = ? LIMIT 1')
      .get(DEFAULT_PROFILE, contentHash) as any;

    if (existing && existing.state === 'confirmed') {
      extraction.warnings.push('Warning: A notice with this identical content was already confirmed previously.');
    }

    // Persist draft notice
    db.prepare(`
      INSERT INTO notices (
        id, profileId, inputType, fileLabel, rawText, contentHash, extractionMode,
        provider, state, itemsJson, warningsJson, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      noticeId,
      DEFAULT_PROFILE,
      'text',
      req.body.fileLabel || null,
      text,
      contentHash,
      extraction.mode,
      extraction.provider,
      'draft',
      JSON.stringify(extraction.items),
      JSON.stringify(extraction.warnings),
      new Date().toISOString()
    );

    res.json({
      data: {
        noticeId,
        ...extraction,
        isDuplicateNotice: Boolean(existing),
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: { code: 'EXTRACTION_FAILED', message: err.message } });
  }
});

noticeRouter.post('/:id/confirm', (req, res) => {
  const parse = NoticeConfirmRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parse.error.message } });
  }

  const noticeId = req.params.id;
  const notice = db.prepare('SELECT * FROM notices WHERE id = ? AND profileId = ?').get(noticeId, DEFAULT_PROFILE) as any;
  if (!notice) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Notice not found' } });
  }

  const { items } = parse.data;
  const savedTasks: any[] = [];
  const savedEvents: any[] = [];

  // Transactionally save confirmed items and update notice state
  db.exec('BEGIN TRANSACTION');
  try {
    for (const item of items) {
      if (item.isSelected === false) continue;

      if (item.kind === 'task') {
        const task = taskService.create(DEFAULT_PROFILE, {
          title: item.title,
          description: item.description,
          category: (item.category as any) || 'assignment',
          courseOrOrganization: item.courseOrOrganization,
          dueAt: item.dueAt,
          dueLocalDate: item.dueLocalDate,
          duePrecision: item.duePrecision,
          estimatedMinutes: item.estimatedMinutes || 60,
          priority: item.prioritySuggestion || 'normal',
          sourceNoticeId: noticeId,
          sourceItemId: item.id,
        });
        savedTasks.push(task);
      } else {
        const ev = eventService.create(DEFAULT_PROFILE, {
          title: item.title,
          description: item.description,
          category: (item.category as any) || 'class',
          startAt: item.startAt || new Date().toISOString(),
          endAt: item.endAt || new Date(Date.now() + 3600000).toISOString(),
          location: item.location,
          sourceNoticeId: noticeId,
        });
        savedEvents.push(ev);
      }
    }

    db.prepare('UPDATE notices SET state = ? WHERE id = ?').run('confirmed', noticeId);
    db.exec('COMMIT');

    res.json({
      data: {
        success: true,
        savedTasksCount: savedTasks.length,
        savedEventsCount: savedEvents.length,
        savedTasks,
        savedEvents,
      },
    });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: { code: 'CONFIRM_FAILED', message: err.message } });
  }
});
