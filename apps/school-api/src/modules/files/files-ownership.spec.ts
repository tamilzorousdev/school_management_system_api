import { Repository } from 'typeorm';
import { FileRecord } from './entities/file-record.entity';
import { FilesService } from './files.service';

describe('FilesService.assertOwnUpload', () => {
  const findOneBy = jest.fn();
  const service = Object.create(FilesService.prototype) as FilesService;
  Object.assign(service, { files: { findOneBy } as unknown as Repository<FileRecord> });

  beforeEach(() => findOneBy.mockReset());

  it('accepts a file the person uploaded in their school', async () => {
    findOneBy.mockResolvedValue({ id: 5, school_id: 1, created_by: 9 });
    await expect(service.assertOwnUpload(5, 1, 9)).resolves.toMatchObject({ id: 5 });
  });

  it('refuses a file someone else uploaded', async () => {
    findOneBy.mockResolvedValue({ id: 5, school_id: 1, created_by: 10 });
    await expect(service.assertOwnUpload(5, 1, 9, 'photo_file_id')).rejects.toMatchObject({
      response: expect.objectContaining({ errors: [expect.objectContaining({ field: 'photo_file_id' })] }),
    });
  });

  it('refuses a file from another school before checking the owner', async () => {
    findOneBy.mockResolvedValue({ id: 5, school_id: 2, created_by: 9 });
    await expect(service.assertOwnUpload(5, 1, 9)).rejects.toMatchObject({ status: 400 });
  });
});
