import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { AppException, AuthUser, listQuery, Paginated } from '@app/common';
import { appConfig, AppConfig } from '../../config/configuration';
import { todayIn } from '../../shared/dates';
import { ROLES } from '../access/access.catalog';
import { NotificationsService } from '../notifications/notifications.service';
import { School } from '../schools/entities/school.entity';
import { Staff } from '../staff/entities/staff.entity';
import { User } from '../users/entities/user.entity';
import {
  MissedPunchDto,
  MissedPunchInputDto,
  MissedPunchInsightsDto,
  MissedPunchQueryDto,
} from './dto/missed-punch.dto';
import { StaffAttendance } from './entities/staff-attendance.entity';
import { StaffMissedPunch } from './entities/staff-missed-punch.entity';
import { approvedStatus, missedPunchProblems, timesText, zonedInstant } from './missed-punch.logic';
import { isLate, StaffAttendanceService } from './staff-attendance.service';

function displayDate(date: string): string {
  return date.split('-').reverse().join('-');
}

@Injectable()
export class MissedPunchService {
  private readonly logger = new Logger(MissedPunchService.name);

  constructor(
    @InjectRepository(StaffMissedPunch) private readonly requests: Repository<StaffMissedPunch>,
    @InjectRepository(StaffAttendance) private readonly attendance: Repository<StaffAttendance>,
    private readonly staffAttendance: StaffAttendanceService,
    private readonly notifications: NotificationsService,
    private readonly dataSource: DataSource,
    @Inject(appConfig.KEY) private readonly app: AppConfig,
  ) {}

  async request(actor: AuthUser, dto: MissedPunchInputDto): Promise<MissedPunchDto> {
    const staff = await this.staffOf(actor);
    const problems = missedPunchProblems(dto, new Date(), todayIn(this.app.timeZone), this.app.timeZone);
    if (problems.length) throw AppException.validation(problems);
    const open = await this.requests.findOneBy({ user_id: actor.id, date: dto.date, status: 'pending' });
    if (open) {
      throw AppException.conflict('You already have a request waiting for this day', 'MISSED_PUNCH_PENDING');
    }
    const saved = await this.requests.save(
      this.requests.create({
        school_id: staff.school_id,
        user_id: actor.id,
        date: dto.date,
        check_in_time: dto.check_in_time ?? null,
        check_out_time: dto.check_out_time ?? null,
        reason: dto.reason,
        status: 'pending',
      }),
    );
    const [user] = await this.dataSource.query(`SELECT name FROM users WHERE id = $1`, [actor.id]);
    await this.notify(
      'STAFF_MISSED_PUNCH_REQUESTED',
      { roles: [ROLES.ADMIN, ROLES.PRINCIPAL], school_id: staff.school_id },
      {
        subject: user?.name ?? 'A staff member',
        date: displayDate(saved.date),
        times: timesText(saved.check_in_time, saved.check_out_time),
        request_id: String(saved.id),
      },
    );
    return (await this.present([saved]))[0];
  }

  async mine(actor: AuthUser): Promise<MissedPunchDto[]> {
    const rows = await this.requests.find({
      where: { user_id: actor.id },
      order: { created_at: 'DESC', id: 'DESC' },
      take: 50,
    });
    return this.present(rows);
  }

  async cancel(actor: AuthUser, id: number): Promise<MissedPunchDto> {
    const row = await this.requests.findOneBy({ id, user_id: actor.id });
    if (!row) throw AppException.notFound('Request not found', 'MISSED_PUNCH_NOT_FOUND');
    this.assertPending(row);
    row.status = 'cancelled';
    return (await this.present([await this.requests.save(row)]))[0];
  }

  async list(schoolId: number, query: MissedPunchQueryDto): Promise<Paginated<MissedPunchDto>> {
    const qb = this.requests
      .createQueryBuilder('mp')
      .innerJoin(User, 'u', 'u.id = mp.user_id')
      .where('mp.school_id = :schoolId', { schoolId });
    if (query.status) qb.andWhere('mp.status = :status', { status: query.status });
    const page = await listQuery(qb, query, {
      searchable: ['u.name', 'u.mobile'],
      sortable: { created_at: 'mp.created_at', date: 'mp.date' },
      defaultSort: 'created_at',
    });
    return { ...page, items: await this.present(page.items as StaffMissedPunch[]) };
  }

  async insights(schoolId: number): Promise<MissedPunchInsightsDto> {
    const [row] = await this.dataSource.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
         COUNT(*) FILTER (WHERE status = 'approved' AND decided_at > now() - interval '30 days')::int AS approved_recent,
         COUNT(*) FILTER (WHERE status = 'rejected' AND decided_at > now() - interval '30 days')::int AS rejected_recent
       FROM staff_missed_punches WHERE school_id = $1 AND deleted_at IS NULL`,
      [schoolId],
    );
    return {
      pending: Number(row?.pending ?? 0),
      approved_recent: Number(row?.approved_recent ?? 0),
      rejected_recent: Number(row?.rejected_recent ?? 0),
    };
  }

  async approve(schoolId: number, id: number, note: string | null, actor: AuthUser): Promise<MissedPunchDto> {
    const row = await this.find(schoolId, id);
    this.assertPending(row);
    if (row.user_id === actor.id) {
      throw AppException.forbidden('You cannot approve your own request', 'OWN_REQUEST');
    }
    const school = await this.dataSource.getRepository(School).findOneByOrFail({ id: schoolId });
    const existing = await this.attendance.findOneBy({ user_id: row.user_id, date: row.date });
    const checkIn = row.check_in_time ? zonedInstant(row.date, row.check_in_time, this.app.timeZone) : null;
    const checkOut = row.check_out_time ? zonedInstant(row.date, row.check_out_time, this.app.timeZone) : null;
    const late = checkIn ? isLate(checkIn, school.staff_reporting_time, this.app.timeZone) : null;
    await this.staffAttendance.manualMark(
      schoolId,
      row.user_id,
      {
        date: row.date,
        status: approvedStatus(existing?.status ?? null, late),
        ...(checkIn ? { check_in_at: checkIn.toISOString() } : {}),
        ...(checkOut ? { check_out_at: checkOut.toISOString() } : {}),
        remarks: `Missed punch: ${row.reason}`.slice(0, 255),
      },
      actor,
    );
    const saved = await this.decide(row, 'approved', note, actor);
    await this.notify(
      'STAFF_MISSED_PUNCH_APPROVED',
      { user_ids: [row.user_id], school_id: schoolId },
      { date: displayDate(row.date), times: timesText(row.check_in_time, row.check_out_time) },
    );
    return saved;
  }

  async reject(schoolId: number, id: number, note: string, actor: AuthUser): Promise<MissedPunchDto> {
    const row = await this.find(schoolId, id);
    this.assertPending(row);
    const reason = note?.trim();
    if (!reason || reason.length < 3) {
      throw AppException.validation([{ field: 'note', message: 'Give a reason of 3 to 255 characters' }]);
    }
    const saved = await this.decide(row, 'rejected', reason, actor);
    await this.notify(
      'STAFF_MISSED_PUNCH_REJECTED',
      { user_ids: [row.user_id], school_id: schoolId },
      { date: displayDate(row.date), note: reason },
    );
    return saved;
  }

  private async decide(
    row: StaffMissedPunch,
    status: 'approved' | 'rejected',
    note: string | null,
    actor: AuthUser,
  ): Promise<MissedPunchDto> {
    Object.assign(row, { status, decided_by: actor.id, decided_at: new Date(), decision_note: note || null });
    return (await this.present([await this.requests.save(row)]))[0];
  }

  private assertPending(row: StaffMissedPunch): void {
    if (row.status !== 'pending') {
      throw AppException.conflict(`This request is already ${row.status}`, 'MISSED_PUNCH_NOT_PENDING');
    }
  }

  private async find(schoolId: number, id: number): Promise<StaffMissedPunch> {
    const row = await this.requests.findOneBy({ id, school_id: schoolId });
    if (!row) throw AppException.notFound('Request not found', 'MISSED_PUNCH_NOT_FOUND');
    return row;
  }

  private async staffOf(actor: AuthUser): Promise<Staff> {
    if (!actor.school_id) throw AppException.forbidden('Your account is not linked to a school', 'NO_SCHOOL');
    const staff = await this.dataSource
      .getRepository(Staff)
      .findOneBy({ user_id: actor.id, school_id: actor.school_id });
    if (!staff) throw AppException.notFound('Your staff record is not set up yet', 'NOT_STAFF');
    return staff;
  }

  private async notify(
    template: string,
    audience: { roles?: string[]; user_ids?: number[]; school_id: number },
    data: Record<string, string>,
  ): Promise<void> {
    await this.notifications.dispatch({ template, audience, data }).catch((error: Error) => {
      this.logger.warn(`${template} not sent: ${error.message}`);
    });
  }

  private async present(rows: StaffMissedPunch[]): Promise<MissedPunchDto[]> {
    if (!rows.length) return [];
    const ids = [...new Set(rows.flatMap((row) => [row.user_id, row.decided_by]).filter((id): id is number => !!id))];
    const [people, staff] = await Promise.all([
      this.dataSource
        .getRepository(User)
        .find({ where: { id: In(ids) }, withDeleted: true, select: { id: true, name: true } }),
      this.dataSource.getRepository(Staff).find({
        where: { user_id: In(rows.map((row) => row.user_id)) },
        select: { id: true, user_id: true, department: true },
      }),
    ]);
    const names = new Map(people.map((person) => [person.id, person.name]));
    const departments = new Map(staff.map((item) => [item.user_id, item.department ?? null]));
    return rows.map((row) => ({
      id: row.id,
      staff: { id: row.user_id, name: names.get(row.user_id) ?? '' },
      department: departments.get(row.user_id) ?? null,
      date: row.date,
      check_in_time: row.check_in_time,
      check_out_time: row.check_out_time,
      reason: row.reason,
      status: row.status,
      decided_by: row.decided_by ? { id: row.decided_by, name: names.get(row.decided_by) ?? '' } : null,
      decided_at: row.decided_at,
      decision_note: row.decision_note,
      created_at: row.created_at,
    }));
  }
}
