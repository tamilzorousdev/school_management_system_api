import 'reflect-metadata';
import { AppException, AuthUser } from '@app/common';
import { MobileHostelHealthController } from './hostel-care.controller';
import { studyReportOrder } from './hostel-duty.logic';
import { MobileHostelMovementController } from './hostel-movement.controller';
import { wardenGenderError } from './hostel.logic';

const user = { id: 4, name: 'Warden', school_id: 1, roles: [], permissions: [] } as unknown as AuthUser;

describe('wardenGenderError', () => {
  it('needs a male warden for a boys hostel and a female warden for a girls hostel', () => {
    expect(wardenGenderError('boys', 'male')).toBeNull();
    expect(wardenGenderError('girls', 'female')).toBeNull();
    expect(wardenGenderError('girls', 'male')).toBe('A male warden cannot be assigned to a girls hostel');
    expect(wardenGenderError('boys', 'female')).toBe('A female warden cannot be assigned to a boys hostel');
  });

  it('allows anyone in a mixed hostel and refuses an unknown gender elsewhere', () => {
    expect(wardenGenderError('mixed', 'male')).toBeNull();
    expect(wardenGenderError('mixed', null)).toBeNull();
    expect(wardenGenderError('boys', null)).toBe('Only a male warden can be assigned to a boys hostel');
  });
});

describe('mobile medication courses', () => {
  const health = { createMedication: jest.fn(), stopMedication: jest.fn() };
  const controller = new MobileHostelHealthController(health as never);

  it('refuses to add or stop a course with 403 HOSTEL_MEDICATION_ADMIN_ONLY', () => {
    for (const call of [() => controller.addMedication(), () => controller.stop()]) {
      try {
        call();
        throw new Error('expected a refusal');
      } catch (error) {
        expect(error).toBeInstanceOf(AppException);
        expect((error as AppException).getStatus()).toBe(403);
        expect((error as AppException).getResponse()).toMatchObject({ code: 'HOSTEL_MEDICATION_ADMIN_ONLY' });
      }
    }
    expect(health.createMedication).not.toHaveBeenCalled();
    expect(health.stopMedication).not.toHaveBeenCalled();
  });
});

describe('studyReportOrder', () => {
  it('sorts by class, section and name ascending by default', () => {
    expect(studyReportOrder(undefined, 'desc')).toBe(
      'cls.grade_level ASC, cls.name ASC, sec.name ASC, s.first_name ASC, s.last_name ASC, a.id ASC',
    );
  });

  it('follows the order when a sort is chosen and rejects an unknown sort', () => {
    expect(studyReportOrder('class', 'desc')).toMatch(/^cls\.grade_level DESC/);
    expect(studyReportOrder('name', 'asc')).toBe('s.first_name ASC, s.last_name ASC, a.id ASC');
    expect(studyReportOrder('room', 'asc')).toBeNull();
  });
});

describe('mobile hostel blocklist', () => {
  const visitors = {
    blocklist: jest.fn().mockResolvedValue([]),
    block: jest.fn().mockResolvedValue({ id: 3 }),
    unblock: jest.fn().mockResolvedValue(undefined),
  };
  const controller = new MobileHostelMovementController({} as never, {} as never, visitors as never);

  it('uses the same service as the admin blocklist, scoped to the user school', async () => {
    await controller.blocklist(user);
    expect(visitors.blocklist).toHaveBeenCalledWith(1);
    const dto = { mobile: '9876543210', name: 'Ravi', reason: 'Not a guardian' };
    await controller.block(user, dto);
    expect(visitors.block).toHaveBeenCalledWith(1, dto, user);
    await controller.unblock(user, 3);
    expect(visitors.unblock).toHaveBeenCalledWith(1, 3, user);
  });
});
