import { groupSize, isCovered, periodStarted, rankCandidates, responseRefusal, weekRange } from './substitutes.service';
import { Substitution } from './entities/substitution.entity';

const candidate = (name: string, overrides: Partial<Parameters<typeof rankCandidates>[0][number]> = {}) => ({
  name,
  same_subject: false,
  knows_section: false,
  periods_today: 4,
  substitutions_this_week: 0,
  ...overrides,
});

describe('rankCandidates', () => {
  it('puts a teacher of the same subject first', () => {
    const ranked = rankCandidates([candidate('Anu'), candidate('Bala', { same_subject: true, periods_today: 6 })]);
    expect(ranked.map((row) => row.name)).toEqual(['Bala', 'Anu']);
  });

  it('then prefers a teacher who already knows the class', () => {
    const ranked = rankCandidates([candidate('Anu'), candidate('Bala', { knows_section: true })]);
    expect(ranked[0]!.name).toBe('Bala');
  });

  it('then the lightest day, then fewest covers this week', () => {
    const ranked = rankCandidates([
      candidate('Anu', { periods_today: 5 }),
      candidate('Bala', { periods_today: 3, substitutions_this_week: 2 }),
      candidate('Chitra', { periods_today: 3 }),
    ]);
    expect(ranked.map((row) => row.name)).toEqual(['Chitra', 'Bala', 'Anu']);
  });

  it('does not change the input order', () => {
    const rows = [candidate('Bala'), candidate('Anu')];
    rankCandidates(rows);
    expect(rows[0]!.name).toBe('Bala');
  });
});

describe('weekRange', () => {
  it('covers Monday to Saturday of the week', () => {
    expect(weekRange('2026-11-04')).toEqual({ from: '2026-11-02', to: '2026-11-07' });
  });

  it('treats Sunday as the end of the week before', () => {
    expect(weekRange('2026-11-08')).toEqual({ from: '2026-11-02', to: '2026-11-07' });
  });
});

describe('groupSize', () => {
  const counts = { total: 32, boys: 17, girls: 15 };

  it('sends the whole class, only the boys or only the girls', () => {
    expect(groupSize(counts, 'all')).toBe(32);
    expect(groupSize(counts, 'boys')).toBe(17);
    expect(groupSize(counts, 'girls')).toBe(15);
  });

  it('is zero for a section with no students', () => {
    expect(groupSize(undefined, 'all')).toBe(0);
  });
});

describe('responseRefusal', () => {
  const now = { date: '2026-11-06', time: '09:00' };
  const row = (overrides: Partial<Substitution> = {}) =>
    ({
      kind: 'proxy',
      status: 'assigned',
      substitute_user_id: 9,
      declined_user_id: null,
      date: '2026-11-06',
      ...overrides,
    }) as Substitution;
  const code = (refusal: ReturnType<typeof responseRefusal>) => refusal?.code ?? null;

  it('lets the proxy teacher accept or decline before the period starts', () => {
    expect(responseRefusal(row(), 9, 'accept', '10:35', now)).toBeNull();
    expect(responseRefusal(row(), 9, 'decline', '10:35', now)).toBeNull();
  });

  it('hides a period given to someone else or a combined class', () => {
    const other = responseRefusal(row(), 7, 'accept', '10:35', now);
    expect(other).toMatchObject({ not_found: true, code: 'SUBSTITUTION_NOT_FOUND' });
    expect(code(responseRefusal(row({ kind: 'combine', substitute_user_id: null }), 9, 'accept', '10:35', now))).toBe(
      'SUBSTITUTION_NOT_FOUND',
    );
  });

  it('refuses a second accept but allows decline after accepting', () => {
    const accepted = row({ status: 'accepted' });
    expect(code(responseRefusal(accepted, 9, 'accept', '10:35', now))).toBe('SUBSTITUTION_ALREADY_ACCEPTED');
    expect(responseRefusal(accepted, 9, 'decline', '10:35', now)).toBeNull();
  });

  it('tells the teacher who declined that it is already declined', () => {
    const declined = row({ status: 'declined', substitute_user_id: null, declined_user_id: 9 });
    expect(responseRefusal(declined, 9, 'accept', '10:35', now)).toMatchObject({
      not_found: false,
      code: 'SUBSTITUTION_DECLINED',
    });
    expect(code(responseRefusal(declined, 7, 'decline', '10:35', now))).toBe('SUBSTITUTION_NOT_FOUND');
  });

  it('refuses once the period has started or the day has passed', () => {
    expect(code(responseRefusal(row(), 9, 'decline', '08:45', now))).toBe('SUBSTITUTION_STARTED');
    expect(code(responseRefusal(row({ date: '2026-11-05' }), 9, 'accept', '10:35', now))).toBe('SUBSTITUTION_STARTED');
    expect(responseRefusal(row({ date: '2026-11-07' }), 9, 'accept', '08:00', now)).toBeNull();
  });
});

describe('periodStarted', () => {
  const now = { date: '2026-11-06', time: '10:35' };

  it('starts at the bell time', () => {
    expect(periodStarted('2026-11-06', '10:35', now)).toBe(true);
    expect(periodStarted('2026-11-06', '10:36:00', now)).toBe(false);
  });

  it('only checks the date when the bell time is unknown', () => {
    expect(periodStarted('2026-11-06', '', now)).toBe(false);
    expect(periodStarted('2026-11-05', '', now)).toBe(true);
  });
});

describe('isCovered', () => {
  it('counts assigned and accepted covers but not a declined one', () => {
    expect(isCovered({ substitution_id: 4, status: 'assigned' })).toBe(true);
    expect(isCovered({ substitution_id: 4, status: 'accepted' })).toBe(true);
    expect(isCovered({ substitution_id: 4, status: 'declined' })).toBe(false);
    expect(isCovered({ substitution_id: null, status: null })).toBe(false);
  });
});
