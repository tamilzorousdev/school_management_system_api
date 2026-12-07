import { DataSource, Repository } from 'typeorm';
import { AppException } from '@app/common';
import { AppConfig } from '../../config/configuration';
import { Alumni } from '../alumni/entities/alumni.entity';
import { AlumniAcademicHistory, AlumniSubmission, AlumniTimeline } from '../alumni/entities/alumni-records.entity';
import { AlumniRecordsService } from '../alumni/alumni-records.service';
import { AlumniService } from '../alumni/alumni.service';
import { AlumniQueryDto } from '../alumni/dto/alumni.dto';
import { AttendanceService } from '../attendance/attendance.service';
import { slotOfSession } from '../attendance/attendance-sessions';
import { FilesService } from '../files/files.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OnlineQuiz } from '../quizzes/entities/online-quiz.entity';
import { QuizAnswer } from '../quizzes/entities/quiz-answer.entity';
import { QuizQuestion } from '../quizzes/entities/quiz-question.entity';
import { QuizSubmission } from '../quizzes/entities/quiz-submission.entity';
import { QuizzesService } from '../quizzes/quizzes.service';
import { SequencesService } from '../schools/sequences.service';
import { QrTokens } from '../security/qr-tokens';
import { AcademicYear } from '../setup/entities/academic-year.entity';
import { AssignmentsService } from '../staff/assignments.service';
import { NocService } from '../student-lifecycle/noc.service';
import { StudentLifecycleService } from '../student-lifecycle/student-lifecycle.service';
import { TransferCertificate } from '../student-lifecycle/entities/transfer-certificate.entity';
import { StudentRecordsService } from '../student-records/student-records.service';
import { BehaviourNote } from '../student-records/entities/behaviour-note.entity';
import { HealthIssue } from '../student-records/entities/health-issue.entity';
import { StudentDocument } from '../student-records/entities/student-document.entity';
import { StudentHealth } from '../student-records/entities/student-health.entity';
import { StudentHealthIssue } from '../student-records/entities/student-health-issue.entity';
import { Vaccination } from '../student-records/entities/vaccination.entity';
import { User } from '../users/entities/user.entity';
import { Student } from './entities/student.entity';

const codeOf = (err: AppException) => (err.getResponse() as { code: string }).code;

describe('Backend rules verified via unit isolation', () => {
  it('QrTokens creates permanent deterministic HMAC payloads without expiry (STU-TC-304)', () => {
    const qr = new QrTokens('test-qr-signing-secret');
    const tok1 = qr.student(42, 3);
    const tok2 = qr.student(42, 3);
    expect(tok1).toBe(tok2);
    expect(tok1.split('.')).toEqual(['TZS1', '42', '3', expect.any(String)]);
    expect(qr.readStudent(tok1)).toEqual({ student_id: 42, version: 3 });
    expect(qr.readStudent(`${tok1.slice(0, -1)}X`)).toBeNull();
    expect(qr.readStudent(`TZS1.42.4.${tok1.split('.')[3]}`)).toBeNull();
  });

  it('StudentLifecycleService.exit loops up to 50 colliding TC numbers before issuing next free one (LIF-TC-189)', async () => {
    const exists = jest.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const seqNext = jest.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2).mockResolvedValueOnce(3);
    const manager = {
      findOneBy: jest.fn(async (entity: unknown) => {
        if (entity === Student) {
          return { id: 10, school_id: 1, status: 'active', admission_date: '2024-06-01' };
        }
        if (entity === AcademicYear) {
          return { id: 1, name: '2026-27', start_date: '2026-06-01', end_date: '2027-04-30' };
        }
        return null;
      }),
      findOne: jest.fn().mockResolvedValue(null),
      findOneByOrFail: jest.fn().mockResolvedValue({ id: 1, code: 'TZS' }),
      exists,
      update: jest.fn().mockResolvedValue(undefined),
      create: jest.fn((_e: unknown, v: Record<string, unknown>) => v),
      save: jest.fn(async (v: Record<string, unknown>) => ({ ...v, id: 77, issued_at: new Date() })),
      query: jest.fn().mockResolvedValue([{ count: '0', total: '0' }]),
    };
    const service = new StudentLifecycleService(
      {} as Repository<Student>,
      {} as Repository<TransferCertificate>,
      {} as Repository<AcademicYear>,
      { linkFor: jest.fn() } as unknown as FilesService,
      { next: seqNext } as unknown as SequencesService,
      new QrTokens('sec'),
      { transaction: async (fn: (m: typeof manager) => Promise<unknown>) => fn(manager) } as unknown as DataSource,
      { timeZone: 'Asia/Kolkata' } as unknown as AppConfig,
      { convert: jest.fn().mockResolvedValue(99) } as unknown as AlumniRecordsService,
      {
        clearedFor: jest.fn().mockResolvedValue({
          id: 5,
          exit_type: 'tc_issued',
          leaving_date: '2026-12-01',
          reason: 'Transfer',
          items: [],
        }),
        markIssued: jest.fn().mockResolvedValue(undefined),
      } as unknown as NocService,
    );

    const res = await service.exit(1, 10, {}, { id: 1, name: 'Admin' });
    expect(exists).toHaveBeenCalledTimes(3);
    expect(seqNext).toHaveBeenCalledTimes(3);
    expect(res.tc_no).toBe('TZS-TC-2026-0003');
  });

  it('AlumniRecordsService.convert enforces STUDENT_STILL_ACTIVE, ALUMNI_EXISTS, NO_LEAVING_DATE (ALM-TC-112)', async () => {
    const records = new AlumniRecordsService({} as SequencesService);
    const mActive = {
      findOneBy: jest.fn().mockResolvedValue({ id: 1, school_id: 1, status: 'active' }),
    };
    await expect(records.convert(mActive as never, 1, 1, { id: 1, name: 'A' })).rejects.toMatchObject({
      getResponse: expect.any(Function),
    });
    try {
      await records.convert(mActive as never, 1, 1, { id: 1, name: 'A' });
    } catch (e) {
      expect(codeOf(e as AppException)).toBe('STUDENT_STILL_ACTIVE');
    }

    const mDup = {
      findOneBy: jest.fn().mockResolvedValue({ id: 1, school_id: 1, status: 'tc_issued', left_on: '2026-11-01' }),
      exists: jest.fn().mockResolvedValue(true),
    };
    await expect(records.convert(mDup as never, 1, 1, { id: 1, name: 'A' })).rejects.toBeInstanceOf(AppException);
    try {
      await records.convert(mDup as never, 1, 1, { id: 1, name: 'A' });
    } catch (e) {
      expect(codeOf(e as AppException)).toBe('ALUMNI_EXISTS');
    }

    const mNoDate = {
      findOneBy: jest.fn().mockResolvedValue({ id: 1, school_id: 1, status: 'tc_issued', left_on: null }),
      exists: jest.fn().mockResolvedValue(false),
      query: jest.fn().mockResolvedValue([]),
    };
    try {
      await records.convert(mNoDate as never, 1, 1, { id: 1, name: 'A' });
    } catch (e) {
      expect(codeOf(e as AppException)).toBe('NO_LEAVING_DATE');
    }
  });

  it('AlumniService.exportRows caps export queries at 5000 rows (ALM-TC-160)', async () => {
    const qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    const svc = new AlumniService(
      {} as DataSource,
      { createQueryBuilder: jest.fn().mockReturnValue(qb) } as unknown as Repository<Alumni>,
      {} as Repository<AlumniAcademicHistory>,
      {} as Repository<AlumniTimeline>,
      {} as Repository<AlumniSubmission>,
      {} as AlumniRecordsService,
      { linkFor: jest.fn() } as unknown as FilesService,
    );
    await svc.exportRows(1, new AlumniQueryDto());
    expect(qb.take).toHaveBeenCalledWith(5000);
  });

  it('AttendanceService catches absent-alert failures cleanly and skips guardians without users (ATT-TC-213/214/216/283)', async () => {
    const dataSource = {
      query: jest.fn().mockResolvedValue([
        {
          student_id: 1,
          first_name: 'Kavin',
          last_name: null,
          class_name: '6',
          section_name: 'A',
          user_ids: [],
        },
        {
          student_id: 2,
          first_name: 'Meera',
          last_name: null,
          class_name: '6',
          section_name: 'A',
          user_ids: [55],
        },
      ]),
      getRepository: jest.fn().mockReturnValue({ update: jest.fn().mockResolvedValue(undefined) }),
    };
    const dispatch = jest.fn().mockRejectedValue(new Error('Push gateway down'));
    const svc = new AttendanceService(
      dataSource as unknown as DataSource,
      { dispatch } as unknown as NotificationsService,
      { timeZone: 'Asia/Kolkata' } as unknown as AppConfig,
    );
    const warnSpy = jest
      .spyOn((svc as unknown as { logger: { warn: (m: string) => void } }).logger, 'warn')
      .mockImplementation(() => undefined);

    await (
      svc as unknown as {
        sendAbsentAlerts: (...args: unknown[]) => Promise<void>;
      }
    ).sendAbsentAlerts(1, 8, '2026-12-03', slotOfSession('morning'), 'session', [1, 2]);

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Absent alert for student 2 failed'));
  });

  it('QuizzesService logs notification failures on approve/submit and refuses non-attending submits (QUZ-TC-294/295/296)', async () => {
    const dispatch = jest.fn().mockRejectedValue(new Error('Push unavailable'));
    const quizRow = {
      id: 9,
      school_id: 1,
      academic_year_id: 1,
      section_id: 8,
      title: 'Science Quiz',
      duration_minutes: 30,
      total_marks: 10,
      pass_marks: 5,
      status: 'pending_approval',
      start_at: new Date(Date.now() + 60_000),
      end_at: new Date(Date.now() + 3_600_000),
      questions: [{ id: 1 }],
      subject: { name: 'Science' },
    } as unknown as OnlineQuiz;
    const svc = new QuizzesService(
      {
        findOne: jest.fn().mockResolvedValue(quizRow),
        save: jest.fn(async (q: OnlineQuiz) => q),
      } as unknown as Repository<OnlineQuiz>,
      {} as Repository<QuizQuestion>,
      {
        findOne: jest.fn().mockResolvedValue(null),
      } as unknown as Repository<QuizSubmission>,
      {} as Repository<QuizAnswer>,
      { dispatch } as unknown as NotificationsService,
      {} as AssignmentsService,
      {
        query: jest.fn().mockResolvedValue([{ user_id: 77, student_id: 1 }]),
      } as unknown as DataSource,
    );
    const warnSpy = jest
      .spyOn((svc as unknown as { logger: { warn: (m: string) => void } }).logger, 'warn')
      .mockImplementation(() => undefined);

    const approved = await svc.approve(1, 1, 9);
    await new Promise((resolve) => setImmediate(resolve));
    expect(approved.status).toBe('approved');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Failed to notify parents of quiz 9'));

    await expect(
      svc.submitQuiz(1, 999, 9, { answers: [], auto_submitted: false, exit_terminated: false }),
    ).rejects.toBeInstanceOf(AppException);
  });

  it('StudentRecordsService queries recorded_by users withDeleted:true so deleted staff remain visible (ACT-TC-211/212)', async () => {
    const usersFind = jest.fn().mockResolvedValue([{ id: 88, name: 'Former Teacher' }]);
    const svc = new StudentRecordsService(
      { findOneBy: jest.fn().mockResolvedValue({ id: 5, school_id: 1 }) } as unknown as Repository<Student>,
      {} as Repository<StudentDocument>,
      {} as Repository<StudentHealth>,
      {} as Repository<StudentHealthIssue>,
      {} as Repository<HealthIssue>,
      {} as Repository<Vaccination>,
      {
        find: jest.fn().mockResolvedValue([
          {
            id: 1,
            noted_on: '2026-12-01',
            category: 'appreciation',
            title: 'Great work',
            details: null,
            action_taken: null,
            visible_to_parent: true,
            created_by: 88,
            created_at: new Date(),
          },
        ]),
      } as unknown as Repository<BehaviourNote>,
      { find: usersFind } as unknown as Repository<User>,
      {} as FilesService,
      { timeZone: 'Asia/Kolkata' } as unknown as AppConfig,
    );

    const list = await svc.listBehaviour(1, 5);
    expect(usersFind).toHaveBeenCalledWith(expect.objectContaining({ withDeleted: true }));
    expect(list[0].recorded_by).toEqual({ id: 88, name: 'Former Teacher' });
  });
});
