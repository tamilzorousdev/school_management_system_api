import { Inject, Injectable } from '@nestjs/common';
import { DataSource, In, IsNull } from 'typeorm';
import { AppException } from '@app/common';
import { appConfig, AppConfig } from '../../config/configuration';
import { todayIn } from '../../shared/dates';
import { FilesService } from '../files/files.service';
import {
  RemarkAuthorDto,
  ReportCardDto,
  ReportCardOptionDto,
  ReportCardOptionsDto,
  ReportCardQueryDto,
  ReportCardScopeDto,
  ReportCardStudentDto,
  SectionReportCardQueryDto,
  SignReportCardDto,
  SectionSignaturesStatusDto,
  SectionStudentSignatureItemDto,
  UpdateReportCardRemarkDto,
} from './dto/report-card.dto';
import { StudentExamResultDto } from './dto/exams.dto';
import { Exam } from './entities/exam.entity';
import { ReportCardSignature } from './entities/report-card-signature.entity';
import { Staff } from '../staff/entities/staff.entity';
import { Guardian } from '../students/entities/guardian.entity';
import { ExamsService } from './exams.service';
import { reportCardsPdf, ReportCardPdfData } from './report-card.pdf';
import { attendanceSummary, buildReportCard, CardExamInput, gradeScale, hasEnteredMark } from './report-card.logic';
import { signedCaption } from '../signatures/signatures.logic';

interface Enrollment {
  student_id: number;
  full_name: string;
  admission_no: string;
  dob: string;
  photo_file_id: number | null;
  academic_year_id: number;
  academic_year_name: string;
  year_start: string;
  year_end: string;
  class_id: number;
  class_name: string;
  section_id: number | null;
  section_name: string;
  roll_no: number | null;
  class_teacher: string | null;
  parent_name: string | null;
  class_teacher_user_id: number | null;
  class_teacher_signature_file_id: number | null;
  parent_mobile: string | null;
  parent_signature_file_id: number | null;
}

interface YearExam {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  term_id: number | null;
  term_name: string | null;
  term_order: number;
  term_start: string | null;
  term_end: string | null;
}

interface Scope {
  kind: ReportCardScopeDto['kind'];
  exams: YearExam[];
  term: ReportCardOptionDto | null;
  exam: ReportCardOptionDto | null;
  from: string;
  to: string;
}

interface SchoolInfo {
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  board: string | null;
  logo_file_id: number | null;
  signature_file_id: number | null;
  seal_file_id: number | null;
  principal_name: string | null;
}

const ENROLLMENT_SQL = `
  SELECT s.id AS student_id, concat_ws(' ', s.first_name, s.last_name) AS full_name, s.admission_no,
         to_char(s.dob, 'YYYY-MM-DD') AS dob, s.photo_file_id,
         y.id AS academic_year_id, y.name AS academic_year_name,
         to_char(y.start_date, 'YYYY-MM-DD') AS year_start, to_char(y.end_date, 'YYYY-MM-DD') AS year_end,
         c.id AS class_id, c.name AS class_name, e.section_id, coalesce(sec.name, '') AS section_name, e.roll_no,
         u.name AS class_teacher,
         sec.class_teacher_user_id,
         st.signature_file_id AS class_teacher_signature_file_id,
         (SELECT g.name FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id AND g.deleted_at IS NULL
          WHERE sg.student_id = s.id ORDER BY sg.is_primary DESC, sg.id LIMIT 1) AS parent_name,
         (SELECT g.mobile FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id AND g.deleted_at IS NULL
          WHERE sg.student_id = s.id ORDER BY sg.is_primary DESC, sg.id LIMIT 1) AS parent_mobile,
         (SELECT g.signature_file_id FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id AND g.deleted_at IS NULL
          WHERE sg.student_id = s.id ORDER BY sg.is_primary DESC, sg.id LIMIT 1) AS parent_signature_file_id
  FROM student_enrollments e
  JOIN students s ON s.id = e.student_id AND s.deleted_at IS NULL
  JOIN academic_years y ON y.id = e.academic_year_id
  JOIN classes c ON c.id = e.class_id
  LEFT JOIN sections sec ON sec.id = e.section_id
  LEFT JOIN users u ON u.id = sec.class_teacher_user_id
  LEFT JOIN staff st ON st.user_id = sec.class_teacher_user_id AND st.deleted_at IS NULL`;

@Injectable()
export class ReportCardsService {
  constructor(
    private readonly exams: ExamsService,
    private readonly files: FilesService,
    private readonly dataSource: DataSource,
    @Inject(appConfig.KEY) private readonly app: AppConfig,
  ) {}

  async card(schoolId: number, studentId: number, query: ReportCardQueryDto, pdfBase: string): Promise<ReportCardDto> {
    const enrollment = await this.enrollment(schoolId, studentId, query.academic_year_id);
    const yearExams = await this.yearExams(schoolId, enrollment.academic_year_id, enrollment.class_id);
    const scope = this.scope(enrollment, yearExams, query);
    const results = await this.studentResults(schoolId, scope.exams, enrollment);
    return this.present(schoolId, enrollment, scope, results, await this.options(schoolId, enrollment, yearExams), {
      base: pdfBase,
      query,
    });
  }

  async childCard(userId: number, studentId: number, query: ReportCardQueryDto, pdfBase: string) {
    return this.card(await this.childSchool(userId, studentId), studentId, query, pdfBase);
  }

  async pdf(schoolId: number, studentId: number, query: ReportCardQueryDto): Promise<{ name: string; pdf: Buffer }> {
    const card = await this.card(schoolId, studentId, query, '');
    if (!card.columns.length) throw this.noResults();
    const pdf = await reportCardsPdf([await this.pdfData(schoolId, card)]);
    return { name: this.fileName(card), pdf };
  }

  async childPdf(userId: number, studentId: number, query: ReportCardQueryDto) {
    return this.pdf(await this.childSchool(userId, studentId), studentId, query);
  }

  async sectionPdf(
    schoolId: number,
    sectionId: number,
    query: SectionReportCardQueryDto,
  ): Promise<{ name: string; pdf: Buffer }> {
    const roster = await this.sectionRoster(schoolId, sectionId);
    const first = roster[0]!;
    const yearExams = await this.yearExams(schoolId, first.academic_year_id, first.class_id);
    const scope = this.scope(first, yearExams, query);
    if (!scope.exams.length) throw this.noResults();
    const inputs = await this.sectionExamInputs(schoolId, first, roster, scope);
    const pages: ReportCardPdfData[] = [];
    for (const enrollment of roster) {
      const results = inputs.get(enrollment.student_id) ?? [];
      if (!results.some(hasEnteredMark)) continue;
      const card = await this.present(schoolId, enrollment, scope, results, null, null);
      pages.push(await this.pdfData(schoolId, card));
    }
    if (!pages.length) throw this.noResults();
    const label = scope.exam?.name ?? scope.term?.name ?? first.academic_year_name;
    return {
      name: `Report-cards-${first.class_name}-${first.section_name}-${label}`.replace(/[^\w.-]+/g, '-'),
      pdf: await reportCardsPdf(pages),
    };
  }

  private async present(
    schoolId: number,
    enrollment: Enrollment,
    scope: Scope,
    results: CardExamInput[],
    options: ReportCardOptionsDto | null,
    pdf: { base: string; query: ReportCardQueryDto } | null,
  ): Promise<ReportCardDto> {
    const [school, scale] = await Promise.all([this.school(schoolId), this.exams.gradingScaleFor(schoolId)]);
    const body = buildReportCard(results, scale);
    const sig = await this.findSignature(
      schoolId,
      enrollment.student_id,
      enrollment.academic_year_id,
      scope.term?.id ?? null,
      scope.exam?.id ?? null,
    );
    const teacherRemark = sig?.remark ?? null;
    let remarkBy: RemarkAuthorDto | null = null;
    if (teacherRemark && sig?.remark_by_user_id) {
      const authors = await this.userNames([sig.remark_by_user_id]);
      const name = authors.get(sig.remark_by_user_id);
      if (name) remarkBy = { id: sig.remark_by_user_id, name };
    }
    return {
      school: {
        name: school.name,
        address: school.address,
        phone: school.phone,
        email: school.email,
        board: school.board,
        logo_url: this.files.linkFor(school.logo_file_id),
        principal_name: school.principal_name,
        signature_url: this.files.linkFor(school.signature_file_id),
        seal_url: this.files.linkFor(school.seal_file_id),
      },
      student: this.studentDto(enrollment, sig),
      scope: {
        kind: scope.kind,
        title: this.title(scope),
        academic_year: { id: enrollment.academic_year_id, name: enrollment.academic_year_name },
        term: scope.term,
        exam: scope.exam,
        from: scope.from,
        to: scope.to,
      },
      ...body,
      remarks: teacherRemark ?? body.remarks,
      teacher_remark: teacherRemark,
      auto_remark: body.remarks,
      remark_by: remarkBy,
      remark_updated_at: teacherRemark ? (sig?.remark_updated_at ?? null) : null,
      attendance: await this.attendance(enrollment.student_id, scope.from, scope.to),
      grade_scale: gradeScale(scale),
      options: options ?? { academic_years: [], terms: [], exams: [] },
      pdf_path: pdf ? `${pdf.base}${this.queryString(pdf.query, enrollment.academic_year_id)}` : '',
      generated_at: new Date(),
    };
  }

  private studentDto(enrollment: Enrollment, sig: ReportCardSignature | null): ReportCardStudentDto {
    const teacherSigned = !!sig?.teacher_signed_at;
    const parentSigned = !!sig?.parent_signed_at;
    return {
      id: enrollment.student_id,
      full_name: enrollment.full_name,
      admission_no: enrollment.admission_no,
      class_name: enrollment.class_name,
      section_name: enrollment.section_name,
      roll_no: enrollment.roll_no,
      dob: enrollment.dob,
      parent_name: enrollment.parent_name,
      class_teacher: enrollment.class_teacher,
      photo_url: this.files.linkFor(enrollment.photo_file_id),
      class_teacher_signature_url: teacherSigned ? this.files.linkFor(sig?.teacher_signature_file_id ?? null) : null,
      parent_signature_url: parentSigned ? this.files.linkFor(sig?.parent_signature_file_id ?? null) : null,
      parent_signed: parentSigned,
      parent_signed_at: sig?.parent_signed_at ?? null,
      parent_signature_updated_at: sig?.parent_signature_updated_at ?? null,
      teacher_signed: teacherSigned,
      teacher_signed_at: sig?.teacher_signed_at ?? null,
      teacher_signature_updated_at: sig?.teacher_signature_updated_at ?? null,
    };
  }

  private scope(enrollment: Enrollment, yearExams: YearExam[], query: SectionReportCardQueryDto): Scope {
    const yearEnd = this.capToday(enrollment.year_end);
    if (query.exam_id) {
      const exam = yearExams.find((item) => item.id === query.exam_id);
      if (!exam) throw AppException.notFound('No published results for this exam', 'EXAM_NOT_FOUND');
      return {
        kind: 'exam',
        exams: [exam],
        term: exam.term_id ? { id: exam.term_id, name: exam.term_name! } : null,
        exam: { id: exam.id, name: exam.name },
        from: exam.term_start ?? enrollment.year_start,
        to: this.capToday(exam.end_date),
      };
    }
    if (query.term_id) {
      const exams = yearExams.filter((item) => item.term_id === query.term_id);
      const term = exams[0];
      if (!term) throw AppException.notFound('No published results in this term', 'TERM_NOT_FOUND');
      return {
        kind: 'term',
        exams,
        term: { id: term.term_id!, name: term.term_name! },
        exam: null,
        from: term.term_start ?? enrollment.year_start,
        to: this.capToday(term.term_end ?? yearEnd),
      };
    }
    return { kind: 'year', exams: yearExams, term: null, exam: null, from: enrollment.year_start, to: yearEnd };
  }

  private title(scope: Scope): string {
    if (scope.kind === 'exam') return `Report card · ${scope.exam!.name}`;
    if (scope.kind === 'term') return `Report card · ${scope.term!.name}`;
    return 'Annual report card';
  }

  private async studentResults(schoolId: number, exams: YearExam[], enrollment: Enrollment) {
    const types = await this.subjectTypes(exams);
    const results: CardExamInput[] = [];
    for (const exam of exams) {
      const result = await this.exams.resultFor(
        await this.examRow(schoolId, exam.id),
        enrollment.class_id,
        enrollment.class_name,
        enrollment.student_id,
      );
      const card = this.cardExam(exam, result ?? undefined, types);
      if (card) results.push(card);
    }
    return results;
  }

  private async subjectTypes(exams: YearExam[]): Promise<Map<number, string>> {
    if (!exams.length) return new Map();
    const rows: { id: number; type: string }[] = await this.dataSource.query(
      `SELECT DISTINCT s.id, s.type FROM subjects s JOIN exam_subjects es ON es.subject_id = s.id WHERE es.exam_id = ANY($1)`,
      [exams.map((exam) => exam.id)],
    );
    return new Map(rows.map((row) => [Number(row.id), row.type]));
  }

  private cardExam(
    exam: YearExam,
    result: StudentExamResultDto | undefined,
    types: Map<number, string>,
  ): CardExamInput | null {
    if (!result) return null;
    return {
      id: exam.id,
      name: exam.name,
      start_date: exam.start_date,
      end_date: exam.end_date,
      term_id: exam.term_id,
      term_name: exam.term_name,
      term_order: exam.term_order,
      total: result.total,
      max_total: result.max_total,
      percent: result.percent,
      grade: result.grade,
      result: result.result,
      section_rank: result.section_rank,
      section_size: result.section_size,
      class_rank: result.class_rank,
      class_size: result.class_size,
      percentile: result.percentile,
      subjects: result.subjects.map((subject) => ({
        subject_id: subject.subject_id,
        name: subject.name,
        code: subject.code,
        max_marks: subject.max_marks,
        pass_marks: subject.pass_marks,
        marks: subject.marks,
        is_absent: subject.is_absent,
        passed: subject.passed,
        type: types.get(subject.subject_id),
      })),
    };
  }

  private async enrollment(schoolId: number, studentId: number, yearId?: number): Promise<Enrollment> {
    const [student] = await this.dataSource.query(
      `SELECT id FROM students WHERE id = $1 AND school_id = $2 AND deleted_at IS NULL`,
      [studentId, schoolId],
    );
    if (!student) throw AppException.notFound('Student not found', 'STUDENT_NOT_FOUND');
    const rows = await this.dataSource.query(
      `${ENROLLMENT_SQL}
       WHERE e.student_id = $1 AND e.school_id = $2 AND ($3::int IS NULL OR e.academic_year_id = $3)
       ORDER BY (y.is_current IS TRUE) DESC, y.start_date DESC
       LIMIT 1`,
      [studentId, schoolId, yearId ?? null],
    );
    if (!rows[0]) {
      throw AppException.notFound('The student is not enrolled in this academic year', 'ENROLLMENT_NOT_FOUND');
    }
    return this.enrollmentRow(rows[0]);
  }

  private async sectionRoster(schoolId: number, sectionId: number): Promise<Enrollment[]> {
    const [section] = await this.dataSource.query(
      `SELECT id FROM sections WHERE id = $1 AND school_id = $2 AND deleted_at IS NULL`,
      [sectionId, schoolId],
    );
    if (!section) throw AppException.notFound('Section not found', 'SECTION_NOT_FOUND');
    const rows = await this.dataSource.query(
      `${ENROLLMENT_SQL}
       WHERE e.section_id = $1 AND e.school_id = $2 AND e.academic_year_id = (SELECT academic_year_id FROM sections WHERE id = $1)
         AND s.status = 'active'
       ORDER BY e.roll_no NULLS LAST, s.first_name, s.last_name`,
      [sectionId, schoolId],
    );
    if (!rows.length) throw AppException.notFound('No students in this section', 'NO_STUDENTS');
    return rows.map((row: Record<string, unknown>) => this.enrollmentRow(row));
  }

  private enrollmentRow(row: Record<string, unknown>): Enrollment {
    return {
      student_id: Number(row.student_id),
      full_name: String(row.full_name),
      admission_no: String(row.admission_no),
      dob: String(row.dob),
      photo_file_id: row.photo_file_id === null ? null : Number(row.photo_file_id),
      academic_year_id: Number(row.academic_year_id),
      academic_year_name: String(row.academic_year_name),
      year_start: String(row.year_start),
      year_end: String(row.year_end),
      class_id: Number(row.class_id),
      class_name: String(row.class_name),
      section_id: row.section_id === null ? null : Number(row.section_id),
      section_name: String(row.section_name),
      roll_no: row.roll_no === null ? null : Number(row.roll_no),
      class_teacher: (row.class_teacher as string | null) ?? null,
      parent_name: (row.parent_name as string | null) ?? null,
      class_teacher_user_id: row.class_teacher_user_id === null ? null : Number(row.class_teacher_user_id),
      class_teacher_signature_file_id:
        row.class_teacher_signature_file_id === null ? null : Number(row.class_teacher_signature_file_id),
      parent_mobile: (row.parent_mobile as string | null) ?? null,
      parent_signature_file_id: row.parent_signature_file_id === null ? null : Number(row.parent_signature_file_id),
    };
  }

  private async yearExams(schoolId: number, yearId: number, classId: number): Promise<YearExam[]> {
    const rows = await this.dataSource.query(
      `SELECT x.id, x.name, to_char(x.start_date, 'YYYY-MM-DD') AS start_date, to_char(x.end_date, 'YYYY-MM-DD') AS end_date,
              t.id AS term_id, t.name AS term_name, coalesce(t.sort_order, 0) AS term_order,
              to_char(t.start_date, 'YYYY-MM-DD') AS term_start, to_char(t.end_date, 'YYYY-MM-DD') AS term_end
       FROM exams x
       LEFT JOIN terms t ON t.id = x.term_id AND t.deleted_at IS NULL
       WHERE x.school_id = $1 AND x.academic_year_id = $2 AND x.status = 'published' AND x.deleted_at IS NULL
         AND EXISTS (SELECT 1 FROM exam_subjects es WHERE es.exam_id = x.id AND es.class_id = $3)
       ORDER BY t.id IS NULL, coalesce(t.sort_order, 0), t.start_date, x.start_date, x.id`,
      [schoolId, yearId, classId],
    );
    return rows.map((row: Record<string, unknown>) => ({
      id: Number(row.id),
      name: String(row.name),
      start_date: String(row.start_date),
      end_date: String(row.end_date),
      term_id: row.term_id === null ? null : Number(row.term_id),
      term_name: (row.term_name as string | null) ?? null,
      term_order: Number(row.term_order),
      term_start: (row.term_start as string | null) ?? null,
      term_end: (row.term_end as string | null) ?? null,
    }));
  }

  private async options(
    schoolId: number,
    enrollment: Enrollment,
    yearExams: YearExam[],
  ): Promise<ReportCardOptionsDto> {
    const years: { id: number; name: string }[] = await this.dataSource.query(
      `SELECT DISTINCT y.id, y.name, y.start_date FROM student_enrollments e
       JOIN academic_years y ON y.id = e.academic_year_id
       WHERE e.student_id = $1 AND e.school_id = $2
         AND EXISTS (SELECT 1 FROM exams x JOIN exam_subjects es ON es.exam_id = x.id AND es.class_id = e.class_id
                     WHERE x.academic_year_id = y.id AND x.status = 'published' AND x.deleted_at IS NULL)
       ORDER BY y.start_date DESC`,
      [enrollment.student_id, schoolId],
    );
    const terms = new Map<number, string>();
    for (const exam of yearExams) if (exam.term_id) terms.set(exam.term_id, exam.term_name!);
    const academicYears = years.map((year) => ({ id: Number(year.id), name: year.name }));
    if (!academicYears.some((year) => year.id === enrollment.academic_year_id)) {
      academicYears.unshift({ id: enrollment.academic_year_id, name: enrollment.academic_year_name });
    }
    return {
      academic_years: academicYears,
      terms: [...terms.entries()].map(([id, name]) => ({ id, name })),
      exams: yearExams.map((exam) => ({ id: exam.id, name: exam.name, term_id: exam.term_id })),
    };
  }

  private async attendance(studentId: number, from: string, to: string) {
    const rows: { status: string; days: string }[] = await this.dataSource.query(
      `SELECT status, COUNT(*) AS days FROM student_attendance_days
       WHERE student_id = $1 AND date BETWEEN $2 AND $3
       GROUP BY status`,
      [studentId, from, to],
    );
    return attendanceSummary(rows.map((row) => ({ status: row.status, days: Number(row.days) })));
  }

  private async school(schoolId: number): Promise<SchoolInfo> {
    const [row] = await this.dataSource.query(
      `SELECT name, address, city, state, pincode, phone, email, board, logo_file_id, signature_file_id, seal_file_id
       FROM schools WHERE id = $1`,
      [schoolId],
    );
    const [principal] = await this.dataSource.query(
      `SELECT u.name FROM staff s JOIN users u ON u.id = s.user_id WHERE s.school_id = $1 AND s.designation ILIKE '%principal%' AND s.deleted_at IS NULL LIMIT 1`,
      [schoolId],
    );
    const place = [row?.city, [row?.state, row?.pincode].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    return {
      name: row?.name ?? '',
      address: [row?.address, place].filter(Boolean).join(', ') || null,
      phone: row?.phone ?? null,
      email: row?.email ?? null,
      board: row?.board ?? null,
      logo_file_id: row?.logo_file_id ?? null,
      signature_file_id: row?.signature_file_id ?? null,
      seal_file_id: row?.seal_file_id ?? null,
      principal_name: principal?.name ?? null,
    };
  }

  private async pdfData(schoolId: number, card: ReportCardDto): Promise<ReportCardPdfData> {
    const [school] = await this.dataSource.query(
      `SELECT logo_file_id, signature_file_id, seal_file_id FROM schools WHERE id = $1`,
      [schoolId],
    );
    const [student] = await this.dataSource.query(`SELECT photo_file_id FROM students WHERE id = $1`, [
      card.student.id,
    ]);
    const sig = await this.findSignature(
      schoolId,
      card.student.id,
      card.scope.academic_year.id,
      card.scope.term?.id ?? null,
      card.scope.exam?.id ?? null,
    );
    const teacherSigFileId = sig?.teacher_signed_at ? sig.teacher_signature_file_id : null;
    const parentSigFileId = sig?.parent_signed_at ? sig.parent_signature_file_id : null;
    return {
      card,
      logo: await this.files.readImage(school?.logo_file_id ?? null),
      signature: await this.files.readImage(school?.signature_file_id ?? null),
      seal: await this.files.readImage(school?.seal_file_id ?? null),
      photo: await this.files.readImage(student?.photo_file_id ?? null),
      teacher_signature: await this.files.readImage(teacherSigFileId ?? null),
      parent_signature: await this.files.readImage(parentSigFileId ?? null),
      teacher_caption: signedCaption(
        sig?.teacher_signed_at ?? null,
        sig?.teacher_signature_updated_at ?? null,
        this.app.timeZone,
      ),
      parent_caption: signedCaption(
        sig?.parent_signed_at ?? null,
        sig?.parent_signature_updated_at ?? null,
        this.app.timeZone,
      ),
      generated_on: todayIn(this.app.timeZone),
    };
  }

  private async examRow(schoolId: number, id: number): Promise<Exam> {
    const exam = await this.dataSource.getRepository(Exam).findOneBy({ id, school_id: schoolId });
    if (!exam) throw AppException.notFound('Exam not found', 'EXAM_NOT_FOUND');
    return exam;
  }

  private async childSchool(userId: number, studentId: number): Promise<number> {
    const [row] = await this.dataSource.query(
      `SELECT s.school_id FROM student_guardians sg
       JOIN guardians g ON g.id = sg.guardian_id AND g.deleted_at IS NULL
       JOIN students s ON s.id = sg.student_id AND s.deleted_at IS NULL AND s.status = 'active'
       WHERE g.user_id = $1 AND sg.student_id = $2 LIMIT 1`,
      [userId, studentId],
    );
    if (!row) throw AppException.notFound('This child is not linked to your mobile number', 'CHILD_NOT_FOUND');
    return Number(row.school_id);
  }

  private queryString(query: ReportCardQueryDto, yearId: number): string {
    const params = new URLSearchParams({ academic_year_id: String(yearId) });
    if (query.term_id) params.set('term_id', String(query.term_id));
    if (query.exam_id) params.set('exam_id', String(query.exam_id));
    return `?${params.toString()}`;
  }

  private fileName(card: ReportCardDto): string {
    const label = card.scope.exam?.name ?? card.scope.term?.name ?? card.scope.academic_year.name;
    return `Report-card-${card.student.admission_no}-${label}`.replace(/[^\w.-]+/g, '-');
  }

  private capToday(date: string): string {
    const today = todayIn(this.app.timeZone);
    return date > today ? today : date;
  }

  private noResults() {
    return AppException.notFound('No published results to print yet', 'NO_PUBLISHED_RESULTS');
  }

  async signChildCard(
    userId: number,
    studentId: number,
    dto: SignReportCardDto,
    pdfBase: string,
  ): Promise<ReportCardDto> {
    const schoolId = await this.childSchool(userId, studentId);
    const guardian = await this.dataSource.getRepository(Guardian).findOne({
      where: { user_id: userId, school_id: schoolId },
    });
    if (!guardian?.signature_file_id) {
      throw AppException.badRequest('Please upload your signature first', 'NO_SIGNATURE_UPLOADED');
    }
    const enrollment = await this.enrollment(schoolId, studentId, dto.academic_year_id);
    const resolvedScope = await this.resolveScope(schoolId, enrollment, dto);
    const termId = resolvedScope.term?.id ?? null;
    const examId = resolvedScope.exam?.id ?? null;
    const { repo: sigRepo, sig } = await this.findOrCreateSignature(
      schoolId,
      studentId,
      enrollment.academic_year_id,
      termId,
      examId,
    );
    sig.parent_user_id = userId;
    sig.parent_signature_file_id = guardian.signature_file_id;
    sig.parent_signed_at = new Date();
    sig.parent_signature_updated_at = null;
    await sigRepo.save(sig);
    return this.card(schoolId, studentId, this.scopeQuery(enrollment.academic_year_id, resolvedScope), pdfBase);
  }

  async signSection(
    schoolId: number,
    teacherUserId: number,
    sectionId: number,
    dto: SignReportCardDto,
  ): Promise<SectionSignaturesStatusDto> {
    const roster = await this.sectionRoster(schoolId, sectionId);
    this.assertClassTeacher(roster, teacherUserId);
    const first = roster[0]!;
    const resolvedScope = await this.resolveScope(schoolId, first, dto);
    const staff = await this.requireTeacherSignature(schoolId, teacherUserId);
    const termId = resolvedScope.term?.id ?? null;
    const examId = resolvedScope.exam?.id ?? null;
    const now = new Date();
    for (const student of roster) {
      const { repo: sigRepo, sig } = await this.findOrCreateSignature(
        schoolId,
        student.student_id,
        student.academic_year_id,
        termId,
        examId,
      );
      sig.teacher_user_id = teacherUserId;
      sig.teacher_signature_file_id = staff.signature_file_id!;
      sig.teacher_signed_at = now;
      sig.teacher_signature_updated_at = null;
      if (dto.remark !== undefined) this.applyRemark(sig, dto.remark, teacherUserId, now);
      await sigRepo.save(sig);
    }
    return this.sectionSignaturesStatus(
      schoolId,
      teacherUserId,
      sectionId,
      this.scopeQuery(first.academic_year_id, resolvedScope),
    );
  }

  async signStudent(
    schoolId: number,
    teacherUserId: number,
    studentId: number,
    dto: SignReportCardDto,
  ): Promise<ReportCardDto> {
    const enrollment = await this.enrollment(schoolId, studentId, dto.academic_year_id);
    this.assertClassTeacher([enrollment], teacherUserId);
    const resolvedScope = await this.resolveScope(schoolId, enrollment, dto);
    const staff = await this.requireTeacherSignature(schoolId, teacherUserId);
    const termId = resolvedScope.term?.id ?? null;
    const examId = resolvedScope.exam?.id ?? null;
    const now = new Date();
    const { repo: sigRepo, sig } = await this.findOrCreateSignature(
      schoolId,
      studentId,
      enrollment.academic_year_id,
      termId,
      examId,
    );
    sig.teacher_user_id = teacherUserId;
    sig.teacher_signature_file_id = staff.signature_file_id!;
    sig.teacher_signed_at = now;
    sig.teacher_signature_updated_at = null;
    if (dto.remark !== undefined) this.applyRemark(sig, dto.remark, teacherUserId, now);
    await sigRepo.save(sig);
    return this.card(
      schoolId,
      studentId,
      this.scopeQuery(enrollment.academic_year_id, resolvedScope),
      `/api/v1/admin/students/${studentId}/report-card/pdf`,
    );
  }

  updateRemark(
    schoolId: number,
    userId: number,
    studentId: number,
    dto: UpdateReportCardRemarkDto,
  ): Promise<ReportCardDto> {
    return this.saveRemark(schoolId, userId, studentId, dto, false);
  }

  updateTeacherRemark(
    schoolId: number,
    teacherUserId: number,
    studentId: number,
    dto: UpdateReportCardRemarkDto,
  ): Promise<ReportCardDto> {
    return this.saveRemark(schoolId, teacherUserId, studentId, dto, true);
  }

  async sectionSignaturesStatus(
    schoolId: number,
    teacherUserId: number,
    sectionId: number,
    query: SectionReportCardQueryDto,
  ): Promise<SectionSignaturesStatusDto> {
    const roster = await this.sectionRoster(schoolId, sectionId);
    this.assertClassTeacher(roster, teacherUserId);
    const first = roster[0]!;
    const resolvedScope = await this.resolveScope(schoolId, first, query);
    const studentIds = roster.map((r) => r.student_id);
    const sigRepo = this.dataSource.getRepository(ReportCardSignature);
    const sigs = await sigRepo.find({
      where: {
        school_id: schoolId,
        academic_year_id: first.academic_year_id,
        student_id: In(studentIds),
        term_id: resolvedScope.term?.id ?? IsNull(),
        exam_id: resolvedScope.exam?.id ?? IsNull(),
      },
    });
    const sigMap = new Map(sigs.map((item) => [item.student_id, item]));
    const authorMap = await this.userNames(
      sigs
        .filter((item) => !!item.remark)
        .map((item) => item.remark_by_user_id)
        .filter((id): id is number => id !== null),
    );
    const inputsByStudent = await this.sectionExamInputs(schoolId, first, roster, resolvedScope);
    const scale = await this.exams.gradingScaleFor(schoolId);

    const students: SectionStudentSignatureItemDto[] = roster.map((r) => {
      const sig = sigMap.get(r.student_id);
      const teacherSigned = !!sig?.teacher_signed_at;
      const parentSigned = !!sig?.parent_signed_at;
      const remark = sig?.remark ?? null;
      const studentInputs = inputsByStudent.get(r.student_id) ?? [];
      const autoRemark = studentInputs.length ? buildReportCard(studentInputs, scale).remarks || null : null;
      return {
        student_id: r.student_id,
        admission_no: r.admission_no,
        full_name: r.full_name,
        roll_no: r.roll_no,
        photo_url: this.files.linkFor(r.photo_file_id),
        parent_name: r.parent_name,
        parent_mobile: r.parent_mobile,
        teacher_signed: teacherSigned,
        teacher_signed_at: sig?.teacher_signed_at ?? null,
        teacher_signature_updated_at: sig?.teacher_signature_updated_at ?? null,
        parent_signed: parentSigned,
        parent_signed_at: sig?.parent_signed_at ?? null,
        parent_signature_updated_at: sig?.parent_signature_updated_at ?? null,
        remark,
        auto_remark: autoRemark,
        remark_by_name: remark && sig?.remark_by_user_id ? (authorMap.get(sig.remark_by_user_id) ?? null) : null,
        remark_updated_at: remark ? (sig?.remark_updated_at ?? null) : null,
        status: parentSigned ? 'signed' : 'pending_parent',
      };
    });

    const teacherSignedCount = students.filter((item) => item.teacher_signed).length;
    const parentSignedCount = students.filter((item) => item.parent_signed).length;

    return {
      summary: {
        total: students.length,
        teacher_signed: teacherSignedCount,
        parent_signed: parentSignedCount,
        parent_pending: students.length - parentSignedCount,
      },
      students,
    };
  }

  private async saveRemark(
    schoolId: number,
    actorUserId: number,
    studentId: number,
    dto: UpdateReportCardRemarkDto,
    requireClassTeacher: boolean,
  ): Promise<ReportCardDto> {
    const enrollment = await this.enrollment(schoolId, studentId, dto.academic_year_id);
    if (requireClassTeacher) this.assertClassTeacher([enrollment], actorUserId);
    const resolvedScope = await this.resolveScope(schoolId, enrollment, dto);
    const termId = resolvedScope.term?.id ?? null;
    const examId = resolvedScope.exam?.id ?? null;
    const { repo: sigRepo, sig } = await this.findOrCreateSignature(
      schoolId,
      studentId,
      enrollment.academic_year_id,
      termId,
      examId,
    );
    this.applyRemark(sig, dto.remark, actorUserId, new Date());
    await sigRepo.save(sig);
    return this.card(
      schoolId,
      studentId,
      this.scopeQuery(enrollment.academic_year_id, resolvedScope),
      `/api/v1/admin/students/${studentId}/report-card/pdf`,
    );
  }

  private assertClassTeacher(roster: Enrollment[], teacherUserId: number): void {
    if (roster[0]!.class_teacher_user_id !== teacherUserId) {
      throw AppException.forbidden('Only the class teacher can sign or edit report card remarks', 'NOT_CLASS_TEACHER');
    }
  }

  private async requireTeacherSignature(schoolId: number, teacherUserId: number): Promise<Staff> {
    const staff = await this.dataSource.getRepository(Staff).findOne({
      where: { user_id: teacherUserId, school_id: schoolId },
    });
    if (!staff?.signature_file_id) {
      throw AppException.badRequest('Please upload your signature first', 'NO_SIGNATURE_UPLOADED');
    }
    return staff;
  }

  private async resolveScope(
    schoolId: number,
    enrollment: Enrollment,
    query: SectionReportCardQueryDto,
  ): Promise<Scope> {
    const yearExams = await this.yearExams(schoolId, enrollment.academic_year_id, enrollment.class_id);
    const resolved = this.scope(enrollment, yearExams, query);
    if (!resolved.exams.length) throw this.noResults();
    return resolved;
  }

  private scopeQuery(academicYearId: number, resolved: Scope): ReportCardQueryDto {
    return {
      academic_year_id: academicYearId,
      term_id: resolved.term?.id,
      exam_id: resolved.exam?.id,
    };
  }

  private async findSignature(
    schoolId: number,
    studentId: number,
    academicYearId: number,
    termId: number | null,
    examId: number | null,
  ): Promise<ReportCardSignature | null> {
    return this.dataSource.getRepository(ReportCardSignature).findOne({
      where: {
        school_id: schoolId,
        student_id: studentId,
        academic_year_id: academicYearId,
        term_id: termId ?? IsNull(),
        exam_id: examId ?? IsNull(),
      },
    });
  }

  private async findOrCreateSignature(
    schoolId: number,
    studentId: number,
    academicYearId: number,
    termId: number | null,
    examId: number | null,
  ): Promise<{ repo: ReturnType<DataSource['getRepository']>; sig: ReportCardSignature }> {
    const repo = this.dataSource.getRepository(ReportCardSignature);
    let sig = await repo.findOne({
      where: {
        school_id: schoolId,
        student_id: studentId,
        academic_year_id: academicYearId,
        term_id: termId ?? IsNull(),
        exam_id: examId ?? IsNull(),
      },
    });
    if (!sig) {
      sig = repo.create({
        school_id: schoolId,
        student_id: studentId,
        academic_year_id: academicYearId,
        term_id: termId,
        exam_id: examId,
      });
    }
    return { repo, sig };
  }

  private applyRemark(sig: ReportCardSignature, remark: string | null | undefined, userId: number, at: Date): void {
    if (remark === undefined) return;
    const trimmed = remark === null ? '' : remark.trim();
    if (!trimmed) {
      sig.remark = null;
      sig.remark_by_user_id = null;
      sig.remark_updated_at = null;
      return;
    }
    sig.remark = trimmed;
    sig.remark_by_user_id = userId;
    sig.remark_updated_at = at;
  }

  private async userNames(userIds: number[]): Promise<Map<number, string>> {
    const ids = [...new Set(userIds)];
    if (!ids.length) return new Map();
    const rows: { id: number; name: string }[] = await this.dataSource.query(
      `SELECT id, name FROM users WHERE id = ANY($1)`,
      [ids],
    );
    return new Map(rows.map((row) => [Number(row.id), row.name]));
  }

  private async sectionExamInputs(
    schoolId: number,
    first: Enrollment,
    roster: Enrollment[],
    scope: Scope,
  ): Promise<Map<number, CardExamInput[]>> {
    const map = new Map<number, CardExamInput[]>();
    if (!scope.exams.length) return map;
    const types = await this.subjectTypes(scope.exams);
    const byExam = new Map<number, Map<number, StudentExamResultDto>>();
    for (const exam of scope.exams) {
      byExam.set(
        exam.id,
        await this.exams.resultsByStudent(await this.examRow(schoolId, exam.id), first.class_id, first.class_name),
      );
    }
    for (const enrollment of roster) {
      const results = scope.exams
        .map((exam) => this.cardExam(exam, byExam.get(exam.id)?.get(enrollment.student_id), types))
        .filter((item): item is CardExamInput => item !== null);
      map.set(enrollment.student_id, results);
    }
    return map;
  }
}
