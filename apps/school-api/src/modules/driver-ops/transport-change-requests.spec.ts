import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '@app/common';
import { MobileAccessService } from '../mobile/mobile-access.service';
import { NotificationsService } from '../notifications/notifications.service';
import { RoutesService } from '../transport/routes.service';
import { TransportChangeRequestInputDto } from './dto/transport-change-request.dto';
import { TransportChangeRequest } from './entities/transport-change-request.entity';
import { TransportChangeRequestsService } from './transport-change-requests.service';

type Route = [string, unknown];

const parent = { id: 50, school_id: 1, name: 'Kumar', roles: ['PARENT'] } as unknown as AuthUser;
const admin = { id: 2, school_id: 1, name: 'School Admin', roles: ['ADMIN'] } as unknown as AuthUser;

const code = (promise: Promise<unknown>, expected: string) =>
  expect(promise).rejects.toMatchObject({ response: { code: expected } });

function pending(over: Partial<TransportChangeRequest> = {}): TransportChangeRequest {
  return {
    id: 4,
    school_id: 1,
    student_id: 7,
    request_type: 'change',
    route_id: 2,
    stop_id: 6,
    drop_stop_id: null,
    mode: null,
    from_route_id: 1,
    from_stop_id: 1,
    reason: 'Moved house',
    status: 'pending',
    decided_by: null,
    decided_at: null,
    decision_note: null,
    created_by: 50,
    created_at: new Date('2026-12-01T04:30:00Z'),
    ...over,
  } as TransportChangeRequest;
}

function sameSchool(row: TransportChangeRequest | undefined, schoolId?: number) {
  return row && (schoolId === undefined || row.school_id === schoolId) ? row : null;
}

function build(
  options: { current?: { route_id: number; stop_id: number } | null; stops?: number[]; open?: unknown } = {},
) {
  const routesAnswer: Route[] = [
    [
      'FROM student_transport',
      options.current === undefined ? [{ route_id: 1, stop_id: 1 }] : options.current ? [options.current] : [],
    ],
    ['FROM route_stops s JOIN transport_routes', (options.stops ?? [5, 9]).map((id) => ({ id }))],
    ['FROM student_guardians', [{ user_id: 50 }, { user_id: 51 }]],
    ['FROM students s', [{ id: 7, name: 'Bharath Kumar', class_section: '6 · A' }]],
    ['concat_ws', [{ name: 'Bharath Kumar' }]],
  ];
  const dataSource = {
    query: jest.fn(async (sql: string) => routesAnswer.find(([needle]) => sql.includes(needle))?.[1] ?? []),
  };
  const store = new Map<number, TransportChangeRequest>();
  const requests = {
    findOneBy: jest.fn(async (where: Partial<TransportChangeRequest>) =>
      where.status === 'pending' && where.student_id !== undefined
        ? (options.open ?? null)
        : sameSchool(store.get(where.id!), where.school_id),
    ),
    findOneByOrFail: jest.fn(async (where: { id: number }) => store.get(where.id)!),
    create: jest.fn((row: Partial<TransportChangeRequest>) => ({
      ...row,
      id: 4,
      created_at: new Date('2026-12-01T04:30:00Z'),
      created_by: 50,
    })),
    save: jest.fn(async (row: TransportChangeRequest) => row),
    update: jest.fn(async (id: number, patch: Partial<TransportChangeRequest>) => {
      store.set(id, { ...store.get(id)!, ...patch });
    }),
    find: jest.fn(async () => [...store.values()]),
  };
  const routes = {
    assignStudent: jest.fn().mockResolvedValue({}),
    unassignStudent: jest.fn().mockResolvedValue(undefined),
  };
  const access = { childSchool: jest.fn().mockResolvedValue(1) };
  const notifications = { dispatch: jest.fn().mockResolvedValue(undefined) };
  const service = new TransportChangeRequestsService(
    requests as unknown as Repository<TransportChangeRequest>,
    routes as unknown as RoutesService,
    access as unknown as MobileAccessService,
    notifications as unknown as NotificationsService,
    dataSource as unknown as DataSource,
  );
  return { service, requests, routes, access, notifications, dataSource, store };
}

const change: TransportChangeRequestInputDto = {
  request_type: 'change',
  route_id: 2,
  stop_id: 5,
  reason: 'Moved house',
};

describe('TransportChangeRequestsService.submit', () => {
  it('checks the child belongs to the parent', async () => {
    const { service, access } = build();
    access.childSchool.mockRejectedValueOnce(Object.assign(new Error('x'), { response: { code: 'CHILD_NOT_FOUND' } }));
    await expect(service.submit(parent, 7, change)).rejects.toMatchObject({ response: { code: 'CHILD_NOT_FOUND' } });
  });

  it('refuses a join for a child who already rides', async () => {
    const { service } = build();
    await code(service.submit(parent, 7, { ...change, request_type: 'join' }), 'ALREADY_ON_BUS');
  });

  it('refuses a change or stop for a child with no bus', async () => {
    const { service } = build({ current: null });
    await code(service.submit(parent, 7, change), 'NO_BUS_ASSIGNED');
    await code(service.submit(parent, 7, { request_type: 'stop', reason: 'Not needed' }), 'NO_BUS_ASSIGNED');
  });

  it('asks for a route and a stop', async () => {
    const { service } = build();
    await expect(service.submit(parent, 7, { request_type: 'change', reason: 'Moved' })).rejects.toMatchObject({
      response: {
        code: 'VALIDATION_FAILED',
        errors: [
          { field: 'route_id', message: 'Choose a route' },
          { field: 'stop_id', message: 'Choose a pickup stop' },
        ],
      },
    });
  });

  it('refuses a stop that is not on an active route', async () => {
    const { service } = build({ stops: [] });
    await expect(service.submit(parent, 7, change)).rejects.toMatchObject({
      response: { errors: [{ field: 'stop_id' }] },
    });
  });

  it('refuses a drop stop outside the route', async () => {
    const { service } = build({ stops: [5] });
    await expect(service.submit(parent, 7, { ...change, drop_stop_id: 99 })).rejects.toMatchObject({
      response: { errors: [{ field: 'drop_stop_id' }] },
    });
  });

  it('refuses a change to the stop the child already uses', async () => {
    const { service } = build({ current: { route_id: 2, stop_id: 5 } });
    await expect(service.submit(parent, 7, change)).rejects.toMatchObject({
      response: { errors: [{ field: 'stop_id', message: expect.stringContaining('already') }] },
    });
  });

  it('allows only one open request per child', async () => {
    const { service } = build({ open: pending() });
    await code(service.submit(parent, 7, change), 'CHANGE_REQUEST_PENDING');
  });

  it('saves the request with where the child rides now and tells the office', async () => {
    const { service, requests, notifications } = build();
    const saved = await service.submit(parent, 7, { ...change, drop_stop_id: 9, mode: 'both' });
    expect(requests.save).toHaveBeenCalledWith(
      expect.objectContaining({
        school_id: 1,
        student_id: 7,
        request_type: 'change',
        route_id: 2,
        stop_id: 5,
        drop_stop_id: 9,
        mode: 'both',
        from_route_id: 1,
        from_stop_id: 1,
        status: 'pending',
      }),
    );
    expect(notifications.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        template: 'TRANSPORT_CHANGE_REQUESTED',
        audience: { roles: ['ADMIN', 'TRANSPORT_INCHARGE'], school_id: 1 },
      }),
    );
    expect(saved).toMatchObject({ id: 4, status: 'pending', student_name: 'Bharath Kumar' });
  });

  it('keeps no route fields on a stop request', async () => {
    const { service, requests } = build();
    await service.submit(parent, 7, { request_type: 'stop', route_id: 2, stop_id: 5, reason: 'Walks to school' });
    expect(requests.save).toHaveBeenCalledWith(
      expect.objectContaining({ request_type: 'stop', route_id: null, stop_id: null, drop_stop_id: null, mode: null }),
    );
  });

  it('allows a join for a child with no bus', async () => {
    const { service, requests } = build({ current: null });
    await service.submit(parent, 7, { ...change, request_type: 'join' });
    expect(requests.save).toHaveBeenCalledWith(
      expect.objectContaining({ request_type: 'join', from_route_id: null, from_stop_id: null }),
    );
  });

  it('still saves when the notification fails', async () => {
    const { service, notifications } = build();
    notifications.dispatch.mockRejectedValueOnce(new Error('kafka down'));
    await expect(service.submit(parent, 7, change)).resolves.toMatchObject({ id: 4 });
  });
});

describe('TransportChangeRequestsService.cancel', () => {
  it('reports an unknown request', async () => {
    const { service } = build();
    await code(service.cancel(parent, 7, 4), 'CHANGE_REQUEST_NOT_FOUND');
  });

  it('refuses a request that is already decided', async () => {
    const { service, store } = build();
    store.set(4, pending({ status: 'approved' }));
    await code(service.cancel(parent, 7, 4), 'CHANGE_REQUEST_CLOSED');
  });

  it('cancels a waiting request', async () => {
    const { service, store, requests } = build();
    store.set(4, pending());
    const result = await service.cancel(parent, 7, 4);
    expect(requests.update).toHaveBeenCalledWith(4, expect.objectContaining({ status: 'cancelled' }));
    expect(result.status).toBe('cancelled');
  });
});

describe('TransportChangeRequestsService decisions', () => {
  it('approves a change by assigning the new stop and tells the parents', async () => {
    const { service, store, routes, notifications, requests } = build();
    store.set(4, pending({ drop_stop_id: 9, mode: 'both' }));
    const result = await service.approve(1, 4, 'Seat free', admin);
    expect(routes.assignStudent).toHaveBeenCalledWith(1, 7, {
      route_id: 2,
      stop_id: 6,
      mode: 'both',
      drop_stop_id: 9,
    });
    expect(requests.update).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ status: 'approved', decided_by: 2, decision_note: 'Seat free' }),
    );
    expect(notifications.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        template: 'TRANSPORT_CHANGE_DECIDED',
        audience: { user_ids: [50, 51], school_id: 1 },
        data: expect.objectContaining({ outcome: 'approved', note: 'Seat free' }),
      }),
    );
    expect(result.status).toBe('approved');
  });

  it('approves a join the same way and a stop by taking the child off the bus', async () => {
    const join = build();
    join.store.set(4, pending({ request_type: 'join', from_route_id: null, from_stop_id: null }));
    await join.service.approve(1, 4, null, admin);
    expect(join.routes.assignStudent).toHaveBeenCalledTimes(1);

    const stop = build();
    stop.store.set(4, pending({ request_type: 'stop', route_id: null, stop_id: null }));
    await stop.service.approve(1, 4, null, admin);
    expect(stop.routes.unassignStudent).toHaveBeenCalledWith(1, 7);
    expect(stop.routes.assignStudent).not.toHaveBeenCalled();
  });

  it('leaves the request waiting when the bus rules refuse', async () => {
    const { service, store, routes, requests, notifications } = build();
    store.set(4, pending());
    routes.assignStudent.mockRejectedValueOnce(Object.assign(new Error('full'), { response: { code: 'BUS_FULL' } }));
    await code(service.approve(1, 4, null, admin), 'BUS_FULL');
    expect(requests.update).not.toHaveBeenCalled();
    expect(notifications.dispatch).not.toHaveBeenCalled();
    expect(store.get(4)!.status).toBe('pending');
  });

  it('cannot decide a request twice or one from another school', async () => {
    const { service, store, routes } = build();
    store.set(4, pending({ status: 'rejected' }));
    await code(service.approve(1, 4, null, admin), 'CHANGE_REQUEST_CLOSED');
    await code(service.reject(1, 4, 'No seat', admin), 'CHANGE_REQUEST_CLOSED');
    store.set(5, pending({ id: 5, school_id: 2 }));
    await code(service.approve(1, 5, null, admin), 'CHANGE_REQUEST_NOT_FOUND');
    expect(routes.assignStudent).not.toHaveBeenCalled();
  });

  it('rejects with the reason and tells the parents without moving the child', async () => {
    const { service, store, routes, notifications, requests } = build();
    store.set(4, pending());
    const result = await service.reject(1, 4, 'No seat on that route', admin);
    expect(routes.assignStudent).not.toHaveBeenCalled();
    expect(requests.update).toHaveBeenCalledWith(
      4,
      expect.objectContaining({ status: 'rejected', decision_note: 'No seat on that route' }),
    );
    expect(notifications.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ outcome: 'rejected', note: 'No seat on that route' }),
      }),
    );
    expect(result.status).toBe('rejected');
  });
});

describe('TransportChangeRequestsService options and history', () => {
  it('lists active routes with their stops in order', async () => {
    const { service, dataSource } = build();
    dataSource.query.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM transport_routes')) return [{ id: 2, name: 'Kilpauk', monthly_fee: '1000.00' }];
      if (sql.includes('FROM route_stops')) {
        return [
          { id: 5, route_id: 2, name: 'Garden Road', pickup_time: '07:05', drop_time: '16:40' },
          { id: 6, route_id: 3, name: 'Elsewhere', pickup_time: null, drop_time: null },
        ];
      }
      return [];
    });
    expect(await service.options(parent, 7)).toEqual([
      {
        id: 2,
        name: 'Kilpauk',
        monthly_fee: 1000,
        stops: [{ id: 5, name: 'Garden Road', pickup_time: '07:05', drop_time: '16:40' }],
      },
    ]);
  });

  it('returns nothing when no route is open for booking', async () => {
    const { service, dataSource } = build();
    dataSource.query.mockResolvedValue([]);
    expect(await service.options(parent, 7)).toEqual([]);
  });

  it('shows my requests with the places named', async () => {
    const { service, store, dataSource } = build();
    store.set(4, pending());
    dataSource.query.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM transport_routes'))
        return [
          { id: 1, name: 'R1' },
          { id: 2, name: 'R2' },
        ];
      if (sql.includes('FROM route_stops'))
        return [
          { id: 1, name: 'East' },
          { id: 6, name: 'Market' },
        ];
      if (sql.includes('FROM students s')) return [{ id: 7, name: 'Bharath Kumar', class_section: '6 · A' }];
      if (sql.includes('FROM users')) return [{ id: 50, name: 'Kumar' }];
      return [];
    });
    const [row] = await service.mine(parent, 7);
    expect(row).toMatchObject({
      from: { route_name: 'R1', stop_name: 'East' },
      to: { route_name: 'R2', stop_name: 'Market' },
      requested_by: 'Kumar',
      class_section: '6 · A',
      decided_by: null,
    });
  });

  it('counts waiting and recent decisions for the office', async () => {
    const { service, dataSource } = build();
    dataSource.query.mockResolvedValue([{ pending: '3', approved_recent: '7', rejected_recent: 1 }]);
    expect(await service.insights(1)).toEqual({ pending: 3, approved_recent: 7, rejected_recent: 1 });
  });
});
