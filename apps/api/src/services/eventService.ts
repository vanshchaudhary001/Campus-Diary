import { getDatabase } from '../db/connection.js';
import { Event, EventCategory } from '@campuspilot/shared';
import crypto from 'node:crypto';

export class EventService {
  private db = getDatabase();

  getAll(profileId: string, range?: { from?: string; to?: string }): Event[] {
    let query = 'SELECT * FROM events WHERE profileId = ?';
    const params: any[] = [profileId];

    if (range?.from) {
      query += ' AND endAt >= ?';
      params.push(range.from);
    }
    if (range?.to) {
      query += ' AND startAt <= ?';
      params.push(range.to);
    }

    query += ' ORDER BY startAt ASC';

    const rows = this.db.prepare(query).all(...params) as any[];
    return rows.map(this.mapRowToEvent);
  }

  getById(id: string, profileId: string): Event | null {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ? AND profileId = ?').get(id, profileId) as any;
    return row ? this.mapRowToEvent(row) : null;
  }

  create(profileId: string, data: Partial<Event>): Event {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    // A fixed event without explicit start and end is a draft, never a guess.
    if (!data.startAt || !data.endAt) {
      throw new Error('An event requires an explicit start and end time.');
    }
    const startMs = new Date(data.startAt).getTime();
    const endMs = new Date(data.endAt).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      throw new Error('An event requires a valid start time and an end time after it.');
    }

    const event: Event = {
      id,
      profileId,
      title: data.title || 'Untitled Event',
      description: data.description || null,
      category: data.category || 'class',
      startAt: new Date(startMs).toISOString(),
      endAt: new Date(endMs).toISOString(),
      timezone: data.timezone || 'Asia/Kolkata',
      location: data.location || null,
      sourceNoticeId: data.sourceNoticeId || null,
      sourceItemId: data.sourceItemId || null,
      locked: data.locked !== undefined ? data.locked : true,
      status: data.status || 'confirmed',
      createdAt: now,
      updatedAt: now,
    };

    this.db.prepare(`
      INSERT INTO events (
        id, profileId, title, description, category, startAt, endAt, timezone, location,
        sourceNoticeId, sourceItemId, locked, status, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      event.id,
      event.profileId,
      event.title,
      event.description,
      event.category,
      event.startAt,
      event.endAt,
      event.timezone,
      event.location,
      event.sourceNoticeId,
      event.sourceItemId ?? null,
      event.locked ? 1 : 0,
      event.status,
      event.createdAt,
      event.updatedAt
    );

    return event;
  }

  update(id: string, profileId: string, updates: Partial<Event>): Event | null {
    const existing = this.getById(id, profileId);
    if (!existing) return null;

    const updated: Event = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    this.db.prepare(`
      UPDATE events SET
        title = ?, description = ?, category = ?, startAt = ?, endAt = ?,
        timezone = ?, location = ?, locked = ?, status = ?, updatedAt = ?
      WHERE id = ? AND profileId = ?
    `).run(
      updated.title,
      updated.description,
      updated.category,
      updated.startAt,
      updated.endAt,
      updated.timezone,
      updated.location,
      updated.locked ? 1 : 0,
      updated.status,
      updated.updatedAt,
      id,
      profileId
    );

    return updated;
  }

  delete(id: string, profileId: string): boolean {
    const res = this.db.prepare('DELETE FROM events WHERE id = ? AND profileId = ?').run(id, profileId);
    return res.changes > 0;
  }

  private mapRowToEvent(row: any): Event {
    return {
      id: row.id,
      profileId: row.profileId,
      title: row.title,
      description: row.description,
      category: row.category as EventCategory,
      startAt: row.startAt,
      endAt: row.endAt,
      timezone: row.timezone,
      location: row.location,
      sourceNoticeId: row.sourceNoticeId,
      sourceItemId: row.sourceItemId ?? null,
      locked: Boolean(row.locked),
      status: row.status as 'confirmed' | 'cancelled',
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
