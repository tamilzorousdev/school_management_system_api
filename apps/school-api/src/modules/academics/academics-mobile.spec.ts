import { DataSource } from 'typeorm';
import { AuthUser } from '@app/common';
import { FilesService } from '../files/files.service';
import { AcademicsMobileService } from './academics-mobile.service';

type Route = [string, unknown | ((params: unknown[]) => unknown)];

const teacher = { id: 6, school_id: 1, name: 'Priya', roles: ['TEACHER'] } as unknown as AuthUser;

function router(routes: Route[]) {
  const calls: { sql: string; params: unknown[] }[] = [];
  const query = jest.fn(async (sql: string, params: unknown[] = []) => {
    calls.push({ sql, params });
    const hit = routes.find(([needle]) => sql.includes(needle));
    if (!hit) return [];
    return typeof hit[1] === 'function' ? (hit[1] as (p: unknown[]) => unknown)(params) : hit[1];
  });
  return { query, calls };
}

const YEAR: Route = ['FROM academic_years', [{ id: 2 }]];
const SCOPE: Route = [
  'LEFT JOIN teacher_assignments',
  [
    { section_id: 8, class_id: 8, subject_id: 4 },
    { section_id: 9, class_id: 8, subject_id: 4 },
  ],
];

function build(routes: Route[]) {
  const sql = router([...routes, YEAR, SCOPE]);
  const files = {
    assertOwnUpload: jest.fn().mockResolvedValue({}),
    presentMany: jest.fn().mockResolvedValue(new Map()),
  };
  const service = new AcademicsMobileService(
    { query: sql.query } as unknown as DataSource,
    files as unknown as FilesService,
  );
  return { service, files, ...sql };
}

const code = (promise: Promise<unknown>, expected: string) =>
  expect(promise).rejects.toMatchObject({ response: { code: expected } });

describe('AcademicsMobileService teacher syllabus', () => {
  it('returns nothing for a teacher with no subject assignments', async () => {
    const { service } = build([['LEFT JOIN teacher_assignments', []]]);
    expect(await service.teacherSyllabus(teacher, {})).toEqual([]);
  });

  it('filters units by my class and subject pairs', async () => {
    const { service, calls } = build([['FROM syllabus_units su', []]]);
    await service.teacherSyllabus(teacher, {});
    const unitQuery = calls.find((call) => call.sql.includes('FROM syllabus_units su'))!;
    expect(unitQuery.params).toEqual([1, 2, [8], [4]]);
    expect(unitQuery.sql).toContain('unnest');
  });

  it('refuses progress on a unit of a subject I do not teach', async () => {
    const { service } = build([['SELECT class_id, subject_id FROM syllabus_units', [{ class_id: 8, subject_id: 1 }]]]);
    await code(service.updateProgress(teacher, 5, 40), 'NOT_YOUR_SUBJECT');
  });

  it('reports a unit that is not in this year', async () => {
    const { service } = build([]);
    await code(service.updateProgress(teacher, 5, 40), 'UNIT_NOT_FOUND');
  });

  it('saves progress for my subject', async () => {
    const { service, calls } = build([
      ['SELECT class_id, subject_id FROM syllabus_units', [{ class_id: 8, subject_id: 4 }]],
      [
        'FROM syllabus_units su',
        [
          {
            id: 5,
            class_id: 8,
            class_name: '6',
            subject_id: 4,
            subject_name: 'Maths',
            unit_number: 1,
            unit_name: 'Fractions',
            description: null,
            total_planned_hours: '10.00',
            is_completed: false,
            completion_percentage: '60.00',
          },
        ],
      ],
    ]);
    const unit = await service.updateProgress(teacher, 5, 60);
    expect(calls.some((call) => call.sql.startsWith('UPDATE syllabus_units') && call.params[0] === 60)).toBe(true);
    expect(unit).toMatchObject({ id: 5, total_planned_hours: 10, completion_percentage: 60, is_completed: false });
  });
});

describe('AcademicsMobileService lesson plans', () => {
  const input = { unit_id: 5, section_id: 8, planned_date: '2026-12-03', topic: 'Fractions' };
  const unit = (subjectId: number, classId = 8): Route => [
    'SELECT id, class_id, subject_id FROM syllabus_units',
    [{ id: 5, class_id: classId, subject_id: subjectId }],
  ];
  const section = (classId = 8): Route => ['SELECT id, class_id FROM sections', [{ id: 8, class_id: classId }]];
  const plan = (status: string, owner = 6): Route[] => [
    [
      'FROM lesson_plans lp',
      [
        {
          id: 3,
          unit_id: 5,
          unit_name: 'Fractions',
          subject_name: 'Maths',
          section_id: 8,
          class_name: '6',
          section_name: 'A',
          teacher_name: 'Priya',
          planned_date: '2026-12-03',
          topic: 'Fractions',
          learning_objectives: null,
          teaching_aid: null,
          homework_assigned: null,
          status,
          review_notes: null,
        },
      ],
    ],
    ['SELECT teacher_user_id FROM lesson_plans', [{ teacher_user_id: owner }]],
  ];

  it('refuses a section I do not teach', async () => {
    const { service } = build([unit(4)]);
    await code(service.createLessonPlan(teacher, { ...input, section_id: 77 }), 'NOT_YOUR_SECTION');
  });

  it('refuses a unit of another subject', async () => {
    const { service } = build([unit(1), section()]);
    await code(service.createLessonPlan(teacher, input), 'NOT_YOUR_SUBJECT');
  });

  it('refuses a unit of another class', async () => {
    const { service } = build([unit(4, 3), section()]);
    await code(service.createLessonPlan(teacher, input), 'VALIDATION_FAILED');
  });

  it('refuses a unit that does not exist this year', async () => {
    const { service } = build([section()]);
    await code(service.createLessonPlan(teacher, input), 'UNIT_NOT_FOUND');
  });

  it('creates a draft with me as the teacher', async () => {
    const { service, calls } = build([unit(4), section(), ['INSERT INTO lesson_plans', [{ id: 3 }]], ...plan('draft')]);
    const created = await service.createLessonPlan(teacher, input);
    const insert = calls.find((call) => call.sql.includes('INSERT INTO lesson_plans'))!;
    expect(insert.params).toEqual([1, 5, 6, 8, '2026-12-03', 'Fractions', null, null, null, 'draft']);
    expect(created.status).toBe('draft');
  });

  it('keeps a submitted status when asked', async () => {
    const { service, calls } = build([
      unit(4),
      section(),
      ['INSERT INTO lesson_plans', [{ id: 3 }]],
      ...plan('submitted'),
    ]);
    await service.createLessonPlan(teacher, { ...input, status: 'submitted' });
    expect(calls.find((call) => call.sql.includes('INSERT INTO lesson_plans'))!.params[9]).toBe('submitted');
  });

  it('refuses to touch another teacher’s plan', async () => {
    const { service } = build(plan('draft', 99));
    await code(service.updateLessonPlan(teacher, 3, { topic: 'x1' }), 'NOT_YOUR_PLAN');
  });

  it('reports a missing plan', async () => {
    const { service } = build([]);
    await code(service.updateLessonPlan(teacher, 3, { topic: 'x1' }), 'PLAN_NOT_FOUND');
  });

  it('refuses completing a plan the school has not approved', async () => {
    const { service } = build(plan('submitted'));
    await code(service.updateLessonPlan(teacher, 3, { status: 'completed' }), 'PLAN_NOT_APPROVED');
  });

  it('locks content and status resets once approved', async () => {
    const { service } = build(plan('approved'));
    await code(service.updateLessonPlan(teacher, 3, { topic: 'Changed' }), 'PLAN_LOCKED');
    await code(service.updateLessonPlan(teacher, 3, { status: 'draft' }), 'PLAN_LOCKED');
  });

  it('lets an approved plan be marked completed', async () => {
    const { service, calls } = build(plan('approved'));
    await service.updateLessonPlan(teacher, 3, { status: 'completed' });
    const update = calls.find((call) => call.sql.startsWith('UPDATE lesson_plans'))!;
    expect(update.params[5]).toBe('completed');
  });

  it('submits a draft with edits', async () => {
    const { service, calls } = build(plan('draft'));
    await service.updateLessonPlan(teacher, 3, { status: 'submitted', topic: 'Fractions v2' });
    const update = calls.find((call) => call.sql.startsWith('UPDATE lesson_plans'))!;
    expect(update.params.slice(0, 6)).toEqual([null, 'Fractions v2', null, null, null, 'submitted']);
  });

  it('deletes a draft softly and refuses an approved plan', async () => {
    const draft = build(plan('draft'));
    await draft.service.deleteLessonPlan(teacher, 3);
    expect(draft.calls.some((call) => call.sql.includes('SET deleted_at = now()'))).toBe(true);
    const approved = build(plan('approved'));
    await code(approved.service.deleteLessonPlan(teacher, 3), 'PLAN_LOCKED');
  });

  it('lists only my plans', async () => {
    const { service, calls } = build([['FROM lesson_plans lp', []]]);
    await service.teacherLessonPlans(teacher, { section_id: 8, subject_id: 4 });
    const list = calls.find((call) => call.sql.includes('FROM lesson_plans lp'))!;
    expect(list.params).toEqual([1, 6, 8, 4]);
  });
});

describe('AcademicsMobileService study materials', () => {
  const material = { class_id: 8, subject_id: 4, title: 'Worksheet', external_url: 'https://example.com/a' };
  const row = {
    id: 1,
    class_id: 8,
    class_name: '6',
    subject_id: 4,
    subject_name: 'Maths',
    section_id: null,
    unit_id: null,
    unit_name: null,
    title: 'Worksheet',
    description: null,
    material_type: 'link',
    external_url: 'https://example.com/a',
    file_id: null,
    uploader_user_id: 6,
    uploader_name: 'Priya',
    created_at: '2026-12-01T04:30:00.000Z',
  };

  it('needs a file or a link', async () => {
    const { service } = build([]);
    await code(
      service.createMaterial(teacher, { class_id: 8, subject_id: 4, title: 'Worksheet' }),
      'VALIDATION_FAILED',
    );
  });

  it('refuses a subject I do not teach in that class', async () => {
    const { service } = build([]);
    await code(service.createMaterial(teacher, { ...material, subject_id: 1 }), 'NOT_YOUR_SUBJECT');
  });

  it('refuses a section of another class', async () => {
    const { service } = build([['SELECT id, class_id FROM sections', [{ id: 8, class_id: 3 }]]]);
    await code(service.createMaterial(teacher, { ...material, section_id: 8 }), 'VALIDATION_FAILED');
  });

  it('refuses a unit of another subject', async () => {
    const { service } = build([
      ['SELECT id, class_id, subject_id FROM syllabus_units', [{ id: 5, class_id: 8, subject_id: 1 }]],
    ]);
    await code(service.createMaterial(teacher, { ...material, unit_id: 5 }), 'VALIDATION_FAILED');
  });

  it('checks that an uploaded file is my own', async () => {
    const { service, files } = build([
      ['INSERT INTO study_materials', [{ id: 1 }]],
      ['FROM study_materials sm', [{ ...row, file_id: 31 }]],
    ]);
    await service.createMaterial(teacher, { class_id: 8, subject_id: 4, title: 'Notes', file_id: 31 });
    expect(files.assertOwnUpload).toHaveBeenCalledWith(31, 1, 6);
  });

  it('shares a link and marks it as mine', async () => {
    const { service, calls } = build([
      ['INSERT INTO study_materials', [{ id: 1 }]],
      ['FROM study_materials sm', [row]],
    ]);
    const created = await service.createMaterial(teacher, material);
    expect(calls.find((call) => call.sql.includes('INSERT INTO study_materials'))!.params[8]).toBe('link');
    expect(created).toMatchObject({ id: 1, mine: true, external_url: 'https://example.com/a', file_url: null });
  });

  it('lists nothing for a teacher without subjects and marks others’ uploads as not mine', async () => {
    const none = build([['LEFT JOIN teacher_assignments', []]]);
    expect(await none.service.teacherMaterials(teacher, {})).toEqual([]);
    const some = build([['FROM study_materials sm', [{ ...row, uploader_user_id: 99 }]]]);
    expect((await some.service.teacherMaterials(teacher, {}))[0].mine).toBe(false);
  });

  it('only the uploader may delete', async () => {
    const missing = build([]);
    await code(missing.service.deleteMaterial(teacher, 1), 'MATERIAL_NOT_FOUND');
    const other = build([['SELECT uploader_user_id FROM study_materials', [{ uploader_user_id: 99 }]]]);
    await code(other.service.deleteMaterial(teacher, 1), 'NOT_YOUR_MATERIAL');
    const mine = build([['SELECT uploader_user_id FROM study_materials', [{ uploader_user_id: 6 }]]]);
    await mine.service.deleteMaterial(teacher, 1);
    expect(mine.calls.some((call) => call.sql.startsWith('UPDATE study_materials SET deleted_at'))).toBe(true);
  });
});

describe('AcademicsMobileService parent view', () => {
  const place: Route = ['FROM student_enrollments e', [{ academic_year_id: 2, class_id: 8, section_id: 8 }]];

  it('shows nothing for a child without an enrollment', async () => {
    const { service } = build([]);
    expect(await service.childSyllabus(1, 7, {})).toEqual([]);
    expect(await service.childLessonPlans(1, 7, {})).toEqual([]);
    expect(await service.childMaterials(teacher, 1, 7, {})).toEqual([]);
  });

  it('shows the syllabus of the whole class', async () => {
    const { service, calls } = build([place, ['FROM syllabus_units su', []]]);
    await service.childSyllabus(1, 7, { subject_id: 4 });
    const query = calls.find((call) => call.sql.includes('FROM syllabus_units su'))!;
    expect(query.params).toEqual([1, 2, 4, [8]]);
    expect(query.sql).toContain('su.class_id = ANY');
  });

  it('shows only approved or completed plans of the child’s section', async () => {
    const { service, calls } = build([place, ['FROM lesson_plans lp', []]]);
    await service.childLessonPlans(1, 7, {});
    const query = calls.find((call) => call.sql.includes('FROM lesson_plans lp'))!;
    expect(query.params).toEqual([1, 8, ['approved', 'completed']]);
  });

  it('shows materials of the child’s class and section', async () => {
    const { service, calls } = build([place, ['FROM study_materials sm', []]]);
    await service.childMaterials(teacher, 1, 7, { unit_id: 5 });
    const query = calls.find((call) => call.sql.includes('FROM study_materials sm'))!;
    expect(query.params).toEqual([1, 8, 8, 5]);
    expect(query.sql).toContain('sm.section_id IS NULL OR sm.section_id');
  });
});
