import { DataSource, Repository } from 'typeorm';
import { AppException, AuthUser } from '@app/common';
import { AlumniRecordsService } from '../alumni/alumni-records.service';
import { AcademicYearsService } from './academic-years.service';
import { AcademicYear } from './entities/academic-year.entity';
import { Term } from './entities/term.entity';

describe('AcademicYearsService date range validation', () => {
  const actor = { id: 1, name: 'Admin', school_id: 1, roles: ['ADMIN'] } as unknown as AuthUser;

  function buildService() {
    const years = { findOneBy: jest.fn() } as unknown as Repository<AcademicYear>;
    const terms = {} as unknown as Repository<Term>;
    const dataSource = {} as unknown as DataSource;
    const alumni = {} as unknown as AlumniRecordsService;
    return new AcademicYearsService(years, terms, dataSource, alumni);
  }

  it('rejects academic years where end_date is on or before start_date with field error on end_date', async () => {
    const service = buildService();
    const err = await service
      .create(1, { name: '2029-30', start_date: '2029-05-10', end_date: '2029-01-01' }, actor)
      .catch((caught: AppException) => caught);

    expect(err).toBeInstanceOf(AppException);
    expect((err as AppException).getStatus()).toBe(400);
    expect((err as AppException).getResponse()).toMatchObject({
      code: 'INVALID_DATE_RANGE',
      message: 'End date must be after the start date',
      errors: [{ field: 'end_date', message: 'End date must be after the start date' }],
    });
  });

  it('rejects academic years where end_date equals start_date', async () => {
    const service = buildService();
    const err = await service
      .create(1, { name: '2029-30', start_date: '2029-06-01', end_date: '2029-06-01' }, actor)
      .catch((caught: AppException) => caught);

    expect(err).toBeInstanceOf(AppException);
    expect((err as AppException).getResponse()).toMatchObject({ code: 'INVALID_DATE_RANGE' });
  });
});
