import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '@app/common';
import { CrewService } from '../crew/crew.service';
import { CrewRenewalInputDto } from '../crew/dto/crew.dto';
import { FilesService } from '../files/files.service';
import { DriverProfileService } from './driver-profile.service';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleDocumentsService } from './vehicle-documents.service';
import { VehiclesService } from './vehicles.service';

describe('DriverProfileService renewal upload', () => {
  const driver = { id: 9, school_id: 1, roles: ['DRIVER'], permissions: [] } as unknown as AuthUser;
  const dto: CrewRenewalInputDto = { type: 'driving_licence', file_id: 63, expiry_date: '2031-08-14' };
  const crew = { uploadRenewal: jest.fn() };
  const files = { assertOwnUpload: jest.fn() };
  const staffRepository = { findOneBy: jest.fn() };
  const service = new DriverProfileService(
    {} as Repository<Vehicle>,
    crew as unknown as CrewService,
    {} as VehiclesService,
    {} as VehicleDocumentsService,
    files as unknown as FilesService,
    { getRepository: () => staffRepository } as unknown as DataSource,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    staffRepository.findOneBy.mockResolvedValue({ id: 5, school_id: 1, user_id: 9 });
  });

  it('sends the driver’s own file on to the crew service', async () => {
    files.assertOwnUpload.mockResolvedValue({ id: 63, created_by: 9 });
    crew.uploadRenewal.mockResolvedValue({ id: 70, status: 'pending' });
    await expect(service.uploadDocument(driver, dto)).resolves.toEqual({ id: 70, status: 'pending' });
    expect(files.assertOwnUpload).toHaveBeenCalledWith(63, 1, 9);
    expect(crew.uploadRenewal).toHaveBeenCalledWith(1, 5, dto);
  });

  it('refuses a file someone else uploaded', async () => {
    files.assertOwnUpload.mockRejectedValue(Object.assign(new Error('not yours'), { status: 400 }));
    await expect(service.uploadDocument(driver, { ...dto, file_id: 64 })).rejects.toMatchObject({ status: 400 });
    expect(crew.uploadRenewal).not.toHaveBeenCalled();
  });

  it('tells a person the office has not added yet', async () => {
    staffRepository.findOneBy.mockResolvedValue(null);
    await expect(service.uploadDocument(driver, dto)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'CREW_NOT_FOUND' }),
    });
  });
});
