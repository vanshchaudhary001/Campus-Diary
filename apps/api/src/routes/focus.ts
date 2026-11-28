import { Router } from 'express';
import { getDatabase } from '../db/connection.js';
import { TaskService } from '../services/taskService.js';
import crypto from 'node:crypto';

export const focusRouter = Router();
const db = getDatabase();
const taskService = new TaskService();
const getProfileId = (req: any) => req.profileId || req.user?.profileId || 'student-default-profile';

focusRouter.post('/record', (req, res) => {
  const { taskId, minutesSpent, notes } = req.body;
  if (!taskId || typeof minutesSpent !== 'number') {
    return res.status(400).json({ error: { code: 'INVALID_DATA', message: 'taskId and minutesSpent required' } });
  }

  const profileId = getProfileId(req);
  const task = taskService.getById(taskId, profileId);
  if (!task) {
    return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } });
  }

  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  db.exec('BEGIN TRANSACTION');
  try {
    // 1. Record focus session
    db.prepare(`
      INSERT INTO focus_sessions (id, profileId, taskId, taskTitle, minutesSpent, completedAt, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, profileId, taskId, task.title, minutesSpent, nowIso, notes || null);

    // 2. Increment completedMinutes on the task
    const newCompleted = Math.min(task.estimatedMinutes, task.completedMinutes + minutesSpent);
    const newStatus = newCompleted >= task.estimatedMinutes ? 'done' : 'in_progress';

    taskService.update(taskId, profileId, {
      completedMinutes: newCompleted,
      status: newStatus,
    });

    db.exec('COMMIT');

    res.json({
      data: {
        success: true,
        focusSessionId: id,
        newCompletedMinutes: newCompleted,
        taskStatus: newStatus,
      },
    });
  } catch (err: any) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: { code: 'FOCUS_RECORD_FAILED', message: err.message } });
  }
});
