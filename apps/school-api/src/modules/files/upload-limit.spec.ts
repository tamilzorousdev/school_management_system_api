import { INestApplication } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { memoryStorage } from 'multer';
import request from 'supertest';
import { AllExceptionsFilter } from '@app/common';
import { storageConfig } from '../../config/configuration';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { uploadCeilingMb, uploadLimitBytes } from './upload-limit';

const MB = 1024 * 1024;

describe('POST /files size limit', () => {
  jest.setTimeout(60000);

  const storage = { maxFileMb: 10 };
  const upload = jest.fn(async (file: { buffer: Buffer }) => ({ id: 1, size_bytes: file.buffer.length }));
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        MulterModule.register({ storage: memoryStorage(), limits: { fileSize: uploadLimitBytes(storage), files: 1 } }),
      ],
      controllers: [FilesController],
      providers: [
        { provide: FilesService, useValue: { upload } },
        { provide: storageConfig.KEY, useValue: storage },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => upload.mockClear());

  const send = (bytes: number, field = 'file') =>
    request(app.getHttpServer()).post('/files').attach(field, Buffer.alloc(bytes), 'clip.mp4');

  it('stops Multer just above the largest allowed size', () => {
    expect(uploadCeilingMb(storage)).toBe(25);
    expect(uploadCeilingMb({ maxFileMb: 40 })).toBe(40);
    expect(uploadLimitBytes(storage)).toBe(25 * MB + 1);
  });

  it('passes a file of exactly the largest allowed size to the service', async () => {
    const response = await send(25 * MB);
    expect(response.status).toBe(201);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0][0].buffer.length).toBe(25 * MB);
  });

  it('refuses one byte more with 400 FILE_TOO_LARGE before the service runs', async () => {
    const response = await send(25 * MB + 1);
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('FILE_TOO_LARGE');
    expect(response.body.message).toBe('The file is larger than 25 MB');
    expect(upload).not.toHaveBeenCalled();
  });

  it('refuses a much larger file the same way', async () => {
    const response = await send(60 * MB);
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('FILE_TOO_LARGE');
    expect(upload).not.toHaveBeenCalled();
  });

  it('leaves other Multer errors alone', async () => {
    const response = await send(10, 'attachment');
    expect(response.status).toBe(400);
    expect(response.body.error).not.toBe('FILE_TOO_LARGE');
    expect(upload).not.toHaveBeenCalled();
  });
});
