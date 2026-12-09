import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '@app/common';
import { FilesService } from '../files/files.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AchievementsService, rankRows, sportsDetailsError } from './achievements.service';
import { seedAchievementPoints, StudentAchievement } from './entities/student-achievement.entity';

const actor = { id: 9, school_id: 1 } as AuthUser;

const CATEGORIES: Record<string, { is_sports: boolean; is_academic: boolean }> = {
  academic: { is_sports: false, is_academic: true },
  sports: { is_sports: true, is_academic: false },
  arts: { is_sports: false, is_academic: false },
  competition: { is_sports: false, is_academic: false },
};

const LEVELS: Record<string, { points_value: number; sort_order: number }> = {
  class: { points_value: 1, sort_order: 1 },
  school: { points_value: 2, sort_order: 2 },
  zone: { points_value: 3, sort_order: 3 },
  district: { points_value: 5, sort_order: 4 },
  state: { points_value: 8, sort_order: 5 },
  national: { points_value: 12, sort_order: 6 },
  international: { points_value: 15, sort_order: 7 },
};

const RESULTS: Record<string, { points_value: number; is_podium: boolean; is_win: boolean }> = {
  winner: { points_value: 4, is_podium: true, is_win: true },
  runner_up: { points_value: 3, is_podium: true, is_win: false },
  third_place: { points_value: 2, is_podium: true, is_win: false },
  participated: { points_value: 1, is_podium: false, is_win: false },
};

function build(parents: number[], options: { noStudent?: boolean } = {}) {
  const saved: Partial<StudentAchievement>[] = [];
  const repo = {
    create: jest.fn((value) => value),
    save: jest.fn(async (value) => {
      const row = { ...value, id: 5, created_at: new Date() };
      saved.push(row);
      return row;
    }),
  } as unknown as Repository<StudentAchievement>;
  const categoryOptions = {
    findOneBy: jest.fn(async ({ name }: { name: string }) =>
      CATEGORIES[name] ? { id: 1, name, description: null, ...CATEGORIES[name] } : null,
    ),
  } as unknown as Repository<import('./entities/achievement-category.entity').AchievementCategoryOption>;
  const eventScopeOptions = {
    findOneBy: jest.fn(async ({ name }: { name: string }) => ({
      id: 1,
      name,
      description: null,
      is_outside_school: name === 'inter_school' || name === 'out_of_school',
    })),
  } as unknown as Repository<import('./entities/achievement-event-scope.entity').AchievementEventScopeOption>;
  const levelOptions = {
    findOneBy: jest.fn(async ({ name }: { name: string }) => (LEVELS[name] ? { id: 1, name, ...LEVELS[name] } : null)),
    find: jest.fn(async () =>
      Object.entries(LEVELS)
        .map(([name, value]) => ({ id: 1, name, ...value }))
        .sort((a, b) => a.sort_order - b.sort_order),
    ),
  } as unknown as Repository<import('./entities/achievement-level.entity').AchievementLevelOption>;
  const resultOptions = {
    findOneBy: jest.fn(async ({ name }: { name: string }) =>
      RESULTS[name] ? { id: 1, name, ...RESULTS[name] } : null,
    ),
  } as unknown as Repository<import('./entities/achievement-result.entity').AchievementResultOption>;
  const query = jest.fn(async (sql: string) => {
    if (sql.includes('FROM students')) return options.noStudent ? [] : [{ id: 12, name: 'Kavin Narayanan' }];
    if (sql.includes('student_guardians')) return parents.map((id) => ({ user_id: id }));
    if (sql.includes('FROM users')) return [{ id: 9, name: 'Priya Venkatesh' }];
    return [];
  });
  const files = {
    assertAttachable: jest.fn(),
    presentMany: jest.fn(async () => new Map()),
  } as unknown as FilesService;
  const dispatch = jest.fn(async () => undefined);
  const notifications = { dispatch } as unknown as NotificationsService;
  const service = new AchievementsService(
    repo,
    categoryOptions,
    eventScopeOptions,
    levelOptions,
    resultOptions,
    files,
    notifications,
    { query } as unknown as DataSource,
  );
  return { service, dispatch, files, saved };
}

const input = { title: 'District chess', category: 'competition' as const, achieved_on: '2026-10-24' };

describe('AchievementsService.create', () => {
  it('saves with school defaults and tells the parents', async () => {
    const { service, dispatch, saved } = build([31, 32]);
    const result = await service.create(1, 12, { ...input, position: '1st place', level: 'district' }, actor);
    expect(saved[0]).toMatchObject({ level: 'district', visible_to_parent: true, created_by: 9 });
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        template: 'ACHIEVEMENT_ADDED',
        audience: { user_ids: [31, 32] },
        data: expect.objectContaining({ student: 'Kavin Narayanan', level: 'District', position: ' (1st place)' }),
      }),
    );
    expect(result.added_by).toEqual({ id: 9, name: 'Priya Venkatesh' });
  });

  it('does not tell parents about a staff-only achievement', async () => {
    const { service, dispatch } = build([31]);
    await service.create(1, 12, { ...input, visible_to_parent: false }, actor);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('checks an attached certificate belongs to the school', async () => {
    const { service, files } = build([]);
    await service.create(1, 12, { ...input, file_id: 77 }, actor);
    expect(files.assertAttachable).toHaveBeenCalledWith(77, 1);
  });
});

describe('sports and activities', () => {
  it('scores the seed level and result values the same as before', () => {
    expect(seedAchievementPoints('district', 'winner')).toBe(20);
    expect(seedAchievementPoints('state', 'participated')).toBe(8);
    expect(seedAchievementPoints('school', 'runner_up')).toBe(6);
    expect(seedAchievementPoints('international', 'third_place')).toBe(30);
  });

  it('computes points from the level and result lookup tables on create', async () => {
    const { service, saved } = build([]);
    await service.create(1, 12, { ...input, level: 'district', result: 'winner' }, actor);
    expect(saved[0]).toMatchObject({ points: 20 });
  });

  it('saves points and the sports details', async () => {
    const { service, saved } = build([]);
    await service.create(
      1,
      12,
      {
        ...input,
        category: 'sports',
        level: 'district',
        result: 'winner',
        event_scope: 'inter_school',
        venue_type: 'outdoor',
        participation: 'team',
        team_name: 'U-14 football',
      },
      actor,
    );
    expect(saved[0]).toMatchObject({ points: 20, event_scope: 'inter_school', team_name: 'U-14 football' });
  });

  it('drops the team name for an individual entry', async () => {
    const { service, saved } = build([]);
    await service.create(1, 12, { ...input, team_name: 'Ignored' }, actor);
    expect(saved[0]).toMatchObject({ participation: 'individual', team_name: null, result: 'participated', points: 2 });
  });

  it('needs indoor or outdoor for sports', async () => {
    expect(sportsDetailsError({ venue_type: null }, true)).toBe('Choose indoor or outdoor for a sports achievement');
    expect(sportsDetailsError({ venue_type: null }, false)).toBeNull();
    const { service } = build([]);
    await expect(service.create(1, 12, { ...input, category: 'sports' }, actor)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'VALIDATION_FAILED' }),
    });
  });

  it('shares a rank on equal points', () => {
    const ranked = rankRows([{ points: 40 }, { points: 20 }, { points: 20 }, { points: 8 }]);
    expect(ranked.map((row) => row.rank)).toEqual([1, 2, 2, 4]);
  });
});

describe('AchievementsService option and student checks', () => {
  it('names the field when the category is not in the list', async () => {
    const { service } = build([]);
    await expect(service.create(1, 12, { ...input, category: 'music' as never }, actor)).rejects.toMatchObject({
      response: {
        code: 'VALIDATION_FAILED',
        errors: [{ field: 'category', message: 'Choose a category from the list, or add it first' }],
      },
    });
  });

  it('refuses an unknown level filter on the school list', async () => {
    const { service } = build([]);
    await expect(service.listSchool(1, { level: 'world' } as never)).rejects.toMatchObject({
      response: {
        code: 'VALIDATION_FAILED',
        errors: [{ field: 'level', message: 'Choose a level from the list, or add it first' }],
      },
    });
  });

  it('reports the student as not found before looking for the achievement', async () => {
    const { service } = build([], { noStudent: true });
    await expect(service.remove(1, 140, 5)).rejects.toMatchObject({ response: { code: 'STUDENT_NOT_FOUND' } });
    await expect(service.update(1, 140, 5, { title: 'New title' } as never)).rejects.toMatchObject({
      response: { code: 'STUDENT_NOT_FOUND' },
    });
  });
});
