export const MAX_TIMER_MS = 2_147_483_647;

export function expiryDelayMs(exp: number | undefined, nowMs: number): number | null {
  if (!exp) return null;
  return Math.min(Math.max(exp * 1000 - nowMs, 0), MAX_TIMER_MS);
}

export function sameSession(
  current: { id: number; session_id?: number | null } | undefined,
  next: { sub: number; sid: number },
): boolean {
  return Boolean(current) && current!.id === next.sub && (current!.session_id ?? null) === next.sid;
}
