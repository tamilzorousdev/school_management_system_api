import { AppException } from '@app/common';
import { TelematicsConfig } from '../../config/configuration';
import { emptyFleetLive } from './dto/fleet.dto';
import { FleetController } from './fleet.controller';
import { TelematicsClient } from './telematics.client';

describe('TelematicsClient', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  const makeClient = (url = 'http://localhost:3001/api/v1', liveEnabled = true) =>
    new TelematicsClient({
      liveEnabled,
      url,
      apiKey: 'test-key',
      timeoutMs: 2000,
      webhookSecret: 'secret',
    } as TelematicsConfig);

  it('skips upstream fetch on /devices/live and throws 503 TELEMATICS_UNAVAILABLE when liveEnabled is false', async () => {
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy as typeof fetch;

    const client = makeClient('http://localhost:3001/api/v1', false);
    expect(client.liveEnabled).toBe(false);
    await expect(client.get('/devices/live')).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({ code: 'TELEMATICS_UNAVAILABLE' }),
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('throws 503 TELEMATICS_UNAVAILABLE when url is blank', async () => {
    await expect(makeClient('').get('/devices/live')).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({ code: 'TELEMATICS_UNAVAILABLE' }),
    });
    expect(await makeClient('').reachable()).toBe(false);
  });

  it('maps upstream route 404 on /devices/live to 503 TELEMATICS_UNAVAILABLE', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 404, error: 'Not Found', message: 'Cannot GET /api/v1/devices/live' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      }),
    ) as typeof fetch;

    await expect(makeClient().get('/devices/live')).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({ code: 'TELEMATICS_UNAVAILABLE' }),
    });
  });

  it('preserves genuine 404 for unknown vehicle lookups and returns data on 200', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 404, error: 'VEHICLE_NOT_FOUND', message: 'Vehicle not found' }), {
          status: 404,
          headers: { 'content-type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 200, message: 'OK', data: { total: 0, vehicles: [] } }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ) as typeof fetch;

    const notFound = makeClient().get('/devices/999999/status');
    await expect(notFound).rejects.toBeInstanceOf(AppException);
    await expect(notFound).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'VEHICLE_NOT_FOUND' }),
    });
    await expect(makeClient().get('/devices/live')).resolves.toEqual({ total: 0, vehicles: [] });
  });
});

describe('FleetController.live', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  const makeClient = (liveEnabled: boolean) =>
    new TelematicsClient({
      liveEnabled,
      url: 'http://localhost:3001/api/v1',
      apiKey: 'test-key',
      timeoutMs: 2000,
      webhookSecret: 'secret',
    } as TelematicsConfig);

  it('returns an empty 200 payload without calling Telematics when liveEnabled is false', async () => {
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy as typeof fetch;

    const controller = new FleetController(makeClient(false));
    await expect(Promise.resolve(controller.live())).resolves.toEqual(emptyFleetLive());
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('forwards GET /devices/live and returns body.data when liveEnabled is true', async () => {
    const payload = { ...emptyFleetLive(), total: 1, moving: 1 };
    global.fetch = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 200, message: 'OK', data: payload }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ) as typeof fetch;

    const controller = new FleetController(makeClient(true));
    await expect(controller.live()).resolves.toEqual(payload);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
