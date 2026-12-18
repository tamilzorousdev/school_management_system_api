import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Repository } from 'typeorm';
import { AppException } from '@app/common';
import { AppConfig } from '../../config/configuration';
import { VerifyDocumentDto } from '../../shared/verification';
import { FilesService } from '../files/files.service';
import { Student } from '../students/entities/student.entity';
import { User } from '../users/entities/user.entity';
import { BehaviourInputDto, HealthInputDto } from './dto/records.dto';
import { BehaviourNote } from './entities/behaviour-note.entity';
import { HealthIssue } from './entities/health-issue.entity';
import { StudentDocument } from './entities/student-document.entity';
import { StudentHealth } from './entities/student-health.entity';
import { StudentHealthIssue } from './entities/student-health-issue.entity';
import { Vaccination } from './entities/vaccination.entity';
import { bmi, DOCUMENT_TITLES, isOverdue, StudentRecordsService } from './student-records.service';

const errors = async <T extends object>(type: new () => T, plain: object) =>
  (await validate(plainToInstance(type, plain), { whitelist: true, forbidNonWhitelisted: true })).map(
    (error) => error.property,
  );

describe('health record', () => {
  it('works out BMI to one decimal', () => {
    expect(bmi(138.5, 31.2)).toBe(16.3);
    expect(bmi(null, 31.2)).toBeNull();
    expect(bmi(138.5, null)).toBeNull();
  });

  it('marks a vaccination overdue only when it is due and not given', () => {
    expect(isOverdue({ given_on: null, due_on: '2026-10-01' }, '2026-11-02')).toBe(true);
    expect(isOverdue({ given_on: null, due_on: '2026-11-02' }, '2026-11-02')).toBe(true);
    expect(isOverdue({ given_on: null, due_on: '2027-01-01' }, '2026-11-02')).toBe(false);
    expect(isOverdue({ given_on: '2026-10-05', due_on: '2026-10-01' }, '2026-11-02')).toBe(false);
    expect(isOverdue({ given_on: null, due_on: null }, '2026-11-02')).toBe(false);
  });

  it('accepts partial updates, clears with null and rejects impossible values', async () => {
    expect(await errors(HealthInputDto, { weight_kg: 32 })).toEqual([]);
    expect(await errors(HealthInputDto, { health_issues: [], doctor_mobile: '+91 98411 22334' })).toEqual([]);
    expect(await errors(HealthInputDto, { health_issues: [{ health_issue_id: 3, description: 'Mild' }] })).toEqual([]);
    expect(await errors(HealthInputDto, { height_cm: 999 })).toEqual(['height_cm']);
    expect(await errors(HealthInputDto, { doctor_mobile: '12345' })).toEqual(['doctor_mobile']);
    expect(await errors(HealthInputDto, { last_checkup_on: '15-07-2026' })).toEqual(['last_checkup_on']);
    expect(await errors(HealthInputDto, { doctor_name: 'Dr. Ramesh' })).toEqual([]);
    expect(await errors(HealthInputDto, { doctor_name: 'Dr. A. K. Rao (MBBS)' })).toEqual([]);
    expect(await errors(HealthInputDto, { doctor_name: 'டாக்டர் ரமேஷ்' })).toEqual([]);
    expect(await errors(HealthInputDto, { doctor_name: '' })).toEqual([]);
    expect(await errors(HealthInputDto, { doctor_name: null })).toEqual([]);
    expect(await errors(HealthInputDto, { doctor_name: '434' })).toEqual(['doctor_name']);
    expect(await errors(HealthInputDto, { doctor_name: '12345' })).toEqual(['doctor_name']);
    expect(await errors(HealthInputDto, { doctor_name: 'Dr. 434' })).toEqual(['doctor_name']);
    expect(await errors(HealthInputDto, { doctor_name: '---' })).toEqual(['doctor_name']);
    expect(await errors(HealthInputDto, { doctor_name: 'a' })).toEqual(['doctor_name']);
  });
});

describe('student document format validation', () => {
  const makeService = (mimeType: string) => {
    const students = {
      findOneBy: jest.fn().mockResolvedValue({ id: 1, school_id: 1 }),
    } as unknown as Repository<Student>;
    const documents = {
      findOneBy: jest.fn().mockResolvedValue({ id: 9, school_id: 1, student_id: 1, file_id: 1 }),
      create: jest.fn((value: object) => value),
      save: jest.fn(async (value: object) => ({ id: 9, created_at: new Date(), ...value })),
    } as unknown as Repository<StudentDocument>;
    const files = {
      assertAttachable: jest.fn().mockResolvedValue({ id: 2, mime_type: mimeType }),
      presentMany: jest.fn().mockResolvedValue(new Map()),
    } as unknown as FilesService;
    const users = { find: jest.fn().mockResolvedValue([]) } as unknown as Repository<User>;
    return new StudentRecordsService(
      students,
      documents,
      {} as Repository<StudentHealth>,
      {} as Repository<StudentHealthIssue>,
      {} as Repository<HealthIssue>,
      {} as Repository<Vaccination>,
      {} as Repository<BehaviourNote>,
      users,
      files,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
    );
  };

  it('rejects unsupported file formats on add and update while allowing PDF and images', async () => {
    await expect(
      makeService('application/zip').addDocument(1, 1, { type: 'birth_certificate', file_id: 2 }),
    ).rejects.toThrow(AppException);
    await expect(
      makeService('application/vnd.openxmlformats-officedocument.wordprocessingml.document').updateDocument(1, 1, 9, {
        file_id: 2,
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      makeService('application/pdf').addDocument(1, 1, { type: 'birth_certificate', file_id: 2 }),
    ).resolves.toMatchObject({ id: 9, file: null });
    await expect(makeService('image/png').addDocument(1, 1, { type: 'photo', file_id: 2 })).resolves.toMatchObject({
      id: 9,
    });
  });
});

describe('document verification', () => {
  it('needs a reason only when rejecting', async () => {
    expect(await errors(VerifyDocumentDto, { status: 'verified' })).toEqual([]);
    expect(await errors(VerifyDocumentDto, { status: 'rejected' })).toEqual(['remarks']);
    expect(await errors(VerifyDocumentDto, { status: 'rejected', remarks: '   ' })).toEqual(['remarks']);
    expect(await errors(VerifyDocumentDto, { status: 'rejected', remarks: 'Copy is blurred' })).toEqual([]);
    expect(await errors(VerifyDocumentDto, { status: 'pending' })).toEqual(['status']);
  });

  it('has a readable title for every document type', () => {
    expect(Object.values(DOCUMENT_TITLES).every((title) => title.length > 2)).toBe(true);
  });
});

describe('behaviour notes', () => {
  it('needs a category and a short title', async () => {
    expect(await errors(BehaviourInputDto, { category: 'appreciation', title: 'Neat notebook' })).toEqual([]);
    expect(await errors(BehaviourInputDto, { category: 'praise', title: 'Neat notebook' })).toEqual(['category']);
    expect(await errors(BehaviourInputDto, { category: 'concern', title: 'No' })).toEqual(['title']);
  });
});
