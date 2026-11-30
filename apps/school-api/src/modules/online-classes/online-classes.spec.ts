import { AppException, AuthUser } from '@app/common';
import { OnlineClassSession } from './entities/online-class-session.entity';
import { OnlineClassesService } from './online-classes.service';

const teacher = { id: 6, school_id: 1, name: 'Mrs Kumar' } as AuthUser;

function build(
  options: {
    teachesSection?: boolean;
    recipientRows?: { user_ids: number[] }[];
    existing?: Partial<OnlineClassSession> | null;
  } = {},
) {
  const saved: OnlineClassSession[] = [];
  const inserted: Record<string, unknown>[] = [];
  const queries: unknown[] = [];

  const sections = new Repo();
  const sessions = {
    create: (_entity: unknown, data: Partial<OnlineClassSession>) => data as OnlineClassSession,
    save: jest.fn().mockImplementation(async (row: OnlineClassSession) => {
      const withId = { ...row, id: row.id ?? 100, created_at: row.created_at ?? new Date('2026-12-01T00:00:00+05:30') };
      saved.push(withId as OnlineClassSession);
      return withId;
    }),
    findOneBy: jest.fn().mockResolvedValue(
      options.existing === undefined
        ? {
            id: 50,
            school_id: 1,
            created_by: 6,
            status: 'scheduled',
            link_status: 'pending',
            meet_link: null,
            scheduled_at: new Date(Date.now() + 86_400_000),
            title: 'Maths class',
            scope: 'section',
            section_id: 4,
          }
        : options.existing,
    ),
    createQueryBuilder: jest.fn(),
  };

  const dataSource = {
    transaction: jest.fn().mockImplementation(async (fn: (manager: unknown) => unknown) =>
      fn({
        save: sessions.save,
        create: sessions.create,
        insert: jest.fn().mockImplementation(async (_entity: unknown, rows: Record<string, unknown>[]) => {
          inserted.push(...rows);
        }),
      }),
    ),
    query: jest.fn().mockImplementation(async (sql: string) => {
      queries.push(sql);
      if (sql.includes('FROM sections WHERE id')) return [{ id: 4 }];
      if (sql.includes('FROM students s') && sql.includes('LEFT JOIN student_enrollments e')) {
        return [
          { student_id: 101, section_id: 4 },
          { student_id: 102, section_id: 4 },
        ];
      }
      if (sql.includes('SELECT e.student_id FROM student_enrollments e')) {
        return [{ student_id: 201 }, { student_id: 202 }];
      }
      if (sql.includes('FROM online_class_recipients r') && sql.includes('student_guardians')) {
        return options.recipientRows ?? [{ user_ids: [501, 502] }];
      }
      if (sql.includes('SELECT name FROM users WHERE id')) return [{ name: teacher.name }];
      if (sql.includes('SELECT id, name FROM users WHERE id')) return [];
      if (sql.includes('SELECT id, name FROM sections WHERE id')) return [{ id: 4, name: '6 - A' }];
      if (sql.includes('COUNT(*) AS total FROM online_class_recipients')) return [{ entry_id: 100, total: '2' }];
      if (sql.includes('FROM online_class_recipients r') && sql.includes('student_enrollments e')) return [];
      if (sql.startsWith('UPDATE online_class_sessions SET')) return [[{ id: 100 }]];
      return [];
    }),
  };

  const assignments = {
    assertTeachesSection: jest.fn().mockImplementation(async () => {
      if (options.teachesSection === false) {
        throw AppException.forbidden('You do not teach this section', 'NOT_YOUR_SECTION');
      }
    }),
    teacherClasses: jest.fn().mockResolvedValue([{ section_id: 4 }]),
  };

  const notifications = { dispatch: jest.fn().mockResolvedValue(undefined) };

  const service = new OnlineClassesService(
    sessions as never,
    sections as never,
    assignments as never,
    notifications as never,
    dataSource as never,
    { timeZone: 'Asia/Kolkata' } as never,
  );
  const present = async (rows: OnlineClassSession[]) =>
    rows.map((row) => ({
      id: row.id,
      title: row.title,
      scope: row.scope,
      target_label: '6 - A',
      section: null,
      scheduled_at: row.scheduled_at,
      link_status: row.link_status,
      meet_link: row.meet_link,
      status: row.status,
      cancel_reason: row.cancel_reason,
      teacher: { id: 6, name: teacher.name },
      recipient_count: 2,
      created_at: row.created_at ?? new Date(),
    }));
  jest.spyOn(service as never, 'present').mockImplementation(present as never);
  return { service, saved, inserted, dataSource, notifications, assignments };
}

class Repo {
  findOneBy = jest.fn();
  save = jest.fn();
  createQueryBuilder = jest.fn();
}

describe('create', () => {
  it('shares a class with a section (happy path) and notifies with the pending template when no link is given', async () => {
    const { service, inserted, notifications } = build();
    const result = await service.create(teacher, {
      title: 'Maths class',
      scope: 'section',
      section_id: 4,
      scheduled_at: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(inserted).toHaveLength(2);
    expect(result.link_status).toBe('pending');
    expect(notifications.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'ONLINE_CLASS_SCHEDULED_PENDING' }),
    );
  });

  it('shares a class with chosen students (happy path) and notifies with the ready template when a link is given', async () => {
    const { service, inserted, notifications } = build();
    const result = await service.create(teacher, {
      title: 'Science doubt clearing',
      scope: 'students',
      student_ids: [101, 102],
      scheduled_at: new Date(Date.now() + 86_400_000).toISOString(),
      meet_link: 'https://meet.google.com/abc-defg-hij',
    });
    expect(inserted.map((row) => row.student_id)).toEqual([101, 102]);
    expect(result.link_status).toBe('ready');
    expect(notifications.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'ONLINE_CLASS_SCHEDULED' }),
    );
  });

  it('throws NO_STUDENTS when the section has no students', async () => {
    const { service, dataSource } = build();
    dataSource.query.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM sections WHERE id')) return [{ id: 4 }];
      if (sql.includes('FROM student_enrollments e') && sql.includes('JOIN students s')) return [];
      return [];
    });
    await expect(
      service.create(teacher, {
        title: 'Maths class',
        scope: 'section',
        section_id: 4,
        scheduled_at: new Date(Date.now() + 86_400_000).toISOString(),
      }),
    ).rejects.toMatchObject({ response: { code: 'NO_STUDENTS' } });
  });

  it('throws NOT_YOUR_SECTION when the teacher does not teach that section', async () => {
    const { service } = build({ teachesSection: false });
    await expect(
      service.create(teacher, {
        title: 'Maths class',
        scope: 'section',
        section_id: 9,
        scheduled_at: new Date(Date.now() + 86_400_000).toISOString(),
      }),
    ).rejects.toMatchObject({ response: { code: 'NOT_YOUR_SECTION' } });
  });
});

describe('addLink', () => {
  it('flips pending to ready and re-notifies with the link-ready template', async () => {
    const { service, saved, notifications } = build();
    const result = await service.addLink(teacher, 50, { meet_link: 'https://meet.google.com/abc-defg-hij' });
    expect(saved[0]).toMatchObject({ link_status: 'ready', meet_link: 'https://meet.google.com/abc-defg-hij' });
    expect(result.link_status).toBe('ready');
    expect(notifications.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'ONLINE_CLASS_LINK_READY' }),
    );
  });
});

describe('cancel', () => {
  it('sets status to cancelled and notifies', async () => {
    const { service, saved, notifications } = build();
    const result = await service.cancel(teacher, 50, { reason: 'Teacher unwell' });
    expect(saved[0]).toMatchObject({ status: 'cancelled', cancel_reason: 'Teacher unwell' });
    expect(result.status).toBe('cancelled');
    expect(notifications.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'ONLINE_CLASS_CANCELLED' }),
    );
  });

  it('throws ALREADY_CANCELLED when cancelling an already-cancelled class', async () => {
    const { service } = build({ existing: { id: 50, school_id: 1, created_by: 6, status: 'cancelled' } });
    await expect(service.cancel(teacher, 50, {})).rejects.toMatchObject({
      response: { code: 'ALREADY_CANCELLED' },
    });
  });
});
