import { passengerRef, RoutesService } from './routes.service';
import {
  alertThreshold,
  autoSequence,
  daysBetween,
  expiryState,
  occupancy,
  pathKm,
  riderFee,
  roadBlockers,
  seatCheck,
  sendsSms,
  stopFee,
  stopForTrip,
  stopsOf,
  transportChangeSummary,
  tripRiders,
} from './transport.logic';

const school = { lat: 13.0878, lng: 80.2101 };

describe('autoSequence', () => {
  it('starts at the stop farthest from school and ends nearest to it', () => {
    const stops = [
      { name: 'Roundtana', lat: 13.0849, lng: 80.2105 },
      { name: 'Mogappair', lat: 13.0846, lng: 80.1767 },
      { name: 'Thirumangalam', lat: 13.085, lng: 80.2017 },
      { name: 'West depot', lat: 13.0938, lng: 80.1956 },
    ];
    expect(autoSequence(stops, school).map((stop) => stop.name)).toEqual([
      'Mogappair',
      'West depot',
      'Thirumangalam',
      'Roundtana',
    ]);
  });

  it('gives a shorter path than a shuffled order', () => {
    const stops = [
      { lat: 13.0849, lng: 80.2105 },
      { lat: 13.0846, lng: 80.1767 },
      { lat: 13.0938, lng: 80.1956 },
      { lat: 13.085, lng: 80.2017 },
    ];
    expect(pathKm([...autoSequence(stops, school), school])).toBeLessThan(pathKm([...stops, school]));
  });

  it('works without a school location and with one stop', () => {
    expect(autoSequence([{ lat: 1, lng: 1 }], null)).toHaveLength(1);
    expect(
      autoSequence(
        [
          { lat: 13, lng: 80 },
          { lat: 13.1, lng: 80.1 },
        ],
        null,
      ),
    ).toHaveLength(2);
  });
});

describe('expiry', () => {
  it('counts days between dates', () => {
    expect(daysBetween('2026-11-03', '2026-11-20')).toBe(17);
    expect(daysBetween('2026-11-03', '2026-11-01')).toBe(-2);
  });

  it('labels documents ok, due soon, expired or missing', () => {
    expect(expiryState('puc', '2026-11-15', '2026-11-03').state).toBe('due_soon');
    expect(expiryState('insurance', '2027-03-31', '2026-11-03').state).toBe('ok');
    expect(expiryState('fitness', '2026-10-31', '2026-11-03')).toMatchObject({ state: 'expired', days_left: -3 });
    expect(expiryState('permit', null, '2026-11-03').state).toBe('missing');
  });

  it('alerts at 30, 15, 7 and 1 days, on the day, then every 3 days while expired', () => {
    expect(alertThreshold(45)).toBeNull();
    expect(alertThreshold(30)).toBe(30);
    expect(alertThreshold(20)).toBe(30);
    expect(alertThreshold(12)).toBe(15);
    expect(alertThreshold(7)).toBe(7);
    expect(alertThreshold(1)).toBe(1);
    expect(alertThreshold(0)).toBe(0);
    expect(alertThreshold(-2)).toBe(0);
    expect(alertThreshold(-3)).toBe(-3);
    expect(alertThreshold(-4)).toBe(-3);
    expect(alertThreshold(-6)).toBe(-6);
  });

  it('sends SMS only at 7 days, 1 day and on the expiry day', () => {
    expect([30, 15, 7, 1, 0, -3].filter(sendsSms)).toEqual([7, 1, 0]);
  });
});

describe('vehicle master rules', () => {
  it('stops trips only for expired insurance, fitness or permit', () => {
    const expiries = [
      expiryState('insurance', '2027-01-01', '2026-11-16'),
      expiryState('fitness', '2026-11-10', '2026-11-16'),
      expiryState('puc', '2026-11-01', '2026-11-16'),
      expiryState('permit', null, '2026-11-16'),
    ];
    expect(roadBlockers(expiries)).toEqual(['Fitness certificate']);
  });

  it('flags a bus as nearly full at 90% of its seats', () => {
    expect(occupancy(36, 40)).toEqual({ occupancy_percent: 90, nearly_full: true, over_capacity: false });
    expect(occupancy(30, 40)).toMatchObject({ nearly_full: false });
    expect(occupancy(42, 40)).toMatchObject({ nearly_full: false, over_capacity: true });
    expect(occupancy(0, 0).occupancy_percent).toBe(0);
  });
});

describe('passengerRef', () => {
  it('is opaque and unique', () => {
    const first = passengerRef();
    expect(first).toMatch(/^P[0-9a-f]{18}$/);
    expect(passengerRef()).not.toBe(first);
  });
});

describe('stopForTrip', () => {
  it('uses the drop stop on the evening trip only when one is set', () => {
    const split = { stop_id: 4, drop_stop_id: 7, mode: 'both' as const };
    expect(stopForTrip(split, 'pickup')).toBe(4);
    expect(stopForTrip(split, 'drop')).toBe(7);
    expect(stopForTrip({ ...split, drop_stop_id: null }, 'drop')).toBe(4);
  });

  it('lists the stops a rider uses for each trip', () => {
    expect(stopsOf({ stop_id: 4, drop_stop_id: 7, mode: 'both' })).toEqual({ pickup: 4, drop: 7 });
    expect(stopsOf({ stop_id: 4, drop_stop_id: null, mode: 'pickup' })).toEqual({ pickup: 4, drop: null });
    expect(stopsOf({ stop_id: 4, drop_stop_id: null, mode: 'drop' })).toEqual({ pickup: null, drop: 4 });
  });
});

describe('seatCheck', () => {
  it('counts the morning and evening trips separately', () => {
    expect(tripRiders(['both', 'pickup', 'drop'])).toEqual({ pickup: 2, drop: 2 });
  });

  it('lets a pickup-only and a drop-only student share a seat', () => {
    expect(seatCheck(1, tripRiders(['pickup', 'drop']))).toBeNull();
  });

  it('names the trip that is over capacity', () => {
    expect(seatCheck(2, tripRiders(['both', 'both', 'pickup']))).toBe('2 seats, but the morning trip would carry 3');
    expect(seatCheck(2, tripRiders(['both', 'both', 'drop']))).toBe('2 seats, but the evening trip would carry 3');
    expect(seatCheck(1, tripRiders(['both', 'both']))).toBe(
      '1 seats, but the morning trip would carry 2 and the evening trip would carry 2',
    );
  });

  it('allows a full bus exactly at capacity', () => {
    expect(seatCheck(3, tripRiders(['both', 'both', 'both']))).toBeNull();
  });
});

describe('stopFee and riderFee', () => {
  it('uses the route fee unless the stop has its own', () => {
    expect(stopFee(null, 1200)).toBe(1200);
    expect(stopFee(undefined, 1200)).toBe(1200);
    expect(stopFee(1500, 1200)).toBe(1500);
    expect(stopFee(0, 1200)).toBe(0);
  });

  it('charges the dearer of the pickup and drop stops', () => {
    expect(riderFee(1200, null)).toBe(1200);
    expect(riderFee(1200, 900)).toBe(900);
    expect(riderFee(1200, 900, null)).toBe(1200);
    expect(riderFee(1200, 1500, null)).toBe(1500);
  });
});

describe('transportChangeSummary', () => {
  const r1 = { id: 1, name: 'R1' };
  const r2 = { id: 2, name: 'R2' };
  const a = { id: 10, name: 'Kilpauk' };
  const b = { id: 11, name: 'Anna Nagar' };
  const place = (route = r1, stop = a, drop: typeof a | null = null) => ({ route, stop, drop_stop: drop });

  it('describes a new bus with a different evening stop', () => {
    expect(transportChangeSummary({ action: 'assigned', from: null, to: place(r1, a, b), mode: 'both' })).toBe(
      'Bus given on R1: boards at Kilpauk, gets off at Anna Nagar (morning and evening)',
    );
  });

  it('describes a move to another route', () => {
    expect(transportChangeSummary({ action: 'moved', from: place(), to: place(r2, b), mode: 'pickup' })).toBe(
      'Moved to R2: boards at Anna Nagar (morning only)',
    );
  });

  it('names the pickup and evening stop changes on the same route', () => {
    expect(transportChangeSummary({ action: 'moved', from: place(), to: place(r1, b), mode: 'both' })).toBe(
      'Pickup stop changed from Kilpauk to Anna Nagar; Evening stop changed from Kilpauk to Anna Nagar',
    );
    expect(transportChangeSummary({ action: 'moved', from: place(), to: place(r1, a, b), mode: 'both' })).toBe(
      'Evening stop changed from Kilpauk to Anna Nagar',
    );
  });

  it('falls back when only the ride changed, and handles removal', () => {
    expect(transportChangeSummary({ action: 'moved', from: place(), to: place(), mode: 'drop' })).toBe(
      'Bus details updated (evening only)',
    );
    expect(transportChangeSummary({ action: 'removed', from: place(), to: null, mode: null })).toBe(
      'Removed from the school bus',
    );
  });
});

describe('RoutesService driverStudents and driverRoster (D-C03 / D-C04)', () => {
  const makeService = () => {
    const routesRepo = { findOneBy: jest.fn(), findBy: jest.fn() };
    const stopsRepo = { find: jest.fn() };
    const vehiclesRepo = { findOne: jest.fn(), findOneBy: jest.fn() };
    const emptyRepo = {};
    const dataSource = { query: jest.fn(), manager: {} };
    const service = new RoutesService(
      routesRepo as never,
      stopsRepo as never,
      emptyRepo as never,
      emptyRepo as never,
      emptyRepo as never,
      emptyRepo as never,
      vehiclesRepo as never,
      { linkFor: jest.fn() } as never,
      emptyRepo as never,
      emptyRepo as never,
      emptyRepo as never,
      dataSource as never,
      { timeZone: 'Asia/Kolkata' } as never,
    );
    return { service, routesRepo, stopsRepo, vehiclesRepo, dataSource };
  };

  it('returns empty arrays when the driver has no active vehicle', async () => {
    const { service, vehiclesRepo } = makeService();
    vehiclesRepo.findOne.mockResolvedValue(null);

    await expect(service.driverStudents(1, 99, {})).resolves.toEqual([]);
    await expect(service.driverRoster(1, 99)).resolves.toEqual([]);
  });

  it('filters driverStudents by search (name, parent name, parent mobile, stop, class) and ride leg', async () => {
    const { service, routesRepo, vehiclesRepo } = makeService();
    vehiclesRepo.findOne.mockResolvedValue({ id: 7 });
    jest.spyOn(service as never, 'todayRoutes' as never).mockResolvedValue([{ id: 1, code: 'R1' }] as never);
    routesRepo.findBy.mockResolvedValue([{ id: 1, code: 'R1' }]);
    jest.spyOn(service as never, 'driverRiders' as never).mockResolvedValue([
      {
        id: 10,
        full_name: 'Kavin Kumar',
        admission_no: 'ADM-10',
        class_section: '4 - A',
        mode: 'pickup',
        stop: { id: 1, name: 'Tower Park' },
        drop_stop: null,
        parents: [{ name: 'Lakshmi Kumar', relation: 'Mother', mobile: '9876543210', is_primary: true }],
      },
      {
        id: 11,
        full_name: 'Divya Nair',
        admission_no: 'ADM-11',
        class_section: '5 - B',
        mode: 'drop',
        stop: { id: 2, name: 'Kilpauk' },
        drop_stop: { id: 3, name: 'Velachery' },
        parents: [{ name: 'Suresh Nair', relation: 'Father', mobile: '9988776655', is_primary: true }],
      },
    ] as never);

    expect((await service.driverStudents(1, 99, { search: 'lakshmi' })).map((s) => s.id)).toEqual([10]);
    expect((await service.driverStudents(1, 99, { search: '99887' })).map((s) => s.id)).toEqual([11]);
    expect((await service.driverStudents(1, 99, { search: 'velachery' })).map((s) => s.id)).toEqual([11]);
    expect((await service.driverStudents(1, 99, { ride: 'morning' })).map((s) => s.id)).toEqual([10]);
    expect((await service.driverStudents(1, 99, { ride: 'evening' })).map((s) => s.id)).toEqual([11]);
  });

  it('builds morning pickup_students and evening drop_students per stop in driverRoster', async () => {
    const { service, routesRepo, stopsRepo, vehiclesRepo, dataSource } = makeService();
    vehiclesRepo.findOne.mockResolvedValue({ id: 7 });
    routesRepo.findOneBy.mockResolvedValue({ id: 1, school_id: 1, code: 'R1', name: 'Route 1', vehicle_id: 7 });
    vehiclesRepo.findOneBy.mockResolvedValue({ id: 7, registration_no: 'TN09AB1234', name: 'Bus 1', capacity: 40 });
    stopsRepo.find.mockResolvedValue([
      { id: 10, sequence: 1, name: 'Tower Park', landmark: 'Near Arch', pickup_time: '07:30', drop_time: '16:15' },
      { id: 11, sequence: 2, name: 'Kilpauk', landmark: null, pickup_time: '07:45', drop_time: '16:30' },
    ]);
    jest.spyOn(service as never, 'todayRoutes' as never).mockResolvedValue([{ id: 1, code: 'R1' }] as never);
    jest.spyOn(service as never, 'busRiders' as never).mockResolvedValue(['both'] as never);
    dataSource.query
      .mockResolvedValueOnce([
        {
          student_id: 101,
          stop_id: 10,
          drop_stop_id: 11,
          mode: 'both',
          first_name: 'Meera',
          last_name: 'S',
          admission_no: 'ADM101',
          class_name: '4',
          section_name: 'A',
          guardian_name: 'Ramesh S',
          guardian_mobile: '9000011111',
          pass_status: 'active',
          hold_kind: null,
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const roster = await service.driverRoster(1, 99);
    expect(roster).toHaveLength(1);
    expect(roster[0]!.stops[0]!.pickup_students.map((s) => s.id)).toEqual([101]);
    expect(roster[0]!.stops[0]!.drop_students).toEqual([]);
    expect(roster[0]!.stops[1]!.pickup_students).toEqual([]);
    expect(roster[0]!.stops[1]!.drop_students.map((s) => s.id)).toEqual([101]);
    expect(roster[0]!.stops[1]!.drop_students[0]!.guardian_mobile).toBe('9000011111');
  });
});
