export type SeedTripKind = 'pickup' | 'drop';
export type SeedOutcome = 'normal' | 'not_boarded' | 'not_alighted';

export interface TripWindow {
  start: number;
  end: number;
  delay_minutes: number | null;
  delay_reason: string | null;
}

export interface StopMoment {
  arrived: number;
  departed: number;
}

export interface Slot {
  day_index: number;
  kind: SeedTripKind;
}

const DELAY_REASONS = [
  'Heavy traffic near the flyover',
  'Road work on the main road',
  'Waited for a late student at the stop',
  'Level crossing was closed',
];

const NOT_BOARDED_SHARE = 0.125;
const NOT_ALIGHTED_SHARE = 1 / 12;

export const spread = (seed: number): number => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;

const kindSeed = (kind: SeedTripKind) => (kind === 'pickup' ? 1 : 2);

export const slotKey = (slot: Slot): string => `${slot.day_index}:${slot.kind}`;

export function tripWindow(routeId: number, dayIndex: number, kind: SeedTripKind): TripWindow {
  const seed = routeId * 1009 + dayIndex * 31 + kindSeed(kind);
  const pickup = kind === 'pickup';
  const earliest = pickup ? 405 : 945;
  const latestEnd = pickup ? 485 : 1030;
  const base = earliest + Math.floor(spread(seed) * 20);
  const length = 45 + Math.floor(spread(seed + 1) * 20);
  const late = spread(seed + 2) > 0.88;
  const delay = late ? 6 + Math.floor(spread(seed + 3) * 10) : 0;
  const end = Math.min(base + length + delay, latestEnd);
  const start = Math.min(base + delay, end - 35);
  return {
    start,
    end,
    delay_minutes: late ? delay : null,
    delay_reason: late ? DELAY_REASONS[Math.floor(spread(seed + 4) * DELAY_REASONS.length)]! : null,
  };
}

export function stopMoments(count: number, window: TripWindow): StopMoment[] {
  const span = window.end - window.start - 12;
  return Array.from({ length: count }, (_, index) => {
    const arrived = window.start + 3 + Math.floor((span * index) / Math.max(count - 1, 1));
    return { arrived, departed: arrived + 1 + (index % 2) };
  });
}

export function minutesToDate(date: string, minutes: number, seconds = 0): Date {
  return new Date(Date.parse(`${date}T00:00:00+05:30`) + minutes * 60_000 + seconds * 1000);
}

export function riderMoments(
  kind: SeedTripKind,
  window: TripWindow,
  stop: StopMoment,
  studentId: number,
): { boarded: number; alighted: number } {
  const jitter = Math.floor(spread(studentId * 17 + window.start) * 2);
  return kind === 'pickup'
    ? { boarded: stop.arrived, alighted: window.end - 2 }
    : { boarded: window.start + 1 + jitter, alighted: stop.arrived };
}

export function forcedSlots(studentId: number, eligible: Slot[]): Set<string> {
  const keys = new Set<string>();
  for (const kind of ['pickup', 'drop'] as const) {
    const list = eligible.filter((slot) => slot.kind === kind);
    if (list.length) keys.add(slotKey(list[studentId % list.length]!));
  }
  return keys;
}

export function outcomeFor(studentId: number, slot: Slot, forced: Set<string>): SeedOutcome {
  if (forced.has(slotKey(slot))) return slot.kind === 'pickup' ? 'not_boarded' : 'not_alighted';
  const roll = spread(studentId * 101 + slot.day_index * 13 + kindSeed(slot.kind));
  if (slot.kind === 'pickup' && roll < NOT_BOARDED_SHARE) return 'not_boarded';
  if (slot.kind === 'drop' && roll < NOT_ALIGHTED_SHARE) return 'not_alighted';
  return 'normal';
}

export function scanMethod(studentId: number, dayIndex: number, kind: SeedTripKind): 'qr' | 'manual' {
  return spread(studentId * 29 + dayIndex * 7 + kindSeed(kind)) < 0.15 ? 'manual' : 'qr';
}
