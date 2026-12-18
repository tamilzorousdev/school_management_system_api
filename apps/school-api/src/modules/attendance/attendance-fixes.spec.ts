import { DataSource } from 'typeorm';
import { AppConfig } from '../../config/configuration';
import { AuthUser } from '@app/common';
import { NotificationsService } from '../notifications/notifications.service';
import { resolveSession, resolveSlot } from './attendance-sessions';
import { bulkPlan } from './bulk-attendance.logic';
import { AttendanceService } from './attendance.service';

describe('attendance period null handling and bulk skip reasons', () => {
  it('treats period: null as morning period 1 in session and period modes', () => {
    expect(resolveSession({ period: null })).toBe('morning');
    expect(resolveSlot('session', 8, { period: null })).toEqual({ session: 'morning', period: 1 });
    expect(resolveSlot('period', 8, { period: null })).toEqual({ session: 'morning', period: 1 });
    expect(resolveSlot('period', 8, { period: null, session: 'afternoon' })).toEqual({
      session: 'afternoon',
      period: 5,
    });
  });

  it('skips zero-student sections with "No students"', () => {
    const plan = bulkPlan(
      [
        { section_id: 10, name: '6 - A', marked: false, total: 20 },
        { section_id: 11, name: '6 - B', marked: false, total: 0 },
      ],
      [10, 11],
      false,
    );
    expect(plan.targets.map((t) => t.section_id)).toEqual([10]);
    expect(plan.skipped).toEqual([{ id: 11, name: '6 - B', reason: 'No students' }]);
  });

  it('records empty sections as "No students" and maps 23505 races to "Already marked"', async () => {
    const manager = {
      findOneBy: jest.fn().mockResolvedValue({ id: 1, school_id: 1, is_current: true }),
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('FROM holidays')) return Promise.resolve([]);
        if (sql.includes('FROM school_settings')) return Promise.resolve([{ attendance_grace_minutes: 15 }]);
        if (sql.includes('FROM sections sec')) {
          return Promise.resolve([
            {
              section_id: 10,
              class_id: 1,
              class_name: '6',
              section_name: 'A',
              class_teacher: null,
              class_teacher_id: null,
              total: '1',
              statuses: null,
              taken_by: null,
              taken_at: null,
              morning_marked: false,
              afternoon_marked: false,
            },
            {
              section_id: 11,
              class_id: 1,
              class_name: '6',
              section_name: 'B',
              class_teacher: null,
              class_teacher_id: null,
              total: '0',
              statuses: null,
              taken_by: null,
              taken_at: null,
              morning_marked: false,
              afternoon_marked: false,
            },
          ]);
        }
        return Promise.resolve([]);
      }),
    };
    const dataSource = { manager, query: manager.query } as unknown as DataSource;
    const service = new AttendanceService(
      dataSource,
      { notify: jest.fn() } as unknown as NotificationsService,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
    );
    jest.spyOn(service, 'modeOf').mockResolvedValue({ mode: 'session', teaching: 8 });
    jest.spyOn(service, 'roster').mockResolvedValue({
      section: { id: 10, name: '6 - A' },
      date: '2026-11-05',
      mode: 'session',
      session: 'morning',
      period: 1,
      open: true,
      opens_at: '09:00',
      closes_at: '10:00',
      period_ends_at: '09:45',
      grace_minutes: 15,
      working_day: true,
      holiday: null,
      marked: false,
      taken_by: null,
      taken_at: null,
      summary: { total: 1, present: 1, absent: 0, late: 0, half_day: 0, leave: 0, od: 0, percent: 100 },
      students: [
        {
          student_id: 1,
          full_name: 'Kavin',
          admission_no: 'A1',
          roll_no: 1,
          status: 'present',
          remarks: null,
          on_leave: false,
        },
      ],
    });
    jest.spyOn(service, 'mark').mockRejectedValue(Object.assign(new Error('raw db text'), { code: '23505' }));

    const result = await service.bulkMark(1, { date: '2026-11-05', section_ids: [10, 11], status: 'present' }, {
      id: 1,
    } as AuthUser);
    expect(result.skipped).toEqual([
      { id: 11, name: '6 - B', reason: 'No students' },
      { id: 10, name: '6 - A', reason: 'Already marked' },
    ]);
  });

  it('includes manually marked OD students in board on_duty and absent_students on marked sections', async () => {
    const manager = {
      findOneBy: jest.fn().mockResolvedValue({ id: 1, school_id: 1, is_current: true }),
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('FROM holidays')) return Promise.resolve([]);
        if (sql.includes('FROM school_settings')) return Promise.resolve([{ attendance_grace_minutes: 15 }]);
        if (sql.includes('FROM sports_on_duty')) return Promise.resolve([]);
        if (sql.includes('FROM sections sec')) {
          return Promise.resolve([
            {
              section_id: 10,
              class_id: 1,
              class_name: '7',
              section_name: 'A',
              class_teacher: 'Prakash Kumar',
              class_teacher_id: 5,
              total: '2',
              statuses: ['od', 'absent'],
              absent_students: [{ student_id: 202, full_name: 'Suresh K' }],
              od_students: [
                {
                  student_id: 201,
                  first_name: 'Sanjai',
                  last_name: 'A',
                  admission_no: 'ADM-1',
                  remarks: 'Science expo',
                },
              ],
              taken_by: 'Admin',
              taken_at: new Date('2026-12-10T10:00:00Z'),
              morning_marked: true,
              afternoon_marked: false,
            },
          ]);
        }
        return Promise.resolve([]);
      }),
    };
    const dataSource = { manager, query: manager.query } as unknown as DataSource;
    const service = new AttendanceService(
      dataSource,
      { notify: jest.fn() } as unknown as NotificationsService,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
    );
    jest.spyOn(service, 'modeOf').mockResolvedValue({ mode: 'session', teaching: 8 });

    const board = await service.board(1, '2026-12-10', { session: 'morning', period: 1 });
    expect(board.summary.od).toBe(1);
    expect(board.on_duty).toEqual([
      {
        student_id: 201,
        name: 'Sanjai A',
        admission_no: 'ADM-1',
        section_id: 10,
        section: '7 - A',
        title: 'Science expo',
        sport_name: 'Attendance',
        session: 'morning',
      },
    ]);
    expect(board.sections[0].absent_students).toEqual([{ student_id: 202, full_name: 'Suresh K' }]);
  });

  it('returns individual absent_students for afternoon session and [] when none are absent (10034)', async () => {
    const manager = {
      findOneBy: jest.fn().mockResolvedValue({ id: 1, school_id: 1, is_current: true }),
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('FROM holidays')) return Promise.resolve([]);
        if (sql.includes('FROM school_settings')) return Promise.resolve([{ attendance_grace_minutes: 15 }]);
        if (sql.includes('FROM sports_on_duty')) return Promise.resolve([]);
        if (sql.includes('FROM sections sec')) {
          return Promise.resolve([
            {
              section_id: 12,
              class_id: 2,
              class_name: '8',
              section_name: 'B',
              class_teacher: 'Meera R',
              class_teacher_id: 9,
              total: '1',
              statuses: ['absent'],
              absent_students: [{ student_id: 205, full_name: 'Karthik M' }],
              od_students: null,
              taken_by: 'Admin',
              taken_at: new Date('2026-12-10T14:00:00Z'),
              morning_marked: true,
              afternoon_marked: true,
            },
            {
              section_id: 13,
              class_id: 2,
              class_name: '8',
              section_name: 'C',
              class_teacher: null,
              class_teacher_id: null,
              total: '1',
              statuses: ['present'],
              absent_students: null,
              od_students: null,
              taken_by: 'Admin',
              taken_at: new Date('2026-12-10T14:05:00Z'),
              morning_marked: true,
              afternoon_marked: true,
            },
          ]);
        }
        return Promise.resolve([]);
      }),
    };
    const dataSource = { manager, query: manager.query } as unknown as DataSource;
    const service = new AttendanceService(
      dataSource,
      { notify: jest.fn() } as unknown as NotificationsService,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
    );
    jest.spyOn(service, 'modeOf').mockResolvedValue({ mode: 'session', teaching: 8 });

    const board = await service.board(1, '2026-12-10', { session: 'afternoon', period: 5 });
    const secCall = manager.query.mock.calls.find(([sql]: [string]) => sql.includes('FROM sections sec'));
    expect(secCall?.[1]?.[3]).toBe(5);
    expect(board.sections[0].absent_students).toEqual([{ student_id: 205, full_name: 'Karthik M' }]);
    expect(board.sections[1].absent_students).toEqual([]);
  });
});
