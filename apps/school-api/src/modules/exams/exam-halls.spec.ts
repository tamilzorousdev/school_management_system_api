import { DataSource } from 'typeorm';
import { ExamHallsService, formatHallLabel } from './exam-halls.service';

function serviceWith(responses: unknown[]) {
  const query = jest.fn<Promise<unknown>, [string, unknown[]?]>(async () => responses.shift() ?? []);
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

  it('refuses a door chart for a hall with no seats instead of printing an empty page', async () => {
    const exam = { id: 4, name: 'Term 1', academic_year_id: 2 };
    const { service } = serviceWith([[exam], [{ id: 7 }], [{ name: 'School' }], [exam], []]);
    await expect(service.generateDoorChartPdf(1, 4, 7)).rejects.toMatchObject({
      response: { code: 'NO_ALLOCATIONS' },
    });
  });

  it('prints one door chart per allocated hall when no hall is chosen', async () => {
    const exam = { id: 4, name: 'Term 1', academic_year_id: 2 };
    const seat = (hall_id: number, seat_number: string) => ({
      hall_id,
      seat_number,
      first_name: 'Asha',
      last_name: 'K',
      roll_no: 1,
      class_name: 'LKG',
      section_name: 'A',
      desk_order: 1,
    });
    const { service, query } = serviceWith([
      [exam],
      [{ name: 'School' }],
      [exam],
      [seat(3, 'H3-1'), seat(5, 'H5-1')],
      [
        { id: 3, name: 'Hall 3', capacity: 30 },
        { id: 5, name: 'Hall 5', capacity: 30 },
      ],
    ]);
    const pdf = await service.generateDoorChartPdf(1, 4);
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
    expect(query.mock.calls[4]).toEqual([expect.stringContaining('exam_halls'), [[3, 5], 1]]);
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

  it('rejects duplicate invigilator assignments for the same hall, date, and session', async () => {
    const { service, query } = serviceWith([[{ id: 1 }], [{ id: 10 }], [{ id: 5 }], [{ id: 99, hall_id: 10 }]]);
    await expect(
      service.assignInvigilator(1, 1, { hall_id: 10, teacher_user_id: 5, exam_date: '2026-12-17', session: 'Morning' }),
    ).rejects.toMatchObject({ status: 409, response: { code: 'INVIGILATOR_DUPLICATE' } });
    expect(query).toHaveBeenCalledTimes(4);
  });

  it('rejects assigning the same teacher to another hall at the same date and session', async () => {
    const { service, query } = serviceWith([[{ id: 1 }], [{ id: 11 }], [{ id: 5 }], [{ id: 99, hall_id: 10 }]]);
    await expect(
      service.assignInvigilator(1, 1, { hall_id: 11, teacher_user_id: 5, exam_date: '2026-12-17', session: 'Morning' }),
    ).rejects.toMatchObject({ status: 409, response: { code: 'INVIGILATOR_CONFLICT' } });
    expect(query).toHaveBeenCalledTimes(4);
  });

  it('maps database unique violation 23505 on assignInvigilator to 409 INVIGILATOR_DUPLICATE', async () => {
    let step = 0;
    const responses = [[{ id: 1 }], [{ id: 10 }], [{ id: 5 }], []];
    const query = jest.fn(async () => {
      if (step < responses.length) return responses[step++];
      const err = new Error('duplicate key') as Error & { code?: string };
      err.code = '23505';
      throw err;
    });
    const service = new ExamHallsService({ query } as unknown as DataSource);
    await expect(
      service.assignInvigilator(1, 1, { hall_id: 10, teacher_user_id: 5, exam_date: '2026-12-17', session: 'Morning' }),
    ).rejects.toMatchObject({ status: 409, response: { code: 'INVIGILATOR_DUPLICATE' } });
  });

  it('queries invigilator exam_date as YYYY-MM-DD text instead of raw timezone timestamps', async () => {
    const { service, query } = serviceWith([[{ id: 1 }], [{ id: 2, exam_date: '2026-12-17', session: 'Morning' }]]);
    await expect(service.listInvigilators(1, 1)).resolves.toEqual([
      { id: 2, exam_date: '2026-12-17', session: 'Morning' },
    ]);
    expect(query.mock.calls[1]?.[0]).toContain("TO_CHAR(i.exam_date, 'YYYY-MM-DD')");

    const teacherResult = serviceWith([[{ id: 2, exam_date: '2026-12-17', session: 'Morning' }]]);
    await teacherResult.service.getTeacherInvigilations(1, 5);
    expect(teacherResult.query.mock.calls[0]?.[0]).toContain("TO_CHAR(i.exam_date, 'YYYY-MM-DD')");
  });

  it('omits empty parentheses in hall labels when building and floor are absent', () => {
    expect(formatHallLabel('Room 11', null, null)).toBe('Room 11');
    expect(formatHallLabel('Room 11', '   ', '')).toBe('Room 11');
    expect(formatHallLabel('Room 11', 'Block A', null)).toBe('Room 11 (Block A)');
    expect(formatHallLabel('Room 11', null, '2nd Floor')).toBe('Room 11 (2nd Floor)');
    expect(formatHallLabel('Room 11', 'Block A', '2nd Floor')).toBe('Room 11 (Block A, 2nd Floor)');
  });
});
