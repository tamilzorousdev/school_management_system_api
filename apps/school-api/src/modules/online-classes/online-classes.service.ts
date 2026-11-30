import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AppException, AuthUser, offset, paginate, Paginated } from '@app/common';
import { appConfig, AppConfig } from '../../config/configuration';
import { TEMPLATES } from '../notifications/notification-templates.catalog';
import { NotificationsService } from '../notifications/notifications.service';
import { AssignmentsService } from '../staff/assignments.service';
import { yearClause } from '../../shared/year-context';
import {
  AddLinkDto,
  CancelOnlineClassDto,
  CreateOnlineClassDto,
  OnlineClassDetailDto,
  OnlineClassListItemDto,
  OnlineClassRecipientDto,
  ParentOnlineClassDto,
  TeacherOnlineClassQueryDto,
} from './dto/online-classes.dto';
import { OnlineClassRecipient } from './entities/online-class-recipient.entity';
import { OnlineClassSession } from './entities/online-class-session.entity';
import { isValidMeetLink, reminderDue, scopeErrors, targetLabel } from './online-classes.logic';

interface Audience {
  section_id: number | null;
  student_ids: number[];
}

@Injectable()
export class OnlineClassesService {
  private readonly logger = new Logger('OnlineClasses');

  constructor(
    @InjectRepository(OnlineClassSession) private readonly sessions: Repository<OnlineClassSession>,
    @InjectRepository(OnlineClassRecipient) private readonly recipients: Repository<OnlineClassRecipient>,
    private readonly assignments: AssignmentsService,
    private readonly notifications: NotificationsService,
    private readonly dataSource: DataSource,
    @Inject(appConfig.KEY) private readonly app: AppConfig,
  ) {}

  async create(actor: AuthUser, dto: CreateOnlineClassDto): Promise<OnlineClassDetailDto> {
    const schoolId = this.teacherSchool(actor);
    const errors = scopeErrors(dto);
    const scheduledAt = new Date(dto.scheduled_at);
    if (Number.isNaN(scheduledAt.getTime())) {
      errors.push({ field: 'scheduled_at', message: 'scheduled_at must be a date and time' });
    } else if (scheduledAt.getTime() <= Date.now()) {
      errors.push({ field: 'scheduled_at', message: 'The class time has already passed' });
    }
    if (dto.meet_link && !isValidMeetLink(dto.meet_link)) {
      errors.push({ field: 'meet_link', message: 'The join link must be a Google Meet link' });
    }
    if (errors.length) throw AppException.validation(errors);
    const audience = await this.audience(schoolId, actor.id, dto);
    if (!audience.student_ids.length) {
      throw AppException.conflict('There are no students in this section yet', 'NO_STUDENTS');
    }
    const linkReady = Boolean(dto.meet_link);
    const saved = await this.dataSource.transaction(async (manager) => {
      const entry = await manager.save(
        manager.create(OnlineClassSession, {
          school_id: schoolId,
          title: dto.title,
          scope: dto.scope,
          section_id: audience.section_id,
          scheduled_at: scheduledAt,
          meet_link: linkReady ? dto.meet_link!.trim() : null,
          link_status: linkReady ? 'ready' : 'pending',
          status: 'scheduled',
          created_by: actor.id,
        }),
      );
      await manager.insert(
        OnlineClassRecipient,
        audience.student_ids.map((studentId) => ({ school_id: schoolId, entry_id: entry.id, student_id: studentId })),
      );
      return entry;
    });
    await this.notify(saved, linkReady ? TEMPLATES.ONLINE_CLASS_SCHEDULED : TEMPLATES.ONLINE_CLASS_SCHEDULED_PENDING);
    return this.detailOf(saved);
  }

  async listForTeacher(actor: AuthUser, query: TeacherOnlineClassQueryDto): Promise<Paginated<OnlineClassListItemDto>> {
    const qb = this.sessions
      .createQueryBuilder('o')
      .where('o.school_id = :schoolId AND o.created_by = :userId', {
        schoolId: this.teacherSchool(actor),
        userId: actor.id,
      })
      .orderBy('o.scheduled_at', 'DESC')
      .addOrderBy('o.id', 'DESC');
    if (query.status) qb.andWhere('o.status = :status', { status: query.status });
    qb.skip(offset(query.page, query.limit)).take(query.limit);
    const page = paginate(await qb.getManyAndCount(), query.page, query.limit);
    return { ...page, items: await this.present(page.items) };
  }

  async getForTeacher(actor: AuthUser, id: number): Promise<OnlineClassDetailDto> {
    return this.detailOf(await this.ownEntry(actor, id));
  }

  async addLink(actor: AuthUser, id: number, dto: AddLinkDto): Promise<OnlineClassDetailDto> {
    const entry = await this.ownEntry(actor, id);
    if (entry.status !== 'scheduled') {
      throw AppException.conflict(
        `Only a scheduled class can get a join link. This one is ${entry.status}.`,
        'ONLINE_CLASS_WRONG_STATUS',
      );
    }
    if (!isValidMeetLink(dto.meet_link)) {
      throw AppException.validation([{ field: 'meet_link', message: 'The join link must be a Google Meet link' }]);
    }
    entry.meet_link = dto.meet_link.trim();
    entry.link_status = 'ready';
    const saved = await this.sessions.save(entry);
    await this.notify(saved, TEMPLATES.ONLINE_CLASS_LINK_READY);
    return this.detailOf(saved);
  }

  async cancel(actor: AuthUser, id: number, dto: CancelOnlineClassDto): Promise<OnlineClassDetailDto> {
    const entry = await this.ownEntry(actor, id);
    if (entry.status === 'cancelled') {
      throw AppException.conflict('This online class is already cancelled', 'ALREADY_CANCELLED');
    }
    if (entry.status !== 'scheduled') {
      throw AppException.conflict(
        `Only a scheduled class can be cancelled. This one is ${entry.status}.`,
        'ONLINE_CLASS_WRONG_STATUS',
      );
    }
    entry.status = 'cancelled';
    entry.cancel_reason = dto.reason ?? null;
    const saved = await this.sessions.save(entry);
    await this.notify(saved, TEMPLATES.ONLINE_CLASS_CANCELLED, {
      reason: dto.reason ? ` ${dto.reason}` : '',
    });
    return this.detailOf(saved);
  }

  async listForParent(schoolId: number, studentId: number): Promise<ParentOnlineClassDto[]> {
    const rows = await this.sessions
      .createQueryBuilder('o')
      .innerJoin('online_class_recipients', 'r', 'r.entry_id = o.id AND r.student_id = :studentId', { studentId })
      .where('o.school_id = :schoolId', { schoolId })
      .orderBy('o.scheduled_at', 'DESC')
      .getMany();
    const presented = await this.present(rows);
    return presented.map((row) => ({
      id: row.id,
      title: row.title,
      teacher: row.teacher,
      scheduled_at: row.scheduled_at,
      link_status: row.link_status,
      meet_link: row.meet_link,
      status: row.status,
      cancel_reason: row.cancel_reason,
    }));
  }

  @Cron(CronExpression.EVERY_10_MINUTES, { name: 'online-class-reminders' })
  async sendReminders(now = new Date()): Promise<number> {
    const upcoming = await this.sessions
      .createQueryBuilder('o')
      .where(`o.status = 'scheduled' AND o.scheduled_at BETWEEN :now AND (:now::timestamptz + interval '26 hours')`, {
        now,
      })
      .getMany();
    let sent = 0;
    for (const entry of upcoming) {
      if (
        reminderDue('day_before', entry.scheduled_at, now, Boolean(entry.reminder_day_sent_at)) &&
        (await this.claim(entry.id, 'reminder_day_sent_at'))
      ) {
        await this.notify(entry, TEMPLATES.ONLINE_CLASS_REMINDER_TOMORROW);
        sent += 1;
      }
      if (
        reminderDue('soon', entry.scheduled_at, now, Boolean(entry.reminder_soon_sent_at)) &&
        (await this.claim(entry.id, 'reminder_soon_sent_at'))
      ) {
        await this.notify(entry, TEMPLATES.ONLINE_CLASS_REMINDER_SOON);
        sent += 1;
      }
    }
    return sent;
  }

  private async claim(id: number, column: 'reminder_day_sent_at' | 'reminder_soon_sent_at'): Promise<boolean> {
    const claimed: { id: number }[] = await this.dataSource.query(
      `UPDATE online_class_sessions SET ${column} = now() WHERE id = $1 AND ${column} IS NULL AND status = 'scheduled' RETURNING id`,
      [id],
    );
    const rows = Array.isArray(claimed[0]) ? (claimed[0] as { id: number }[]) : claimed;
    return rows.length > 0;
  }

  private async audience(schoolId: number, userId: number, dto: CreateOnlineClassDto): Promise<Audience> {
    if (dto.scope === 'section') {
      await this.assignments.assertTeachesSection(schoolId, userId, dto.section_id!);
      const [section] = await this.dataSource.query(
        `SELECT id FROM sections WHERE id = $1 AND school_id = $2 AND deleted_at IS NULL`,
        [dto.section_id, schoolId],
      );
      if (!section) throw AppException.notFound('Section not found', 'SECTION_NOT_FOUND');
      return { section_id: dto.section_id!, student_ids: await this.studentsIn([dto.section_id!]) };
    }
    const mine = new Set((await this.assignments.teacherClasses(schoolId, userId)).map((row) => row.section_id));
    const rows: { student_id: number; section_id: number | null }[] = await this.dataSource.query(
      `SELECT s.id AS student_id, e.section_id FROM students s
       LEFT JOIN student_enrollments e ON e.student_id = s.id AND e.academic_year_id IN (
         SELECT ay.id FROM academic_years ay WHERE ay.school_id = s.school_id AND ay.deleted_at IS NULL AND ${yearClause('ay')}
       )
       WHERE s.id = ANY($1) AND s.school_id = $2 AND s.deleted_at IS NULL AND s.status = 'active'`,
      [dto.student_ids, schoolId],
    );
    if (rows.length !== dto.student_ids!.length) {
      throw AppException.validation([{ field: 'student_ids', message: 'A student was not found in this school' }]);
    }
    if (rows.some((row) => !row.section_id || !mine.has(Number(row.section_id)))) {
      throw AppException.forbidden('One of these students is not in a section you teach', 'NOT_YOUR_SECTION');
    }
    return { section_id: null, student_ids: rows.map((row) => Number(row.student_id)) };
  }

  private async studentsIn(sectionIds: number[]): Promise<number[]> {
    const rows: { student_id: number }[] = await this.dataSource.query(
      `SELECT e.student_id FROM student_enrollments e
       JOIN students s ON s.id = e.student_id AND s.deleted_at IS NULL AND s.status = 'active'
       WHERE e.section_id = ANY($1)`,
      [sectionIds],
    );
    return rows.map((row) => Number(row.student_id));
  }

  private teacherSchool(actor: AuthUser): number {
    if (!actor.school_id) throw AppException.forbidden('Your account is not linked to a school', 'NO_SCHOOL');
    return actor.school_id;
  }

  private async ownEntry(actor: AuthUser, id: number): Promise<OnlineClassSession> {
    const entry = await this.sessions.findOneBy({
      id,
      school_id: this.teacherSchool(actor),
      created_by: actor.id,
    });
    if (!entry) throw AppException.notFound('Online class not found', 'ONLINE_CLASS_NOT_FOUND');
    return entry;
  }

  private async notify(entry: OnlineClassSession, template: string, extra: Record<string, string> = {}): Promise<void> {
    const rows: { user_ids: number[] }[] = await this.dataSource.query(
      `SELECT array_remove(array_agg(DISTINCT g.user_id), NULL) AS user_ids
       FROM online_class_recipients r
       JOIN students s ON s.id = r.student_id
       JOIN student_guardians sg ON sg.student_id = s.id AND sg.receives_alerts = true
       JOIN guardians g ON g.id = sg.guardian_id AND g.deleted_at IS NULL
       WHERE r.entry_id = $1`,
      [entry.id],
    );
    const userIds = (rows[0]?.user_ids ?? []).map(Number);
    if (!userIds.length) return;
    const [teacher]: { name: string }[] = await this.dataSource.query(`SELECT name FROM users WHERE id = $1`, [
      entry.created_by,
    ]);
    await this.notifications
      .dispatch({
        template,
        audience: { user_ids: userIds },
        data: {
          title: entry.title,
          teacher: teacher?.name ?? 'The teacher',
          time: entry.scheduled_at.toLocaleString('en-IN', {
            timeZone: this.app.timeZone,
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }),
          class_id: String(entry.id),
          screen: 'online_class',
          ...extra,
        },
      })
      .catch((error: Error) => this.logger.warn(`OnlineClass ${entry.id} ${template} failed: ${error.message}`));
  }

  private async detailOf(entry: OnlineClassSession): Promise<OnlineClassDetailDto> {
    const [presented] = await this.present([entry]);
    const rows: { student_id: number; name: string; class_name: string | null; section_name: string | null }[] =
      await this.dataSource.query(
        `SELECT r.student_id, concat_ws(' ', s.first_name, s.last_name) AS name, c.name AS class_name, sec.name AS section_name
         FROM online_class_recipients r
         JOIN students s ON s.id = r.student_id
         LEFT JOIN student_enrollments e ON e.student_id = s.id AND e.academic_year_id IN (
           SELECT ay.id FROM academic_years ay WHERE ay.school_id = s.school_id AND ay.deleted_at IS NULL AND ${yearClause('ay')}
         )
         LEFT JOIN classes c ON c.id = e.class_id
         LEFT JOIN sections sec ON sec.id = e.section_id
         WHERE r.entry_id = $1
         ORDER BY sec.name, s.first_name`,
        [entry.id],
      );
    const recipients: OnlineClassRecipientDto[] = rows.map((row) => ({
      student: { id: Number(row.student_id), name: row.name },
      class_section: row.class_name ? [row.class_name, row.section_name].filter(Boolean).join(' - ') : null,
    }));
    return { ...presented, recipients };
  }

  private async present(rows: OnlineClassSession[]): Promise<OnlineClassListItemDto[]> {
    if (!rows.length) return [];
    const lookup = async (sql: string, values: (number | null)[]) => {
      const wanted = [...new Set(values.filter((value): value is number => Boolean(value)))];
      if (!wanted.length) return new Map<number, string>();
      const result: { id: number; name: string }[] = await this.dataSource.query(sql, [wanted]);
      return new Map(result.map((row) => [Number(row.id), row.name]));
    };
    const [users, sections, studentCounts] = await Promise.all([
      lookup(
        `SELECT id, name FROM users WHERE id = ANY($1)`,
        rows.map((row) => row.created_by),
      ),
      lookup(
        `SELECT id, name FROM sections WHERE id = ANY($1)`,
        rows.map((row) => row.section_id),
      ),
      this.dataSource.query(
        `SELECT entry_id, COUNT(*) AS total FROM online_class_recipients WHERE entry_id = ANY($1) GROUP BY entry_id`,
        [rows.map((row) => row.id)],
      ) as Promise<{ entry_id: number; total: string }[]>,
    ]);
    const countMap = new Map(studentCounts.map((row) => [Number(row.entry_id), Number(row.total)]));
    const ref = (map: Map<number, string>, id: number | null) => (id ? { id, name: map.get(id) ?? '' } : null);
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      scope: row.scope,
      target_label: targetLabel(row.scope, {
        section_name: row.section_id ? sections.get(row.section_id) : null,
        students: countMap.get(row.id) ?? 0,
      }),
      section: ref(sections, row.section_id),
      scheduled_at: row.scheduled_at,
      link_status: row.link_status,
      meet_link: row.meet_link,
      status: row.status,
      cancel_reason: row.cancel_reason,
      teacher: { id: row.created_by ?? 0, name: (row.created_by && users.get(row.created_by)) || '' },
      recipient_count: countMap.get(row.id) ?? 0,
      created_at: row.created_at,
    }));
  }
}
