import { EventService } from './eventService.js';
import { getDatabase } from '../db/connection.js';

export class CalendarExportService {
  private eventService = new EventService();
  private db = getDatabase();

  /**
   * Generates RFC 5545 compliant .ics format
   */
  generateIcs(profileId: string): string {
    const events = this.eventService.getAll(profileId);

    // Also get applied plan sessions
    const activePlan = this.db
      .prepare('SELECT id FROM plans WHERE profileId = ? AND state = ? ORDER BY generatedAt DESC LIMIT 1')
      .get(profileId, 'applied') as any;

    let sessions: any[] = [];
    if (activePlan) {
      sessions = this.db
        .prepare('SELECT * FROM plan_sessions WHERE planId = ? ORDER BY startAt ASC')
        .all(activePlan.id) as any[];
    }

    const formatIcsDate = (isoString: string) => {
      const d = new Date(isoString);
      return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    };

    let ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Campus Diary//Student Schedule//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:Campus Diary Academic Schedule',
      'X-WR-TIMEZONE:Asia/Kolkata',
    ];

    // Export Fixed Events (classes, meetings, exams)
    for (const ev of events) {
      ics.push(
        'BEGIN:VEVENT',
        `UID:campuspilot-ev-${ev.id}`,
        `DTSTAMP:${formatIcsDate(new Date().toISOString())}`,
        `DTSTART:${formatIcsDate(ev.startAt)}`,
        `DTEND:${formatIcsDate(ev.endAt)}`,
        `SUMMARY:[${ev.category.toUpperCase()}] ${ev.title}`,
        `DESCRIPTION:${ev.description || 'Campus Diary fixed academic event'}`,
        `LOCATION:${ev.location || 'Campus'}`,
        'STATUS:CONFIRMED',
        'END:VEVENT'
      );
    }

    // Export Planned Focus Sessions
    for (const s of sessions) {
      ics.push(
        'BEGIN:VEVENT',
        `UID:campuspilot-focus-${s.id}`,
        `DTSTAMP:${formatIcsDate(new Date().toISOString())}`,
        `DTSTART:${formatIcsDate(s.startAt)}`,
        `DTEND:${formatIcsDate(s.endAt)}`,
        `SUMMARY:[FOCUS] ${s.taskTitle}`,
        `DESCRIPTION:${s.explanation || 'Scheduled focus work session by Campus Diary Smart Planner'}`,
        'STATUS:CONFIRMED',
        'END:VEVENT'
      );
    }

    ics.push('END:VCALENDAR');
    return ics.join('\r\n');
  }
}
