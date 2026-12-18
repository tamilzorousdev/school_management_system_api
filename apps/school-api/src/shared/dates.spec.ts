import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  IsCalendarDateTime,
  IsDateOnly,
  IsNullableDate,
  isCalendarDate,
  isNotFutureDate,
  todayIn,
} from './dates';
import { AcademicYearInputDto, HolidayInputDto } from '../modules/setup/dto/setup.dto';
import {
  AdmissionInputDto,
  CreateStudentDto,
  UpdateAdmissionDto,
  UpdateStudentDto,
} from '../modules/students/dto/student-input.dto';
import { PromotionDto } from '../modules/student-lifecycle/dto/lifecycle.dto';
import { UpdateAlumniDto } from '../modules/alumni/dto/alumni.dto';
import { SpecialClassInputDto, SpecialRosterQueryDto } from '../modules/performance/dto/performance.dto';
import { MarkAttendanceDto } from '../modules/attendance/dto/attendance.dto';
import { GradeHomeworkDto } from '../modules/diary/dto/diary.dto';
import { AssignInvigilatorDto } from '../modules/exams/dto/halls.dto';
import { CreateQuizDto, UpdateQuizPermissionsDto } from '../modules/quizzes/dto/quiz.dto';
import { CreateSportsOnDutyDto, UpdateSportsOnDutyDto } from '../modules/achievements/dto/sports-on-duty.dto';
import { EventInputDto } from '../modules/events/dto/event.dto';

class SampleDatesDto {
  @IsDateOnly()
  date!: string;

  @IsNullableDate()
  optional?: string | null;

  @IsCalendarDateTime()
  at!: string;
}

async function errorFields(dto: object): Promise<string[]> {
  const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  return errors.map((e) => e.property).sort();
}

describe('calendar date validators', () => {
  it('rejects impossible calendar dates and accepts leap days', () => {
    expect(isCalendarDate('2026-02-30')).toBe(false);
    expect(isCalendarDate('2026-02-31')).toBe(false);
    expect(isCalendarDate('2027-02-29')).toBe(false);
    expect(isCalendarDate('2026-04-31')).toBe(false);
    expect(isCalendarDate('0000-01-01')).toBe(false);
    expect(isCalendarDate('2028-02-29')).toBe(true);
    expect(isCalendarDate('2026-12-31')).toBe(true);
  });

  it('clears blank nullable dates and rejects impossible ISO timestamps', async () => {
    const valid = plainToInstance(SampleDatesDto, {
      date: '2028-02-29',
      optional: '   ',
      at: '2028-02-29T10:00:00+05:30',
    });
    expect(valid.optional).toBeNull();
    expect(await errorFields(valid)).toEqual([]);

    const invalid = plainToInstance(SampleDatesDto, {
      date: '2027-02-29',
      optional: '2026-02-30',
      at: '2027-02-29T10:00:00+05:30',
    });
    expect(await errorFields(invalid)).toEqual(['at', 'date', 'optional']);
  });
});

describe('Group A/B/C DTO boundary fixes', () => {
  it('validates Holiday, AcademicYear, SpecialClass, Quiz, SportsOnDuty, Event dates and text', async () => {
    expect(
      await errorFields(
        plainToInstance(AcademicYearInputDto, {
          name: '2027-28',
          start_date: '2027-02-29',
          end_date: '2028-03-31',
        }),
      ),
    ).toEqual(['start_date']);

    expect(
      await errorFields(
        plainToInstance(HolidayInputDto, {
          name: 'Break',
          date: '2026-11-08',
          end_date: '2027-02-30',
        }),
      ),
    ).toEqual(['end_date']);

    expect(
      await errorFields(
        plainToInstance(SpecialClassInputDto, {
          timing: 'extra_time',
          section_id: 1,
          teacher_user_id: 2,
          title: 'Extra Math',
          start_time: '16:00',
          end_time: '17:00',
          start_date: '2027-02-29',
          end_date: '2027-02-30',
          student_ids: [1],
        }),
      ),
    ).toEqual(['end_date', 'start_date']);

    expect(await errorFields(plainToInstance(SpecialRosterQueryDto, { date: '2026-13-01' }))).toEqual(['date']);

    expect(
      await errorFields(
        plainToInstance(CreateSportsOnDutyDto, {
          student_ids: [1],
          sport_name: '   ',
          title: '  ',
          from_date: '2026-02-31',
          to_date: '2026-11-16T10:00:00Z',
        }),
      ),
    ).toEqual(['from_date', 'sport_name', 'title']);

    expect(await errorFields(plainToInstance(UpdateSportsOnDutyDto, { sport_name: '', title: '   ' }))).toEqual([
      'sport_name',
      'title',
    ]);

    const ev = plainToInstance(EventInputDto, {
      title: 'Annual Day',
      event_date: '2028-02-29',
      start_time: '',
      end_time: '',
      venue: '',
      audience: 'school',
      rsvp_deadline: '',
    });
    expect(ev.start_time).toBeNull();
    expect(ev.end_time).toBeNull();
    expect(ev.rsvp_deadline).toBeNull();
    expect(await errorFields(ev)).toEqual([]);
  });

  it('validates Student, Promotion, Alumni, Attendance, Diary, Hall, Quiz DTO limits', async () => {
    const stu = plainToInstance(CreateStudentDto, {
      first_name: 'Kavin',
      dob: '2016-02-29',
      gender: 'male',
      class_id: 1,
      admission_no: '',
      photo_file_id: 2147483648,
      guardians: [{ name: 'Lakshmi', mobile: '9876543210', relation: 'mother' }],
    });
    expect(stu.admission_no).toBeNull();
    expect(await errorFields(stu)).toEqual(['photo_file_id']);

    expect(
      await errorFields(
        plainToInstance(PromotionDto, {
          from_class_id: 0,
          to_class_id: 99999999999,
          student_ids: [-1],
        }),
      ),
    ).toEqual(['from_class_id', 'student_ids', 'to_class_id']);

    const alm = plainToInstance(UpdateAlumniDto, { first_name: '', dob: '', contact_consent: null });
    expect(alm.dob).toBeNull();
    expect(await errorFields(alm)).toEqual(['contact_consent', 'first_name']);

    const mark = plainToInstance(MarkAttendanceDto, {
      date: '2026-11-05',
      period: null,
      items: [{ student_id: 1, status: 'present' }],
    });
    expect(mark.period).toBeNull();
    expect(await errorFields(mark)).toEqual([]);

    expect(await errorFields(plainToInstance(GradeHomeworkDto, { status: 'graded', marks: 1000 }))).toEqual(['marks']);

    const invig = plainToInstance(AssignInvigilatorDto, {
      hall_id: 1,
      teacher_user_id: 2,
      exam_date: '2026-09-15',
      session: '',
    });
    expect(invig.session).toBeNull();
    expect(await errorFields(invig)).toEqual([]);
    expect(
      await errorFields(
        plainToInstance(AssignInvigilatorDto, {
          hall_id: 1,
          teacher_user_id: 2,
          exam_date: '2026-09-15',
          session: 'x'.repeat(21),
        }),
      ),
    ).toEqual(['session']);

    expect(
      await errorFields(
        plainToInstance(CreateQuizDto, {
          subject_id: 1,
          section_id: 1,
          title: '  ab ',
          duration_minutes: 30,
          start_at: '2027-02-29T10:00:00+05:30',
          end_at: '2027-03-01T10:00:00+05:30',
          questions: [
            {
              question_text: '  ab ',
              options: [
                { key: 'A', text: '1' },
                { key: 'B', text: '2' },
              ],
              correct_option: 'A',
            },
          ],
        }),
      ),
    ).toEqual(['questions', 'start_at', 'title']);

    expect(await errorFields(plainToInstance(UpdateQuizPermissionsDto, { permitted_user_ids: ['a'] }))).toEqual([
      'permitted_user_ids',
    ]);
  });

  it('rejects future dob on student and admission DTOs without blocking future events or holidays', async () => {
    const today = todayIn('Asia/Kolkata');
    const tomorrow = todayIn('Asia/Kolkata', new Date(Date.now() + 86_400_000));

    expect(isNotFutureDate(today, 'Asia/Kolkata')).toBe(true);
    expect(isNotFutureDate(tomorrow, 'Asia/Kolkata')).toBe(false);

    const baseStudent = {
      first_name: 'Kavin',
      gender: 'male',
      class_id: 1,
      guardians: [{ name: 'Lakshmi', mobile: '9876543210', relation: 'mother' }],
    };
    const baseAdmission = {
      class_id: 1,
      first_name: 'Nila',
      gender: 'female',
      guardian_name: 'Selvi Murugan',
      guardian_mobile: '9876543210',
      guardian_relation: 'mother',
    };

    for (const dto of [
      plainToInstance(CreateStudentDto, { ...baseStudent, dob: tomorrow }),
      plainToInstance(CreateStudentDto, { ...baseStudent, dob: '2030-01-01' }),
      plainToInstance(UpdateStudentDto, { dob: tomorrow }),
      plainToInstance(AdmissionInputDto, { ...baseAdmission, dob: '2030-01-01' }),
      plainToInstance(UpdateAdmissionDto, { dob: tomorrow }),
    ]) {
      const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
      expect(errors.map((e) => e.property)).toEqual(['dob']);
      expect(Object.values(errors[0].constraints ?? {})).toEqual(['dob cannot be in the future']);
    }

    const impossibleErrors = await validate(plainToInstance(CreateStudentDto, { ...baseStudent, dob: '2015-02-30' }), {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(impossibleErrors.map((e) => e.property)).toEqual(['dob']);
    expect(Object.values(impossibleErrors[0].constraints ?? {})).toEqual(['dob must be a date in YYYY-MM-DD format']);

    for (const dto of [
      plainToInstance(CreateStudentDto, { ...baseStudent, dob: today }),
      plainToInstance(UpdateStudentDto, { dob: '2016-02-29' }),
      plainToInstance(AdmissionInputDto, { ...baseAdmission, dob: today }),
      plainToInstance(UpdateAdmissionDto, { dob: '2016-02-29' }),
      plainToInstance(HolidayInputDto, { name: 'Break', date: tomorrow }),
    ]) {
      expect(await errorFields(dto)).toEqual([]);
    }
  });
});
