import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { AppException } from '@app/common';
import { AcademicYearsService } from '../setup/academic-years.service';
import { AssignmentsService } from '../staff/assignments.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ExamSubject } from './entities/exam-subject.entity';
import { Exam } from './entities/exam.entity';
import { ExamHallsService } from './exam-halls.service';
import { ExamsService } from './exams.service';
import { reportCardsPdf } from './report-card.pdf';

const codeOf = (err: AppException) => (err.getResponse() as { code: string }).code;

describe('exams and report card fixes', () => {
  jest.setTimeout(30000);

  it('renders multi-exam report card PDF when a subject is absent in one exam (null cell)', async () => {
    const pdf = await reportCardsPdf([
      {
        card: {
          school: {
            name: 'Tamilzorous Model School',
            address: 'Chennai',
            phone: '04426201234',
            email: 'office@tzschool.in',
            board: 'CBSE',
            logo_url: null,
            principal_name: 'Meenakshi',
          },
          student: {
            id: 6,
            full_name: 'Kavin Narayanan',
            admission_no: 'TZMS-2026-0001',
            class_name: '6',
            section_name: 'A',
            roll_no: 1,
            dob: '2015-04-12',
            parent_name: 'Narayanan',
            class_teacher: 'Priya',
            photo_url: null,
          },
          scope: {
            kind: 'year',
            title: 'Annual report card',
            academic_year: { id: 1, name: '2026-27' },
            term: null,
            exam: null,
            from: '2026-06-01',
            to: '2027-03-31',
          },
          terms: [],
          columns: [
            {
              exam_id: 1,
              name: 'Exam 1',
              start_date: '2026-09-01',
              end_date: '2026-09-10',
              common_max: 100,
              total: 180,
              max_total: 200,
              percent: 90,
              grade: 'A2',
              result: 'pass',
              section_rank: 1,
              section_size: 20,
              class_rank: 1,
              class_size: 40,
            },
            {
              exam_id: 2,
              name: 'Exam 2',
              start_date: '2026-12-01',
              end_date: '2026-12-10',
              common_max: 100,
              total: 90,
              max_total: 100,
              percent: 90,
              grade: 'A2',
              result: 'pass',
              section_rank: 1,
              section_size: 20,
              class_rank: 1,
              class_size: 40,
            },
          ],
          subjects: [
            {
              subject_id: 1,
              name: 'Mathematics',
              code: 'MATH',
              cells: [
                { exam_id: 1, marks: 90, max_marks: 100, pass_marks: 35, is_absent: false, passed: true },
                { exam_id: 2, marks: 90, max_marks: 100, pass_marks: 35, is_absent: false, passed: true },
              ],
              total: 180,
              max_total: 200,
              percent: 90,
              grade: 'A2',
              passed: true,
            },
            {
              subject_id: 2,
              name: 'Hindi',
              code: 'HIN',
              cells: [{ exam_id: 1, marks: 90, max_marks: 100, pass_marks: 35, is_absent: false, passed: true }, null],
              total: 90,
              max_total: 100,
              percent: 90,
              grade: 'A2',
              passed: true,
            },
          ],
          overall: {
            total: 270,
            max_total: 300,
            percent: 90,
            grade: 'A2',
            result: 'pass',
          },
          attendance: { working_days: 100, present_days: 95, percent: 95 },
          remarks: 'Good',
          teacher_remark: null,
          auto_remark: 'Good',
          remark_by: null,
          remark_updated_at: null,
          grade_scale: [{ grade: 'A1', min: 91, max: 100, description: 'Outstanding' }],
          options: { academic_years: [], terms: [], exams: [] },
          pdf_path: '/pdf',
          generated_at: new Date('2026-12-01T00:00:00Z'),
        },
        logo: null,
        photo: null,
        generated_on: '2026-12-01',
      },
    ]);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('unwraps Postgres UPDATE RETURNING array when saving an existing grading scale', async () => {
    const scale = { id: 1, name: 'CBSE', board: 'CBSE', is_default: true, tiers: [] };
    const dataSource = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('SELECT id FROM grading_scales')) return Promise.resolve([{ id: 1 }]);
        if (sql.includes('UPDATE grading_scales') && sql.includes('RETURNING')) return Promise.resolve([[scale], 1]);
        return Promise.resolve([]);
      }),
    } as unknown as DataSource;
    const service = new ExamHallsService(dataSource);
    const saved = await service.saveGradingScale(1, { name: 'CBSE', board: 'CBSE', is_default: true, tiers: [] });
    expect(saved).toEqual(scale);
  });

  it('sorts ascending tiers descending on save and rejects min_percentage above max_percentage', async () => {
    const queries: { sql: string; params?: unknown[] }[] = [];
    const dataSource = {
      query: jest.fn().mockImplementation((sql: string, params?: unknown[]) => {
        queries.push({ sql, params });
        if (sql.includes('INSERT INTO grading_scales')) {
          return Promise.resolve([
            {
              id: 2,
              school_id: 1,
              board: 'CUSTOM',
              name: 'Custom Scale',
              is_default: true,
              tiers: JSON.parse(String(params?.[4])),
            },
          ]);
        }
        return Promise.resolve([]);
      }),
    } as unknown as DataSource;
    const service = new ExamHallsService(dataSource);

    await expect(
      service.saveGradingScale(1, {
        name: 'Bad Range',
        board: 'CUSTOM',
        tiers: [{ grade: 'A', min_percentage: 90, max_percentage: 80 }],
      }),
    ).rejects.toThrow();

    const saved = await service.saveGradingScale(1, {
      name: 'Custom Scale',
      board: 'CUSTOM',
      is_default: true,
      tiers: [
        { grade: 'E', min_percentage: 0, max_percentage: 34, grade_point: 0 },
        { grade: 'A1', min_percentage: 91, max_percentage: 100, grade_point: 10 },
      ],
    });
    expect(saved.tiers.map((tier) => tier.grade)).toEqual(['A1', 'E']);
  });

  it('resolves activeGradingScale from custom default or board fallback and preserves 0 grade point', async () => {
    const customDs = {
      query: jest.fn().mockResolvedValueOnce([
        {
          id: 9,
          board: 'CUSTOM',
          name: 'Edited',
          tiers: [
            { grade: 'E', min_percentage: 0, max_percentage: 34, grade_point: 0 },
            { grade: 'A', min_percentage: 91, max_percentage: 100, grade_point: 10 },
          ],
        },
      ]),
    } as unknown as DataSource;
    const halls = new ExamHallsService(customDs);
    const activeCustom = await halls.activeGradingScale(1);
    expect(activeCustom.source).toBe('custom');
    expect(activeCustom.tiers.map((t) => t.grade)).toEqual(['A', 'E']);

    const boardDs = {
      query: jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ board: 'STATE' }]),
    } as unknown as DataSource;
    const activeBoard = await new ExamHallsService(boardDs).activeGradingScale(2);
    expect(activeBoard.source).toBe('board');
    expect(activeBoard.board).toBe('STATE');
    expect(activeBoard.tiers[0]?.grade).toBe('A+');

    const examsSvc = new ExamsService(
      {} as Repository<Exam>,
      {} as Repository<ExamSubject>,
      {} as AcademicYearsService,
      {} as AssignmentsService,
      {} as NotificationsService,
      {
        query: jest.fn().mockResolvedValueOnce([
          {
            tiers: [
              { grade: 'E', min_percentage: 0, max_percentage: 34, grade_point: 0 },
              { grade: 'A', min_percentage: 91, max_percentage: 100, grade_point: 10 },
            ],
          },
        ]),
      } as unknown as DataSource,
    );
    const resolved = await examsSvc.gradingScaleFor(1);
    expect(resolved.map((step) => step.grade)).toEqual(['A', 'E']);
    expect(resolved[1]?.grade_point).toBe(0);
  });

  it('maps Postgres 23505 on concurrent exam create to 409 EXAM_EXISTS', async () => {
    const qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getExists: jest.fn().mockResolvedValue(false),
    };
    const examsRepo = { createQueryBuilder: jest.fn().mockReturnValue(qb) } as unknown as Repository<Exam>;
    const uniqueErr = new QueryFailedError('INSERT INTO exams', [], { code: '23505' } as unknown as Error);
    const dataSource = {
      transaction: jest.fn().mockRejectedValue(uniqueErr),
    } as unknown as DataSource;
    const years = {
      resolve: jest
        .fn()
        .mockResolvedValue({ id: 1, name: '2026-27', start_date: '2026-06-01', end_date: '2027-04-30' }),
    } as unknown as AcademicYearsService;
    const service = new ExamsService(
      examsRepo,
      {} as Repository<ExamSubject>,
      years,
      {} as AssignmentsService,
      {} as NotificationsService,
      dataSource,
    );
    await service
      .create(1, {
        name: 'Term Exam',
        start_date: '2026-09-01',
        end_date: '2026-09-05',
        class_ids: [1],
      })
      .then(
        () => fail('expected conflict'),
        (err: AppException) => expect(codeOf(err)).toBe('EXAM_EXISTS'),
      );
  });
});
