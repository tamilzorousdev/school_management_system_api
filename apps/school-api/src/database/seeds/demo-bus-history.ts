import { EntityManager, IsNull } from 'typeorm';
import { School } from '../../modules/schools/entities/school.entity';
import { SequencesService } from '../../modules/schools/sequences.service';
import { TransportTrip, TripStop } from '../../modules/tracking/entities/transport-trip.entity';
import { TripBoarding } from '../../modules/tracking/entities/trip-boarding.entity';
import { boardingStopId } from '../../modules/tracking/boarding.logic';
import { ridesOn } from '../../modules/tracking/tracking.logic';
import { passNumber } from '../../modules/transport/bus-pass.logic';
import { BusPass } from '../../modules/transport/entities/bus-pass.entity';
import { RouteStop } from '../../modules/transport/entities/route-stop.entity';
import { StudentTransport, TransportMode } from '../../modules/transport/entities/student-transport.entity';
import { TransportRoute } from '../../modules/transport/entities/transport-route.entity';
import { Vehicle } from '../../modules/transport/entities/vehicle.entity';
import { passengerRef } from '../../modules/transport/routes.service';
import { todayIn } from '../../shared/dates';
import { addDays, holidaySet, weekday } from '../../shared/school-days';
import { awayLookup } from '../../shared/student-away';
import {
  forcedSlots,
  minutesToDate,
  outcomeFor,
  riderMoments,
  scanMethod,
  Slot,
  stopMoments,
  tripWindow,
} from './demo-bus-history.plan';

const WINDOW_DAYS = 14;
const GUARANTEED_PARENTS = ['9000000005', '9000000006', '9000000007', '9000000701'];

interface Rider {
  student_id: number;
  route_id: number;
  stop_id: number;
  drop_stop_id: number | null;
  mode: TransportMode;
  start_date: string;
}

export async function seedDemoBusHistory(manager: EntityManager, school: School): Promise<void> {
  const schoolId = school.id;
  if (await manager.exists(TransportTrip, { where: { school_id: schoolId } })) {
    console.log('Bus history   kept');
    return;
  }
  const timeZone = process.env.APP_TIMEZONE ?? 'Asia/Kolkata';
  const today = todayIn(timeZone);
  const from = addDays(today, -WINDOW_DAYS);
  const to = addDays(today, -1);
  const holidays = await holidaySet(manager, schoolId, from, to);
  const days = Array.from({ length: WINDOW_DAYS }, (_, index) => addDays(from, index))
    .map((date, day_index) => ({ date, day_index }))
    .filter(({ date }) => weekday(date) !== 0 && !holidays.has(date));
  if (!days.length) return;

  const routes = await manager.find(TransportRoute, {
    where: { school_id: schoolId, is_active: true, deleted_at: IsNull() },
    order: { code: 'ASC' },
  });
  const seated = await giveGuaranteedFamiliesASeat(manager, school, routes, today);
  const riders = await loadRiders(manager, schoolId);
  const away = await awayLookup(
    manager,
    riders.map((rider) => rider.student_id),
    days.map((day) => day.date),
  );

  let trips = 0;
  const boardings: Partial<TripBoarding>[] = [];
  const forcedByStudent = new Map<number, Set<string>>();
  for (const rider of riders) {
    const eligible: Slot[] = days.flatMap(({ date, day_index }) =>
      (['pickup', 'drop'] as const)
        .filter((kind) => ridesOn(rider.mode, kind) && rider.start_date <= date && !away(rider.student_id, date, kind))
        .map((kind) => ({ day_index, kind })),
    );
    forcedByStudent.set(rider.student_id, forcedSlots(rider.student_id, eligible));
  }

  for (const route of routes) {
    if (!route.vehicle_id) continue;
    const routeRiders = riders.filter((rider) => rider.route_id === route.id);
    if (!routeRiders.length) continue;
    const vehicle = await manager.findOneBy(Vehicle, { id: route.vehicle_id });
    const stops = await manager.find(RouteStop, { where: { route_id: route.id }, order: { sequence: 'ASC' } });
    if (!vehicle || !stops.length) continue;
    const recorder = vehicle.attendant_user_id ?? vehicle.driver_user_id;
    for (const { date, day_index } of days) {
      for (const kind of ['pickup', 'drop'] as const) {
        const window = tripWindow(route.id, day_index, kind);
        const ordered = kind === 'pickup' ? stops : [...stops].reverse();
        const moments = stopMoments(ordered.length, window);
        const tripStops: TripStop[] = ordered.map((stop, index) => ({
          stop_id: stop.id,
          name: stop.name,
          sequence: stop.sequence,
          lat: stop.lat,
          lng: stop.lng,
          radius_m: stop.geofence_radius_m,
          planned_time: kind === 'pickup' ? stop.pickup_time : stop.drop_time,
          status: 'departed',
          eta_seconds: null,
          approached_at: minutesToDate(date, moments[index]!.arrived - 3).toISOString(),
          arrived_at: minutesToDate(date, moments[index]!.arrived).toISOString(),
          departed_at: minutesToDate(date, moments[index]!.departed).toISOString(),
        }));
        const tracked = Boolean(vehicle.device_id);
        const startedAt = minutesToDate(date, window.start);
        const endedAt = minutesToDate(date, window.end);
        const inserted = await manager.insert(TransportTrip, {
          school_id: schoolId,
          route_id: route.id,
          vehicle_id: vehicle.id,
          device_id: tracked ? vehicle.device_id : null,
          tracking: tracked ? 'telematics' : 'phone',
          kind,
          trip_date: date,
          status: 'ended',
          delay_minutes: window.delay_minutes,
          delay_reason: window.delay_reason,
          delayed_at: window.delay_minutes ? minutesToDate(date, window.start + 2) : null,
          stops: tripStops,
          started_by: vehicle.driver_user_id,
          started_at: startedAt,
          ended_at: endedAt,
          end_reason: 'route_complete',
          gps_km: (14 + (route.id % 5) + (day_index % 3) / 10).toFixed(1),
          not_boarded_sent_at: kind === 'pickup' ? endedAt : null,
          flags_sent_at: endedAt,
          created_at: startedAt,
          updated_at: endedAt,
        });
        const tripId = Number(inserted.identifiers[0]!.id);
        trips += 1;

        for (const rider of routeRiders) {
          if (!ridesOn(rider.mode, kind) || rider.start_date > date || away(rider.student_id, date, kind)) continue;
          const slot: Slot = { day_index, kind };
          const outcome = outcomeFor(rider.student_id, slot, forcedByStudent.get(rider.student_id) ?? new Set());
          if (outcome === 'not_boarded') continue;
          const homeStopId = kind === 'drop' ? (rider.drop_stop_id ?? rider.stop_id) : rider.stop_id;
          const homeIndex = Math.max(
            ordered.findIndex((stop) => stop.id === homeStopId),
            0,
          );
          const marks = riderMoments(kind, window, moments[homeIndex]!, rider.student_id);
          const seconds = (rider.student_id * 7 + day_index) % 50;
          const common = {
            school_id: schoolId,
            trip_id: tripId,
            student_id: rider.student_id,
            method: scanMethod(rider.student_id, day_index, kind),
            recorded_by: recorder,
            pass_on_hold: false,
          };
          boardings.push({
            ...common,
            action: 'boarded',
            stop_id: boardingStopId('boarded', kind, homeStopId),
            occurred_at: minutesToDate(date, marks.boarded, seconds),
          });
          if (outcome === 'not_alighted') continue;
          boardings.push({
            ...common,
            action: 'alighted',
            stop_id: boardingStopId('alighted', kind, homeStopId),
            occurred_at: minutesToDate(date, marks.alighted, seconds),
          });
        }
      }
    }
  }
  for (let offset = 0; offset < boardings.length; offset += 500) {
    await manager.insert(TripBoarding, boardings.slice(offset, offset + 500));
  }
  console.log(
    `Bus history   ${school.code}  ${trips} trips, ${boardings.length} boardings${seated ? `, ${seated} children given a bus seat` : ''}`,
  );
}

async function loadRiders(manager: EntityManager, schoolId: number): Promise<Rider[]> {
  const rows: Rider[] = await manager.query(
    `SELECT t.student_id, t.route_id, t.stop_id, t.drop_stop_id, t.mode, t.start_date::text AS start_date
     FROM student_transport t
     JOIN students s ON s.id = t.student_id AND s.deleted_at IS NULL AND s.status = 'active'
     WHERE t.school_id = $1 AND t.deleted_at IS NULL
     ORDER BY t.student_id`,
    [schoolId],
  );
  return rows.map((row) => ({
    ...row,
    student_id: Number(row.student_id),
    route_id: Number(row.route_id),
    stop_id: Number(row.stop_id),
    drop_stop_id: row.drop_stop_id === null ? null : Number(row.drop_stop_id),
  }));
}

async function giveGuaranteedFamiliesASeat(
  manager: EntityManager,
  school: School,
  routes: TransportRoute[],
  today: string,
): Promise<number> {
  const [year]: { id: number; start_date: string; end_date: string }[] = await manager.query(
    `SELECT id, start_date::text AS start_date, end_date::text AS end_date FROM academic_years
     WHERE school_id = $1 AND is_current = true AND deleted_at IS NULL`,
    [school.id],
  );
  if (!year) return 0;
  const children: { student_id: number; mobile: string; user_id: number | null }[] = await manager.query(
    `SELECT DISTINCT s.id AS student_id, g.mobile, g.user_id
     FROM guardians g
     JOIN student_guardians sg ON sg.guardian_id = g.id
     JOIN students s ON s.id = sg.student_id AND s.deleted_at IS NULL AND s.status = 'active'
     WHERE g.school_id = $1 AND g.mobile = ANY($2) AND g.deleted_at IS NULL
     ORDER BY s.id`,
    [school.id, GUARANTEED_PARENTS],
  );
  const sequences = new SequencesService();
  const yearStart = Number(year.start_date.slice(0, 4));
  let seated = 0;
  for (const child of children) {
    const studentId = Number(child.student_id);
    const existing = await manager.findOneBy(StudentTransport, { school_id: school.id, student_id: studentId });
    if (existing) {
      if (existing.mode !== 'both') await manager.update(StudentTransport, existing.id, { mode: 'both' });
      continue;
    }
    const route = await routeFor(manager, school.id, child, routes);
    if (!route) continue;
    const stops = await manager.find(RouteStop, { where: { route_id: route.id }, order: { sequence: 'ASC' } });
    if (!stops.length) continue;
    await manager.insert(StudentTransport, {
      school_id: school.id,
      student_id: studentId,
      route_id: route.id,
      stop_id: stops[studentId % stops.length]!.id,
      mode: 'both',
      start_date: year.start_date < addDays(today, -WINDOW_DAYS) ? year.start_date : addDays(today, -WINDOW_DAYS - 30),
      passenger_ref: passengerRef(),
    });
    if (
      !(await manager.existsBy(BusPass, { school_id: school.id, student_id: studentId, academic_year_id: year.id }))
    ) {
      const number = await sequences.next(manager, school.id, `bus_pass:${yearStart}`);
      await manager.insert(BusPass, {
        school_id: school.id,
        student_id: studentId,
        academic_year_id: Number(year.id),
        pass_no: passNumber(school.code, yearStart, number),
        valid_from: year.start_date,
        valid_until: year.end_date,
        issued_at: new Date(`${year.start_date}T09:30:00+05:30`),
      });
    }
    seated += 1;
  }
  return seated;
}

async function routeFor(
  manager: EntityManager,
  schoolId: number,
  child: { student_id: number; mobile: string; user_id: number | null },
  routes: TransportRoute[],
): Promise<TransportRoute | null> {
  const [sibling]: { route_id: number }[] = await manager.query(
    `SELECT t.route_id FROM student_guardians sg
     JOIN guardians g ON g.id = sg.guardian_id AND g.mobile = $2 AND g.school_id = $1
     JOIN student_transport t ON t.student_id = sg.student_id AND t.deleted_at IS NULL
     ORDER BY t.student_id LIMIT 1`,
    [schoolId, child.mobile],
  );
  if (sibling) return routes.find((route) => route.id === Number(sibling.route_id)) ?? null;
  if (child.user_id) {
    const [driven]: { id: number }[] = await manager.query(
      `SELECT r.id FROM transport_routes r JOIN vehicles v ON v.id = r.vehicle_id AND v.deleted_at IS NULL
       WHERE r.school_id = $1 AND r.deleted_at IS NULL AND r.is_active = true AND v.driver_user_id = $2
       ORDER BY r.code LIMIT 1`,
      [schoolId, child.user_id],
    );
    if (driven) return routes.find((route) => route.id === Number(driven.id)) ?? null;
  }
  return routes.find((route) => route.vehicle_id) ?? null;
}
