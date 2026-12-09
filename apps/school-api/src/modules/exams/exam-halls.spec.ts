import { DataSource } from 'typeorm';
import { ExamHallsService } from './exam-halls.service';

function serviceWith(responses: unknown[]) {
  const query = jest.fn(async () => responses.shift() ?? []);
  const transaction = jest.fn(async (work: (tx: { query: typeof query }) => Promise<void>) => work({ query }));
  const service = new ExamHallsService({ query, transaction } as unknown as DataSource);
  return { service, query, transaction };
}

describe('ExamHallsService school checks', () => {
  it('refuses the invigilators of an exam from another school', async () => {
    const { service, query } = serviceWith([[]]);
    await expect(service.listInvigilators(1, 99)).rejects.toMatchObject({ response: { code: 'EXAM_NOT_FOUND' } });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('refuses an invigilator for an exam of another school before saving', async () => {
    const { service, query } = serviceWith([[]]);
    await expect(
      service.assignInvigilator(1, 99, { hall_id: 1, teacher_user_id: 5, exam_date: '2026-12-10' } as never),
    ).rejects.toMatchObject({ response: { code: 'EXAM_NOT_FOUND' } });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('refuses hall tickets for an unknown exam instead of crashing', async () => {
    const { service } = serviceWith([[]]);
    await expect(service.generateHallTicketsPdf(1, 99)).rejects.toMatchObject({ response: { code: 'EXAM_NOT_FOUND' } });
  });

  it('refuses to clear the seating of an exam from another school', async () => {
    const { service, query } = serviceWith([[]]);
    await expect(service.clearExamSeating(1, 99)).rejects.toMatchObject({ response: { code: 'EXAM_NOT_FOUND' } });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('reports a missing invigilator assignment', async () => {
    const { service } = serviceWith([[{ id: 3 }], [[], 0]]);
    await expect(service.deleteInvigilator(1, 3, 77)).rejects.toMatchObject({
      response: { code: 'INVIGILATOR_NOT_FOUND' },
    });
  });

  it('does not change the default scale when the scale is not in the school', async () => {
    const { service, transaction } = serviceWith([[]]);
    await expect(service.setDefaultGradingScale(1, 50)).rejects.toMatchObject({
      response: { code: 'GRADING_SCALE_NOT_FOUND' },
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('refuses to delete a scale of another school', async () => {
    const { service, query } = serviceWith([[]]);
    await expect(service.deleteGradingScale(1, 50)).rejects.toMatchObject({
      response: { code: 'GRADING_SCALE_NOT_FOUND' },
    });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('returns the updated hall as an object, not an array', async () => {
    const hall = { id: 4, name: 'Hall A' };
    const { service } = serviceWith([[hall], [], [[{ ...hall, name: 'Hall B' }], 1]]);
    await expect(service.updateHall(1, 4, { name: 'Hall B' } as never)).resolves.toEqual({ id: 4, name: 'Hall B' });
  });
});
