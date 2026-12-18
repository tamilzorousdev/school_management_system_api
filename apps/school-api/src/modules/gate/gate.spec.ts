import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import ExcelJS from 'exceljs';
import { AppException, AuthUser } from '@app/common';
import { PassRequestDto } from './dto/gate.dto';
import { GateBoardService } from './gate-board.service';
import { MeVisitorsController } from './gate.controller';
import { GatePassesService } from './gate-passes.service';
import {
  blockedMatch,
  codeLocked,
  collectorError,
  isLateFor,
  isPastLeaveTime,
  newCode,
  passVerdict,
  readGateQr,
  serialNo,
  signGateQr,
  visitInOutTimes,
  visitVerdict,
} from './gate.logic';

const approved = {
  status: 'approved' as const,
  pass_date: '2026-11-19',
  from_time: '11:00',
  until_time: '13:00',
  needs_consent: false,
  consent_status: null,
  consent_verified_at: null,
};

describe('gate QR', () => {
  it('reads back what it signed', () => {
    const token = signGateQr('secret', 'p', 42, 1);
    expect(token.startsWith('TZG1.p.42.1.')).toBe(true);
    expect(readGateQr('secret', token)).toEqual({ kind: 'p', id: 42, version: 1 });
  });

  it('refuses edited, foreign and wrong-key codes', () => {
    const token = signGateQr('secret', 'v', 7, 1);
    expect(readGateQr('secret', token.replace('.7.', '.8.'))).toBeNull();
    expect(readGateQr('other', token)).toBeNull();
    expect(readGateQr('secret', 'TZS1.7.1.abc')).toBeNull();
    expect(readGateQr('secret', 'hello')).toBeNull();
  });
});

describe('passVerdict', () => {
  it('is ok inside the window, with grace either side', () => {
    expect(passVerdict(approved, '2026-11-19', '11:40', 30, false)).toBe('ok');
    expect(passVerdict(approved, '2026-11-19', '10:35', 30, false)).toBe('ok');
    expect(passVerdict(approved, '2026-11-19', '13:25', 30, false)).toBe('ok');
  });

  it('refuses outside the window or on another day', () => {
    expect(passVerdict(approved, '2026-11-19', '10:20', 30, false)).toBe('too_early');
    expect(passVerdict(approved, '2026-11-19', '13:40', 30, false)).toBe('expired');
    expect(passVerdict(approved, '2026-11-20', '11:00', 30, false)).toBe('expired');
    expect(passVerdict(approved, '2026-11-18', '11:00', 30, false)).toBe('not_today');
  });

  it('refuses used, cancelled, rejected and pending passes', () => {
    expect(passVerdict({ ...approved, status: 'released' }, '2026-11-19', '11:40', 30, false)).toBe('used');
    expect(passVerdict({ ...approved, status: 'cancelled' }, '2026-11-19', '11:40', 30, false)).toBe('cancelled');
    expect(passVerdict({ ...approved, status: 'rejected' }, '2026-11-19', '11:40', 30, false)).toBe('rejected');
    expect(passVerdict({ ...approved, status: 'pending' }, '2026-11-19', '11:40', 30, false)).toBe('not_approved');
  });

  it('needs the parent code for someone not registered, and a present student', () => {
    const other = { ...approved, needs_consent: true, consent_status: 'approved' as const };
    expect(passVerdict(other, '2026-11-19', '11:40', 30, false)).toBe('consent_needed');
    expect(passVerdict({ ...other, consent_verified_at: new Date() }, '2026-11-19', '11:40', 30, false)).toBe('ok');
    expect(passVerdict(approved, '2026-11-19', '11:40', 30, true)).toBe('student_absent');
  });
});

describe('visitVerdict', () => {
  it('lets expected or allowed visitors in and inside ones out', () => {
    expect(visitVerdict({ status: 'expected', visit_date: '2026-11-19' }, '2026-11-19')).toBe('ok_in');
    expect(visitVerdict({ status: 'allowed', visit_date: '2026-11-19' }, '2026-11-19')).toBe('ok_in');
    expect(visitVerdict({ status: 'inside', visit_date: '2026-11-18' }, '2026-11-19')).toBe('ok_out');
    expect(visitVerdict({ status: 'waiting', visit_date: '2026-11-19' }, '2026-11-19')).toBe('waiting');
    expect(visitVerdict({ status: 'expected', visit_date: '2026-11-20' }, '2026-11-19')).toBe('not_today');
    expect(visitVerdict({ status: 'left', visit_date: '2026-11-19' }, '2026-11-19')).toBe('left');
  });

  it('knows when a visitor stays too long', () => {
    expect(isLateFor({ status: 'inside', expected_until: '12:00' }, '12:10', '18:00')).toBe(true);
    expect(isLateFor({ status: 'inside', expected_until: null }, '12:10', '18:00')).toBe(false);
    expect(isLateFor({ status: 'left', expected_until: '12:00' }, '12:10', '18:00')).toBe(false);
  });
});

describe('helpers', () => {
  it('matches the blocked list by mobile or name', () => {
    const blocks = [{ name: 'Ravi  Kumar', mobile: '+91 98765 43210' }];
    expect(blockedMatch({ name: 'Someone', mobile: '9876543210' }, blocks)).not.toBeNull();
    expect(blockedMatch({ name: 'ravi kumar', mobile: '9000000000' }, blocks)).not.toBeNull();
    expect(blockedMatch({ name: 'Ravi', mobile: '9000000000' }, blocks)).toBeNull();
  });

  it('makes 4-digit codes that are free today', () => {
    const taken = new Set(['0001', '0002']);
    const code = newCode(taken);
    expect(code).toMatch(/^\d{4}$/);
    expect(taken.has(code)).toBe(false);
  });

  it('numbers passes and locks after 5 wrong codes in 10 minutes', () => {
    expect(serialNo('GP', 2026, 7)).toBe('GP-2026-0007');
    const now = Date.now();
    expect(codeLocked([now, now, now, now], now)).toBe(false);
    expect(codeLocked([now, now, now, now, now], now)).toBe(true);
    expect(codeLocked([0, 0, 0, 0, 0], now)).toBe(false);
  });
});

describe('collector rule', () => {
  const base = { pass_date: '2026-11-19', from_time: '11:00', reason: 'Meet the principal' };
  const errorsOf = (body: object) =>
    validateSync(plainToInstance(PassRequestDto, body), { whitelist: true, forbidNonWhitelisted: true }).map(
      (error) => error.property,
    );

  it('needs a collector only for a pickup pass', () => {
    expect(collectorError('pickup', false)).not.toBeNull();
    expect(collectorError('pickup', true)).toBeNull();
    expect(collectorError('visit', false)).toBeNull();
    expect(collectorError('visit', true)).toBeNull();
  });

  it('accepts a visit pass without a collector', () => {
    expect(errorsOf({ ...base, pass_type: 'visit' })).toEqual([]);
    expect(errorsOf({ ...base, pass_type: 'visit', pickup: null })).toEqual([]);
  });

  it('still checks a collector sent with a visit pass', () => {
    expect(errorsOf({ ...base, pass_type: 'visit', pickup: { kind: 'guardian' } })).toEqual(['pickup']);
    expect(errorsOf({ ...base, pass_type: 'visit', pickup: { kind: 'guardian', guardian_id: 3 } })).toEqual([]);
  });

  it('refuses a pickup pass without a collector, with or without pass_type', () => {
    expect(errorsOf({ ...base, pass_type: 'pickup' })).toEqual(['pickup']);
    expect(errorsOf(base)).toEqual(['pickup']);
    expect(errorsOf({ ...base, pickup: { kind: 'authorised', authorised_id: 2 } })).toEqual([]);
  });

  it('refuses an unknown pass_type', () => {
    expect(errorsOf({ ...base, pass_type: 'party', pickup: { kind: 'guardian', guardian_id: 3 } })).toEqual([
      'pass_type',
    ]);
  });
});

describe('past leave time and visitor excel times', () => {
  it('flags past leave times on today while allowing current or future slots', () => {
    expect(isPastLeaveTime('2026-12-17', '09:30', '2026-12-17', '16:00')).toBe(true);
    expect(isPastLeaveTime('2026-12-17', '16:00', '2026-12-17', '16:00')).toBe(false);
    expect(isPastLeaveTime('2026-12-18', '09:30', '2026-12-17', '16:00')).toBe(false);
  });

  it('rejects a gate pass request on today when from_time has already passed', async () => {
    const core = {
      today: () => '2026-12-17',
      nowTime: () => '16:00',
      students: jest.fn().mockResolvedValue(new Map([[25, { class_id: 3, class_teacher_user_id: null }]])),
    };
    const service = new GatePassesService(
      {} as never,
      {} as never,
      {} as never,
      core as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const staffActor = {
      id: 1,
      name: 'Office',
      school_id: 1,
      roles: ['ADMIN'],
      permissions: [],
    } as unknown as AuthUser;

    const err = await service
      .createByStaff(
        1,
        {
          student_id: 25,
          pass_date: '2026-12-17',
          from_time: '09:30',
          until_time: '11:30',
          reason: 'Doctor checkup',
          pass_type: 'visit',
        },
        staffActor,
        'office',
      )
      .catch((caught: AppException) => caught);

    expect(err).toBeInstanceOf(AppException);
    expect((err as AppException).getStatus()).toBe(400);
    expect((err as AppException).getResponse()).toMatchObject({
      errors: [{ field: 'from_time', message: 'Leave time cannot be in the past' }],
    });
  });

  it('falls back to expected times in visitor In/Out helpers and Excel export', async () => {
    const checkedInAt = new Date('2026-12-17T04:00:00Z');
    const checkedOutAt = new Date('2026-12-17T05:15:00Z');

    expect(
      visitInOutTimes(
        {
          status: 'expected',
          checked_in_at: null,
          checked_out_at: null,
          expected_from: '09:30',
          expected_until: '11:00',
        },
        'Asia/Kolkata',
      ),
    ).toEqual({ inTime: '09:30', outTime: '11:00' });

    expect(
      visitInOutTimes(
        {
          status: 'inside',
          checked_in_at: checkedInAt,
          checked_out_at: null,
          expected_from: null,
          expected_until: null,
        },
        'Asia/Kolkata',
      ).outTime,
    ).toBe('Inside');

    const board = new GateBoardService(
      {} as never,
      {} as never,
      { today: () => '2026-12-17', timeZone: 'Asia/Kolkata' } as never,
      {} as never,
      {
        list: jest.fn().mockResolvedValue({
          items: [
            {
              visit_no: 'VP-2026-0002',
              visit_date: '2026-12-17',
              name: 'Suresh',
              mobile: '9999999999',
              purpose: 'parent_meeting',
              company: null,
              people_count: 1,
              host: { id: 1, name: 'Arun Prakash' },
              status: 'expected',
              checked_in_at: null,
              checked_out_at: null,
              expected_from: '09:30',
              expected_until: null,
              vehicle_no: null,
            },
            {
              visit_no: 'VP-2026-0003',
              visit_date: '2026-12-17',
              name: 'Kumar',
              mobile: '9888888888',
              purpose: 'meet_staff',
              company: 'ABC',
              people_count: 1,
              host: null,
              status: 'left',
              checked_in_at: checkedInAt,
              checked_out_at: checkedOutAt,
              expected_from: null,
              expected_until: null,
              vehicle_no: null,
            },
          ],
        }),
      } as never,
      {} as never,
    );

    const file = await board.visitsFile(1, {} as never);
    const stream = file.getStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.concat(chunks) as never);
    const ws = wb.getWorksheet('Visitors')!;
    expect(ws.getRow(5).getCell(10).value).toBe('09:30');
    expect(ws.getRow(5).getCell(11).value).toBe('');
    expect(String(ws.getRow(6).getCell(10).value)).toMatch(/09:30/);
    expect(String(ws.getRow(6).getCell(11).value)).toMatch(/10:45/);
  });
});

describe('MeVisitorsController', () => {
  it('resolves X-School-Id for SUPER_ADMIN and throws 403 NO_SCHOOL without a school link', () => {
    const visits = { pendingForHost: jest.fn().mockReturnValue([]) };
    const controller = new MeVisitorsController(visits as never);
    const superAdmin = { id: 1, school_id: null, roles: ['SUPER_ADMIN'], permissions: [] } as unknown as AuthUser;

    expect(controller.mine(superAdmin, '1')).toEqual([]);
    expect(visits.pendingForHost).toHaveBeenCalledWith(1, superAdmin);

    expect(() => controller.mine(superAdmin)).toThrow(AppException);
    const unlinked = { id: 9, school_id: null, roles: ['ADMIN'], permissions: [] } as unknown as AuthUser;
    expect(() => controller.mine(unlinked, '1')).toThrow(AppException);
  });
});
