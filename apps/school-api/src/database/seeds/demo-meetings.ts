import { EntityManager } from 'typeorm';
import { MeetingCallLog } from '../../modules/meetings/entities/meeting-call-log.entity';
import { MeetingMessage } from '../../modules/meetings/entities/meeting-message.entity';
import { MeetingNote } from '../../modules/meetings/entities/meeting-note.entity';
import {
  Meeting,
  MeetingEndReason,
  MeetingParty,
  MeetingResponse,
  MeetingStatus,
} from '../../modules/meetings/entities/meeting.entity';
import { School } from '../../modules/schools/entities/school.entity';
import { AcademicYear } from '../../modules/setup/entities/academic-year.entity';

interface MeetingPairRow {
  parent_user_id: number;
  student_id: number;
  teacher_user_id: number;
}

interface MeetingSpec {
  title: string;
  agenda: string;
  offsetHours: number;
  durationMinutes: number;
  extendedMinutes?: number;
  scheduledBy: MeetingParty;
  status: MeetingStatus;
  response: MeetingResponse;
  responseNote?: string | null;
  endReason?: MeetingEndReason | null;
  cancelReason?: string | null;
  teacherNote?: { body: string; shared: boolean };
  parentNote?: { body: string; shared: boolean };
  messages?: { party: MeetingParty; body: string }[];
  withCallLogs?: boolean;
}

const MEETING_SPECS: MeetingSpec[] = [
  {
    title: 'Mid-Term Mathematics Progress Review',
    agenda: 'Review unit test scores, fraction problem solving, and daily practice plan.',
    offsetHours: -96,
    durationMinutes: 15,
    scheduledBy: 'teacher',
    status: 'completed',
    response: 'accepted',
    responseNote: 'Happy to join at the scheduled slot.',
    endReason: 'host_ended',
    withCallLogs: true,
    teacherNote: {
      body: 'Student shows strong grasp of geometry; needs 15 minutes of daily arithmetic drills.',
      shared: true,
    },
    parentNote: {
      body: 'Will monitor homework completion every evening after 7 PM.',
      shared: true,
    },
    messages: [
      { party: 'teacher', body: 'Good afternoon! Ready to start when you are.' },
      { party: 'parent', body: 'Joined! Thank you for sharing the worksheet earlier.' },
      { party: 'teacher', body: 'I have shared the follow-up practice plan in notes.' },
    ],
  },
  {
    title: 'Science Project & Lab Readiness',
    agenda: 'Discuss upcoming science exhibition topic and group collaboration.',
    offsetHours: -72,
    durationMinutes: 20,
    extendedMinutes: 5,
    scheduledBy: 'parent',
    status: 'completed',
    response: 'accepted',
    endReason: 'time_up',
    withCallLogs: true,
    teacherNote: {
      body: 'Approved solar water purifier model. Material list shared with the student.',
      shared: true,
    },
    messages: [
      { party: 'parent', body: 'Can we use recycled bottles for the filtration demo?' },
      { party: 'teacher', body: 'Yes, that fits the sustainability rubric well.' },
    ],
  },
  {
    title: 'Reading Fluency & Comprehension Check-in',
    agenda: 'Share reading log feedback and library book recommendations.',
    offsetHours: -48,
    durationMinutes: 15,
    scheduledBy: 'teacher',
    status: 'completed',
    response: 'accepted',
    endReason: 'host_ended',
    withCallLogs: true,
    teacherNote: {
      body: 'Recommended Grade-appropriate historical fiction titles from the school library.',
      shared: false,
    },
    messages: [
      { party: 'teacher', body: 'Reading pace has improved noticeably this month.' },
      { party: 'parent', body: 'Thank you! We will borrow two books this weekend.' },
    ],
  },
  {
    title: 'Attendance & Morning Routine Discussion',
    agenda: 'Follow up on recent late arrivals and bus pickup timing.',
    offsetHours: -30,
    durationMinutes: 15,
    scheduledBy: 'teacher',
    status: 'missed',
    response: 'accepted',
    responseNote: 'Will join from mobile.',
  },
  {
    title: 'Term-2 Exam Preparation Strategy',
    agenda: 'Clarify revision timetable and weak chapters before monthly tests.',
    offsetHours: -24,
    durationMinutes: 15,
    scheduledBy: 'parent',
    status: 'cancelled',
    response: 'declined',
    responseNote: 'Need to reschedule due to travel.',
    cancelReason: 'Parent requested reschedule to next week.',
  },
  {
    title: 'Live PTM: Academic & Behaviour Update',
    agenda: 'Quick 15-minute review of classroom participation and project submission.',
    offsetHours: 0,
    durationMinutes: 15,
    scheduledBy: 'teacher',
    status: 'in_progress',
    response: 'accepted',
    withCallLogs: true,
    messages: [
      { party: 'teacher', body: 'Hi, I am in the meeting room now.' },
      { party: 'parent', body: 'Connecting right away.' },
    ],
  },
  {
    title: 'English Essay Writing Feedback',
    agenda: 'Walk through graded essays and paragraph structuring tips.',
    offsetHours: 3,
    durationMinutes: 15,
    scheduledBy: 'teacher',
    status: 'scheduled',
    response: 'accepted',
    responseNote: 'Confirmed for today afternoon.',
  },
  {
    title: 'Parent Request: Extra Coaching Clarification',
    agenda: 'Ask about remedial classes for Algebra before unit assessments.',
    offsetHours: 6,
    durationMinutes: 15,
    scheduledBy: 'parent',
    status: 'scheduled',
    response: 'pending',
  },
  {
    title: 'Monthly Behaviour & Peer Collaboration Sync',
    agenda: 'Positive reinforcement on teamwork and classroom leadership.',
    offsetHours: 24,
    durationMinutes: 15,
    scheduledBy: 'teacher',
    status: 'scheduled',
    response: 'accepted',
  },
  {
    title: 'Computer Lab & Coding Club Assessment',
    agenda: 'Review Scratch/Python mini-project rubric and showcase date.',
    offsetHours: 48,
    durationMinutes: 20,
    scheduledBy: 'teacher',
    status: 'scheduled',
    response: 'pending',
  },
  {
    title: 'Social Studies Map Work Follow-up',
    agenda: 'Discuss map-pointing accuracy and notebook neatness.',
    offsetHours: 72,
    durationMinutes: 15,
    scheduledBy: 'parent',
    status: 'scheduled',
    response: 'accepted',
  },
  {
    title: 'Sports & Co-Curricular Balance Check',
    agenda: 'Coordinate athletics practice schedule with assignment deadlines.',
    offsetHours: 96,
    durationMinutes: 15,
    scheduledBy: 'teacher',
    status: 'scheduled',
    response: 'pending',
  },
];

export async function seedDemoMeetings(manager: EntityManager, school: School): Promise<void> {
  const schoolId = school.id;
  if (await manager.exists(Meeting, { where: { school_id: schoolId } })) {
    console.log(`Meetings  ${school.code}  meetings already set up: kept`);
    return;
  }

  const year = await manager.findOneBy(AcademicYear, { school_id: schoolId, is_current: true });
  if (!year) {
    console.log(`Meetings  ${school.code}  no active academic year found: skipped`);
    return;
  }

  const pairs: MeetingPairRow[] = await manager.query(
    `SELECT DISTINCT g.user_id AS parent_user_id, e.student_id, ta.teacher_user_id
     FROM student_guardians sg
     JOIN guardians g ON g.id = sg.guardian_id AND g.deleted_at IS NULL AND g.user_id IS NOT NULL
     JOIN students s ON s.id = sg.student_id AND s.deleted_at IS NULL AND s.status = 'active'
     JOIN student_enrollments e ON e.student_id = s.id AND e.academic_year_id = $2 AND e.section_id IS NOT NULL
     JOIN teacher_assignments ta ON ta.section_id = e.section_id AND ta.academic_year_id = $2 AND ta.deleted_at IS NULL
     WHERE s.school_id = $1 AND g.user_id <> ta.teacher_user_id
     ORDER BY e.student_id, ta.teacher_user_id, g.user_id
     LIMIT 30`,
    [schoolId, year.id],
  );

  if (pairs.length === 0) {
    console.log(`Meetings  ${school.code}  no student-parent-teacher pairs found: skipped`);
    return;
  }

  const nowMs = Date.now();
  let meetingCount = 0;
  let noteCount = 0;
  let messageCount = 0;
  let callLogCount = 0;

  for (let i = 0; i < MEETING_SPECS.length; i++) {
    const spec = MEETING_SPECS[i]!;
    const pair = pairs[i % pairs.length]!;
    const studentId = Number(pair.student_id);
    const teacherUserId = Number(pair.teacher_user_id);
    const parentUserId = Number(pair.parent_user_id);

    const scheduledAt =
      spec.status === 'in_progress'
        ? new Date(nowMs - 5 * 60_000)
        : new Date(nowMs + spec.offsetHours * 3_600_000);
    const extendedMinutes = spec.extendedMinutes ?? 0;
    const scheduledEndAt = new Date(
      scheduledAt.getTime() + (spec.durationMinutes + extendedMinutes) * 60_000,
    );

    const creatorId = spec.scheduledBy === 'teacher' ? teacherUserId : parentUserId;
    const responderId = spec.scheduledBy === 'teacher' ? parentUserId : teacherUserId;

    const startedAt =
      spec.status === 'completed' || spec.status === 'in_progress'
        ? new Date(scheduledAt.getTime() + 60_000)
        : null;
    const endedAt =
      spec.status === 'completed'
        ? new Date(scheduledAt.getTime() + (spec.durationMinutes + extendedMinutes - 1) * 60_000)
        : null;

    const meeting = manager.create(Meeting, {
      school_id: schoolId,
      academic_year_id: year.id,
      student_id: studentId,
      teacher_user_id: teacherUserId,
      parent_user_id: parentUserId,
      scheduled_by: spec.scheduledBy,
      title: spec.title,
      agenda: spec.agenda,
      scheduled_at: scheduledAt,
      duration_minutes: spec.durationMinutes,
      scheduled_end_at: scheduledEndAt,
      extended_minutes: extendedMinutes,
      extended_at: extendedMinutes > 0 ? new Date(scheduledAt.getTime() + 12 * 60_000) : null,
      extended_by: extendedMinutes > 0 ? teacherUserId : null,
      status: spec.status,
      response: spec.response,
      responded_at: spec.response === 'pending' ? null : new Date(scheduledAt.getTime() - 2 * 3_600_000),
      response_note: spec.responseNote ?? null,
      channel_name: `sms-demo-${schoolId}-${i + 1}-${nowMs.toString(36)}`,
      started_at: startedAt,
      ended_at: endedAt,
      ended_by: spec.status === 'completed' ? teacherUserId : null,
      end_reason: spec.endReason ?? null,
      cancelled_by: spec.status === 'cancelled' ? responderId : null,
      cancel_reason: spec.cancelReason ?? null,
      created_by: creatorId,
    });

    const saved = await manager.save(Meeting, meeting);
    meetingCount++;

    if (spec.teacherNote) {
      await manager.save(
        MeetingNote,
        manager.create(MeetingNote, {
          school_id: schoolId,
          meeting_id: saved.id,
          author_user_id: teacherUserId,
          author_party: 'teacher',
          body: spec.teacherNote.body,
          shared: spec.teacherNote.shared,
          shared_at: spec.teacherNote.shared ? endedAt ?? new Date() : null,
          created_by: teacherUserId,
        }),
      );
      noteCount++;
    }

    if (spec.parentNote) {
      await manager.save(
        MeetingNote,
        manager.create(MeetingNote, {
          school_id: schoolId,
          meeting_id: saved.id,
          author_user_id: parentUserId,
          author_party: 'parent',
          body: spec.parentNote.body,
          shared: spec.parentNote.shared,
          shared_at: spec.parentNote.shared ? endedAt ?? new Date() : null,
          created_by: parentUserId,
        }),
      );
      noteCount++;
    }

    if (spec.messages) {
      for (const msg of spec.messages) {
        const senderId = msg.party === 'teacher' ? teacherUserId : parentUserId;
        await manager.save(
          MeetingMessage,
          manager.create(MeetingMessage, {
            school_id: schoolId,
            meeting_id: saved.id,
            sender_user_id: senderId,
            sender_party: msg.party,
            body: msg.body,
            file_id: null,
            created_by: senderId,
          }),
        );
        messageCount++;
      }
    }

    if (spec.withCallLogs && startedAt) {
      const teacherLog = manager.create(MeetingCallLog, {
        school_id: schoolId,
        meeting_id: saved.id,
        user_id: teacherUserId,
        party: 'teacher',
        platform: 'android',
        source: 'agora',
        joined_at: startedAt,
        confirmed_at: new Date(startedAt.getTime() + 2_000),
        left_at: endedAt,
        leave_reason: endedAt ? 'quit' : null,
      });
      const parentLog = manager.create(MeetingCallLog, {
        school_id: schoolId,
        meeting_id: saved.id,
        user_id: parentUserId,
        party: 'parent',
        platform: 'ios',
        source: 'agora',
        joined_at: new Date(startedAt.getTime() + 18_000),
        confirmed_at: new Date(startedAt.getTime() + 20_000),
        left_at: endedAt ? new Date(endedAt.getTime() - 10_000) : null,
        leave_reason: endedAt ? 'quit' : null,
      });
      await manager.save(MeetingCallLog, [teacherLog, parentLog]);
      callLogCount += 2;
    }
  }

  console.log(
    `Meetings  ${school.code}  ${meetingCount} meetings, ${noteCount} notes, ${messageCount} messages, ${callLogCount} call logs seeded`,
  );
}
