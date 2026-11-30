import { FieldError } from '@app/common';
import { OnlineClassScope } from './entities/online-class-session.entity';

export const MAX_STUDENTS = 60;
export const DAY_BEFORE_LEAD_HOURS = 24;
export const SOON_LEAD_MINUTES = 15;

const HOUR_MS = 3_600_000;

const MEET_LINK_PREFIX = 'https://meet.google.com/';

export function isValidMeetLink(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (!trimmed.startsWith(MEET_LINK_PREFIX)) return false;
  return trimmed.length > MEET_LINK_PREFIX.length;
}

export function scopeErrors(input: {
  scope: OnlineClassScope;
  section_id?: number | null;
  student_ids?: number[] | null;
}): FieldError[] {
  if (input.scope === 'section' && !input.section_id) {
    return [{ field: 'section_id', message: 'Choose the section' }];
  }
  if (input.scope === 'students') {
    const ids = input.student_ids ?? [];
    if (!ids.length) return [{ field: 'student_ids', message: 'Choose at least one student' }];
    if (new Set(ids).size !== ids.length) return [{ field: 'student_ids', message: 'A student is listed twice' }];
    if (ids.length > MAX_STUDENTS) {
      return [{ field: 'student_ids', message: `Choose up to ${MAX_STUDENTS} students, or share to the section` }];
    }
  }
  return [];
}

export function dayBeforeAt(scheduledAt: Date): Date {
  return new Date(scheduledAt.getTime() - DAY_BEFORE_LEAD_HOURS * HOUR_MS);
}

export function soonAt(scheduledAt: Date): Date {
  return new Date(scheduledAt.getTime() - SOON_LEAD_MINUTES * 60_000);
}

export type ReminderKind = 'day_before' | 'soon';

export function reminderDue(kind: ReminderKind, scheduledAt: Date, now: Date, alreadySent: boolean): boolean {
  if (alreadySent) return false;
  const start = scheduledAt.getTime();
  const time = now.getTime();
  if (time >= start) return false;
  const threshold = kind === 'soon' ? soonAt(scheduledAt).getTime() : dayBeforeAt(scheduledAt).getTime();
  return time >= threshold;
}

export function targetLabel(
  scope: OnlineClassScope,
  names: { section_name?: string | null; students?: number },
): string {
  if (scope === 'section') return names.section_name ?? '';
  const count = names.students ?? 0;
  return `${count} ${count === 1 ? 'student' : 'students'}`;
}
