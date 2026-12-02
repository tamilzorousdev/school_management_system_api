import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AppException, AuthUser, listQuery, Paginated } from '@app/common';
import { ROLES } from '../access/access.catalog';
import { MobileAccessService } from '../mobile/mobile-access.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RoutesService } from '../transport/routes.service';
import {
  ChangePlaceDto,
  ChangeRouteOptionDto,
  TransportChangeInsightsDto,
  TransportChangeRequestDto,
  TransportChangeRequestInputDto,
  TransportChangeRequestQueryDto,
} from './dto/transport-change-request.dto';
import { TransportChangeRequest } from './entities/transport-change-request.entity';

interface Current {
  route_id: number;
  stop_id: number;
}

@Injectable()
export class TransportChangeRequestsService {
  private readonly logger = new Logger(TransportChangeRequestsService.name);

  constructor(
    @InjectRepository(TransportChangeRequest) private readonly requests: Repository<TransportChangeRequest>,
    private readonly routes: RoutesService,
    private readonly access: MobileAccessService,
    private readonly notifications: NotificationsService,
    private readonly dataSource: DataSource,
  ) {}

  async options(user: AuthUser, studentId: number): Promise<ChangeRouteOptionDto[]> {
    const schoolId = await this.access.childSchool(user.id, studentId);
    const routes: { id: number; name: string; monthly_fee: string }[] = await this.dataSource.query(
      `SELECT id, name, monthly_fee FROM transport_routes
       WHERE school_id = $1 AND is_active = true AND vehicle_id IS NOT NULL AND deleted_at IS NULL ORDER BY name`,
      [schoolId],
    );
    if (!routes.length) return [];
    const stops: {
      id: number;
      route_id: number;
      name: string;
      pickup_time: string | null;
      drop_time: string | null;
    }[] = await this.dataSource.query(
      `SELECT id, route_id, name, pickup_time, drop_time FROM route_stops
       WHERE school_id = $1 AND route_id = ANY($2) AND deleted_at IS NULL ORDER BY sequence`,
      [schoolId, routes.map((route) => route.id)],
    );
    return routes.map((route) => ({
      id: Number(route.id),
      name: route.name,
      monthly_fee: Number(route.monthly_fee),
      stops: stops
        .filter((stop) => Number(stop.route_id) === Number(route.id))
        .map((stop) => ({
          id: Number(stop.id),
          name: stop.name,
          pickup_time: stop.pickup_time,
          drop_time: stop.drop_time,
        })),
    }));
  }

  async mine(user: AuthUser, studentId: number): Promise<TransportChangeRequestDto[]> {
    const schoolId = await this.access.childSchool(user.id, studentId);
    const rows = await this.requests.find({
      where: { school_id: schoolId, student_id: studentId },
      order: { created_at: 'DESC', id: 'DESC' },
      take: 20,
    });
    return this.present(rows);
  }

  async submit(
    user: AuthUser,
    studentId: number,
    dto: TransportChangeRequestInputDto,
  ): Promise<TransportChangeRequestDto> {
    const schoolId = await this.access.childSchool(user.id, studentId);
    const current = await this.currentPlace(schoolId, studentId);
    await this.assertRequestable(schoolId, dto, current);
    const open = await this.requests.findOneBy({ student_id: studentId, status: 'pending' });
    if (open) {
      throw AppException.conflict(
        'A request for this child is already waiting for the school',
        'CHANGE_REQUEST_PENDING',
      );
    }
    const wantsRoute = dto.request_type !== 'stop';
    const saved = await this.requests.save(
      this.requests.create({
        school_id: schoolId,
        student_id: studentId,
        request_type: dto.request_type,
        route_id: wantsRoute ? dto.route_id! : null,
        stop_id: wantsRoute ? dto.stop_id! : null,
        drop_stop_id: wantsRoute ? (dto.drop_stop_id ?? null) : null,
        mode: wantsRoute ? (dto.mode ?? null) : null,
        from_route_id: current?.route_id ?? null,
        from_stop_id: current?.stop_id ?? null,
        reason: dto.reason,
        status: 'pending',
      }),
    );
    const [student] = await this.dataSource.query(
      `SELECT concat_ws(' ', first_name, last_name) AS name FROM students WHERE id = $1`,
      [studentId],
    );
    await this.notify(
      'TRANSPORT_CHANGE_REQUESTED',
      { roles: [ROLES.ADMIN, ROLES.TRANSPORT_INCHARGE], school_id: schoolId },
      { student: student?.name ?? 'A student', request_id: String(saved.id), student_id: String(studentId) },
    );
    return (await this.present([saved]))[0];
  }

  async cancel(user: AuthUser, studentId: number, id: number): Promise<TransportChangeRequestDto> {
    const schoolId = await this.access.childSchool(user.id, studentId);
    const row = await this.requests.findOneBy({ id, school_id: schoolId, student_id: studentId });
    if (!row) throw AppException.notFound('Request not found', 'CHANGE_REQUEST_NOT_FOUND');
    this.assertPending(row);
    await this.requests.update(row.id, { status: 'cancelled', decided_at: new Date() });
    return (await this.present([await this.requests.findOneByOrFail({ id })]))[0];
  }

  async list(schoolId: number, query: TransportChangeRequestQueryDto): Promise<Paginated<TransportChangeRequestDto>> {
    const qb = this.requests
      .createQueryBuilder('r')
      .innerJoin('students', 's', 's.id = r.student_id')
      .where('r.school_id = :schoolId', { schoolId });
    if (query.status) qb.andWhere('r.status = :status', { status: query.status });
    const page = await listQuery(qb, query, {
      searchable: ['s.first_name', 's.last_name', 's.admission_no'],
      sortable: { created_at: 'r.created_at', status: 'r.status' },
      defaultSort: 'created_at',
    });
    return { ...page, items: await this.present(page.items as TransportChangeRequest[]) };
  }

  async insights(schoolId: number): Promise<TransportChangeInsightsDto> {
    const [row] = await this.dataSource.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
         COUNT(*) FILTER (WHERE status = 'approved' AND decided_at > now() - interval '30 days')::int AS approved_recent,
         COUNT(*) FILTER (WHERE status = 'rejected' AND decided_at > now() - interval '30 days')::int AS rejected_recent
       FROM transport_change_requests WHERE school_id = $1 AND deleted_at IS NULL`,
      [schoolId],
    );
    return {
      pending: Number(row?.pending ?? 0),
      approved_recent: Number(row?.approved_recent ?? 0),
      rejected_recent: Number(row?.rejected_recent ?? 0),
    };
  }

  async approve(
    schoolId: number,
    id: number,
    note: string | null,
    actor: AuthUser,
  ): Promise<TransportChangeRequestDto> {
    const row = await this.find(schoolId, id);
    this.assertPending(row);
    if (row.request_type === 'stop') {
      await this.routes.unassignStudent(schoolId, row.student_id);
    } else {
      await this.routes.assignStudent(schoolId, row.student_id, {
        route_id: row.route_id!,
        stop_id: row.stop_id!,
        mode: row.mode ?? undefined,
        drop_stop_id: row.drop_stop_id,
      });
    }
    await this.decide(row, 'approved', actor, note);
    await this.tellParents(row, 'approved', note ?? '');
    return (await this.present([await this.find(schoolId, id)]))[0];
  }

  async reject(schoolId: number, id: number, note: string, actor: AuthUser): Promise<TransportChangeRequestDto> {
    const row = await this.find(schoolId, id);
    this.assertPending(row);
    await this.decide(row, 'rejected', actor, note);
    await this.tellParents(row, 'rejected', note);
    return (await this.present([await this.find(schoolId, id)]))[0];
  }

  private async decide(
    row: TransportChangeRequest,
    status: 'approved' | 'rejected',
    actor: AuthUser,
    note: string | null,
  ) {
    await this.requests.update(row.id, {
      status,
      decided_by: actor.id,
      decided_at: new Date(),
      decision_note: note,
    });
  }

  private async find(schoolId: number, id: number): Promise<TransportChangeRequest> {
    const row = await this.requests.findOneBy({ id, school_id: schoolId });
    if (!row) throw AppException.notFound('Request not found', 'CHANGE_REQUEST_NOT_FOUND');
    return row;
  }

  private assertPending(row: TransportChangeRequest): void {
    if (row.status !== 'pending') {
      throw AppException.conflict(`This request is already ${row.status}`, 'CHANGE_REQUEST_CLOSED');
    }
  }

  private async currentPlace(schoolId: number, studentId: number): Promise<Current | null> {
    const [row] = await this.dataSource.query(
      `SELECT route_id, stop_id FROM student_transport
       WHERE school_id = $1 AND student_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [schoolId, studentId],
    );
    return row ? { route_id: Number(row.route_id), stop_id: Number(row.stop_id) } : null;
  }

  private async assertRequestable(
    schoolId: number,
    dto: TransportChangeRequestInputDto,
    current: Current | null,
  ): Promise<void> {
    if (dto.request_type === 'join' && current) {
      throw AppException.conflict('This child already uses the school bus', 'ALREADY_ON_BUS');
    }
    if (dto.request_type !== 'join' && !current) {
      throw AppException.conflict('This child does not use the school bus', 'NO_BUS_ASSIGNED');
    }
    if (dto.request_type === 'stop') return;
    const problems = [
      ...(dto.route_id ? [] : [{ field: 'route_id', message: 'Choose a route' }]),
      ...(dto.stop_id ? [] : [{ field: 'stop_id', message: 'Choose a pickup stop' }]),
    ];
    if (problems.length) throw AppException.validation(problems);
    const stops: { id: number }[] = await this.dataSource.query(
      `SELECT s.id FROM route_stops s JOIN transport_routes r ON r.id = s.route_id
       WHERE s.route_id = $1 AND s.school_id = $2 AND r.is_active = true AND s.id = ANY($3)
         AND s.deleted_at IS NULL AND r.deleted_at IS NULL`,
      [dto.route_id, schoolId, [dto.stop_id, ...(dto.drop_stop_id ? [dto.drop_stop_id] : [])]],
    );
    const found = new Set(stops.map((stop) => Number(stop.id)));
    if (!found.has(dto.stop_id!)) {
      throw AppException.validation([{ field: 'stop_id', message: 'Choose a stop on an active route' }]);
    }
    if (dto.drop_stop_id && !found.has(dto.drop_stop_id)) {
      throw AppException.validation([{ field: 'drop_stop_id', message: 'Choose a drop stop on the same route' }]);
    }
    if (dto.request_type === 'change' && current!.route_id === dto.route_id && current!.stop_id === dto.stop_id) {
      throw AppException.validation([{ field: 'stop_id', message: 'This is already the pickup stop of your child' }]);
    }
  }

  private async tellParents(row: TransportChangeRequest, outcome: string, note: string): Promise<void> {
    const parents: { user_id: number }[] = await this.dataSource.query(
      `SELECT DISTINCT g.user_id FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
       WHERE sg.student_id = $1 AND g.user_id IS NOT NULL AND g.deleted_at IS NULL`,
      [row.student_id],
    );
    if (!parents.length) return;
    const [student] = await this.dataSource.query(
      `SELECT concat_ws(' ', first_name, last_name) AS name FROM students WHERE id = $1`,
      [row.student_id],
    );
    await this.notify(
      'TRANSPORT_CHANGE_DECIDED',
      { user_ids: parents.map((parent) => Number(parent.user_id)), school_id: row.school_id },
      {
        student: student?.name ?? 'Your child',
        outcome,
        note: note || '-',
        request_id: String(row.id),
        student_id: String(row.student_id),
      },
    );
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

  private async present(rows: TransportChangeRequest[]): Promise<TransportChangeRequestDto[]> {
    if (!rows.length) return [];
    const routeIds = [
      ...new Set(rows.flatMap((row) => [row.route_id, row.from_route_id]).filter((id): id is number => !!id)),
    ];
    const stopIds = [
      ...new Set(
        rows.flatMap((row) => [row.stop_id, row.from_stop_id, row.drop_stop_id]).filter((id): id is number => !!id),
      ),
    ];
    const userIds = [
      ...new Set(rows.flatMap((row) => [row.created_by, row.decided_by]).filter((id): id is number => !!id)),
    ];
    const [routes, stops, students, users] = await Promise.all([
      routeIds.length
        ? this.dataSource.query(`SELECT id, name FROM transport_routes WHERE id = ANY($1)`, [routeIds])
        : [],
      stopIds.length ? this.dataSource.query(`SELECT id, name FROM route_stops WHERE id = ANY($1)`, [stopIds]) : [],
      this.dataSource.query(
        `SELECT s.id, concat_ws(' ', s.first_name, s.last_name) AS name,
                (SELECT concat(c.name, ' · ', sec.name) FROM student_enrollments e
                   JOIN sections sec ON sec.id = e.section_id JOIN classes c ON c.id = sec.class_id
                   JOIN academic_years y ON y.id = e.academic_year_id AND y.is_current
                  WHERE e.student_id = s.id LIMIT 1) AS class_section
         FROM students s WHERE s.id = ANY($1)`,
        [rows.map((row) => row.student_id)],
      ),
      userIds.length ? this.dataSource.query(`SELECT id, name FROM users WHERE id = ANY($1)`, [userIds]) : [],
    ]);
    const routeName = new Map<number, string>(
      routes.map((item: { id: number; name: string }) => [Number(item.id), item.name]),
    );
    const stopName = new Map<number, string>(
      stops.map((item: { id: number; name: string }) => [Number(item.id), item.name]),
    );
    const studentOf = new Map<number, { name: string; class_section: string | null }>(
      students.map((item: { id: number; name: string; class_section: string | null }) => [Number(item.id), item]),
    );
    const userName = new Map<number, string>(
      users.map((item: { id: number; name: string }) => [Number(item.id), item.name]),
    );
    const place = (routeId: number | null, stopId: number | null): ChangePlaceDto | null =>
      routeId && stopId
        ? {
            route_id: routeId,
            route_name: routeName.get(routeId) ?? '',
            stop_id: stopId,
            stop_name: stopName.get(stopId) ?? '',
          }
        : null;
    return rows.map((row) => ({
      id: row.id,
      student_id: row.student_id,
      student_name: studentOf.get(row.student_id)?.name ?? '',
      class_section: studentOf.get(row.student_id)?.class_section ?? null,
      request_type: row.request_type,
      from: place(row.from_route_id, row.from_stop_id),
      to: place(row.route_id, row.stop_id),
      drop_stop_name: row.drop_stop_id ? (stopName.get(row.drop_stop_id) ?? null) : null,
      mode: row.mode,
      reason: row.reason,
      status: row.status,
      requested_by: row.created_by ? (userName.get(row.created_by) ?? null) : null,
      decided_by: row.decided_by ? (userName.get(row.decided_by) ?? null) : null,
      decided_at: row.decided_at,
      decision_note: row.decision_note,
      created_at: row.created_at,
    }));
  }
}
