import { expiryDelayMs, MAX_TIMER_MS, sameSession } from './live-auth';

describe('live socket token expiry', () => {
  const now = Date.parse('2026-11-30T10:00:00Z');

  it('closes the socket when the access token runs out', () => {
    expect(expiryDelayMs(now / 1000 + 3600, now)).toBe(3_600_000);
  });

  it('closes at once for a token that has already run out', () => {
    expect(expiryDelayMs(now / 1000 - 5, now)).toBe(0);
  });

  it('keeps the timer inside what Node can wait for, and skips tokens without exp', () => {
    expect(expiryDelayMs(now / 1000 + 10 ** 9, now)).toBe(MAX_TIMER_MS);
    expect(expiryDelayMs(undefined, now)).toBeNull();
  });

  it('accepts a refreshed token only for the same user and session', () => {
    const user = { id: 31, session_id: 9 };
    expect(sameSession(user, { sub: 31, sid: 9 })).toBe(true);
    expect(sameSession(user, { sub: 31, sid: 10 })).toBe(false);
    expect(sameSession(user, { sub: 32, sid: 9 })).toBe(false);
    expect(sameSession(undefined, { sub: 31, sid: 9 })).toBe(false);
  });
});
