import { Namespace, Socket } from 'socket.io';
import { AccessService } from '../access/access.service';
import { TokenService } from '../auth/token.service';
import { LiveGateway } from './live.gateway';
import { TripAccessService } from './trip-access.service';

type Middleware = (socket: Socket, next: (error?: Error & { data?: unknown }) => void) => void;

function handshakeWith(auth: object, headers: object = {}): Socket {
  return {
    handshake: { auth, headers },
    data: {},
    on: jest.fn(),
    emit: jest.fn(),
    disconnect: jest.fn(),
  } as unknown as Socket;
}

describe('LiveGateway handshake', () => {
  const tokens = { verifyAccess: jest.fn(), activeSession: jest.fn() };
  const access = { load: jest.fn() };
  let middleware: Middleware;

  beforeEach(() => {
    jest.resetAllMocks();
    const gateway = new LiveGateway(
      tokens as unknown as TokenService,
      access as unknown as AccessService,
      {} as TripAccessService,
    );
    gateway.afterInit({ use: (fn: Middleware) => (middleware = fn) } as unknown as Namespace);
  });

  const run = (socket: Socket) =>
    new Promise<(Error & { data?: unknown }) | undefined>((resolve) => middleware(socket, resolve));

  it('refuses a connection without a token instead of throwing', async () => {
    const error = await run(handshakeWith({}));
    expect(error?.data).toEqual({ error: 'TOKEN_MISSING', message: 'Sign in to continue' });
  });

  it('refuses an invalid token with its code', async () => {
    tokens.verifyAccess.mockRejectedValue(new Error('bad'));
    const error = await run(handshakeWith({ token: 'bad' }));
    expect(error?.data).toMatchObject({ error: 'TOKEN_INVALID' });
  });

  it('accepts a valid token and arms the expiry timer', async () => {
    jest.useFakeTimers();
    tokens.verifyAccess.mockResolvedValue({ sub: 5, sid: 9, sch: 1, exp: Math.floor(Date.now() / 1000) + 60 });
    access.load.mockResolvedValue({
      user: { id: 5, status: 'active', deleted_at: null, school_id: 1, name: 'P', mobile: '9' },
      roles: [{ code: 'PARENT' }],
      permissions: [],
    });
    const socket = handshakeWith({ token: 'Bearer good' });
    const error = await run(socket);
    expect(error).toBeUndefined();
    expect(tokens.verifyAccess).toHaveBeenCalledWith('good');
    jest.advanceTimersByTime(61_000);
    expect(socket.emit).toHaveBeenCalledWith('auth.expired', expect.objectContaining({ error: 'TOKEN_EXPIRED' }));
    expect(socket.disconnect).toHaveBeenCalledWith(true);
    jest.useRealTimers();
  });
});
