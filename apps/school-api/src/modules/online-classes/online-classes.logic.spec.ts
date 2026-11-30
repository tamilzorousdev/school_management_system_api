import { dayBeforeAt, isValidMeetLink, reminderDue, scopeErrors, soonAt } from './online-classes.logic';

const at = (value: string) => new Date(`${value}+05:30`);

describe('isValidMeetLink', () => {
  it('accepts a plain Google Meet link', () => {
    expect(isValidMeetLink('https://meet.google.com/abc-defg-hij')).toBe(true);
  });

  it('accepts a link with a query string', () => {
    expect(isValidMeetLink('https://meet.google.com/abc-defg-hij?authuser=0')).toBe(true);
  });

  it('trims surrounding whitespace before checking', () => {
    expect(isValidMeetLink('  https://meet.google.com/abc-defg-hij  ')).toBe(true);
  });

  it('refuses http instead of https', () => {
    expect(isValidMeetLink('http://meet.google.com/abc-defg-hij')).toBe(false);
  });

  it('refuses a different domain', () => {
    expect(isValidMeetLink('https://zoom.us/j/123456')).toBe(false);
    expect(isValidMeetLink('https://meet.google.com.evil.com/abc-defg-hij')).toBe(false);
  });

  it('refuses an empty or whitespace-only value', () => {
    expect(isValidMeetLink('')).toBe(false);
    expect(isValidMeetLink('   ')).toBe(false);
  });

  it('refuses the bare domain with nothing after it', () => {
    expect(isValidMeetLink('https://meet.google.com/')).toBe(false);
  });
});

describe('scopeErrors', () => {
  it('needs a section for scope=section', () => {
    expect(scopeErrors({ scope: 'section' })[0]?.field).toBe('section_id');
    expect(scopeErrors({ scope: 'section', section_id: 4 })).toEqual([]);
  });

  it('needs at least one student for scope=students', () => {
    expect(scopeErrors({ scope: 'students', student_ids: [] })[0]?.field).toBe('student_ids');
  });

  it('refuses a student listed twice', () => {
    expect(scopeErrors({ scope: 'students', student_ids: [1, 1] })[0]?.message).toContain('twice');
  });

  it('refuses more than 60 students', () => {
    expect(
      scopeErrors({ scope: 'students', student_ids: Array.from({ length: 61 }, (_, i) => i + 1) })[0]?.message,
    ).toContain('60');
  });

  it('accepts exactly 60 students', () => {
    expect(scopeErrors({ scope: 'students', student_ids: Array.from({ length: 60 }, (_, i) => i + 1) })).toEqual([]);
  });
});

describe('reminder timing', () => {
  const scheduledAt = at('2026-12-12T10:00:00');

  it('day-before window starts exactly 24 hours ahead', () => {
    expect(dayBeforeAt(scheduledAt).toISOString()).toBe(at('2026-12-11T10:00:00').toISOString());
    expect(reminderDue('day_before', scheduledAt, at('2026-12-11T09:59:00'), false)).toBe(false);
    expect(reminderDue('day_before', scheduledAt, at('2026-12-11T10:00:00'), false)).toBe(true);
    expect(reminderDue('day_before', scheduledAt, at('2026-12-11T10:01:00'), false)).toBe(true);
  });

  it('soon window starts exactly 15 minutes ahead', () => {
    expect(soonAt(scheduledAt).toISOString()).toBe(at('2026-12-12T09:45:00').toISOString());
    expect(reminderDue('soon', scheduledAt, at('2026-12-12T09:44:59'), false)).toBe(false);
    expect(reminderDue('soon', scheduledAt, at('2026-12-12T09:45:00'), false)).toBe(true);
    expect(reminderDue('soon', scheduledAt, at('2026-12-12T09:59:00'), false)).toBe(true);
  });

  it('never fires once the class has started', () => {
    expect(reminderDue('day_before', scheduledAt, at('2026-12-12T10:00:00'), false)).toBe(false);
    expect(reminderDue('soon', scheduledAt, at('2026-12-12T10:00:01'), false)).toBe(false);
  });

  it('never fires twice: already sent is respected', () => {
    expect(reminderDue('day_before', scheduledAt, at('2026-12-11T12:00:00'), true)).toBe(false);
    expect(reminderDue('soon', scheduledAt, at('2026-12-12T09:50:00'), true)).toBe(false);
  });
});
