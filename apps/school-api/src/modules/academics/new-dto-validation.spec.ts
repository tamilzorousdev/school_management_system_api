import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  TransportChangeRequestInputDto,
  TransportChangeRejectDto,
} from '../driver-ops/dto/transport-change-request.dto';
import { AlertQueryDto, RaiseSosDto } from '../tracking/dto/fleet-alert.dto';
import { ALERT_KINDS, EMERGENCY_KINDS, isEmergencyKind } from '../tracking/entities/fleet-alert.entity';
import {
  ParentAcademicsQueryDto,
  SyllabusProgressDto,
  TeacherAcademicsQueryDto,
  TeacherLessonPlanInputDto,
  TeacherLessonPlanUpdateDto,
  TeacherStudyMaterialInputDto,
} from './dto/mobile-academics.dto';

async function fields<T extends object>(type: ClassConstructor<T>, body: object): Promise<string[]> {
  const errors = await validate(plainToInstance(type, body), { whitelist: true, forbidNonWhitelisted: true });
  return errors.map((error) => error.property).sort();
}

describe('emergency kinds', () => {
  it('count SOS, child unwell and accident as one family', () => {
    expect([...EMERGENCY_KINDS]).toEqual(['sos', 'child_unwell', 'accident']);
    expect(ALERT_KINDS.filter(isEmergencyKind)).toEqual(['sos', 'child_unwell', 'accident']);
    expect(isEmergencyKind('overspeed')).toBe(false);
    expect(isEmergencyKind('other')).toBe(false);
  });

  it('are accepted by the SOS button and nothing else is', async () => {
    expect(await fields(RaiseSosDto, {})).toEqual([]);
    for (const kind of EMERGENCY_KINDS) expect(await fields(RaiseSosDto, { kind })).toEqual([]);
    expect(await fields(RaiseSosDto, { kind: 'overspeed' })).toEqual(['kind']);
    expect(await fields(RaiseSosDto, { kind: 'bogus' })).toEqual(['kind']);
  });

  it('can be listed together in the alerts centre', async () => {
    const query = plainToInstance(AlertQueryDto, { emergency: 'true', kind: 'child_unwell' });
    expect(query.emergency).toBe(true);
    expect(await fields(AlertQueryDto, { kind: 'accident' })).toEqual([]);
    expect(await fields(AlertQueryDto, { kind: 'bogus' })).toEqual(['kind']);
  });
});

describe('bus change request input', () => {
  const base = { request_type: 'change', route_id: 2, stop_id: 5, reason: 'Moved house' };

  it('accepts the three request types', async () => {
    for (const request_type of ['join', 'change', 'stop']) {
      expect(await fields(TransportChangeRequestInputDto, { ...base, request_type })).toEqual([]);
    }
    expect(await fields(TransportChangeRequestInputDto, { request_type: 'stop', reason: 'Not needed' })).toEqual([]);
  });

  it('refuses unknown types, short reasons and unknown fields', async () => {
    expect(await fields(TransportChangeRequestInputDto, { ...base, request_type: 'swap' })).toEqual(['request_type']);
    expect(await fields(TransportChangeRequestInputDto, { ...base, reason: 'ab' })).toEqual(['reason']);
    expect(await fields(TransportChangeRequestInputDto, { ...base, reason: '   ' })).toEqual(['reason']);
    expect(await fields(TransportChangeRequestInputDto, { ...base, extra: 1 })).toEqual(['extra']);
    expect(await fields(TransportChangeRequestInputDto, { ...base, mode: 'night' })).toEqual(['mode']);
  });

  it('takes a drop stop, or null for none', async () => {
    expect(await fields(TransportChangeRequestInputDto, { ...base, drop_stop_id: 9, mode: 'both' })).toEqual([]);
    expect(await fields(TransportChangeRequestInputDto, { ...base, drop_stop_id: null })).toEqual([]);
    expect(await fields(TransportChangeRequestInputDto, { ...base, drop_stop_id: 'x' })).toEqual(['drop_stop_id']);
  });

  it('needs a reason of 3 to 255 characters to reject', async () => {
    expect(await fields(TransportChangeRejectDto, { note: 'No seat' })).toEqual([]);
    expect(await fields(TransportChangeRejectDto, { note: 'no' })).toEqual(['note']);
    expect(await fields(TransportChangeRejectDto, { note: 'x'.repeat(256) })).toEqual(['note']);
    expect(await fields(TransportChangeRejectDto, {})).toEqual(['note']);
  });
});

describe('teacher academics input', () => {
  it('bounds syllabus progress to 0 to 100', async () => {
    expect(await fields(SyllabusProgressDto, { completion_percentage: 0 })).toEqual([]);
    expect(await fields(SyllabusProgressDto, { completion_percentage: 100 })).toEqual([]);
    expect(await fields(SyllabusProgressDto, { completion_percentage: 101 })).toEqual(['completion_percentage']);
    expect(await fields(SyllabusProgressDto, { completion_percentage: -1 })).toEqual(['completion_percentage']);
    expect(await fields(SyllabusProgressDto, {})).toEqual(['completion_percentage']);
  });

  it('needs a unit, a section, a date and a topic for a lesson plan', async () => {
    const plan = { unit_id: 5, section_id: 8, planned_date: '2026-12-03', topic: 'Fractions' };
    expect(await fields(TeacherLessonPlanInputDto, plan)).toEqual([]);
    expect(await fields(TeacherLessonPlanInputDto, { ...plan, status: 'submitted' })).toEqual([]);
    expect(await fields(TeacherLessonPlanInputDto, { ...plan, status: 'approved' })).toEqual(['status']);
    expect(await fields(TeacherLessonPlanInputDto, { ...plan, status: 'completed' })).toEqual(['status']);
    expect(await fields(TeacherLessonPlanInputDto, { ...plan, topic: 'x' })).toEqual(['topic']);
    expect(await fields(TeacherLessonPlanInputDto, { ...plan, planned_date: 'tomorrow' })).toEqual(['planned_date']);
    expect(await fields(TeacherLessonPlanInputDto, {})).toEqual(['planned_date', 'section_id', 'topic', 'unit_id']);
  });

  it('lets a plan be marked completed but never approved by the teacher', async () => {
    expect(await fields(TeacherLessonPlanUpdateDto, { status: 'completed' })).toEqual([]);
    expect(await fields(TeacherLessonPlanUpdateDto, { status: 'draft', topic: 'Fractions' })).toEqual([]);
    expect(await fields(TeacherLessonPlanUpdateDto, { status: 'approved' })).toEqual(['status']);
    expect(await fields(TeacherLessonPlanUpdateDto, { review_notes: 'ok' })).toEqual(['review_notes']);
  });

  it('takes a link that has a protocol, or a file id', async () => {
    const material = { class_id: 8, subject_id: 4, title: 'Worksheet' };
    expect(await fields(TeacherStudyMaterialInputDto, { ...material, external_url: 'https://example.com/a' })).toEqual(
      [],
    );
    expect(
      await fields(TeacherStudyMaterialInputDto, { ...material, file_id: 31, material_type: 'worksheet' }),
    ).toEqual([]);
    expect(await fields(TeacherStudyMaterialInputDto, { ...material, external_url: 'example.com' })).toEqual([
      'external_url',
    ]);
    expect(await fields(TeacherStudyMaterialInputDto, { ...material, material_type: 'video2' })).toEqual([
      'material_type',
    ]);
    expect(await fields(TeacherStudyMaterialInputDto, { ...material, file_url: '/x' })).toEqual(['file_url']);
    expect(await fields(TeacherStudyMaterialInputDto, { title: 'x1' })).toEqual(['class_id', 'subject_id']);
  });

  it('reads numeric filters from the query string', async () => {
    const query = plainToInstance(TeacherAcademicsQueryDto, { section_id: '8', subject_id: '4', unit_id: '5' });
    expect(query).toMatchObject({ section_id: 8, subject_id: 4, unit_id: 5 });
    expect(await fields(TeacherAcademicsQueryDto, { section_id: 'abc' })).toEqual(['section_id']);
    expect(await fields(ParentAcademicsQueryDto, { subject_id: '4' })).toEqual([]);
    expect(await fields(ParentAcademicsQueryDto, { section_id: '4' })).toEqual(['section_id']);
  });
});
