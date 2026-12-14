import { DataSource } from 'typeorm';
import { AppException, AuthUser } from '@app/common';
import { AppConfig } from '../../config/configuration';
import { PERMISSIONS } from '../access/access.catalog';
import { AttendanceService } from '../attendance/attendance.service';
import { FeesService } from '../fees/fees.service';
import { TelematicsClient } from '../fleet/telematics.client';
import { StaffAttendanceService } from '../staff-attendance/staff-attendance.service';
import { StaffService } from '../staff/staff.service';
import { AdmissionsService } from '../students/admissions.service';
import { StudentsService } from '../students/students.service';
import { FleetAlertsService } from '../tracking/fleet-alerts.service';
import { busCounts, staffToday, studentsToday, visibleSections, whenAllowed } from './dashboard.logic';
import { DashboardService } from './dashboard.service';

describe('visibleSections', () => {
  it('shows a section only with its permission', () => {
    const show = visibleSections([PERMISSIONS.STUDENTS_VIEW, PERMISSIONS.FLEET_VIEW]);
    expect(show).toEqual({
      students: true,
      staff: false,
      attendance: false,
      buses: true,
      alerts: true,
      fees: false,
      exams: false,
    });
  });

  it('hides everything without permissions', () => {
    expect(Object.values(visibleSections([])).every((value) => !value)).toBe(true);
  });
});

describe('whenAllowed', () => {
  it('skips the loader when not allowed', async () => {
    const load = jest.fn().mockResolvedValue(5);
    await expect(whenAllowed(false, load)).resolves.toBeNull();
    expect(load).not.toHaveBeenCalled();
    await expect(whenAllowed(true, load)).resolves.toBe(5);
  });
});

describe('studentsToday', () => {
  it('counts late and half day as present and keeps the board percent', () => {
    expect(
      studentsToday({
        working_day: true,
        sections_total: 14,
        sections_not_marked: 2,
        summary: { present: 300, late: 10, half_day: 2, absent: 20, leave: 4, percent: 92.6 },
      }),
    ).toEqual({
      working_day: true,
      marked_sections: 12,
      total_sections: 14,
      present: 312,
      absent: 20,
      on_leave: 4,
      percent: 92.6,
    });
  });
});

describe('staffToday', () => {
  it('rounds the check-in percent to one decimal and leaves out staff on leave', () => {
    const today = staffToday({ total: 31, present: 24, late: 2, on_leave: 2, not_checked_in: 3 });
    expect(today).toEqual({ total: 31, checked_in: 26, late: 2, on_leave: 2, absent: 3, percent: 89.7 });
  });

  it('gives null percent when nobody is expected', () => {
    expect(staffToday({ total: 2, present: 0, late: 0, on_leave: 2, not_checked_in: 0 }).percent).toBeNull();
    expect(staffToday({ total: 0, present: 0, late: 0, on_leave: 0, not_checked_in: 0 }).percent).toBeNull();
  });
});

describe('busCounts', () => {
  it('counts only the school buses from the live list', () => {
    const live = {
      vehicles: [
        { id: 1, state: 'moving' },
        { id: 2, state: 'idle' },
        { id: 3, state: 'offline' },
        { id: 99, state: 'moving' },
      ],
    };
    expect(busCounts([1, 2, 3, null], live)).toEqual({
      telematics_available: true,
      total: 4,
      with_tracker: 3,
      live: 2,
      moving: 1,
      offline: 2,
    });
  });

  it('degrades when Telematics is down', () => {
    expect(busCounts([1, 2], null)).toEqual({
      telematics_available: false,
      total: 2,
      with_tracker: 2,
      live: null,
      moving: null,
      offline: null,
    });
  });
});

describe('DashboardService.overview', () => {
  it('returns students as null when school has no current academic year (NO_CURRENT_YEAR)', async () => {
    const dashboard = new DashboardService(
      {
        insights: jest.fn().mockRejectedValue(AppException.badRequest('Set year', 'NO_CURRENT_YEAR')),
      } as unknown as StudentsService,
      { insights: jest.fn().mockResolvedValue({ applied: 0, approved: 0 }) } as unknown as AdmissionsService,
      {} as StaffService,
      {} as AttendanceService,
      {} as StaffAttendanceService,
      {} as FeesService,
      {} as FleetAlertsService,
      {} as TelematicsClient,
      {} as DataSource,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
    );

    const out = await dashboard.overview(1, { permissions: [PERMISSIONS.STUDENTS_VIEW] } as AuthUser);
    expect(out.students).toBeNull();
  });

  it('rethrows non-NO_CURRENT_YEAR exceptions from student insights', async () => {
    const dashboard = new DashboardService(
      {
        insights: jest.fn().mockRejectedValue(AppException.badRequest('Other error', 'OTHER_ERROR')),
      } as unknown as StudentsService,
      { insights: jest.fn().mockResolvedValue({ applied: 0, approved: 0 }) } as unknown as AdmissionsService,
      {} as StaffService,
      {} as AttendanceService,
      {} as StaffAttendanceService,
      {} as FeesService,
      {} as FleetAlertsService,
      {} as TelematicsClient,
      {} as DataSource,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
    );

    await expect(dashboard.overview(1, { permissions: [PERMISSIONS.STUDENTS_VIEW] } as AuthUser)).rejects.toThrow(
      'Other error',
    );
  });
});
