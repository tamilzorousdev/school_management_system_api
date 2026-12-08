import { AppException } from '@app/common';

export const MAX_PERIODS_PER_DAY = 14;
export const MAX_BELL_ROWS = 16;

export interface BellRow {
  name: string;
  start_time: string;
  end_time: string;
  is_break: boolean;
  is_special: boolean;
  section_ids?: number[] | null;
}

const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const toTime = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const isTeaching = (row: BellRow): boolean => !row.is_break && !row.is_special;

export function teachingCount(rows: BellRow[]): number {
  return rows.filter(isTeaching).length;
}

export function resizeBell(rows: BellRow[], count: number): BellRow[] {
  const bell = rows.map((row) => ({
    ...row,
    start_time: row.start_time.slice(0, 5),
    end_time: row.end_time.slice(0, 5),
  }));
  const teaching = bell.map((row, index) => (isTeaching(row) ? index : -1)).filter((index) => index >= 0);
  if (count === teaching.length) return bell;
  if (count < teaching.length) {
    const keepUpTo = teaching[count - 1];
    return [...bell.slice(0, keepUpTo + 1), ...bell.slice(keepUpTo + 1).filter((row) => row.is_special)];
  }
  const lastIndex = teaching[teaching.length - 1];
  const last = bell[lastIndex];
  const length = toMinutes(last.end_time) - toMinutes(last.start_time);
  const added = count - teaching.length;
  const shift = length * added;
  if (toMinutes(bell[bell.length - 1].end_time) + shift > 24 * 60 - 1) {
    throw AppException.badRequest(
      `${count} periods of ${length} minutes do not fit in the day. Shorten the periods on the Bell schedule first.`,
      'BELL_INVALID',
    );
  }
  const start = toMinutes(last.end_time);
  const extra = Array.from({ length: added }, (_, index) => ({
    name: `Period ${teaching.length + index + 1}`,
    start_time: toTime(start + length * index),
    end_time: toTime(start + length * (index + 1)),
    is_break: false,
    is_special: false,
    section_ids: null,
  }));
  const after = bell.slice(lastIndex + 1).map((row) => ({
    ...row,
    start_time: toTime(toMinutes(row.start_time) + shift),
    end_time: toTime(toMinutes(row.end_time) + shift),
  }));
  const resized = [...bell.slice(0, lastIndex + 1), ...extra, ...after];
  if (resized.length > MAX_BELL_ROWS) {
    throw AppException.validation([
      {
        field: 'periods_per_day',
        message: `The bell schedule holds at most ${MAX_BELL_ROWS} rows (periods and breaks); remove a break first`,
      },
    ]);
  }
  return resized;
}
