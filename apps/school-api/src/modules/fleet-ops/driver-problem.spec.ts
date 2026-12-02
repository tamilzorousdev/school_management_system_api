import { AuthUser } from '@app/common';
import { Vehicle } from '../transport/entities/vehicle.entity';
import { DriverProblemDto } from './dto/fleet-maintenance.dto';
import { MaintenanceService } from './maintenance.service';

const vehicle = { id: 3, school_id: 1, name: 'Bus 3', registration_no: 'TN01AB1234' } as Vehicle;
const driver = { id: 7, school_id: 1, name: 'Ravi' } as AuthUser;

function build() {
  const saved: Record<string, unknown>[] = [];
  const updates: Record<string, unknown>[] = [];
  const dispatch = jest.fn().mockResolvedValue(undefined);
  const tickets = {
    create: (row: Record<string, unknown>) => row,
    save: (row: Record<string, unknown>) => {
      saved.push(row);
      return Promise.resolve({ ...row, id: 31 });
    },
    update: (_where: unknown, change: Record<string, unknown>) => {
      updates.push(change);
      return Promise.resolve();
    },
  };
  const service = new MaintenanceService(
    tickets as never,
    {} as never,
    { dispatch } as never,
    { assertAttachable: jest.fn() } as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  jest.spyOn(service, 'get').mockResolvedValue({ id: 31 } as never);
  return { service, saved, updates, dispatch };
}

const problem = (extra: Partial<DriverProblemDto> = {}) => ({ title: 'Engine stopped', ...extra }) as DriverProblemDto;

describe('driver bus problem', () => {
  it('bus can continue: repair ticket only, office gets the problem notice', async () => {
    const { service, saved, updates, dispatch } = build();
    const raise = jest.fn();
    await service.reportFromDriver(1, vehicle, problem(), driver, raise);
    expect(raise).not.toHaveBeenCalled();
    expect(saved[0]).toMatchObject({ severity: null });
    expect(updates).toEqual([]);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it('bus cannot continue: high severity ticket linked to a breakdown incident, no second notice', async () => {
    const { service, saved, updates, dispatch } = build();
    const raise = jest.fn().mockResolvedValue(12);
    await service.reportFromDriver(1, vehicle, problem({ bus_can_continue: false }), driver, raise);
    expect(raise).toHaveBeenCalledTimes(1);
    expect(saved[0]).toMatchObject({ severity: 'high' });
    expect(updates).toEqual([{ incident_id: 12 }]);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
