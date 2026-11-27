import { getDatabase } from '../db/connection.js';
import { Task, TaskCategory, PriorityLevel, TaskStatus, DuePrecision } from '@campuspilot/shared';
import crypto from 'node:crypto';

export class TaskService {
  private db = getDatabase();

  getAll(profileId: string, filters?: { status?: TaskStatus; category?: TaskCategory }): Task[] {
    let query = 'SELECT * FROM tasks WHERE profileId = ?';
    const params: any[] = [profileId];

    if (filters?.status) {
      query += ' AND status = ?';
      params.push(filters.status);
    }
    if (filters?.category) {
      query += ' AND category = ?';
      params.push(filters.category);
    }

    query += ' ORDER BY CASE WHEN dueAt IS NULL THEN 1 ELSE 0 END, dueAt ASC, priority DESC';

    const rows = this.db.prepare(query).all(...params) as any[];
    return rows.map(this.mapRowToTask);
  }

  getById(id: string, profileId: string): Task | null {
    const row = this.db.prepare('SELECT * FROM tasks WHERE id = ? AND profileId = ?').get(id, profileId) as any;
    return row ? this.mapRowToTask(row) : null;
  }

  create(profileId: string, data: Partial<Task>): Task {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const task: Task = {
      id,
      profileId,
      title: data.title || 'Untitled Task',
      description: data.description || null,
      courseOrOrganization: data.courseOrOrganization || null,
      category: data.category || 'assignment',
      priority: data.priority || 'normal',
      status: data.status || 'todo',
      dueAt: data.dueAt || null,
      dueLocalDate: data.dueLocalDate || (data.dueAt ? data.dueAt.slice(0, 10) : null),
      duePrecision: data.duePrecision || (data.dueAt ? 'datetime' : 'unknown'),
      estimatedMinutes: data.estimatedMinutes || 60,
      completedMinutes: data.completedMinutes || 0,
      sourceNoticeId: data.sourceNoticeId || null,
      sourceItemId: data.sourceItemId || null,
      tags: data.tags || [],
      createdAt: now,
      updatedAt: now,
    };

    this.db.prepare(`
      INSERT INTO tasks (
        id, profileId, title, description, courseOrOrganization, category, priority, status,
        dueAt, dueLocalDate, duePrecision, estimatedMinutes, completedMinutes, sourceNoticeId, sourceItemId, tagsJson, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      task.id,
      task.profileId,
      task.title,
      task.description,
      task.courseOrOrganization,
      task.category,
      task.priority,
      task.status,
      task.dueAt,
      task.dueLocalDate,
      task.duePrecision,
      task.estimatedMinutes,
      task.completedMinutes,
      task.sourceNoticeId,
      task.sourceItemId,
      JSON.stringify(task.tags),
      task.createdAt,
      task.updatedAt
    );

    return task;
  }

  update(id: string, profileId: string, updates: Partial<Task>): Task | null {
    const existing = this.getById(id, profileId);
    if (!existing) return null;

    const updated: Task = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    this.db.prepare(`
      UPDATE tasks SET
        title = ?, description = ?, courseOrOrganization = ?, category = ?, priority = ?,
        status = ?, dueAt = ?, dueLocalDate = ?, duePrecision = ?, estimatedMinutes = ?,
        completedMinutes = ?, tagsJson = ?, updatedAt = ?
      WHERE id = ? AND profileId = ?
    `).run(
      updated.title,
      updated.description,
      updated.courseOrOrganization,
      updated.category,
      updated.priority,
      updated.status,
      updated.dueAt,
      updated.dueLocalDate,
      updated.duePrecision,
      updated.estimatedMinutes,
      updated.completedMinutes,
      JSON.stringify(updated.tags),
      updated.updatedAt,
      id,
      profileId
    );

    return updated;
  }

  toggleComplete(id: string, profileId: string): Task | null {
    const existing = this.getById(id, profileId);
    if (!existing) return null;

    const newStatus: TaskStatus = existing.status === 'done' ? 'todo' : 'done';
    const completedMinutes = newStatus === 'done' ? existing.estimatedMinutes : 0;

    return this.update(id, profileId, { status: newStatus, completedMinutes });
  }

  delete(id: string, profileId: string): boolean {
    const res = this.db.prepare('DELETE FROM tasks WHERE id = ? AND profileId = ?').run(id, profileId);
    return res.changes > 0;
  }

  private mapRowToTask(row: any): Task {
    return {
      id: row.id,
      profileId: row.profileId,
      title: row.title,
      description: row.description,
      courseOrOrganization: row.courseOrOrganization,
      category: row.category as TaskCategory,
      priority: row.priority as PriorityLevel,
      status: row.status as TaskStatus,
      dueAt: row.dueAt,
      dueLocalDate: row.dueLocalDate,
      duePrecision: row.duePrecision as DuePrecision,
      estimatedMinutes: Number(row.estimatedMinutes),
      completedMinutes: Number(row.completedMinutes),
      sourceNoticeId: row.sourceNoticeId,
      sourceItemId: row.sourceItemId,
      tags: JSON.parse(row.tagsJson || '[]'),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
