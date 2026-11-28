import type { Event, ExtractedNoticeItem, Task } from '@campuspilot/shared';

/**
 * Conservative duplicate heuristics.
 *
 * - A STRONG duplicate requires the same kind AND the same effective date/time
 *   AND a matching normalized title.
 * - A POSSIBLE duplicate uses token Jaccard similarity >= 0.6 plus a compatible
 *   date. It is only ever surfaced for the user to decide; nothing is merged or
 *   skipped automatically.
 */
export const JACCARD_THRESHOLD = 0.6;

const STOP_WORDS = new Set(['the', 'a', 'an', 'and', 'or', 'of', 'for', 'to', 'in', 'on', 'at']);

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function titleTokens(title: string): Set<string> {
  return new Set(
    normalizeTitle(title)
      .split(' ')
      .filter((t) => t.length > 1 && !STOP_WORDS.has(t))
  );
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection++;
  return intersection / (a.size + b.size - intersection);
}

function sameDay(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  return a.slice(0, 10) === b.slice(0, 10);
}

export interface DuplicateFlag {
  itemId: string;
  existingEntityId: string;
  existingTitle: string;
  strength: 'strong' | 'possible';
  reason: string;
}

/**
 * Compares extracted items against what is already stored for this profile.
 * Returns a flag per item; never mutates storage.
 */
export function findDuplicates(
  items: ExtractedNoticeItem[],
  existingTasks: Task[],
  existingEvents: Event[]
): Map<string, DuplicateFlag> {
  const flags = new Map<string, DuplicateFlag>();

  for (const item of items) {
    const itemTokens = titleTokens(item.title);

    if (item.kind === 'task') {
      let best: DuplicateFlag | null = null;

      for (const task of existingTasks) {
        if (task.status === 'done' || task.status === 'cancelled') continue;

        const similarity = jaccard(itemTokens, titleTokens(task.title));
        const dateMatches = sameDay(item.dueAt ?? item.dueLocalDate, task.dueAt ?? task.dueLocalDate);

        if (similarity === 1 && dateMatches) {
          best = {
            itemId: item.id,
            existingEntityId: task.id,
            existingTitle: task.title,
            strength: 'strong',
            reason: `An identical task already exists with the same deadline: "${task.title}".`,
          };
          break;
        }

        if (similarity >= JACCARD_THRESHOLD && (!best || similarity > 0.75)) {
          best = {
            itemId: item.id,
            existingEntityId: task.id,
            existingTitle: task.title,
            strength: 'possible',
            reason: dateMatches
              ? `Looks similar to an existing task on the same date: "${task.title}".`
              : `Looks similar to an existing task: "${task.title}". Confirm whether this is an update or a separate task.`,
          };
        }
      }

      if (best) flags.set(item.id, best);
    } else {
      for (const event of existingEvents) {
        if (event.status === 'cancelled') continue;

        const startsSame = sameDay(item.startAt, event.startAt);
        const similarity = jaccard(itemTokens, titleTokens(event.title));

        if (startsSame && similarity >= JACCARD_THRESHOLD) {
          flags.set(item.id, {
            itemId: item.id,
            existingEntityId: event.id,
            existingTitle: event.title,
            strength: similarity === 1 ? 'strong' : 'possible',
            reason: `This may update the existing event "${event.title}" on the same day. Nothing is changed automatically — edit the existing event if that is what you meant.`,
          });
          break;
        }
      }
    }
  }

  return flags;
}
