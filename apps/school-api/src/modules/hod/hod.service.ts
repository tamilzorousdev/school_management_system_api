import { Injectable, Inject } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppException, AuthUser } from '@app/common';
import { appConfig, AppConfig } from '../../config/configuration';
import { todayIn } from '../../shared/dates';
import { weekday } from '../../shared/school-days';
import { yearWhere } from '../../shared/year-context';
import { AttendanceService } from '../attendance/attendance.service';
import { slotPeriods } from '../attendance/attendance-sessions';
import { AcademicYear } from '../setup/entities/academic-year.entity';
import { StaffLeaveService } from '../staff-leave/staff-leave.service';
import { StaffLeaveDecisionDto } from '../staff-leave/dto/staff-leave.dto';
import { StaffAttendanceService } from '../staff-attendance/staff-attendance.service';
import { TimetableService } from '../timetable/timetable.service';
import { average, MarkRow, round1, scoreStudents } from '../performance/performance.logic';
import { PerformanceService } from '../performance/performance.service';
import { TEMPLATES } from '../notifications/notification-templates.catalog';
import { NotificationsService } from '../notifications/notifications.service';
import { HodDashboardDto } from './dto/hod.dto';
import { absentTeachingStaff, rankStudentIds } from './hod.logic';

interface UnmarkedClassRow {
  section_id: number;
  name: string;
  period: number;
  class_teacher_name: string | null;
  subject_name: string | null;
  subject_teacher_user_id: number | null;
  subject_teacher_name: string | null;
}

interface SlotLookupRow {
  section_id: number;
  period_no: number;
  subject_name: string;
  teacher_user_id: number | null;
  teacher_name: string | null;
}

@Injectable()
export class HodService {
  private readonly performance: PerformanceService;

  constructor(
    private readonly dataSource: DataSource,
    private readonly attendance: AttendanceService,
    private readonly staffAttendance: StaffAttendanceService,
    private readonly staffLeave: StaffLeaveService,
    private readonly timetable: TimetableService,
    private readonly notifications: NotificationsService,
    @Inject(appConfig.KEY) private readonly app: AppConfig,
  ) {
    this.performance = new PerformanceService(dataSource);
  }

  async dashboard(user: AuthUser): Promise<HodDashboardDto> {
    const schoolId = user.school_id;
    if (!schoolId) throw AppException.forbidden('Your account is not linked to a school', 'NO_SCHOOL');
    const today = todayIn(this.app.timeZone);
    const [board, unmarkedClasses, pendingApprovals, students, workload, myGrid, teachingUserIds, academicPerformance] =
      await Promise.all([
        this.staffAttendance.board(schoolId, today),
        this.unmarkedToday(schoolId, today),
        this.staffLeave.approvals(user),
        this.studentFigures(schoolId),
        this.timetable.workload(schoolId),
        this.timetable.teacherGrid(schoolId, user.id).catch(() => null),
        this.teachingUserIds(schoolId),
        this.performance.classes(schoolId, {}).catch(() => null),
      ]);
    const absentList = absentTeachingStaff(board.staff, teachingUserIds);
    return {
      teachers: {
        total: board.total,
        present: board.present,
        late: board.late,
        on_leave: board.on_leave,
        not_checked_in: board.not_checked_in,
        absent_list: absentList,
      },
      unmarked_classes: unmarkedClasses,
      pending_approvals: pendingApprovals.filter((leave) => leave.status === 'pending_hod'),
      students,
      teachers_list: workload.teachers,
      my_timetable: myGrid?.slots ?? [],
      academic_performance: academicPerformance,
    };
  }

  decide(user: AuthUser, id: number, dto: StaffLeaveDecisionDto) {
    return this.staffLeave.decide(user, id, dto, user.school_id ?? undefined);
  }

  async remindTeacher(user: AuthUser, sectionId: number, period: number): Promise<{ sent: boolean }> {
    const schoolId = user.school_id;
    if (!schoolId) throw AppException.forbidden('Your account is not linked to a school', 'NO_SCHOOL');
    const today = todayIn(this.app.timeZone);
    const [[section], [slot]]: [{ id: number; name: string }[], SlotLookupRow[]] = await Promise.all([
      this.dataSource.query(
        `SELECT sec.id, concat_ws(' - ', c.name, sec.name) AS name
         FROM sections sec JOIN classes c ON c.id = sec.class_id
         WHERE sec.id = $1 AND sec.school_id = $2 AND sec.deleted_at IS NULL`,
        [sectionId, schoolId],
      ),
      this.dataSource.query(
        `SELECT t.section_id, t.period_no, sub.name AS subject_name, t.teacher_user_id, u.name AS teacher_name
         FROM timetable_slots t
         JOIN subjects sub ON sub.id = t.subject_id
         LEFT JOIN users u ON u.id = t.teacher_user_id
         WHERE t.school_id = $1 AND t.section_id = $2 AND t.period_no = $3 AND t.day_of_week = $4`,
        [schoolId, sectionId, period, weekday(today)],
      ),
    ]);
    if (!section) throw AppException.notFound('Section not found', 'SECTION_NOT_FOUND');
    if (!slot?.teacher_user_id) return { sent: false };
    await this.notifications.dispatch({
      template: TEMPLATES.HOD_ATTENDANCE_NUDGE,
      audience: { user_ids: [slot.teacher_user_id] },
      data: { hod: user.name, section: section.name, period: String(period) },
    });
    return { sent: true };
  }

  /// Teacher, HOD and Principal user ids: `staff.designation` is a free-text
  /// job title ("PG Assistant", "BT Assistant and Hostel Warden"), not this
  /// set, so "who teaches" has to come from the role catalog instead.
  private async teachingUserIds(schoolId: number): Promise<Set<number>> {
    const rows: { user_id: number }[] = await this.dataSource.query(
      `SELECT DISTINCT st.user_id FROM staff st
       JOIN user_roles ur ON ur.user_id = st.user_id
       JOIN roles r ON r.id = ur.role_id AND r.code IN ('TEACHER', 'HOD', 'PRINCIPAL')
       WHERE st.school_id = $1 AND st.deleted_at IS NULL`,
      [schoolId],
    );
    return new Set(rows.map((row) => Number(row.user_id)));
  }

  private async unmarkedToday(schoolId: number, today: string): Promise<UnmarkedClassRow[]> {
    if (!(await this.attendance.isSchoolDay(schoolId, today))) return [];
    const { mode, teaching } = await this.attendance.modeOf(schoolId);
    const perPeriod = await Promise.all(
      slotPeriods(mode, teaching).map(async (period) => {
        const sections = await this.attendance.unmarkedSections(schoolId, today, period);
        return sections.map((section) => ({ ...section, period }));
      }),
    );
    const flat = perPeriod.flat();
    const teacherIds = flat.map((row) => row.class_teacher_user_id).filter((id): id is number => Boolean(id));
    const sectionIds = [...new Set(flat.map((row) => row.section_id))];
    const [names, slots] = await Promise.all([
      teacherIds.length
        ? (this.dataSource.query(`SELECT id, name FROM users WHERE id = ANY($1)`, [teacherIds]) as Promise<
            { id: number; name: string }[]
          >)
        : Promise.resolve([]),
      sectionIds.length
        ? (this.dataSource.query(
            `SELECT t.section_id, t.period_no, sub.name AS subject_name, t.teacher_user_id, u.name AS teacher_name
             FROM timetable_slots t
             JOIN subjects sub ON sub.id = t.subject_id
             LEFT JOIN users u ON u.id = t.teacher_user_id
             WHERE t.school_id = $1 AND t.section_id = ANY($2) AND t.day_of_week = $3`,
            [schoolId, sectionIds, weekday(today)],
          ) as Promise<SlotLookupRow[]>)
        : Promise.resolve([]),
    ]);
    const nameById = new Map(names.map((row) => [Number(row.id), row.name]));
    const slotByKey = new Map(slots.map((row) => [`${row.section_id}:${row.period_no}`, row]));
    return flat.map((row) => {
      const slot = slotByKey.get(`${row.section_id}:${row.period}`);
      return {
        section_id: row.section_id,
        name: row.name,
        period: row.period,
        class_teacher_name: row.class_teacher_user_id ? (nameById.get(row.class_teacher_user_id) ?? null) : null,
        subject_name: slot?.subject_name ?? null,
        subject_teacher_user_id: slot?.teacher_user_id ?? null,
        subject_teacher_name: slot?.teacher_name ?? null,
      };
    });
  }

  private async studentFigures(schoolId: number) {
    const year = await this.dataSource.getRepository(AcademicYear).findOneBy(yearWhere(schoolId));
    if (!year) return { below_average: [], top_performers: [] };
    const rows: MarkRow[] = await this.dataSource.query(
      `SELECT e.section_id, m.student_id, m.exam_id, m.subject_id, sub.name AS subject_name,
              m.marks, m.is_absent, es.max_marks, es.pass_marks
       FROM exam_marks m
       JOIN exams x ON x.id = m.exam_id AND x.school_id = $1 AND x.academic_year_id = $2
         AND x.status = 'published' AND x.deleted_at IS NULL
       JOIN student_enrollments e ON e.student_id = m.student_id AND e.academic_year_id = $2 AND e.section_id IS NOT NULL
       JOIN students s ON s.id = m.student_id AND s.deleted_at IS NULL AND s.status = 'active'
       JOIN exam_subjects es ON es.exam_id = m.exam_id AND es.subject_id = m.subject_id AND es.class_id = e.class_id
       JOIN subjects sub ON sub.id = m.subject_id
       WHERE (m.is_absent OR m.marks IS NOT NULL)`,
      [schoolId, year.id],
    );
    const scores = [...scoreStudents(rows).values()];
    if (!scores.length) return { below_average: [], top_performers: [] };
    const schoolAverage = average(scores.map((score) => score.percent));
    const studentIds = scores.map((score) => score.student_id);
    const students: {
      id: number;
      first_name: string;
      last_name: string | null;
      class_name: string;
      section_name: string;
    }[] = await this.dataSource.query(
      `SELECT s.id, s.first_name, s.last_name, c.name AS class_name, sec.name AS section_name
         FROM students s
         JOIN student_enrollments e ON e.student_id = s.id AND e.academic_year_id = $2
         JOIN sections sec ON sec.id = e.section_id
         JOIN classes c ON c.id = sec.class_id
         WHERE s.id = ANY($1)`,
      [studentIds, year.id],
    );
    const byId = new Map(students.map((row) => [Number(row.id), row]));
    const toFigure = (studentId: number, percent: number) => {
      const student = byId.get(studentId);
      return student
        ? {
            student_id: studentId,
            full_name: [student.first_name, student.last_name].filter(Boolean).join(' '),
            class_section: `${student.class_name} - ${student.section_name}`,
            percent: round1(percent),
          }
        : null;
    };
    const ranked = rankStudentIds(scores, schoolAverage);
    const toFigures = (list: { student_id: number; percent: number }[]) =>
      list
        .map((score) => toFigure(score.student_id, score.percent))
        .filter((figure): figure is NonNullable<typeof figure> => figure !== null);
    return { below_average: toFigures(ranked.below_average), top_performers: toFigures(ranked.top_performers) };
  }
}
