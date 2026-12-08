import { AppException } from '@app/common';
import { ReportCardSignature } from './entities/report-card-signature.entity';
import { CBSE_SCALE } from './exam-results';
import { ReportCardsService } from './report-cards.service';
import { reportCardsPdf } from './report-card.pdf';
import { Staff } from '../staff/entities/staff.entity';
import { Exam } from './entities/exam.entity';

function matchesFilter(value: unknown, cond: unknown): boolean {
  if (cond && typeof cond === 'object' && '_type' in cond) {
    const type = (cond as { _type: string })._type;
    if (type === 'isNull') return value === null || value === undefined;
    if (type === 'in') {
      const list = (cond as unknown as { _value: unknown[] })._value;
      return list.includes(value);
    }
  }
  return value === cond;
}

describe('ReportCardsService remarks & scope', () => {
  const schoolId = 1;
  const classTeacherId = 14;
  const otherTeacherId = 99;
  const adminUserId = 2;
  const studentId = 12;
  const sectionId = 8;

  let signatures: ReportCardSignature[];
  let staffRows: Staff[];
  let examRows: {
    id: number;
    name: string;
    term_id: number | null;
    term_name: string | null;
    status: string;
    year_id: number;
  }[];
  let usersMap: Map<number, string>;
  let examsServiceMock: { resultFor: jest.Mock; resultsByStudent: jest.Mock; gradingScaleFor: jest.Mock };
  let service: ReportCardsService;

  const makeEnrollmentRow = (yearId = 1) => ({
    student_id: studentId,
    full_name: 'Kavin Narayanan',
    admission_no: 'TZMS-2026-0012',
    dob: '2014-05-12',
    photo_file_id: null,
    academic_year_id: yearId,
    academic_year_name: yearId === 1 ? '2026-27' : '2025-26',
    year_start: `${2025 + yearId}-04-01`,
    year_end: `${2026 + yearId}-03-31`,
    class_id: 6,
    class_name: 'Grade 6',
    section_id: sectionId,
    section_name: 'A',
    roll_no: 12,
    class_teacher: 'Ananya Sundaram',
    parent_name: 'Narayanan K',
    class_teacher_user_id: classTeacherId,
    class_teacher_signature_file_id: 501,
    parent_mobile: '9000000005',
    parent_signature_file_id: null,
  });

  beforeEach(() => {
    signatures = [];
    let nextId = 1;
    staffRows = [{ id: 1, school_id: schoolId, user_id: classTeacherId, signature_file_id: 501 } as unknown as Staff];
    examRows = [
      { id: 5, name: 'Quarterly exam', term_id: 2, term_name: 'Term 1', status: 'published', year_id: 1 },
      { id: 9, name: 'Draft exam', term_id: 2, term_name: 'Term 1', status: 'draft', year_id: 1 },
    ];
    usersMap = new Map([
      [classTeacherId, 'Ananya Sundaram'],
      [adminUserId, 'Meenakshi Admin'],
    ]);

    const sigRepo = {
      findOne: jest.fn(async ({ where }: { where: Record<string, unknown> }) => {
        return (
          signatures.find((row) =>
            Object.entries(where).every(([key, cond]) =>
              matchesFilter((row as unknown as Record<string, unknown>)[key], cond),
            ),
          ) ?? null
        );
      }),
      find: jest.fn(async ({ where }: { where: Record<string, unknown> }) => {
        return signatures.filter((row) =>
          Object.entries(where).every(([key, cond]) =>
            matchesFilter((row as unknown as Record<string, unknown>)[key], cond),
          ),
        );
      }),
      create: jest.fn((data: Partial<ReportCardSignature>) => ({
        id: nextId++,
        teacher_user_id: null,
        teacher_signature_file_id: null,
        teacher_signed_at: null,
        teacher_signature_updated_at: null,
        parent_user_id: null,
        parent_signature_file_id: null,
        parent_signed_at: null,
        parent_signature_updated_at: null,
        remark: null,
        remark_by_user_id: null,
        remark_updated_at: null,
        ...data,
      })),
      save: jest.fn(async (entity: ReportCardSignature) => {
        const idx = signatures.findIndex((item) => item.id === entity.id);
        if (idx >= 0) signatures[idx] = entity;
        else signatures.push(entity);
        return entity;
      }),
    };

    const staffRepo = {
      findOne: jest.fn(async ({ where }: { where: { user_id: number; school_id: number } }) => {
        return staffRows.find((s) => s.user_id === where.user_id && s.school_id === where.school_id) ?? null;
      }),
    };

    const examRepo = {
      findOneBy: jest.fn(async ({ id, school_id }: { id: number; school_id: number }) => {
        const row = examRows.find((e) => e.id === id);
        if (!row || school_id !== schoolId) return null;
        return { id: row.id, school_id: schoolId, name: row.name, status: row.status } as Exam;
      }),
    };

    const sampleResult = {
      student_id: studentId,
      total: 460,
      max_total: 500,
      percent: 92,
      grade: 'A1',
      result: 'pass',
      section_rank: 1,
      section_size: 20,
      class_rank: 2,
      class_size: 60,
      percentile: 98,
      subjects: [
        {
          subject_id: 1,
          name: 'Mathematics',
          code: 'MATH',
          max_marks: 100,
          pass_marks: 35,
          marks: 95,
          is_absent: false,
          passed: true,
        },
      ],
    };

    examsServiceMock = {
      resultFor: jest.fn(async () => sampleResult),
      resultsByStudent: jest.fn(async () => new Map([[studentId, sampleResult]])),
      gradingScaleFor: jest.fn(async () => CBSE_SCALE),
    };

    const dataSourceMock = {
      getRepository: jest.fn((entity: unknown) => {
        if (entity === ReportCardSignature) return sigRepo;
        if (entity === Staff) return staffRepo;
        if (entity === Exam) return examRepo;
        throw new Error('Unexpected repo');
      }),
      query: jest.fn(async (sql: string, params?: unknown[]) => {
        if (sql.includes('FROM student_enrollments e')) {
          const requestedYear = params?.[2] as number | null | undefined;
          return [makeEnrollmentRow(requestedYear ?? 1)];
        }
        if (sql.includes('FROM students WHERE id = $1')) return [{ id: studentId }];
        if (sql.includes('FROM sections WHERE id = $1')) return [{ id: sectionId }];
        if (sql.includes('FROM exams x')) {
          const yearId = params?.[1] as number;
          return examRows
            .filter((e) => e.status === 'published' && e.year_id === yearId)
            .map((e) => ({
              id: e.id,
              name: e.name,
              start_date: '2026-09-14',
              end_date: '2026-09-24',
              term_id: e.term_id,
              term_name: e.term_name,
              term_order: 1,
              term_start: '2026-06-01',
              term_end: '2026-10-31',
            }));
        }
        if (sql.includes('SELECT DISTINCT y.id, y.name')) return [{ id: 1, name: '2026-27' }];
        if (sql.includes('FROM subjects s')) return [{ id: 1, type: 'theory' }];
        if (sql.includes('FROM student_attendance_days')) return [{ status: 'present', days: '20' }];
        if (sql.includes('FROM schools WHERE id')) {
          return [{ name: 'Greenwood School', address: null, city: 'Chennai', state: 'TN', pincode: '600001' }];
        }
        if (sql.includes('designation ILIKE')) return [{ name: 'Principal Rao' }];
        if (sql.includes('SELECT id, name FROM users WHERE id = ANY')) {
          const ids = (params?.[0] as number[]) ?? [];
          return ids.filter((id) => usersMap.has(id)).map((id) => ({ id, name: usersMap.get(id)! }));
        }
        return [];
      }),
    };

    const filesMock = {
      linkFor: (id: number | null) => (id ? `https://cdn.test/${id}` : null),
      readImage: jest.fn(async () => null),
    };

    service = new ReportCardsService(
      examsServiceMock as never,
      filesMock as never,
      dataSourceMock as never,
      { timeZone: 'Asia/Kolkata' } as never,
    );
  });

  it('returns auto_remark when no custom teacher remark exists', async () => {
    const card = await service.card(schoolId, studentId, { exam_id: 5 }, '/pdf');

    expect(card.teacher_remark).toBeNull();
    expect(card.auto_remark.length).toBeGreaterThan(0);
    expect(card.remarks).toBe(card.auto_remark);
    expect(card.remark_by).toBeNull();
    expect(card.remark_updated_at).toBeNull();
    expect(card.student.teacher_signed).toBe(false);
  });

  it('saves custom remark before signing without setting teacher_signed', async () => {
    const updated = await service.updateTeacherRemark(schoolId, classTeacherId, studentId, {
      academic_year_id: 1,
      exam_id: 5,
      remark: '  Consistent effort in Mathematics.  ',
    });

    expect(updated.teacher_remark).toBe('Consistent effort in Mathematics.');
    expect(updated.remarks).toBe('Consistent effort in Mathematics.');
    expect(updated.remark_by).toEqual({ id: classTeacherId, name: 'Ananya Sundaram' });
    expect(updated.remark_updated_at).toBeInstanceOf(Date);
    expect(updated.student.teacher_signed).toBe(false);
    expect(signatures[0]?.term_id).toBe(2);
    expect(signatures[0]?.exam_id).toBe(5);
  });

  it('preserves existing remark when bulk signing or signing without remark', async () => {
    await service.updateTeacherRemark(schoolId, classTeacherId, studentId, {
      exam_id: 5,
      remark: 'Keep up the good work.',
    });

    const afterBulkSign = await service.signSection(schoolId, classTeacherId, sectionId, { exam_id: 5 });
    expect(afterBulkSign.students[0]?.teacher_signed).toBe(true);
    expect(afterBulkSign.students[0]?.remark).toBe('Keep up the good work.');
    expect(afterBulkSign.students[0]?.auto_remark).toBeTruthy();
    expect(afterBulkSign.students[0]?.remark_by_name).toBe('Ananya Sundaram');

    const afterStudentSign = await service.signStudent(schoolId, classTeacherId, studentId, {
      exam_id: 5,
      remark: 'Updated on individual sign.',
    });
    expect(afterStudentSign.teacher_remark).toBe('Updated on individual sign.');
    expect(afterStudentSign.remarks).toBe('Updated on individual sign.');
    expect(afterStudentSign.student.teacher_signed).toBe(true);
  });

  it('resets custom remark to null and falls back to auto_remark when cleared', async () => {
    await service.updateRemark(schoolId, adminUserId, studentId, {
      exam_id: 5,
      remark: 'Admin override note',
    });

    const cleared = await service.updateRemark(schoolId, adminUserId, studentId, {
      exam_id: 5,
      remark: '   ',
    });

    expect(cleared.teacher_remark).toBeNull();
    expect(cleared.remarks).toBe(cleared.auto_remark);
    expect(cleared.remark_by).toBeNull();
    expect(cleared.remark_updated_at).toBeNull();
  });

  it('enforces class teacher guard and published exam check on teacher routes', async () => {
    await expect(
      service.updateTeacherRemark(schoolId, otherTeacherId, studentId, { exam_id: 5, remark: 'Hi' }),
    ).rejects.toThrow(AppException);

    await expect(service.sectionSignaturesStatus(schoolId, otherTeacherId, sectionId, { exam_id: 5 })).rejects.toThrow(
      AppException,
    );

    await expect(
      service.updateTeacherRemark(schoolId, classTeacherId, studentId, { exam_id: 9, remark: 'Draft' }),
    ).rejects.toThrow(AppException);
  });

  it('isolates section signature & remark lookup by academic year', async () => {
    signatures.push({
      id: 77,
      school_id: schoolId,
      student_id: studentId,
      academic_year_id: 999,
      term_id: 2,
      exam_id: 5,
      teacher_user_id: classTeacherId,
      teacher_signature_file_id: 501,
      teacher_signed_at: new Date(),
      teacher_signature_updated_at: null,
      parent_user_id: null,
      parent_signature_file_id: null,
      parent_signed_at: null,
      parent_signature_updated_at: null,
      remark: 'Old year remark',
      remark_by_user_id: classTeacherId,
      remark_updated_at: new Date(),
    } as ReportCardSignature);

    const status = await service.sectionSignaturesStatus(schoolId, classTeacherId, sectionId, { exam_id: 5 });
    expect(status.students[0]?.teacher_signed).toBe(false);
    expect(status.students[0]?.remark).toBeNull();
  });

  it('renders a valid PDF buffer including custom teacher remarks', async () => {
    const card = await service.updateRemark(schoolId, adminUserId, studentId, {
      exam_id: 5,
      remark: 'Demonstrates outstanding problem solving and disciplined classroom participation across the term.',
    });

    const buffer = await reportCardsPdf([
      {
        card,
        logo: null,
        signature: null,
        seal: null,
        photo: null,
        teacher_signature: null,
        parent_signature: null,
        teacher_caption: null,
        parent_caption: null,
        generated_on: '2026-12-01',
      },
    ]);

    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(500);
  });
});
