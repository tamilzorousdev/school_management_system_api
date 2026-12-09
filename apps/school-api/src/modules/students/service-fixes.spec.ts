import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { AppException, AuthUser } from '@app/common';
import { AppConfig } from '../../config/configuration';
import { AccessService } from '../access/access.service';
import { FilesService } from '../files/files.service';
import { AcademicYear } from '../setup/entities/academic-year.entity';
import { Holiday } from '../setup/entities/holiday.entity';
import { HolidaysService } from '../setup/holidays.service';
import { AppBanner } from '../app-banners/entities/app-banner.entity';
import { AppBannersService } from '../app-banners/app-banners.service';
import { StaffService } from '../staff/staff.service';
import { DashboardService } from '../dashboard/dashboard.service';
import { StudentsService } from './students.service';
import { AdmissionsService } from './admissions.service';
import { AttendanceService } from '../attendance/attendance.service';
import { StaffAttendanceService } from '../staff-attendance/staff-attendance.service';
import { FeesService } from '../fees/fees.service';
import { FleetAlertsService } from '../tracking/fleet-alerts.service';
import { TelematicsClient } from '../fleet/telematics.client';
import { UserDevice } from '../users/entities/user-device.entity';
import { UserDevicesService } from '../users/user-devices.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { GuardiansService } from './guardians.service';
import { SequencesService } from '../schools/sequences.service';
import { FieldCipher } from '../security/field-cipher';
import { Student } from './entities/student.entity';
import { TimetableService } from '../timetable/timetable.service';
import { BellPeriod } from '../timetable/entities/bell-period.entity';
import { TimetableSlot } from '../timetable/entities/timetable-slot.entity';
import { Section } from '../setup/entities/section.entity';
import { Subject } from '../setup/entities/subject.entity';
import { Staff } from '../staff/entities/staff.entity';
import { TeacherAssignment } from '../staff/entities/teacher-assignment.entity';
import { AlumniSubmissionsService } from '../alumni/alumni-submissions.service';
import { AlumniRecordsService } from '../alumni/alumni-records.service';
import { AlumniService } from '../alumni/alumni.service';
import { Alumni } from '../alumni/entities/alumni.entity';
import { AlumniSubmission, AlumniUpdateLink } from '../alumni/entities/alumni-records.entity';
import { NotificationsService } from '../notifications/notifications.service';

const codeOf = (err: AppException) => (err.getResponse() as { code: string }).code;

describe('Group A/B/C service regression fixes', () => {
  it('HolidaysService rejects class_ids containing 0', async () => {
    const holidays = { create: jest.fn(), save: jest.fn() } as unknown as Repository<Holiday>;
    const dataSource = { query: jest.fn().mockResolvedValue([]) } as unknown as DataSource;
    const service = new HolidaysService(holidays, dataSource, { timeZone: 'Asia/Kolkata' } as AppConfig);
    await service.create(1, { name: 'Holiday', date: '2026-11-08', class_ids: [0] }).then(
      () => fail('expected validation'),
      (err: AppException) => expect(codeOf(err)).toBe('VALIDATION_FAILED'),
    );
  });

  it('AppBannersService validates changed image_file_id on update', async () => {
    const banner = { id: 1, school_id: 1, image_file_id: 10, starts_on: '2026-11-10', ends_on: '2026-11-20' };
    const banners = {
      findOneBy: jest.fn().mockResolvedValue(banner),
      merge: jest.fn((target: object, patch: object) => Object.assign(target, patch)),
      save: jest.fn(),
    } as unknown as Repository<AppBanner>;
    const files = {
      assertAttachable: jest.fn().mockResolvedValue({ mime_type: 'application/pdf' }),
    } as unknown as FilesService;
    const service = new AppBannersService(banners, files, { timeZone: 'Asia/Kolkata' } as AppConfig);
    await service.update(1, 1, { image_file_id: 99 }).then(
      () => fail('expected bad request'),
      (err: AppException) => expect(codeOf(err)).toBe('VALIDATION_FAILED'),
    );
  });

  it('DashboardService passes currentOnly=true to StaffService.insights', async () => {
    const insights = jest.fn().mockResolvedValue({ total_staff: 10, total_teachers: 6, need_attention: 2 });
    const students = {
      insights: jest.fn().mockResolvedValue({ total: 0, new_this_month: 0 }),
    } as unknown as StudentsService;
    const admissions = {
      insights: jest.fn().mockResolvedValue({ applied: 0, approved: 0 }),
    } as unknown as AdmissionsService;
    const dashboard = new DashboardService(
      students,
      admissions,
      { insights } as unknown as StaffService,
      { board: jest.fn() } as unknown as AttendanceService,
      { board: jest.fn() } as unknown as StaffAttendanceService,
      { schoolSummary: jest.fn() } as unknown as FeesService,
      { insights: jest.fn() } as unknown as FleetAlertsService,
      { get: jest.fn() } as unknown as TelematicsClient,
      { query: jest.fn() } as unknown as DataSource,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
    );
    await dashboard.overview(1, { permissions: ['staff.view'] } as AuthUser);
    expect(insights).toHaveBeenCalledWith(1, true);
  });

  it('UserDevicesService uses atomic upsert on fcm_token', async () => {
    const row = { id: 1, fcm_token: 'tok-1' } as UserDevice;
    const devices = {
      upsert: jest.fn().mockResolvedValue(undefined),
      findOneByOrFail: jest.fn().mockResolvedValue(row),
    } as unknown as Repository<UserDevice>;
    const service = new UserDevicesService(devices);
    const saved = await service.register(9, 12, { fcm_token: 'tok-1', platform: 'android' });
    expect(devices.upsert).toHaveBeenCalledWith(expect.objectContaining({ fcm_token: 'tok-1' }), ['fcm_token']);
    expect(saved).toBe(row);
  });

  it('UsersService translates 23505 race error to 409 MOBILE_TAKEN', async () => {
    const usersRepo = { findOneBy: jest.fn().mockResolvedValue(null) } as unknown as Repository<User>;
    const access = {
      resolveRoles: jest.fn().mockResolvedValue([{ id: 1, code: 'TEACHER' }]),
    } as unknown as AccessService;
    const uniqueErr = new QueryFailedError('INSERT INTO users', [], { code: '23505' } as unknown as Error);
    const dataSource = {
      transaction: jest.fn().mockRejectedValue(uniqueErr),
      getRepository: jest.fn(),
    } as unknown as DataSource;
    const service = new UsersService(usersRepo, access, {} as FilesService, dataSource);
    await service
      .create({ name: 'Test', mobile: '9876543210', role_codes: ['TEACHER'] }, {
        school_id: 1,
        roles: ['ADMIN'],
      } as AuthUser)
      .then(
        () => fail('expected conflict'),
        (err: AppException) => expect(codeOf(err)).toBe('MOBILE_TAKEN'),
      );
  });

  it('StudentsService checks ROLL_NEEDS_SECTION first and skips no-op updates in updateGuardianLink', async () => {
    const studentsRepo = {
      findOneBy: jest.fn().mockResolvedValue({ id: 5, school_id: 1 }),
    } as unknown as Repository<Student>;
    const yearsRepo = {} as Repository<AcademicYear>;
    const guardianLinks = {
      findOne: jest.fn().mockResolvedValue({ id: 11, is_primary: false, guardian: {} }),
      update: jest.fn(),
    };
    const manager = {
      findOneBy: jest.fn().mockResolvedValue({ id: 1, start_date: '2026-06-01' }),
      findOne: guardianLinks.findOne,
      update: guardianLinks.update,
    };
    const dataSource = {
      transaction: jest.fn((cb: (m: unknown) => Promise<unknown>) => cb(manager)),
    } as unknown as DataSource;
    const service = new StudentsService(
      studentsRepo,
      yearsRepo,
      { sendInvites: jest.fn(), ensureLogin: jest.fn() } as unknown as GuardiansService,
      {} as SequencesService,
      {} as FilesService,
      dataSource,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
      {} as FieldCipher,
    );
    jest.spyOn(service, 'get').mockResolvedValue({} as never);

    await service
      .createInTx(manager as never, 1, {
        first_name: 'Kavin',
        dob: '2015-01-01',
        gender: 'male',
        class_id: 99999,
        roll_no: 1,
        guardians: [{ name: 'Lakshmi', mobile: '9876543210', relation: 'mother' }],
      })
      .then(
        () => fail('expected roll needs section'),
        (err: AppException) => expect(codeOf(err)).toBe('ROLL_NEEDS_SECTION'),
      );

    await service.updateGuardianLink(1, 5, 2, {});
    expect(guardianLinks.update).not.toHaveBeenCalled();

    guardianLinks.findOne.mockResolvedValueOnce({ id: 11, is_primary: false, guardian: {} }).mockResolvedValueOnce({
      id: 10,
      is_primary: true,
    });
    await service.updateGuardianLink(1, 5, 2, { is_primary: false });
    expect(guardianLinks.update).toHaveBeenCalledTimes(1);
    expect(guardianLinks.update).toHaveBeenCalledWith(expect.anything(), 11, { is_primary: false });
  });

  it('TimetableService refuses unknown school on periods and rejects teacher_user_id 0 on setSlot', async () => {
    const bells = { existsBy: jest.fn().mockResolvedValue(false) } as unknown as Repository<BellPeriod>;
    const slots = {} as Repository<TimetableSlot>;
    const repos = new Map<unknown, unknown>([
      [Section, { findOne: jest.fn().mockResolvedValue({ id: 5, class_id: 1, academic_year_id: 2 }) }],
      [Subject, { findOneBy: jest.fn().mockResolvedValue({ id: 4 }) }],
      [TeacherAssignment, { findOneBy: jest.fn() }],
      [Staff, { findOneBy: jest.fn().mockResolvedValue(null) }],
    ]);
    const dataSource = {
      query: jest.fn().mockResolvedValue([]),
      getRepository: (e: unknown) => repos.get(e),
    } as unknown as DataSource;
    const service = new TimetableService(bells, slots, dataSource, { timeZone: 'Asia/Kolkata' } as never);
    await service.periods(99999).then(
      () => fail('expected not found'),
      (err: AppException) => expect(codeOf(err)).toBe('SCHOOL_NOT_FOUND'),
    );

    (bells.existsBy as jest.Mock).mockResolvedValue(true);
    (bells as unknown as { find: jest.Mock }).find = jest
      .fn()
      .mockResolvedValue([
        { id: 1, period_no: 1, name: 'P1', start_time: '09:00', end_time: '09:45', is_break: false },
      ]);
    await service.setSlot(1, 5, { day_of_week: 1, period_no: 1, subject_id: 4, teacher_user_id: 0 }).then(
      () => fail('expected not a teacher'),
      (err: AppException) => expect(codeOf(err)).toBe('NOT_A_TEACHER'),
    );
  });

  it('AlumniSubmissionsService returns 404 SCHOOL_NOT_FOUND on NUL byte school code', async () => {
    const service = new AlumniSubmissionsService(
      { query: jest.fn() } as unknown as DataSource,
      {} as Repository<AlumniSubmission>,
      {} as Repository<AlumniUpdateLink>,
      {} as Repository<Alumni>,
      {} as AlumniRecordsService,
      {} as AlumniService,
      {} as FilesService,
      {} as NotificationsService,
    );
    await service.school('TZMS\0').then(
      () => fail('expected not found'),
      (err: AppException) => expect(codeOf(err)).toBe('SCHOOL_NOT_FOUND'),
    );
  });
});
