import { forcedSlots, outcomeFor, riderMoments, Slot, slotKey, stopMoments, tripWindow } from './demo-bus-history.plan';

const slots = (): Slot[] =>
  Array.from({ length: 12 }, (_, index) => index).flatMap((day_index) => [
    { day_index, kind: 'pickup' as const },
    { day_index, kind: 'drop' as const },
  ]);

describe('demo bus history plan', () => {
  it('keeps trip windows inside the school run hours', () => {
    for (let day = 0; day < 14; day += 1) {
      const pickup = tripWindow(3, day, 'pickup');
      const drop = tripWindow(3, day, 'drop');
      expect(pickup.start).toBeGreaterThanOrEqual(405);
      expect(pickup.end).toBeLessThanOrEqual(485);
      expect(pickup.end - pickup.start).toBeGreaterThanOrEqual(35);
      expect(drop.start).toBeGreaterThanOrEqual(945);
      expect(drop.end).toBeLessThanOrEqual(1030);
    }
  });

  it('is deterministic', () => {
    expect(tripWindow(2, 5, 'pickup')).toEqual(tripWindow(2, 5, 'pickup'));
    expect(outcomeFor(7, { day_index: 4, kind: 'drop' }, new Set())).toBe(
      outcomeFor(7, { day_index: 4, kind: 'drop' }, new Set()),
    );
  });

  it('places stops in order inside the trip', () => {
    const window = tripWindow(1, 2, 'pickup');
    const moments = stopMoments(5, window);
    moments.forEach((moment, index) => {
      expect(moment.arrived).toBeGreaterThanOrEqual(window.start);
      expect(moment.departed).toBeLessThan(window.end);
      if (index) expect(moment.arrived).toBeGreaterThan(moments[index - 1]!.arrived);
    });
  });

  it('keeps rider marks inside the trip', () => {
    const window = tripWindow(1, 2, 'drop');
    const moment = stopMoments(4, window)[2]!;
    const marks = riderMoments('drop', window, moment, 9);
    expect(marks.boarded).toBeGreaterThanOrEqual(window.start);
    expect(marks.alighted).toBeLessThanOrEqual(window.end);
    expect(marks.alighted).toBeGreaterThan(marks.boarded);
  });

  it('forces one missed morning and one left-on-bus afternoon', () => {
    const forced = forcedSlots(11, slots());
    const outcomes = slots().map((slot) => outcomeFor(11, slot, forced));
    expect(outcomes).toContain('not_boarded');
    expect(outcomes).toContain('not_alighted');
    expect(forced.size).toBe(2);
    expect([...forced].every((key) => slots().some((slot) => slotKey(slot) === key))).toBe(true);
  });

  it('keeps most days normal across many students', () => {
    let normal = 0;
    let total = 0;
    for (let student = 1; student <= 200; student += 1) {
      for (const slot of slots()) {
        total += 1;
        if (outcomeFor(student, slot, new Set()) === 'normal') normal += 1;
      }
    }
    expect(normal / total).toBeGreaterThan(0.8);
    expect(normal / total).toBeLessThan(0.97);
  });
});
