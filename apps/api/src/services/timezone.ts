/**
 * Dependency-free timezone helpers.
 *
 * The planner must reason in the student's local wall-clock time while storing
 * absolute UTC instants. Node's Date only knows the machine timezone, so these
 * helpers convert explicitly with Intl and never rely on the host's TZ setting.
 *
 * IST has no DST, but the same code is correct for zones that do, via the
 * two-pass offset refinement in `zonedTimeToUtc`.
 */

export interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0=Sunday
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');

  let hour = get('hour');
  if (hour === 24) hour = 0; // some ICU builds emit 24 for midnight

  const year = get('year');
  const month = get('month');
  const day = get('day');

  // Weekday from the wall-clock date, independent of host timezone.
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return { year, month, day, hour, minute: get('minute'), second: get('second'), weekday };
}

/** Offset of `timeZone` at the given instant, in milliseconds east of UTC. */
function offsetMsAt(date: Date, timeZone: string): number {
  const p = getZonedParts(date, timeZone);
  const asIfUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asIfUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Converts a wall-clock time in `timeZone` into the correct absolute instant. */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  let ts = guess - offsetMsAt(new Date(guess), timeZone);
  ts = guess - offsetMsAt(new Date(ts), timeZone);
  return new Date(ts);
}

/** YYYY-MM-DD for the given instant, in `timeZone`. */
export function localDateKey(date: Date, timeZone: string): string {
  const p = getZonedParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** Instant at the start of the local day containing `date`. */
export function startOfLocalDay(date: Date, timeZone: string): Date {
  const p = getZonedParts(date, timeZone);
  return zonedTimeToUtc(p.year, p.month, p.day, 0, 0, timeZone);
}

/** Instant at the start of the local day `addDays` after the one containing `date`. */
export function startOfLocalDayPlus(date: Date, addDays: number, timeZone: string): Date {
  const p = getZonedParts(date, timeZone);
  const shifted = new Date(Date.UTC(p.year, p.month - 1, p.day + addDays));
  return zonedTimeToUtc(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate(),
    0,
    0,
    timeZone
  );
}

/** Instant at the last millisecond of the local day containing `date`. */
export function endOfLocalDay(date: Date, timeZone: string): Date {
  return new Date(startOfLocalDayPlus(date, 1, timeZone).getTime() - 1);
}

/** Parses a YYYY-MM-DD as the end of that local day (documented deadline boundary). */
export function endOfLocalDate(localDate: string, timeZone: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDate);
  if (!match) return null;
  const [, y, m, d] = match;
  const dayStart = zonedTimeToUtc(Number(y), Number(m), Number(d), 0, 0, timeZone);
  const nextDay = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const nextDayStart = startOfLocalDay(nextDay, timeZone);
  return new Date(nextDayStart.getTime() - 1);
}

export function dayOfWeekForKey(localDate: string): number {
  const [y, m, d] = localDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}
