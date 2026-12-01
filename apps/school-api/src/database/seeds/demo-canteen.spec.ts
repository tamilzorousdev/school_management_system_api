import { money } from '../../modules/canteen/canteen.logic';
import { openingQuantity, runLedger, seededRng, splitTopup, topupTotal } from './demo-canteen.plan';

describe('demo canteen plan', () => {
  it('gives the same sequence for the same seed', () => {
    const first = seededRng(7);
    const second = seededRng(7);
    expect([first.int(100), first.int(100), first.int(100)]).toEqual([
      second.int(100),
      second.int(100),
      second.int(100),
    ]);
  });

  it('keeps picks and ranges inside bounds', () => {
    const rng = seededRng(11);
    for (let index = 0; index < 200; index += 1) {
      const value = rng.between(3, 6);
      expect(value).toBeGreaterThanOrEqual(3);
      expect(value).toBeLessThanOrEqual(6);
    }
    expect(['a', 'b']).toContain(rng.pick(['a', 'b']));
  });

  it('runs a ledger in time order with running balances per key', () => {
    const result = runLedger(
      [
        { key: 1, at: 30, seq: 3, delta: -20, payload: 'spend' },
        { key: 1, at: 10, seq: 1, delta: 100, payload: 'topup' },
        { key: 2, at: 20, seq: 2, delta: 50, payload: 'topup' },
        { key: 1, at: 40, seq: 4, delta: 5.5, payload: 'refund' },
      ],
      money,
    );
    expect(result.rows.map((row) => row.balance_after)).toEqual([100, 50, 80, 85.5]);
    expect(result.balances.get(1)).toBe(85.5);
    expect(result.balances.get(2)).toBe(50);
  });

  it('breaks ties by sequence', () => {
    const result = runLedger(
      [
        { key: 1, at: 10, seq: 2, delta: -10, payload: 'spend' },
        { key: 1, at: 10, seq: 1, delta: 10, payload: 'topup' },
      ],
      money,
    );
    expect(result.rows.map((row) => row.payload)).toEqual(['topup', 'spend']);
  });

  it('refuses a negative balance unless allowed', () => {
    const events = [{ key: 1, at: 1, seq: 1, delta: -5, payload: 'spend' }];
    expect(() => runLedger(events, money)).toThrow('negative');
    expect(runLedger(events, money, true).balances.get(1)).toBe(-5);
  });

  it('sizes a top-up to cover spend and leave a minimum', () => {
    expect(topupTotal(157.5, 12, 5)).toBe(170);
    expect(topupTotal(157.5, 0, 0)).toBe(157.5);
  });

  it('splits a top-up so the first covers the spend before the second', () => {
    expect(splitTopup(300, 20)).toEqual([200, 100]);
    expect(splitTopup(100, 90)).toEqual([100, 0]);
    expect(splitTopup(157.5, 0)).toEqual([100, 57.5]);
  });

  it('computes opening stock from the target and the other movements', () => {
    expect(openingQuantity(120, 88.36)).toBe(32);
    expect(openingQuantity(0, -3.2)).toBe(3.2);
    expect(openingQuantity(9, 10.8)).toBe(0);
  });
});
