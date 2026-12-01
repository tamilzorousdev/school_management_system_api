import { EntityManager } from 'typeorm';
import {
  EventAudience,
  EventRsvp,
  EventStatus,
  EventTarget,
  RSVP_RESPONSES,
  SchoolEvent,
} from '../../modules/events/entities/school-event.entity';
import { School } from '../../modules/schools/entities/school.entity';
import { AcademicYear } from '../../modules/setup/entities/academic-year.entity';
import { todayIn } from '../../shared/dates';
import { addDays } from '../../shared/school-days';

interface EventSpec {
  title: string;
  description: string;
  offsetDays: number;
  startTime: string | null;
  endTime: string | null;
  venue: string;
  audience: EventAudience;
  rsvpRequired: boolean;
  rsvpDeadlineOffsetDays?: number;
  status: EventStatus;
  cancelReason?: string;
}

const EVENT_SPECS: EventSpec[] = [
  {
    title: 'Annual Science & Robotics Expo 2026',
    description:
      'Students from Classes 4 to 10 showcase working science models, robotics prototypes, and sustainability projects. Parents are warmly invited.',
    offsetDays: 5,
    startTime: '09:30',
    endTime: '13:30',
    venue: 'Main Auditorium & Block B Courtyard',
    audience: 'school',
    rsvpRequired: true,
    rsvpDeadlineOffsetDays: 3,
    status: 'published',
  },
  {
    title: 'Inter-House Annual Sports Day',
    description:
      'Track and field finals, march-past parade, relay races, and prize distribution ceremony.',
    offsetDays: 12,
    startTime: '08:30',
    endTime: '15:00',
    venue: 'School Athletics Ground',
    audience: 'school',
    rsvpRequired: true,
    rsvpDeadlineOffsetDays: 9,
    status: 'published',
  },
  {
    title: 'Class 6–8 Parent Orientation: Term-2 Assessment Pattern',
    description:
      'Briefing on competency-based question papers, lab practical rubrics, and holiday project guidelines.',
    offsetDays: 2,
    startTime: '10:30',
    endTime: '12:00',
    venue: 'AV Seminar Hall (2nd Floor)',
    audience: 'classes',
    rsvpRequired: true,
    rsvpDeadlineOffsetDays: 1,
    status: 'published',
  },
  {
    title: 'Book Fair & Storytelling Morning',
    description:
      'Curated children’s book stalls with author read-aloud sessions for primary grades.',
    offsetDays: 18,
    startTime: '09:00',
    endTime: '12:30',
    venue: 'School Library & Reading Lawn',
    audience: 'classes',
    rsvpRequired: false,
    status: 'published',
  },
  {
    title: 'Founders Day & Cultural Evening',
    description:
      'Classical music, drama, and felicitation of academic toppers.',
    offsetDays: -14,
    startTime: '16:30',
    endTime: '19:00',
    venue: 'Open Air Amphitheatre',
    audience: 'school',
    rsvpRequired: true,
    rsvpDeadlineOffsetDays: -16,
    status: 'published',
  },
  {
    title: 'Cyber Safety & Digital Wellness Workshop',
    description:
      'Interactive session on safe internet habits and screen-time balance for students and parents.',
    offsetDays: -7,
    startTime: '11:00',
    endTime: '12:30',
    venue: 'Conference Room A',
    audience: 'classes',
    rsvpRequired: true,
    rsvpDeadlineOffsetDays: -9,
    status: 'published',
  },
  {
    title: 'Summer Art & Craft Exhibition',
    description:
      'Draft event for displaying student paintings, clay pottery, and origami crafts.',
    offsetDays: 26,
    startTime: '10:00',
    endTime: '13:00',
    venue: 'Art Studio Gallery',
    audience: 'school',
    rsvpRequired: true,
    rsvpDeadlineOffsetDays: 22,
    status: 'draft',
  },
  {
    title: 'Outdoor Botanical Garden Nature Walk',
    description:
      'Guided ecology walk for middle school students.',
    offsetDays: -4,
    startTime: '08:00',
    endTime: '11:30',
    venue: 'Semmozhi Poonga Botanical Park',
    audience: 'classes',
    rsvpRequired: true,
    status: 'cancelled',
    cancelReason: 'Rescheduled due to heavy morning rain forecast.',
  },
];

export async function seedDemoEvents(manager: EntityManager, school: School): Promise<void> {
  const schoolId = school.id;
  if (await manager.exists(SchoolEvent, { where: { school_id: schoolId } })) {
    console.log(`Events    ${school.code}  school events already set up: kept`);
    return;
  }

  const year = await manager.findOneBy(AcademicYear, { school_id: schoolId, is_current: true });
  if (!year) {
    console.log(`Events    ${school.code}  no active academic year found: skipped`);
    return;
  }

  const adminRows: { id: number }[] = await manager.query(
    `SELECT u.id
     FROM users u
     JOIN user_roles ur ON ur.user_id = u.id
     JOIN roles r ON r.id = ur.role_id
     WHERE u.school_id = $1 AND r.code IN ('ADMIN', 'PRINCIPAL', 'SUPER_ADMIN') AND u.deleted_at IS NULL
     ORDER BY u.id
     LIMIT 1`,
    [schoolId],
  );
  const adminId = adminRows[0]?.id ?? null;

  const classRows: { id: number }[] = await manager.query(
    `SELECT id FROM classes WHERE school_id = $1 AND deleted_at IS NULL ORDER BY id LIMIT 4`,
    [schoolId],
  );
  const classIds = classRows.map((c) => Number(c.id));

  const studentParents: { student_id: number; parent_user_id: number }[] = await manager.query(
    `SELECT DISTINCT ON (s.id) s.id AS student_id, g.user_id AS parent_user_id
     FROM students s
     JOIN student_guardians sg ON sg.student_id = s.id
     JOIN guardians g ON g.id = sg.guardian_id AND g.deleted_at IS NULL AND g.user_id IS NOT NULL
     WHERE s.school_id = $1 AND s.deleted_at IS NULL AND s.status = 'active'
     ORDER BY s.id, sg.is_primary DESC
     LIMIT 20`,
    [schoolId],
  );

  const timeZone = process.env.APP_TIMEZONE ?? 'Asia/Kolkata';
  const today = todayIn(timeZone);
  const nowMs = Date.now();
  const dayMs = 86_400_000;

  let eventCount = 0;
  let targetCount = 0;
  let rsvpCount = 0;

  for (let i = 0; i < EVENT_SPECS.length; i++) {
    const spec = EVENT_SPECS[i]!;
    const eventDate = addDays(today, spec.offsetDays);
    const rsvpDeadline =
      spec.rsvpRequired && spec.rsvpDeadlineOffsetDays !== undefined
        ? new Date(nowMs + spec.rsvpDeadlineOffsetDays * dayMs)
        : null;

    const event = await manager.save(
      SchoolEvent,
      manager.create(SchoolEvent, {
        school_id: schoolId,
        academic_year_id: year.id,
        title: spec.title,
        description: spec.description,
        event_date: eventDate,
        start_time: spec.startTime,
        end_time: spec.endTime,
        venue: spec.venue,
        audience: spec.audience,
        rsvp_required: spec.rsvpRequired,
        rsvp_deadline: rsvpDeadline,
        status: spec.status,
        published_at:
          spec.status === 'published' ? new Date(nowMs - 10 * dayMs) : null,
        cancelled_at:
          spec.status === 'cancelled' ? new Date(nowMs - 2 * dayMs) : null,
        cancel_reason: spec.cancelReason ?? null,
        created_by: adminId,
      }),
    );
    eventCount++;

    if (spec.audience === 'classes' && classIds.length > 0) {
      const targetClasses = classIds.slice(0, 2);
      const targets = targetClasses.map((cid) =>
        manager.create(EventTarget, {
          event_id: event.id,
          class_id: cid,
          section_id: null,
        }),
      );
      await manager.save(EventTarget, targets);
      targetCount += targets.length;
    }

    if (spec.status === 'published' && spec.rsvpRequired && studentParents.length > 0) {
      const count = spec.offsetDays < 0 ? Math.min(14, studentParents.length) : Math.min(10, studentParents.length);
      const rsvps = studentParents.slice(0, count).map((sp, idx) => {
        const respIdx = idx % 5 === 4 ? 1 : idx % 4 === 3 ? 2 : 0; // mostly attending, some maybe, few not_attending
        return manager.create(EventRsvp, {
          event_id: event.id,
          student_id: Number(sp.student_id),
          response: RSVP_RESPONSES[respIdx]!,
          responded_by: Number(sp.parent_user_id),
          responded_at: new Date(nowMs - (idx + 1) * 3_600_000),
        });
      });
      await manager.save(EventRsvp, rsvps);
      rsvpCount += rsvps.length;
    }
  }

  console.log(
    `Events    ${school.code}  ${eventCount} events, ${targetCount} class targets, ${rsvpCount} RSVPs seeded`,
  );
}
