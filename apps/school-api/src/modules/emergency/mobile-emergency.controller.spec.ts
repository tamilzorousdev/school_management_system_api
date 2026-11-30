import { Reflector } from '@nestjs/core';
import { AuthUser, REQUIRED_PERMISSIONS } from '@app/common';
import { PERMISSIONS } from '../access/access.catalog';
import { CreateEmergencyDto, EmergencyQueryDto } from './dto/emergency.dto';
import { EmergencyService } from './emergency.service';
import { MobileEmergencyController, schoolOf } from './mobile-emergency.controller';

const principal = { id: 7, school_id: 3, roles: ['PRINCIPAL'], permissions: [] } as unknown as AuthUser;

describe('MobileEmergencyController', () => {
  const emergency = {
    templates: jest.fn(),
    create: jest.fn(),
    list: jest.fn(),
    detail: jest.fn(),
    approve: jest.fn(),
    reject: jest.fn(),
  };
  const controller = new MobileEmergencyController(emergency as unknown as EmergencyService);

  beforeEach(() => jest.resetAllMocks());

  it('uses the caller school for every call', async () => {
    const dto = { title: 'Rain' } as unknown as CreateEmergencyDto;
    await controller.create(principal, dto);
    expect(emergency.create).toHaveBeenCalledWith(principal, 3, dto);
    await controller.list(principal, { status: 'pending_approval' } as unknown as EmergencyQueryDto);
    expect(emergency.list).toHaveBeenCalledWith(3, { status: 'pending_approval' });
    await controller.approve(principal, 12, {});
    expect(emergency.approve).toHaveBeenCalledWith(principal, 3, 12, {});
    await controller.reject(principal, 12, { note: 'Wrong audience' });
    expect(emergency.reject).toHaveBeenCalledWith(principal, 3, 12, { note: 'Wrong audience' });
    await controller.templates(principal);
    expect(emergency.templates).toHaveBeenCalledWith(3, false);
  });

  it('refuses an account with no school', () => {
    expect(() => schoolOf({ ...principal, school_id: null } as unknown as AuthUser)).toThrow(
      'Your account is not linked to a school',
    );
  });

  it('needs emergency.approve to approve or reject and emergency.send to raise', () => {
    const reflector = new Reflector();
    const permissionsOf = (method: keyof MobileEmergencyController) =>
      reflector.get<string[]>(REQUIRED_PERMISSIONS, MobileEmergencyController.prototype[method]);
    expect(permissionsOf('approve')).toEqual([PERMISSIONS.EMERGENCY_APPROVE]);
    expect(permissionsOf('reject')).toEqual([PERMISSIONS.EMERGENCY_APPROVE]);
    expect(permissionsOf('create')).toEqual([PERMISSIONS.EMERGENCY_SEND]);
  });
});
