import { DataSource, Repository } from 'typeorm';
import { AppException, AuthUser } from '@app/common';
import { AccessService } from '../access/access.service';
import { FilesService } from '../files/files.service';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

const codeOf = (err: unknown) =>
  err instanceof AppException ? (err.getResponse() as { code?: string }).code : undefined;

function buildService() {
  const savedUsers: Array<Record<string, unknown>> = [];
  const updatedRows: Array<{ id: number; fields: Record<string, unknown> }> = [];
  const usersRepo = {
    findOneBy: jest.fn().mockResolvedValue(null),
  } as unknown as Repository<User>;

  const access = {
    resolveRoles: jest.fn((codes: string[]) =>
      Promise.resolve(codes.map((code, idx) => ({ id: idx + 1, code, app: code === 'TEACHER' ? 'staff' : 'admin' }))),
    ),
    load: jest.fn().mockResolvedValue({
      user: { id: 99, name: 'Test', mobile: '9898989898', school_id: null, school: null, status: 'active', language: 'en' },
      roles: [{ id: 2, code: 'ADMIN', name: 'School admin', app: 'admin', permissions: [] }],
      permissions: [],
      apps: ['admin'],
    }),
    describe: jest.fn(),
  } as unknown as AccessService;

  const files = { linkFor: jest.fn().mockReturnValue(null) } as unknown as FilesService;

  const manager = {
    create: jest.fn((_entity: unknown, payload: Record<string, unknown>) => ({ id: 99, ...payload })),
    save: jest.fn((row: Record<string, unknown>) => {
      savedUsers.push(row);
      return Promise.resolve({ id: 99, ...row });
    }),
    insert: jest.fn().mockResolvedValue(undefined),
    update: jest.fn((_entity: unknown, id: number, fields: Record<string, unknown>) => {
      updatedRows.push({ id, fields });
      return Promise.resolve(undefined);
    }),
    delete: jest.fn().mockResolvedValue(undefined),
  };

  const qb = {
    andWhere: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue({ id: 99, school_id: null, mobile: '9898989898' }),
  };
  (usersRepo as unknown as Record<string, unknown>).createQueryBuilder = jest.fn().mockReturnValue(qb);

  const dataSource = {
    transaction: jest.fn((cb: (m: typeof manager) => Promise<unknown>) => cb(manager)),
  } as unknown as DataSource;

  const service = new UsersService(usersRepo, access, files, dataSource);
  return { service, savedUsers, updatedRows, access };
}

describe('UsersService school_id resolution & guards', () => {
  const superActor = { id: 11, school_id: null, roles: ['SUPER_ADMIN'] } as AuthUser;

  it('uses X-School-Id header when SUPER_ADMIN creates a school user without body.school_id', async () => {
    const { service, savedUsers } = buildService();
    await service.create({ name: 'New Admin', mobile: '9898989898', role_codes: ['ADMIN'] }, superActor, '2');
    expect(savedUsers[0]?.school_id).toBe(2);
  });

  it('prefers explicit dto.school_id over X-School-Id header for SUPER_ADMIN', async () => {
    const { service, savedUsers } = buildService();
    await service.create(
      { name: 'Teacher', mobile: '9898989897', role_codes: ['TEACHER'], school_id: 3 },
      superActor,
      '2',
    );
    expect(savedUsers[0]?.school_id).toBe(3);
  });

  it('keeps school_id null when SUPER_ADMIN creates another SUPER_ADMIN even if X-School-Id is present', async () => {
    const { service, savedUsers } = buildService();
    await service.create({ name: 'Platform Lead', mobile: '9898989896', role_codes: ['SUPER_ADMIN'] }, superActor, '2');
    expect(savedUsers[0]?.school_id).toBeNull();
  });

  it('throws 400 SCHOOL_REQUIRED when SUPER_ADMIN creates a school user with no school_id and no header', async () => {
    const { service, savedUsers } = buildService();
    await service
      .create({ name: 'Orphan', mobile: '9898989895', role_codes: ['ADMIN'] }, superActor)
      .then(
        () => fail('expected SCHOOL_REQUIRED'),
        (err: unknown) => expect(codeOf(err)).toBe('SCHOOL_REQUIRED'),
      );
    expect(savedUsers).toHaveLength(0);
  });

  it('blocks non-super-admin from passing body.school_id', async () => {
    const { service } = buildService();
    const adminActor = { id: 1, school_id: 1, roles: ['ADMIN'] } as AuthUser;
    await service
      .create({ name: 'Cross', mobile: '9898989894', role_codes: ['TEACHER'], school_id: 2 }, adminActor)
      .then(
        () => fail('expected FORBIDDEN'),
        (err: unknown) => expect(err).toBeInstanceOf(AppException),
      );
  });

  it('repairs missing school_id on an existing non-super-admin user when edited by SUPER_ADMIN with X-School-Id', async () => {
    const { service, updatedRows } = buildService();
    await service.update(99, { name: 'Fixed Admin' }, superActor, '2');
    expect(updatedRows[0]?.fields).toEqual(expect.objectContaining({ name: 'Fixed Admin', school_id: 2 }));
  });

  it('does not assign school_id when SUPER_ADMIN edits a SUPER_ADMIN user', async () => {
    const { service, updatedRows, access } = buildService();
    (access.load as jest.Mock).mockResolvedValueOnce({
      user: { id: 99, name: 'Super', mobile: '9898989893', school_id: null, school: null, status: 'active', language: 'en' },
      roles: [{ id: 1, code: 'SUPER_ADMIN', name: 'Super admin', app: 'admin', permissions: [] }],
      permissions: [],
      apps: ['admin'],
    });
    await service.update(99, { name: 'Super Edited' }, superActor, '2');
    expect(updatedRows[0]?.fields).toEqual({ name: 'Super Edited' });
  });
});
