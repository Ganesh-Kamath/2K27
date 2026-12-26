/**
 * Unified date and time utilities for 2K27.
 * All records use local calendar dates formatted as YYYY-MM-DD and UTC ISO timestamps.
 */

export function todayIsoDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function yearFromDate(isoDate: string): number {
  const parsed = Number.parseInt(isoDate.slice(0, 4), 10);
  return Number.isFinite(parsed) ? parsed : new Date().getFullYear();
}

export function nowIsoUtc(): string {
  return new Date().toISOString();
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Calculates duration in minutes between two HH:MM times on the same day.
 * Returns null if invalid or end is before start.
 */
export function calculateTimeRangeMinutes(startTime: string, endTime: string): number | null {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if (
    sh === undefined ||
    sm === undefined ||
    eh === undefined ||
    em === undefined ||
    [sh, sm, eh, em].some((n) => !Number.isFinite(n))
  ) {
    return null;
  }
  const startTotal = sh * 60 + sm;
  const endTotal = eh * 60 + em;
  if (endTotal < startTotal) return null;
  return endTotal - startTotal;
}

/**
 * Calculates sleep duration in minutes between bedtime (HH:MM) and wakeTime (HH:MM).
 * Automatically handles crossing midnight (e.g., 23:15 to 07:00 -> 465 minutes).
 */
export function calculateSleepMinutes(bedtime: string, wakeTime: string): number {
  const [bh, bm] = bedtime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  if (
    bh === undefined ||
    bm === undefined ||
    wh === undefined ||
    wm === undefined ||
    [bh, bm, wh, wm].some((n) => !Number.isFinite(n))
  ) {
    return 0;
  }
  const bedTotal = bh * 60 + bm;
  const wakeTotal = wh * 60 + wm;
  if (wakeTotal >= bedTotal) {
    return wakeTotal - bedTotal;
  }
  return 24 * 60 - bedTotal + wakeTotal;
}

export function formatMinutesAsHoursMinutes(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatDisplayDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dateObj = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dateObj);
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7); // YYYY-MM
}

export function getAllDatesInYear(year: number): string[] {
  const dates: string[] = [];
  const cursor = new Date(year, 0, 1);
  while (cursor.getFullYear() === year) {
    dates.push(todayIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dateObj = new Date(y, m - 1, d);
  dateObj.setDate(dateObj.getDate() + days);
  return todayIsoDate(dateObj);
}

/**
 * Adds calendar months to a YYYY-MM-DD date, clamping to the target month's
 * last day when the source day exceeds it (e.g., Jan 31 + 1 month -> Feb 28).
 */
export function addMonthsToIsoDate(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const totalMonths = y * 12 + (m - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(d, lastDay);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}
