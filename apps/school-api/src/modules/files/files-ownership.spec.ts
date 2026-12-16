import { Repository } from 'typeorm';
import { AuthUser } from '@app/common';
import { AppConfig, StorageConfig } from '../../config/configuration';
import { FileRecord } from './entities/file-record.entity';
import { FilesService } from './files.service';
import { FileStorage } from './storage/local.storage';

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

describe('FilesService document purpose restriction', () => {
  const actor = { id: 1, school_id: 1, roles: ['ADMIN'] } as unknown as AuthUser;
  const makeUploadService = () => {
    const repo = {
      create: jest.fn((value: object) => value),
      save: jest.fn(async (value: object) => ({ id: 11, created_at: new Date(), ...value })),
    } as unknown as Repository<FileRecord>;
    const storage = { put: jest.fn().mockResolvedValue(undefined) } as unknown as FileStorage;
    return new FilesService(
      repo,
      storage,
      { signingSecret: 'secret-key-for-tests', urlTtlSeconds: 300, maxFileMb: 10 } as StorageConfig,
      { publicUrl: 'http://localhost:3000' } as AppConfig,
    );
  };

  it('rejects Excel and Word files for document purposes while permitting them for general use', async () => {
    const uploadService = makeUploadService();
    const xlsx = {
      originalname: 'sheet.xlsx',
      mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: 16,
      buffer: Buffer.from('xlsx-content'),
    };
    const docx = {
      originalname: 'letter.docx',
      mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: 16,
      buffer: Buffer.from('docx-content'),
    };
    const pdf = {
      originalname: 'id.pdf',
      mimetype: 'application/pdf',
      size: 16,
      buffer: Buffer.from('%PDF-1.4'),
    };

    await expect(uploadService.upload(xlsx, 'staff_document', actor)).rejects.toMatchObject({ status: 400 });
    await expect(uploadService.upload(docx, 'student_document', actor)).rejects.toMatchObject({ status: 400 });
    await expect(uploadService.upload(docx, 'vehicle_document', actor)).rejects.toMatchObject({ status: 400 });
    await expect(uploadService.upload(docx, 'general', actor)).resolves.toMatchObject({ id: 11 });
    await expect(uploadService.upload(pdf, 'staff_document', actor)).resolves.toMatchObject({ id: 11 });
  });
});
