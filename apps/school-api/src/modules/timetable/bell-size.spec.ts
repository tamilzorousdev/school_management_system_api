import { BellRow, resizeBell, teachingCount } from './bell-size';
import { DEFAULT_BELL } from './timetable.service';

const defaults = (): BellRow[] =>
  DEFAULT_BELL.map(([name, start_time, end_time, is_break]) => ({
    name,
    start_time: `${start_time}:00`,
    end_time: `${end_time}:00`,
    is_break,
    is_special: false,
  }));

describe('resizeBell', () => {
  it('adds a 9th period after the last one with the same length', () => {
    const bell = resizeBell(defaults(), 9);
    expect(teachingCount(bell)).toBe(9);
    expect(bell.at(-1)).toMatchObject({ name: 'Period 9', start_time: '15:45', end_time: '16:30', is_break: false });
    expect(bell.find((row) => row.name === 'Lunch')).toMatchObject({ start_time: '12:05', end_time: '12:45' });
  });

  it('moves a special slot after the last period down by the added time', () => {
    const bell = resizeBell(
      [
        ...defaults(),
        { name: 'Special class', start_time: '15:55', end_time: '16:40', is_break: false, is_special: true },
      ],
      10,
    );
    expect(bell.slice(-3).map((row) => `${row.name} ${row.start_time}-${row.end_time}`)).toEqual([
      'Period 9 15:45-16:30',
      'Period 10 16:30-17:15',
      'Special class 17:25-18:10',
    ]);
  });

  it('removes the last periods and a break left after them, keeping earlier breaks', () => {
    const bell = resizeBell(defaults(), 4);
    expect(bell.map((row) => row.name)).toEqual(['Period 1', 'Period 2', 'Break', 'Period 3', 'Period 4']);
  });

  it('keeps the times as they are when the count does not change', () => {
    expect(resizeBell(defaults(), 8).map((row) => row.start_time)).toEqual(DEFAULT_BELL.map(([, start]) => start));
  });

  it('refuses a day that would run past midnight', () => {
    expect(resizeBell(defaults(), 14).at(-1)).toMatchObject({ name: 'Period 14', end_time: '20:15' });
    const late: BellRow[] = [
      { name: 'Period 1', start_time: '20:00', end_time: '22:00', is_break: false, is_special: false },
    ];
    expect(() => resizeBell(late, 3)).toThrow('do not fit in the day');
  });

  it('refuses more rows than the bell schedule holds', () => {
    const busy = defaults().flatMap((row, index) =>
      index < 6 && !row.is_break
        ? [row, { name: 'Gap', start_time: row.end_time, end_time: row.end_time, is_break: true, is_special: false }]
        : [row],
    );
    expect(() => resizeBell(busy, 14)).toThrow();
  });
});
