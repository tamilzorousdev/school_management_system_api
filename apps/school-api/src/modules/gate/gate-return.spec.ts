import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { AppException, AuthUser } from '@app/common';
import { PassQueryDto, ReturnDto } from './dto/gate.dto';
import { GatePass } from './entities/gate.entity';
import { GatePassesService } from './gate-passes.service';
import { isPassOverdue, passVerdict, returnAfterStart } from './gate.logic';

const actor = { id: 7, name: 'Gate Keeper', school_id: 1, roles: [], permissions: [] } as unknown as AuthUser;

function setup(status: GatePass['status'], affected = 1) {
  const pass = { id: 5, school_id: 1, student_id: 25, status, pass_no: 'GP-2026-0005' } as GatePass;
  const execute = jest.fn().mockResolvedValue({ affected });
  const set = jest.fn();
  const builder = {
    update: () => builder,
    set: (values: unknown) => (set(values), builder),
    where: () => builder,
    execute,
  };
  const passes = { findOneBy: jest.fn().mockResolvedValue(pass), createQueryBuilder: () => builder };
  const view = { id: 5, student: { id: 25, name: 'Arun K', class_section: '9 - A' } };
  const core = {
    students: jest.fn().mockResolvedValue(new Map([[25, { class_id: 3 }]])),
    presentPasses: jest.fn().mockResolvedValue([view]),
    log: jest.fn(),
    nowTime: () => '15:40',
    parentUsers: jest.fn().mockResolvedValue([91, 92]),
    notify: jest.fn(),
  };
  const service = new GatePassesService(
    passes as never,
    {} as never,
    {} as never,
    core as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return { service, core, set, view };
}

describe('gate pass return', () => {
  it('refuses a pass that was not released with 409 GATE_PASS_NOT_RELEASED', async () => {
    const { service, core } = setup('approved');
    const error = await service.markReturned(1, 5, {}, actor).catch((caught: AppException) => caught);
    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).getStatus()).toBe(409);
    expect((error as AppException).getResponse()).toMatchObject({ code: 'GATE_PASS_NOT_RELEASED' });
    expect(core.notify).not.toHaveBeenCalled();
  });

  it('refuses when another gate marked it first', async () => {
    const { service } = setup('released', 0);
    await expect(service.markReturned(1, 5, {}, actor)).rejects.toMatchObject({
      response: { code: 'GATE_PASS_NOT_RELEASED' },
    });
  });

  it('marks returned and tells the parents and the office', async () => {
    const { service, core, set, view } = setup('released');
    await expect(service.markReturned(1, 5, { note: 'With father' }, actor)).resolves.toBe(view);
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'returned', returned_by: 7, return_note: 'With father' }),
    );
    expect(core.notify).toHaveBeenCalledWith(
      'GATE_PASS_RETURNED',
      { user_ids: [91, 92] },
      expect.objectContaining({ student: 'Arun K', pass_no: 'GP-2026-0005' }),
    );
    expect(core.notify).toHaveBeenCalledWith(
      'GATE_PASS_RETURNED',
      { roles: ['ADMIN', 'PRINCIPAL', 'AO'], school_id: 1 },
      expect.any(Object),
    );
  });

  it('limits the note to 255 characters', () => {
    const dto = plainToInstance(ReturnDto, { note: 'x'.repeat(256) });
    expect(validateSync(dto).map((error) => error.property)).toEqual(['note']);
  });

  it('accepts overdue in the list filter', () => {
    const dto = plainToInstance(PassQueryDto, { overdue: 'true', status: 'returned' });
    expect(validateSync(dto)).toEqual([]);
    expect(dto.overdue).toBe(true);
  });
});

describe('isPassOverdue', () => {
  const now = new Date('2026-11-19T12:00:00Z');
  const base = { status: 'released' as const, returned_at: null, expected_return_at: new Date('2026-11-19T11:00:00Z') };

  it('is overdue when released, not back and past the expected time', () => {
    expect(isPassOverdue(base, now)).toBe(true);
  });

  it('is not overdue before the expected time, without one, or once returned', () => {
    expect(isPassOverdue({ ...base, expected_return_at: new Date('2026-11-19T13:00:00Z') }, now)).toBe(false);
    expect(isPassOverdue({ ...base, expected_return_at: null }, now)).toBe(false);
    expect(isPassOverdue({ ...base, status: 'returned', returned_at: now }, now)).toBe(false);
  });
});

describe('returnAfterStart', () => {
  it('needs the expected return after the pass start', () => {
    expect(returnAfterStart('2026-11-19T16:00:00.000+05:30', '2026-11-19', '11:30')).toBe(true);
    expect(returnAfterStart('2026-11-19T11:30:00.000+05:30', '2026-11-19', '11:30')).toBe(false);
    expect(returnAfterStart('2026-11-18T18:00:00.000+05:30', '2026-11-19', '11:30')).toBe(false);
  });
});

describe('a returned pass at the gate', () => {
  it('reads as used', () => {
    expect(
      passVerdict(
        {
          status: 'returned',
          pass_date: '2026-11-19',
          from_time: '11:00',
          until_time: '13:00',
          needs_consent: false,
          consent_status: null,
          consent_verified_at: null,
        },
        '2026-11-19',
        '12:00',
        15,
        false,
      ),
    ).toBe('used');
  });
});
