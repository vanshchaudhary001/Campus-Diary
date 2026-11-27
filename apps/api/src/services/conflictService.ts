import { Event, Task, Conflict } from '@campuspilot/shared';
import crypto from 'node:crypto';

export class ConflictService {
  /**
   * Deterministically finds all overlapping fixed events in [start, end) intervals
   */
  detectEventConflicts(events: Event[]): Conflict[] {
    const conflicts: Conflict[] = [];
    const activeEvents = events.filter((e) => e.status !== 'cancelled');

    // Sort by startAt
    const sorted = [...activeEvents].sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
    );

    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const evA = sorted[i];
        const evB = sorted[j];

        const startA = new Date(evA.startAt).getTime();
        const endA = new Date(evA.endAt).getTime();
        const startB = new Date(evB.startAt).getTime();
        const endB = new Date(evB.endAt).getTime();

        // Adjacent intervals [endA === startB) do NOT overlap
        if (startB < endA) {
          const overlapStart = Math.max(startA, startB);
          const overlapEnd = Math.min(endA, endB);
          const overlapMinutes = Math.round((overlapEnd - overlapStart) / 60000);

          if (overlapMinutes > 0) {
            conflicts.push({
              id: crypto.randomUUID(),
              type: 'FIXED_EVENT_OVERLAP',
              severity: 'high',
              title: `Schedule Collision: "${evA.title}" and "${evB.title}"`,
              description: `Both commitments overlap by ${overlapMinutes} minutes between ${new Date(overlapStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} and ${new Date(overlapEnd).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
              entitiesInvolved: [
                { kind: 'event', id: evA.id, title: evA.title },
                { kind: 'event', id: evB.id, title: evB.title },
              ],
              suggestedAction: `Reschedule or decide between "${evA.title}" and "${evB.title}".`,
              overlapMinutes,
            });
          }
        } else {
          // Since sorted by start time, later events won't overlap with evA
          break;
        }
      }
    }

    return conflicts;
  }

  /**
   * Detects tasks that cannot fit before their deadlines or are already overdue
   */
  detectTaskDeadlines(tasks: Task[], referenceDate: Date = new Date()): Conflict[] {
    const conflicts: Conflict[] = [];

    for (const t of tasks) {
      if (t.status === 'done' || t.status === 'cancelled') continue;
      if (!t.dueAt) continue;

      const due = new Date(t.dueAt).getTime();
      const now = referenceDate.getTime();
      const remainingMin = Math.max(0, t.estimatedMinutes - t.completedMinutes);

      if (due < now && remainingMin > 0) {
        conflicts.push({
          id: crypto.randomUUID(),
          type: 'DEADLINE_PASSED',
          severity: 'high',
          title: `Overdue Task: "${t.title}"`,
          description: `Deadline passed on ${new Date(due).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} with ${remainingMin} minutes of unfinished work.`,
          entitiesInvolved: [{ kind: 'task', id: t.id, title: t.title }],
          suggestedAction: 'Submit late or reschedule the deadline immediately.',
        });
      }
    }

    return conflicts;
  }
}
