import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AppException } from '@app/common';
import { AppConfig } from '../../config/configuration';
import { BankDetailsInputDto, CreateStaffDto } from './dto/staff-input.dto';
import { attentionReasons, averageLoad, experienceYears } from './staff-metrics';
import { StaffService } from './staff.service';

const errors = async <T extends object>(type: new () => T, plain: object) =>
  (await validate(plainToInstance(type, plain), { whitelist: true, forbidNonWhitelisted: true })).map(
    (error) => error.property,
  );

const clean = { load: 24, sections: 4, documents: 2, pending: 0, rejected: 0 };
const teacher = { staff_type: 'teaching' as const, bank_account_last4: '6789', max_periods_per_week: 30 };

describe('teacher attention', () => {
  it('is empty for a teacher with verified documents, bank details and classes', () => {
    expect(attentionReasons(teacher, clean)).toEqual([]);
  });

  it('lists every reason', () => {
    expect(attentionReasons(teacher, { ...clean, pending: 1 })).toEqual(['documents_pending']);
    expect(attentionReasons(teacher, { ...clean, rejected: 1 })).toEqual(['document_rejected']);
    expect(attentionReasons(teacher, { ...clean, documents: 0 })).toEqual(['no_documents']);
    expect(attentionReasons({ ...teacher, bank_account_last4: null }, clean)).toEqual(['bank_missing']);
    expect(attentionReasons(teacher, { ...clean, sections: 0, load: 0 })).toEqual(['no_classes']);
    expect(attentionReasons(teacher, { ...clean, load: 36 })).toEqual(['overloaded']);
  });

  it('does not expect classes from non-teaching staff', () => {
    expect(
      attentionReasons(
        { ...teacher, staff_type: 'non_teaching', max_periods_per_week: 0 },
        { ...clean, sections: 0, load: 0 },
      ),
    ).toEqual([]);
  });
});

describe('teacher numbers', () => {
  it('adds prior experience to full years at the school', () => {
    expect(experienceYears('2019-06-03', 2, '2026-06-02')).toBe(8);
    expect(experienceYears('2019-06-03', 2, '2026-06-03')).toBe(9);
    expect(experienceYears('2026-11-02', 0, '2026-11-02')).toBe(0);
  });

  it('averages load to one decimal', () => {
    expect(averageLoad([24, 30, 7])).toBe(20.3);
    expect(averageLoad([])).toBe(0);
  });
});

describe('staff input rules', () => {
  const base = {
    name: 'Priya Venkatesh',
    mobile: '9000000004',
    role_codes: ['TEACHER'],
    staff_type: 'teaching',
    designation: 'PG Assistant',
  };

  it('accepts a teacher and rejects unknown roles and the super admin role', async () => {
    expect(await errors(CreateStaffDto, base)).toEqual([]);
    expect(await errors(CreateStaffDto, { ...base, role_codes: ['PARENT'] })).toEqual(['role_codes']);
    expect(await errors(CreateStaffDto, { ...base, role_codes: ['SUPER_ADMIN'] })).toEqual(['role_codes']);
    expect(await errors(CreateStaffDto, { ...base, role_codes: [] })).toEqual(['role_codes']);
  });

  it('checks IFSC, account number and PAN formats', async () => {
    const bank = { account_holder: 'Priya', bank_name: 'Indian Bank', ifsc: 'idib000t012', account_no: '6123 4567 89' };
    expect(await errors(BankDetailsInputDto, bank)).toEqual([]);
    expect(plainToInstance(BankDetailsInputDto, bank).ifsc).toBe('IDIB000T012');
    expect(await errors(BankDetailsInputDto, { ...bank, ifsc: 'IDIB1234567' })).toEqual(['ifsc']);
    expect(await errors(BankDetailsInputDto, { ...bank, account_no: '12AB' })).toEqual(['account_no']);
    expect(await errors(BankDetailsInputDto, { ...bank, pan: 'abcpv1234k' })).toEqual([]);
    expect(await errors(BankDetailsInputDto, { ...bank, pan: 'ABC1234' })).toEqual(['pan']);
  });
});

describe('StaffService.insights', () => {
  it('inner-joins st.user on every query so soft-deleted users match StaffService.list', async () => {
    const builders: {
      innerJoin: jest.Mock;
      where: jest.Mock;
      andWhere: jest.Mock;
      setParameters: jest.Mock;
      select: jest.Mock;
      getRawMany: jest.Mock;
      getCount: jest.Mock;
    }[] = [];
    const staffRepo = {
      createQueryBuilder: jest.fn(() => {
        const qb = {
          innerJoin: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          setParameters: jest.fn().mockReturnThis(),
          select: jest.fn().mockReturnThis(),
          getRawMany: jest.fn().mockResolvedValue([{ load: '12' }, { load: '18' }]),
          getCount: jest.fn().mockResolvedValue(2),
        };
        builders.push(qb);
        return qb;
      }),
    };
    const yearsRepo = { findOneBy: jest.fn().mockResolvedValue({ id: 9 }) };
    const service = new StaffService(
      staffRepo as never,
      {} as never,
      {} as never,
      yearsRepo as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
    );

    const insights = await service.insights(1);
    expect(insights).toEqual({
      total_teachers: 2,
      average_load: 15,
      class_teachers: 2,
      need_attention: 2,
      total_staff: 2,
      overloaded: 2,
    });
    expect(builders).toHaveLength(5);
    for (const qb of builders) {
      expect(qb.innerJoin).toHaveBeenCalledWith('st.user', 'u');
      expect(qb.andWhere).toHaveBeenCalledWith(`st.status <> 'resigned'`);
    }
  });
});

describe('StaffService document format validation', () => {
  const makeService = (mimeType: string) => {
    const staffRepo = {
      findOneBy: jest.fn().mockResolvedValue({ id: 42, school_id: 1 }),
      update: jest.fn().mockResolvedValue(undefined),
    };
    const docsRepo = {
      create: jest.fn((value: object) => value),
      save: jest.fn(async (value: object) => ({ id: 7, created_at: new Date(), ...value })),
    };
    const files = {
      assertAttachable: jest.fn().mockResolvedValue({ id: 9, mime_type: mimeType }),
      presentMany: jest.fn().mockResolvedValue(new Map()),
    };
    return new StaffService(
      staffRepo as never,
      docsRepo as never,
      {} as never,
      {} as never,
      {} as never,
      files as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      { timeZone: 'Asia/Kolkata' } as AppConfig,
    );
  };

  it('rejects Excel and Word files on staff document and crew renewal uploads', async () => {
    await expect(
      makeService('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').addDocument(1, 42, {
        type: 'id_proof',
        file_id: 9,
      }),
    ).rejects.toThrow(AppException);
    await expect(
      makeService('application/vnd.openxmlformats-officedocument.wordprocessingml.document').addDocument(1, 42, {
        type: 'id_proof',
        file_id: 9,
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      makeService('application/msword').addRenewal(1, 42, {
        type: 'driving_licence',
        file_id: 9,
        expiry_date: '2027-06-01',
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      makeService('application/pdf').addDocument(1, 42, { type: 'id_proof', file_id: 9 }),
    ).resolves.toMatchObject({ id: 7, type: 'id_proof' });
    await expect(makeService('image/jpeg').addDocument(1, 42, { type: 'id_proof', file_id: 9 })).resolves.toMatchObject(
      { id: 7, type: 'id_proof' },
    );
  });
});
