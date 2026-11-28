/**
 * All user-facing dates render in the app's fixed timezone so the calendar, the
 * dashboard and the planner can never disagree about which day something is on.
 */
export const APP_TIMEZONE = 'Asia/Kolkata';

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIMEZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const shortDateFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIMEZONE,
  day: 'numeric',
  month: 'short',
});

const timeFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const weekdayFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIMEZONE,
  weekday: 'short',
});

const datePartsFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : dateFmt.format(d);
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : shortDateFmt.format(d);
}

export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : timeFmt.format(d);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return `${formatShortDate(iso)}, ${formatTime(iso)}`;
}

export function formatTimeRange(startIso: string, endIso: string): string {
  return `${formatTime(startIso)} – ${formatTime(endIso)}`;
}

export function weekdayShort(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : weekdayFmt.format(d);
}

/** YYYY-MM-DD in Asia/Kolkata for a real instant. */
export function localDateKey(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return '';
  // en-CA formats as YYYY-MM-DD.
  return datePartsFmt.format(d);
}

export function todayKey(): string {
  return localDateKey(new Date());
}

export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(
    next.getUTCDate()
  ).padStart(2, '0')}`;
}

export function weekdayOfKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(date);
}

export function describeDue(task: {
  dueAt: string | null;
  dueLocalDate: string | null;
  duePrecision: string;
}): string {
  if (task.dueAt) return `Due ${formatDateTime(task.dueAt)}`;
  if (task.dueLocalDate) {
    return `Due ${task.dueLocalDate} · time not specified`;
  }
  return 'No deadline';
}

export function remainingMinutes(task: {
  estimatedMinutes: number;
  completedMinutes: number;
}): number {
  return Math.max(0, task.estimatedMinutes - task.completedMinutes);
}
