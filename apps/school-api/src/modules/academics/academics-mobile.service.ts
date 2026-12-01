import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppException, AuthUser } from '@app/common';
import { FilesService } from '../files/files.service';
import {
  MobileLessonPlanDto,
  MobileStudyMaterialDto,
  ParentAcademicsQueryDto,
  SyllabusUnitDto,
  TeacherAcademicsQueryDto,
  TeacherLessonPlanInputDto,
  TeacherLessonPlanUpdateDto,
  TeacherStudyMaterialInputDto,
} from './dto/mobile-academics.dto';

interface TeachingScope {
  yearId: number;
  sectionIds: number[];
  classSubjects: { class_id: number; subject_id: number }[];
}

interface ChildPlace {
  yearId: number;
  classId: number;
  sectionId: number;
}

const PARENT_PLAN_STATUSES = ['approved', 'completed'];

@Injectable()
export class AcademicsMobileService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly files: FilesService,
  ) {}

  async teacherSyllabus(user: AuthUser, query: TeacherAcademicsQueryDto): Promise<SyllabusUnitDto[]> {
    const scope = await this.teachingScope(user);
    if (!scope.classSubjects.length) return [];
    const rows = await this.syllabusRows(user.school_id!, scope.yearId, query.subject_id, scope.classSubjects);
    return rows;
  }

  async updateProgress(user: AuthUser, unitId: number, percentage: number): Promise<SyllabusUnitDto> {
    const scope = await this.teachingScope(user);
    const [unit] = await this.dataSource.query(
      `SELECT class_id, subject_id FROM syllabus_units
       WHERE id = $1 AND school_id = $2 AND academic_year_id = $3 AND deleted_at IS NULL`,
      [unitId, user.school_id, scope.yearId],
    );
    if (!unit) throw AppException.notFound('Syllabus unit not found', 'UNIT_NOT_FOUND');
    this.assertTeachesSubject(scope, Number(unit.class_id), Number(unit.subject_id));
    await this.dataSource.query(
      `UPDATE syllabus_units
       SET completion_percentage = $1::numeric, is_completed = ($1::numeric >= 100),
           completed_at = CASE WHEN $1::numeric >= 100 THEN COALESCE(completed_at, now()) ELSE NULL END, updated_at = now()
       WHERE id = $2`,
      [percentage, unitId],
    );
    const [updated] = await this.syllabusRows(user.school_id!, scope.yearId, undefined, undefined, unitId);
    return updated;
  }

  async teacherLessonPlans(user: AuthUser, query: TeacherAcademicsQueryDto): Promise<MobileLessonPlanDto[]> {
    return this.lessonPlanRows(user.school_id!, {
      teacherId: user.id,
      sectionId: query.section_id,
      subjectId: query.subject_id,
      unitId: query.unit_id,
    });
  }

  async createLessonPlan(user: AuthUser, dto: TeacherLessonPlanInputDto): Promise<MobileLessonPlanDto> {
    const scope = await this.teachingScope(user);
    const unit = await this.unitOf(user.school_id!, scope.yearId, dto.unit_id);
    const section = await this.sectionOf(user.school_id!, scope, dto.section_id);
    if (Number(unit.class_id) !== section.class_id) {
      throw AppException.validation([{ field: 'unit_id', message: 'This unit belongs to another class' }]);
    }
    this.assertTeachesSubject(scope, section.class_id, Number(unit.subject_id));
    const [created] = await this.dataSource.query(
      `INSERT INTO lesson_plans (school_id, unit_id, teacher_user_id, section_id, planned_date, topic,
         learning_objectives, teaching_aid, homework_assigned, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [
        user.school_id,
        dto.unit_id,
        user.id,
        dto.section_id,
        dto.planned_date,
        dto.topic,
        dto.learning_objectives ?? null,
        dto.teaching_aid ?? null,
        dto.homework_assigned ?? null,
        dto.status ?? 'draft',
      ],
    );
    return this.ownPlan(user, Number(created.id));
  }

  async updateLessonPlan(user: AuthUser, id: number, dto: TeacherLessonPlanUpdateDto): Promise<MobileLessonPlanDto> {
    const plan = await this.ownPlan(user, id);
    const locked = plan.status === 'approved' || plan.status === 'completed';
    const editsContent = Object.entries(dto).some(([field, value]) => field !== 'status' && value !== undefined);
    if (locked && editsContent) {
      throw AppException.conflict('An approved lesson plan can no longer be edited', 'PLAN_LOCKED');
    }
    if (dto.status === 'completed' && plan.status !== 'approved' && plan.status !== 'completed') {
      throw AppException.conflict('Only an approved lesson plan can be marked completed', 'PLAN_NOT_APPROVED');
    }
    if (locked && (dto.status === 'draft' || dto.status === 'submitted')) {
      throw AppException.conflict('An approved lesson plan can no longer be edited', 'PLAN_LOCKED');
    }
    await this.dataSource.query(
      `UPDATE lesson_plans
       SET planned_date = COALESCE($1, planned_date), topic = COALESCE($2, topic),
           learning_objectives = COALESCE($3, learning_objectives), teaching_aid = COALESCE($4, teaching_aid),
           homework_assigned = COALESCE($5, homework_assigned), status = COALESCE($6, status), updated_at = now()
       WHERE id = $7 AND school_id = $8`,
      [
        dto.planned_date ?? null,
        dto.topic ?? null,
        dto.learning_objectives ?? null,
        dto.teaching_aid ?? null,
        dto.homework_assigned ?? null,
        dto.status ?? null,
        id,
        user.school_id,
      ],
    );
    return this.ownPlan(user, id);
  }

  async deleteLessonPlan(user: AuthUser, id: number): Promise<void> {
    const plan = await this.ownPlan(user, id);
    if (plan.status === 'approved' || plan.status === 'completed') {
      throw AppException.conflict('An approved lesson plan cannot be deleted', 'PLAN_LOCKED');
    }
    await this.dataSource.query(`UPDATE lesson_plans SET deleted_at = now() WHERE id = $1 AND school_id = $2`, [
      id,
      user.school_id,
    ]);
  }

  async teacherMaterials(user: AuthUser, query: TeacherAcademicsQueryDto): Promise<MobileStudyMaterialDto[]> {
    const scope = await this.teachingScope(user);
    if (!scope.classSubjects.length) return [];
    const pairs = scope.classSubjects;
    return this.materialRows(user, {
      pairs,
      sectionId: query.section_id,
      subjectId: query.subject_id,
      unitId: query.unit_id,
    });
  }

  async createMaterial(user: AuthUser, dto: TeacherStudyMaterialInputDto): Promise<MobileStudyMaterialDto> {
    if (!dto.file_id && !dto.external_url) {
      throw AppException.validation([{ field: 'file_id', message: 'Upload a file or give a link' }]);
    }
    const scope = await this.teachingScope(user);
    this.assertTeachesSubject(scope, dto.class_id, dto.subject_id);
    if (dto.section_id) {
      const section = await this.sectionOf(user.school_id!, scope, dto.section_id);
      if (section.class_id !== dto.class_id) {
        throw AppException.validation([{ field: 'section_id', message: 'This section belongs to another class' }]);
      }
    }
    if (dto.unit_id) {
      const unit = await this.unitOf(user.school_id!, scope.yearId, dto.unit_id);
      if (Number(unit.class_id) !== dto.class_id || Number(unit.subject_id) !== dto.subject_id) {
        throw AppException.validation([{ field: 'unit_id', message: 'This unit is for another class or subject' }]);
      }
    }
    if (dto.file_id) await this.files.assertOwnUpload(dto.file_id, user.school_id!, user.id);
    const [created] = await this.dataSource.query(
      `INSERT INTO study_materials (school_id, class_id, subject_id, section_id, unit_id, uploader_user_id,
         title, description, material_type, file_id, external_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [
        user.school_id,
        dto.class_id,
        dto.subject_id,
        dto.section_id ?? null,
        dto.unit_id ?? null,
        user.id,
        dto.title,
        dto.description ?? null,
        dto.material_type ?? (dto.file_id ? 'document' : 'link'),
        dto.file_id ?? null,
        dto.external_url ?? null,
      ],
    );
    const [row] = await this.materialRows(user, { id: Number(created.id) });
    return row;
  }

  async deleteMaterial(user: AuthUser, id: number): Promise<void> {
    const [row] = await this.dataSource.query(
      `SELECT uploader_user_id FROM study_materials WHERE id = $1 AND school_id = $2 AND deleted_at IS NULL`,
      [id, user.school_id],
    );
    if (!row) throw AppException.notFound('Study material not found', 'MATERIAL_NOT_FOUND');
    if (Number(row.uploader_user_id) !== user.id) {
      throw AppException.forbidden('Only the teacher who uploaded this can delete it', 'NOT_YOUR_MATERIAL');
    }
    await this.dataSource.query(`UPDATE study_materials SET deleted_at = now() WHERE id = $1`, [id]);
  }

  async childSyllabus(schoolId: number, studentId: number, query: ParentAcademicsQueryDto) {
    const place = await this.childPlace(schoolId, studentId);
    if (!place) return [];
    return this.syllabusRows(schoolId, place.yearId, query.subject_id, [{ class_id: place.classId, subject_id: 0 }]);
  }

  async childLessonPlans(
    schoolId: number,
    studentId: number,
    query: ParentAcademicsQueryDto,
  ): Promise<MobileLessonPlanDto[]> {
    const place = await this.childPlace(schoolId, studentId);
    if (!place) return [];
    return this.lessonPlanRows(schoolId, {
      sectionId: place.sectionId,
      subjectId: query.subject_id,
      unitId: query.unit_id,
      statuses: PARENT_PLAN_STATUSES,
    });
  }

  async childMaterials(
    user: AuthUser,
    schoolId: number,
    studentId: number,
    query: ParentAcademicsQueryDto,
  ): Promise<MobileStudyMaterialDto[]> {
    const place = await this.childPlace(schoolId, studentId);
    if (!place) return [];
    return this.materialRows(user, {
      schoolId,
      classId: place.classId,
      childSectionId: place.sectionId,
      subjectId: query.subject_id,
      unitId: query.unit_id,
    });
  }

  private async teachingScope(user: AuthUser): Promise<TeachingScope> {
    const [year] = await this.dataSource.query(
      `SELECT id FROM academic_years WHERE school_id = $1 AND is_current = true AND deleted_at IS NULL LIMIT 1`,
      [user.school_id],
    );
    if (!year) return { yearId: 0, sectionIds: [], classSubjects: [] };
    const rows: { section_id: number; class_id: number; subject_id: number | null }[] = await this.dataSource.query(
      `SELECT sec.id AS section_id, sec.class_id, ta.subject_id
       FROM sections sec
       LEFT JOIN teacher_assignments ta ON ta.section_id = sec.id AND ta.teacher_user_id = $2 AND ta.deleted_at IS NULL
       WHERE sec.school_id = $1 AND sec.academic_year_id = $3 AND sec.deleted_at IS NULL
         AND (sec.class_teacher_user_id = $2 OR ta.id IS NOT NULL)`,
      [user.school_id, user.id, year.id],
    );
    const sectionIds = [...new Set(rows.map((row) => Number(row.section_id)))];
    const seen = new Set<string>();
    const classSubjects: TeachingScope['classSubjects'] = [];
    for (const row of rows) {
      if (row.subject_id === null) continue;
      const key = `${row.class_id}:${row.subject_id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      classSubjects.push({ class_id: Number(row.class_id), subject_id: Number(row.subject_id) });
    }
    return { yearId: Number(year.id), sectionIds, classSubjects };
  }

  private assertTeachesSubject(scope: TeachingScope, classId: number, subjectId: number): void {
    if (!scope.classSubjects.some((pair) => pair.class_id === classId && pair.subject_id === subjectId)) {
      throw AppException.forbidden('You do not teach this subject in this class', 'NOT_YOUR_SUBJECT');
    }
  }

  private async sectionOf(
    schoolId: number,
    scope: TeachingScope,
    sectionId: number,
  ): Promise<{ id: number; class_id: number }> {
    if (!scope.sectionIds.includes(sectionId)) {
      throw AppException.forbidden('You do not teach this section', 'NOT_YOUR_SECTION');
    }
    const [row] = await this.dataSource.query(
      `SELECT id, class_id FROM sections WHERE id = $1 AND school_id = $2 AND deleted_at IS NULL`,
      [sectionId, schoolId],
    );
    if (!row) throw AppException.notFound('Section not found', 'SECTION_NOT_FOUND');
    return { id: Number(row.id), class_id: Number(row.class_id) };
  }

  private async unitOf(schoolId: number, yearId: number, unitId: number) {
    const [unit] = await this.dataSource.query(
      `SELECT id, class_id, subject_id FROM syllabus_units
       WHERE id = $1 AND school_id = $2 AND academic_year_id = $3 AND deleted_at IS NULL`,
      [unitId, schoolId, yearId],
    );
    if (!unit) throw AppException.notFound('Syllabus unit not found', 'UNIT_NOT_FOUND');
    return unit;
  }

  private async childPlace(schoolId: number, studentId: number): Promise<ChildPlace | null> {
    const [row] = await this.dataSource.query(
      `SELECT e.academic_year_id, sec.class_id, sec.id AS section_id
       FROM student_enrollments e
       JOIN sections sec ON sec.id = e.section_id
       JOIN academic_years y ON y.id = e.academic_year_id AND y.is_current = true
       WHERE e.student_id = $1 AND sec.school_id = $2 LIMIT 1`,
      [studentId, schoolId],
    );
    return row
      ? { yearId: Number(row.academic_year_id), classId: Number(row.class_id), sectionId: Number(row.section_id) }
      : null;
  }

  private async syllabusRows(
    schoolId: number,
    yearId: number,
    subjectId?: number,
    pairs?: { class_id: number; subject_id: number }[],
    unitId?: number,
  ): Promise<SyllabusUnitDto[]> {
    const params: unknown[] = [schoolId, yearId];
    let where = '';
    if (subjectId) {
      params.push(subjectId);
      where += ` AND su.subject_id = $${params.length}`;
    }
    if (unitId) {
      params.push(unitId);
      where += ` AND su.id = $${params.length}`;
    }
    if (pairs) {
      const wholeClass = pairs.every((pair) => pair.subject_id === 0);
      if (wholeClass) {
        params.push(pairs.map((pair) => pair.class_id));
        where += ` AND su.class_id = ANY($${params.length})`;
      } else {
        params.push(
          pairs.map((pair) => pair.class_id),
          pairs.map((pair) => pair.subject_id),
        );
        where += ` AND (su.class_id, su.subject_id) IN (SELECT * FROM unnest($${params.length - 1}::int[], $${params.length}::int[]))`;
      }
    }
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT su.id, su.class_id, c.name AS class_name, su.subject_id, sub.name AS subject_name, su.unit_number,
              su.unit_name, su.description, su.total_planned_hours, su.is_completed, su.completion_percentage
       FROM syllabus_units su
       JOIN classes c ON c.id = su.class_id
       JOIN subjects sub ON sub.id = su.subject_id
       WHERE su.school_id = $1 AND su.academic_year_id = $2 AND su.deleted_at IS NULL${where}
       ORDER BY c.grade_level, sub.name, su.unit_number`,
      params,
    );
    return rows.map((row) => ({
      id: Number(row.id),
      class_id: Number(row.class_id),
      class_name: String(row.class_name),
      subject_id: Number(row.subject_id),
      subject_name: String(row.subject_name),
      unit_number: Number(row.unit_number),
      unit_name: String(row.unit_name),
      description: (row.description as string | null) ?? null,
      total_planned_hours: Number(row.total_planned_hours ?? 0),
      is_completed: Boolean(row.is_completed),
      completion_percentage: Number(row.completion_percentage ?? 0),
    }));
  }

  private async lessonPlanRows(
    schoolId: number,
    filter: {
      teacherId?: number;
      sectionId?: number;
      subjectId?: number;
      unitId?: number;
      statuses?: string[];
      id?: number;
    },
  ): Promise<MobileLessonPlanDto[]> {
    const params: unknown[] = [schoolId];
    let where = '';
    const add = (clause: string, value: unknown) => {
      params.push(value);
      where += ` AND ${clause.replace('?', `$${params.length}`)}`;
    };
    if (filter.id) add('lp.id = ?', filter.id);
    if (filter.teacherId) add('lp.teacher_user_id = ?', filter.teacherId);
    if (filter.sectionId) add('lp.section_id = ?', filter.sectionId);
    if (filter.subjectId) add('su.subject_id = ?', filter.subjectId);
    if (filter.unitId) add('lp.unit_id = ?', filter.unitId);
    if (filter.statuses) add('lp.status = ANY(?)', filter.statuses);
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT lp.id, lp.unit_id, su.unit_name, sub.name AS subject_name, lp.section_id, c.name AS class_name,
              sec.name AS section_name, u.name AS teacher_name, to_char(lp.planned_date, 'YYYY-MM-DD') AS planned_date,
              lp.topic, lp.learning_objectives, lp.teaching_aid, lp.homework_assigned, lp.status, lp.review_notes
       FROM lesson_plans lp
       JOIN syllabus_units su ON su.id = lp.unit_id
       JOIN subjects sub ON sub.id = su.subject_id
       JOIN sections sec ON sec.id = lp.section_id
       JOIN classes c ON c.id = sec.class_id
       JOIN users u ON u.id = lp.teacher_user_id
       WHERE lp.school_id = $1 AND lp.deleted_at IS NULL${where}
       ORDER BY lp.planned_date DESC, lp.id DESC`,
      params,
    );
    return rows.map((row) => ({
      id: Number(row.id),
      unit_id: Number(row.unit_id),
      unit_name: String(row.unit_name),
      subject_name: String(row.subject_name),
      section_id: Number(row.section_id),
      class_name: String(row.class_name),
      section_name: String(row.section_name),
      teacher_name: String(row.teacher_name),
      planned_date: String(row.planned_date),
      topic: String(row.topic),
      learning_objectives: (row.learning_objectives as string | null) ?? null,
      teaching_aid: (row.teaching_aid as string | null) ?? null,
      homework_assigned: (row.homework_assigned as string | null) ?? null,
      status: String(row.status),
      review_notes: (row.review_notes as string | null) ?? null,
    }));
  }

  private async ownPlan(user: AuthUser, id: number): Promise<MobileLessonPlanDto> {
    const [plan] = await this.lessonPlanRows(user.school_id!, { id });
    if (!plan) throw AppException.notFound('Lesson plan not found', 'PLAN_NOT_FOUND');
    const [owner] = await this.dataSource.query(`SELECT teacher_user_id FROM lesson_plans WHERE id = $1`, [id]);
    if (Number(owner.teacher_user_id) !== user.id) {
      throw AppException.forbidden('This lesson plan is not yours', 'NOT_YOUR_PLAN');
    }
    return plan;
  }

  private async materialRows(
    user: AuthUser,
    filter: {
      id?: number;
      schoolId?: number;
      pairs?: { class_id: number; subject_id: number }[];
      classId?: number;
      childSectionId?: number;
      sectionId?: number;
      subjectId?: number;
      unitId?: number;
    },
  ): Promise<MobileStudyMaterialDto[]> {
    const params: unknown[] = [filter.schoolId ?? user.school_id];
    let where = '';
    const add = (clause: string, value: unknown) => {
      params.push(value);
      where += ` AND ${clause.replace('?', `$${params.length}`)}`;
    };
    if (filter.id) add('sm.id = ?', filter.id);
    if (filter.classId) add('sm.class_id = ?', filter.classId);
    if (filter.childSectionId) add('(sm.section_id IS NULL OR sm.section_id = ?)', filter.childSectionId);
    if (filter.sectionId) add('(sm.section_id IS NULL OR sm.section_id = ?)', filter.sectionId);
    if (filter.subjectId) add('sm.subject_id = ?', filter.subjectId);
    if (filter.unitId) add('sm.unit_id = ?', filter.unitId);
    if (filter.pairs) {
      params.push(
        filter.pairs.map((pair) => pair.class_id),
        filter.pairs.map((pair) => pair.subject_id),
      );
      where += ` AND (sm.class_id, sm.subject_id) IN (SELECT * FROM unnest($${params.length - 1}::int[], $${params.length}::int[]))`;
    }
    const rows: Record<string, unknown>[] = await this.dataSource.query(
      `SELECT sm.id, sm.class_id, c.name AS class_name, sm.subject_id, sub.name AS subject_name, sm.section_id,
              sm.unit_id, su.unit_name, sm.title, sm.description, sm.material_type, sm.external_url, sm.file_id,
              sm.uploader_user_id, u.name AS uploader_name, sm.created_at
       FROM study_materials sm
       JOIN classes c ON c.id = sm.class_id
       JOIN subjects sub ON sub.id = sm.subject_id
       LEFT JOIN syllabus_units su ON su.id = sm.unit_id
       JOIN users u ON u.id = sm.uploader_user_id
       WHERE sm.school_id = $1 AND sm.deleted_at IS NULL${where}
       ORDER BY sm.created_at DESC`,
      params,
    );
    const files = await this.files.presentMany(rows.map((row) => (row.file_id as number | null) ?? null));
    return rows.map((row) => {
      const file = row.file_id ? files.get(Number(row.file_id)) : undefined;
      return {
        id: Number(row.id),
        class_id: Number(row.class_id),
        class_name: String(row.class_name),
        subject_id: Number(row.subject_id),
        subject_name: String(row.subject_name),
        section_id: row.section_id === null ? null : Number(row.section_id),
        unit_id: row.unit_id === null ? null : Number(row.unit_id),
        unit_name: (row.unit_name as string | null) ?? null,
        title: String(row.title),
        description: (row.description as string | null) ?? null,
        material_type: String(row.material_type),
        external_url: (row.external_url as string | null) ?? null,
        file_url: file?.url ?? null,
        file_name: file?.name ?? null,
        uploader_name: String(row.uploader_name),
        mine: Number(row.uploader_user_id) === user.id,
        created_at: new Date(row.created_at as string).toISOString(),
      };
    });
  }
}
