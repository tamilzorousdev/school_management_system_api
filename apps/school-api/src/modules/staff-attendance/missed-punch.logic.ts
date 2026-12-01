import { StaffAttendanceStatus } from './entities/staff-attendance.entity';

export const MISSED_PUNCH_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type MissedPunchStatus = (typeof MISSED_PUNCH_STATUSES)[number];

export const MISSED_PUNCH_WINDOW_DAYS = 30;

export interface MissedPunchInput {
  date: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
}

export interface FieldProblem {
  field: string;
  message: string;
}

function offsetMinutes(at: Date, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(at)
      .map((part) => [part.type, part.value]),
  );
  const local = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((local - at.getTime()) / 60000);
}

export function zonedInstant(date: string, time: string, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  const asUtc = Date.UTC(year, month - 1, day, hours, minutes);
  return new Date(asUtc - offsetMinutes(new Date(asUtc), timeZone) * 60000);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

export function missedPunchProblems(
  input: MissedPunchInput,
  now: Date,
  today: string,
  timeZone: string,
): FieldProblem[] {
  const problems: FieldProblem[] = [];
  if (!input.check_in_time && !input.check_out_time) {
    problems.push({ field: 'check_in_time', message: 'Give the check-in time, the check-out time or both' });
  }
  if (input.date > today) {
    problems.push({ field: 'date', message: 'You cannot ask for a future date' });
  } else if (daysBetween(input.date, today) > MISSED_PUNCH_WINDOW_DAYS) {
    problems.push({ field: 'date', message: `Ask within ${MISSED_PUNCH_WINDOW_DAYS} days of the missed punch` });
  }
  const checkIn = input.check_in_time ? zonedInstant(input.date, input.check_in_time, timeZone) : null;
  const checkOut = input.check_out_time ? zonedInstant(input.date, input.check_out_time, timeZone) : null;
  if (checkIn && checkIn > now)
    problems.push({ field: 'check_in_time', message: 'The check-in time is still to come' });
  if (checkOut && checkOut > now) {
    problems.push({ field: 'check_out_time', message: 'The check-out time is still to come' });
  }
  if (checkIn && checkOut && checkOut <= checkIn) {
    problems.push({ field: 'check_out_time', message: 'Check-out must be after check-in' });
  }
  return problems;
}

export function approvedStatus(
  existing: StaffAttendanceStatus | null,
  checkInLate: boolean | null,
): StaffAttendanceStatus {
  if (checkInLate !== null) return checkInLate ? 'late' : 'present';
  if (existing && existing !== 'absent') return existing;
  return 'present';
}

export function timesText(checkIn: string | null, checkOut: string | null): string {
  if (checkIn && checkOut) return `in ${checkIn}, out ${checkOut}`;
  if (checkIn) return `in ${checkIn}`;
  return `out ${checkOut}`;
}
