import { DataSource } from 'typeorm';
import { AuthUser } from '@app/common';
import { SportsOnDutyService } from './sports-on-duty.service';

const actor = { id: 9, school_id: 1 } as AuthUser;

describe('SportsOnDutyService', () => {
  const build = (
    queryImpl?: (sql: string, params?: unknown[]) => Promise<unknown>,
    saveImpl?: (entity: Record<string, unknown>) => Promise<Record<string, unknown>>,
  ) => {
    const query = jest.fn<Promise<unknown>, [string, unknown[]?]>(queryImpl ?? (async () => []));
    const save = jest.fn(saveImpl ?? (async (entity: Record<string, unknown>) => ({ id: 101, ...entity })));
    const repo = {
      create: jest.fn((value: Record<string, unknown>) => value),
      save,
      findOne: jest.fn(),
      softRemove: jest.fn(),
    };
    const dataSource = {
      query,
      getRepository: jest.fn(() => repo),
    } as unknown as DataSource;

    const service = new SportsOnDutyService(dataSource);
    return { service, query, repo };
  };

  it('scopes list() enrollments to current academic year and filters by sport_name', async () => {
    const { service, query } = build(async () => [
      {
        id: 7,
        sport_name: 'Football',
        title: 'Zonal Meet',
        from_date: '2026-12-04',
        to_date: '2026-12-05',
        session: null,
        venue: 'Main Ground',
        notes: null,
        created_at: '2026-12-01T05:00:00.000Z',
        student_id: 12,
        student_name: 'Aaradhana Senthilkumar',
        admission_no: 'TZMS-2026-0011',
        section_name: 'A',
        class_name: 'I',
      },
    ]);

    const rows = await service.list(1, { sport_name: 'Football', class_id: 3 });

    expect(rows).toHaveLength(1);
    expect(rows[0].student.section_name).toBe('I - A');
    const sql = query.mock.calls[0]?.[0] ?? '';
    const params = query.mock.calls[0]?.[1] ?? [];
    expect(sql).toContain('LEFT JOIN LATERAL');
    expect(sql).toContain('academic_years');
    expect(sql).toContain('LOWER(od.sport_name) = LOWER');
    expect(params).toContain('Football');
  });

  it('rejects overlapping active Sports OD with SPORTS_OD_DUPLICATE', async () => {
    const { service, repo } = build(async (sql: string) => {
      if (sql.includes('FROM students WHERE')) return [{ id: 12 }];
      if (sql.includes('FROM sports_on_duty od')) return [{ student_name: 'Aaradhana Senthilkumar' }];
      return [];
    });

    await expect(
      service.create(
        1,
        {
          student_ids: [12, 12],
          sport_name: 'Football',
          title: 'Zonal Meet',
          from_date: '2026-12-17',
          to_date: '2026-12-17',
        },
        actor,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'SPORTS_OD_DUPLICATE' }),
    });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('maps database 23505 unique violation to 409 SPORTS_OD_DUPLICATE', async () => {
    const { service } = build(
      async (sql: string) => {
        if (sql.includes('FROM students WHERE')) return [{ id: 12 }];
        return [];
      },
      async () => {
        const err = Object.assign(new Error('duplicate key'), { code: '23505' });
        throw err;
      },
    );

    await expect(
      service.create(
        1,
        {
          student_ids: [12],
          sport_name: 'Football',
          title: 'Zonal Meet',
          from_date: '2026-12-17',
          to_date: '2026-12-17',
        },
        actor,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'SPORTS_OD_DUPLICATE' }),
    });
  });
});
