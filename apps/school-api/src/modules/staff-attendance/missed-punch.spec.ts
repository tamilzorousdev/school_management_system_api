import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '@app/common';
import { AppConfig } from '../../config/configuration';
import { NotificationsService } from '../notifications/notifications.service';
import { StaffAttendance } from './entities/staff-attendance.entity';
import { StaffMissedPunch } from './entities/staff-missed-punch.entity';
import { approvedStatus, missedPunchProblems, timesText, zonedInstant } from './missed-punch.logic';
import { MissedPunchService } from './missed-punch.service';
import { StaffAttendanceService } from './staff-attendance.service';

const TZ = 'Asia/Kolkata';
const NOW = new Date('2026-11-30T12:00:00+05:30');
const TODAY = '2026-11-30';

describe('missed punch rules', () => {
  it('reads HH:mm as school time', () => {
    expect(zonedInstant('2026-11-28', '08:52', TZ).toISOString()).toBe('2026-11-28T03:22:00.000Z');
  });

  it('accepts a past day with one or both times', () => {
    expect(missedPunchProblems({ date: '2026-11-28', check_in_time: '08:52' }, NOW, TODAY, TZ)).toEqual([]);
    expect(
      missedPunchProblems({ date: '2026-11-28', check_in_time: '08:52', check_out_time: '16:40' }, NOW, TODAY, TZ),
    ).toEqual([]);
  });

  it('needs at least one time', () => {
    expect(missedPunchProblems({ date: '2026-11-28' }, NOW, TODAY, TZ).map((item) => item.field)).toEqual([
      'check_in_time',
    ]);
  });

  it('refuses future days, future times and days older than 30', () => {
    expect(missedPunchProblems({ date: '2026-12-01', check_in_time: '09:00' }, NOW, TODAY, TZ)[0]).toMatchObject({
      field: 'date',
    });
    expect(missedPunchProblems({ date: TODAY, check_out_time: '17:00' }, NOW, TODAY, TZ)).toEqual([
      { field: 'check_out_time', message: 'The check-out time is still to come' },
    ]);
    expect(missedPunchProblems({ date: '2026-10-31', check_in_time: '09:00' }, NOW, TODAY, TZ)).toEqual([]);
    expect(missedPunchProblems({ date: '2026-10-30', check_in_time: '09:00' }, NOW, TODAY, TZ)[0].field).toBe('date');
  });

  it('needs check-out after check-in', () => {
    expect(
      missedPunchProblems({ date: '2026-11-28', check_in_time: '16:00', check_out_time: '09:00' }, NOW, TODAY, TZ),
    ).toEqual([{ field: 'check_out_time', message: 'Check-out must be after check-in' }]);
  });

  it('works out the day status on approval', () => {
    expect(approvedStatus(null, false)).toBe('present');
    expect(approvedStatus('absent', true)).toBe('late');
    expect(approvedStatus('half_day', null)).toBe('half_day');
    expect(approvedStatus('absent', null)).toBe('present');
    expect(approvedStatus(null, null)).toBe('present');
  });

  it('describes the times for notifications', () => {
    expect(timesText('08:52', '16:40')).toBe('in 08:52, out 16:40');
    expect(timesText(null, '16:40')).toBe('out 16:40');
  });
});

describe('MissedPunchService', () => {
  const teacher = { id: 31, school_id: 1, roles: ['TEACHER'], permissions: [] } as unknown as AuthUser;
  const admin = { id: 2, school_id: 1, roles: ['ADMIN'], permissions: ['attendance.manage'] } as unknown as AuthUser;
  let requests: Record<string, jest.Mock>;
  let attendance: Record<string, jest.Mock>;
  let staffAttendance: { manualMark: jest.Mock };
  let dispatch: jest.Mock;
  let service: MissedPunchService;
  const pending = (): StaffMissedPunch =>
    ({
      id: 14,
      school_id: 1,
      user_id: 31,
      date: '2026-11-28',
      check_in_time: '08:52',
      check_out_time: null,
      reason: 'Phone battery was dead',
      status: 'pending',
      decided_by: null,
      decided_at: null,
      decision_note: null,
      created_at: new Date(),
    }) as StaffMissedPunch;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
    requests = {
      findOneBy: jest.fn(),
      find: jest.fn(),
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => ({ id: 14, created_at: new Date(), ...value })),
    };
    attendance = { findOneBy: jest.fn() };
    staffAttendance = { manualMark: jest.fn() };
    dispatch = jest.fn().mockResolvedValue(undefined);
    const repositories = new Map<string, unknown>([
      [
        'Staff',
        {
          findOneBy: jest.fn().mockResolvedValue({ id: 5, school_id: 1, user_id: 31 }),
          find: jest.fn().mockResolvedValue([]),
        },
      ],
      ['User', { find: jest.fn().mockResolvedValue([{ id: 31, name: 'Priya' }]) }],
      ['School', { findOneByOrFail: jest.fn().mockResolvedValue({ id: 1, staff_reporting_time: '09:00' }) }],
    ]);
    const dataSource = {
      query: jest.fn().mockResolvedValue([{ name: 'Priya' }]),
      getRepository: (entity: { name: string }) => repositories.get(entity.name),
    } as unknown as DataSource;
    service = new MissedPunchService(
      requests as unknown as Repository<StaffMissedPunch>,
      attendance as unknown as Repository<StaffAttendance>,
      staffAttendance as unknown as StaffAttendanceService,
      { dispatch } as unknown as NotificationsService,
      dataSource,
      { timeZone: TZ } as AppConfig,
    );
  });

  afterEach(() => jest.useRealTimers());

  it('saves a request and tells the approvers', async () => {
    requests.findOneBy.mockResolvedValue(null);
    const saved = await service.request(teacher, {
      date: '2026-11-28',
      check_in_time: '08:52',
      reason: 'Phone battery was dead',
    });
    expect(saved).toMatchObject({ status: 'pending', staff: { id: 31, name: 'Priya' }, check_in_time: '08:52' });
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        template: 'STAFF_MISSED_PUNCH_REQUESTED',
        audience: { roles: ['ADMIN', 'PRINCIPAL'], school_id: 1 },
      }),
    );
  });

  it('allows one open request per day', async () => {
    requests.findOneBy.mockResolvedValue(pending());
    await expect(
      service.request(teacher, { date: '2026-11-28', check_in_time: '08:52', reason: 'Again' }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ code: 'MISSED_PUNCH_PENDING' }) });
    expect(requests.save).not.toHaveBeenCalled();
  });

  it('rejects an invalid request with field errors', async () => {
    await expect(service.request(teacher, { date: '2026-11-28', reason: 'No times' })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('on approval writes the time into attendance and tells the staff member', async () => {
    requests.findOneBy.mockResolvedValue(pending());
    attendance.findOneBy.mockResolvedValue({ status: 'absent' });
    const result = await service.approve(1, 14, null, admin);
    expect(staffAttendance.manualMark).toHaveBeenCalledWith(
      1,
      31,
      {
        date: '2026-11-28',
        status: 'present',
        check_in_at: '2026-11-28T03:22:00.000Z',
        remarks: 'Missed punch: Phone battery was dead',
      },
      admin,
    );
    expect(result).toMatchObject({ status: 'approved', decided_by: { id: 2 } });
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ template: 'STAFF_MISSED_PUNCH_APPROVED', audience: { user_ids: [31], school_id: 1 } }),
    );
  });

  it('refuses to approve your own request or a decided one', async () => {
    requests.findOneBy.mockResolvedValue(pending());
    await expect(service.approve(1, 14, null, teacher)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'OWN_REQUEST' }),
    });
    requests.findOneBy.mockResolvedValue({ ...pending(), status: 'approved' });
    await expect(service.approve(1, 14, null, admin)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'MISSED_PUNCH_NOT_PENDING' }),
    });
    expect(staffAttendance.manualMark).not.toHaveBeenCalled();
  });

  it('needs a reason to reject and leaves attendance alone', async () => {
    requests.findOneBy.mockResolvedValue(pending());
    await expect(service.reject(1, 14, ' ', admin)).rejects.toMatchObject({ status: 400 });
    const result = await service.reject(1, 14, 'You were on leave', admin);
    expect(result).toMatchObject({ status: 'rejected', decision_note: 'You were on leave' });
    expect(staffAttendance.manualMark).not.toHaveBeenCalled();
  });

  it('lets the staff member cancel only while waiting', async () => {
    requests.findOneBy.mockResolvedValue(pending());
    await expect(service.cancel(teacher, 14)).resolves.toMatchObject({ status: 'cancelled' });
    requests.findOneBy.mockResolvedValue(null);
    await expect(service.cancel(teacher, 99)).rejects.toMatchObject({ status: 404 });
  });
});
