import { money } from '../../modules/canteen/canteen.logic';

export interface Rng {
  next(): number;
  int(max: number): number;
  between(min: number, max: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
}

export function seededRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const int = (max: number): number => Math.floor(next() * max);
  return {
    next,
    int,
    between: (min, max) => min + int(max - min + 1),
    chance: (probability) => next() < probability,
    pick: (items) => items[int(items.length)]!,
  };
}

export interface LedgerEvent<T> {
  key: number;
  at: number;
  seq: number;
  delta: number;
  payload: T;
}

export interface LedgerRow<T> extends LedgerEvent<T> {
  balance_after: number;
}

export interface LedgerResult<T> {
  rows: LedgerRow<T>[];
  balances: Map<number, number>;
}

export function runLedger<T>(
  events: LedgerEvent<T>[],
  round: (value: number) => number,
  allowNegative = false,
): LedgerResult<T> {
  const sorted = [...events].sort((a, b) => a.at - b.at || a.seq - b.seq);
  const balances = new Map<number, number>();
  const rows = sorted.map((event) => {
    const balance = round((balances.get(event.key) ?? 0) + event.delta);
    if (!allowNegative && balance < 0) {
      throw new Error(
        `Ledger ${event.key} would go negative (${balance}) at event ${event.seq}: ${JSON.stringify(event.payload)}`,
      );
    }
    balances.set(event.key, balance);
    return { ...event, balance_after: balance };
  });
  return { rows, balances };
}

export function topupTotal(netSpend: number, minimumFinal: number, step: number): number {
  const needed = money(netSpend + minimumFinal);
  return step > 0 ? Math.ceil(needed / step) * step : needed;
}

export function splitTopup(total: number, spendBeforeSecond: number): [number, number] {
  const first = Math.max(Math.ceil((total * 0.55) / 50) * 50, Math.ceil(spendBeforeSecond / 10) * 10);
  if (first >= total) return [money(total), 0];
  return [first, money(total - first)];
}

export function openingQuantity(target: number, otherDeltas: number): number {
  const needed = target - otherDeltas;
  if (needed <= 0) return 0;
  return target === 0 ? Math.round(needed * 1000) / 1000 : Math.ceil(needed);
}
