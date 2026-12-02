import { EntityManager } from 'typeorm';
import type { RecipientKind, RecipientStudent, StaffGroup } from '../../modules/emergency/entities/emergency.entity';
import { School } from '../../modules/schools/entities/school.entity';
import { AcademicYear } from '../../modules/setup/entities/academic-year.entity';
import {
  AnswerValue,
  QuestionType,
  Survey,
  SurveyAnswer,
  SurveyAudience,
  SurveyQuestion,
  SurveyRecipient,
  SurveyResponse,
  SurveyStatus,
  SurveyTemplate,
  TemplateQuestion,
} from '../../modules/surveys/entities/survey.entity';

interface ParentRecipientRow {
  user_id: number;
  name: string;
  student_id: number;
  student_name: string;
  section_label: string | null;
}

interface StaffRecipientRow {
  user_id: number;
  name: string;
}

interface QuestionSpec {
  type: QuestionType;
  text: string;
  options: string[];
  is_required: boolean;
  sampleAnswers: AnswerValue[];
}

interface SurveySpec {
  title: string;
  description: string;
  audience: SurveyAudience;
  staffGroups?: StaffGroup[];
  isAnonymous?: boolean;
  perChild?: boolean;
  status: SurveyStatus;
  sentOffsetDays?: number;
  sendAtOffsetDays?: number;
  closesOffsetDays?: number;
  closedOffsetDays?: number;
  responseRate?: number;
  questions: QuestionSpec[];
}

const SURVEY_TEMPLATES: {
  key: string;
  title: string;
  description: string;
  questions: TemplateQuestion[];
}[] = [
  {
    key: 'parent-satisfaction',
    title: 'Parent Satisfaction Survey',
    description: 'Annual check-in on academics, communication, safety, and school facilities.',
    questions: [
      {
        type: 'rating',
        text: 'Overall satisfaction with your child’s learning progress this term',
        options: [],
        is_required: true,
      },
      {
        type: 'single_choice',
        text: 'How clear and timely are updates from class teachers?',
        options: ['Very clear', 'Mostly clear', 'Needs improvement'],
        is_required: true,
      },
      {
        type: 'long_text',
        text: 'Any suggestions for the school team?',
        options: [],
        is_required: false,
      },
    ],
  },
  {
    key: 'field-trip-consent',
    title: 'Field Trip Consent Form',
    description: 'Quick parent permission and emergency contact confirmation for educational excursions.',
    questions: [
      {
        type: 'single_choice',
        text: 'Do you give permission for your child to attend the educational trip?',
        options: ['Yes, I consent', 'No, will not attend'],
        is_required: true,
      },
      {
        type: 'short_text',
        text: 'Any food allergies or medical notes the escort teacher should know?',
        options: [],
        is_required: false,
      },
    ],
  },
  {
    key: 'staff-pd',
    title: 'Staff Training & Workshop Poll',
    description: 'Collect teacher preferences for upcoming professional development sessions.',
    questions: [
      {
        type: 'multi_choice',
        text: 'Which workshop topics would help you most this semester?',
        options: [
          'Interactive Smartboard Tools',
          'Differentiated Assessment',
          'Classroom Wellbeing',
          'AI Lesson Planning',
        ],
        is_required: true,
      },
      {
        type: 'single_choice',
        text: 'Preferred session slot',
        options: ['Friday 2:30 PM', 'Saturday 10:00 AM'],
        is_required: true,
      },
    ],
  },
];

const SURVEY_SPECS: SurveySpec[] = [
  {
    title: 'Term-2 Parent Satisfaction & Communication Survey',
    description:
      'Help us understand how well classroom teaching, homework load, and parent-teacher communication are working for your family.',
    audience: 'parents',
    status: 'open',
    sentOffsetDays: -4,
    closesOffsetDays: 7,
    responseRate: 0.7,
    questions: [
      {
        type: 'rating',
        text: 'How satisfied are you with your child’s academic support this term?',
        options: [],
        is_required: true,
        sampleAnswers: [5, 4, 5, 4, 3, 5, 4],
      },
      {
        type: 'single_choice',
        text: 'How manageable is the daily homework workload?',
        options: ['Just right', 'Too light', 'Slightly heavy', 'Too heavy'],
        is_required: true,
        sampleAnswers: ['Just right', 'Just right', 'Slightly heavy', 'Just right', 'Too light'],
      },
      {
        type: 'multi_choice',
        text: 'Which school communication channels do you use regularly?',
        options: ['Parent App', 'Class Diary', 'PTM Video Calls', 'SMS Alerts'],
        is_required: true,
        sampleAnswers: [
          ['Parent App', 'Class Diary'],
          ['Parent App', 'PTM Video Calls'],
          ['Parent App', 'SMS Alerts'],
          ['Class Diary', 'SMS Alerts'],
        ],
      },
      {
        type: 'long_text',
        text: 'Share one thing the school does well or could improve.',
        options: [],
        is_required: false,
        sampleAnswers: [
          'Teachers respond promptly on diary notes.',
          'More weekly maths practice worksheets would be great.',
          'PTM video calls saved travel time for working parents.',
          'Happy with lab activities and science projects.',
        ],
      },
    ],
  },
  {
    title: 'Birla Planetarium & Science Museum Trip Consent',
    description:
      'Educational excursion scheduled for next Friday (9:00 AM – 3:30 PM). Please submit one response per child.',
    audience: 'classes',
    perChild: true,
    status: 'open',
    sentOffsetDays: -2,
    closesOffsetDays: 5,
    responseRate: 0.65,
    questions: [
      {
        type: 'single_choice',
        text: 'Do you grant permission for your child to join the Science Museum trip?',
        options: ['Yes, I consent', 'No, unable to attend'],
        is_required: true,
        sampleAnswers: ['Yes, I consent', 'Yes, I consent', 'Yes, I consent', 'No, unable to attend'],
      },
      {
        type: 'single_choice',
        text: 'Lunch preference for the excursion day',
        options: ['School packed meal (Veg)', 'Bringing home lunch'],
        is_required: true,
        sampleAnswers: ['School packed meal (Veg)', 'Bringing home lunch'],
      },
      {
        type: 'short_text',
        text: 'Medical / allergy note (leave blank or write None)',
        options: [],
        is_required: false,
        sampleAnswers: ['None', 'Mild dust allergy', 'None', 'No peanut products'],
      },
    ],
  },
  {
    title: 'Teacher PD & Smartboard Workshop Preferences',
    description: 'Vote on the topics and schedule for next month’s faculty development workshop.',
    audience: 'staff',
    staffGroups: ['teachers'],
    status: 'open',
    sentOffsetDays: -3,
    closesOffsetDays: 4,
    responseRate: 0.75,
    questions: [
      {
        type: 'multi_choice',
        text: 'Select up to 2 sessions you would like to attend',
        options: [
          'Smartboard Interactive Quizzes',
          'Competency-Based Rubrics',
          'Student Wellbeing',
          'Lab Safety Refresh',
        ],
        is_required: true,
        sampleAnswers: [
          ['Smartboard Interactive Quizzes', 'Competency-Based Rubrics'],
          ['Student Wellbeing', 'Smartboard Interactive Quizzes'],
          ['Lab Safety Refresh', 'Competency-Based Rubrics'],
        ],
      },
      {
        type: 'single_choice',
        text: 'Preferred time slot',
        options: ['Friday 2:30 PM – 4:00 PM', 'Saturday 10:00 AM – 11:30 AM'],
        is_required: true,
        sampleAnswers: ['Friday 2:30 PM – 4:00 PM', 'Saturday 10:00 AM – 11:30 AM'],
      },
    ],
  },
  {
    title: 'School Bus Safety & Punctuality Feedback',
    description: 'Anonymous feedback on bus driver courtesy, route timing, and vehicle cleanliness.',
    audience: 'parents',
    isAnonymous: true,
    status: 'closed',
    sentOffsetDays: -20,
    closesOffsetDays: -5,
    closedOffsetDays: -5,
    responseRate: 0.8,
    questions: [
      {
        type: 'rating',
        text: 'Rate overall punctuality of your child’s school bus',
        options: [],
        is_required: true,
        sampleAnswers: [5, 4, 4, 5, 3, 4],
      },
      {
        type: 'single_choice',
        text: 'How clean and well-maintained is the bus interior?',
        options: ['Excellent', 'Good', 'Fair', 'Needs attention'],
        is_required: true,
        sampleAnswers: ['Excellent', 'Good', 'Good', 'Excellent'],
      },
      {
        type: 'number',
        text: 'Average wait time at stop (minutes)',
        options: [],
        is_required: false,
        sampleAnswers: [3, 5, 2, 4, 8],
      },
    ],
  },
  {
    title: 'Annual Sports Day Volunteer & Seating Form',
    description: 'Scheduled survey to confirm parent attendance count and volunteer interest for Annual Sports Day.',
    audience: 'everyone',
    status: 'scheduled',
    sendAtOffsetDays: 2,
    closesOffsetDays: 12,
    questions: [
      {
        type: 'number',
        text: 'How many family members will attend Annual Sports Day?',
        options: [],
        is_required: true,
        sampleAnswers: [2],
      },
      {
        type: 'single_choice',
        text: 'Would you like to volunteer at a refreshment or first-aid booth?',
        options: ['Yes, morning shift', 'Yes, afternoon shift', 'No, attending as guest'],
        is_required: true,
        sampleAnswers: ['No, attending as guest'],
      },
    ],
  },
  {
    title: 'Summer Activity Camp & Hobby Club Sign-up',
    description: 'Draft form to gauge student interest in Robotics, Chess, Classical Music, and Athletics clubs.',
    audience: 'parents',
    status: 'draft',
    closesOffsetDays: 20,
    questions: [
      {
        type: 'multi_choice',
        text: 'Which clubs is your child interested in joining?',
        options: ['Robotics & Coding', 'Chess Academy', 'Art & Craft', 'Athletics'],
        is_required: true,
        sampleAnswers: [['Robotics & Coding', 'Chess Academy']],
      },
      {
        type: 'date',
        text: 'Preferred camp start week',
        options: [],
        is_required: false,
        sampleAnswers: ['2026-04-15'],
      },
    ],
  },
];

export async function seedDemoSurveys(manager: EntityManager, school: School): Promise<void> {
  const schoolId = school.id;

  const year = await manager.findOneBy(AcademicYear, { school_id: schoolId, is_current: true });
  if (!year) {
    console.log(`Surveys   ${school.code}  no active academic year found: skipped`);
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

  let templateCount = 0;
  if (!(await manager.exists(SurveyTemplate, { where: { school_id: schoolId } }))) {
    const templates = SURVEY_TEMPLATES.map((t, idx) =>
      manager.create(SurveyTemplate, {
        school_id: schoolId,
        key: t.key,
        title: t.title,
        description: t.description,
        questions: t.questions,
        is_active: true,
        sort_order: idx + 1,
        created_by: adminId,
      }),
    );
    await manager.save(SurveyTemplate, templates);
    templateCount = templates.length;
  }

  if (await manager.exists(Survey, { where: { school_id: schoolId } })) {
    console.log(`Surveys   ${school.code}  surveys already set up: kept (${templateCount} templates added)`);
    return;
  }

  const classRows: { id: number }[] = await manager.query(
    `SELECT id FROM classes WHERE school_id = $1 AND deleted_at IS NULL ORDER BY id LIMIT 3`,
    [schoolId],
  );
  const classIds = classRows.map((c) => Number(c.id));

  const parentRows: ParentRecipientRow[] = await manager.query(
    `SELECT g.user_id, g.name,
            s.id AS student_id,
            TRIM(CONCAT(s.first_name, ' ', COALESCE(s.last_name, ''))) AS student_name,
            CONCAT(c.name, '-', sec.name) AS section_label
     FROM guardians g
     JOIN student_guardians sg ON sg.guardian_id = g.id
     JOIN students s ON s.id = sg.student_id AND s.deleted_at IS NULL AND s.status = 'active'
     LEFT JOIN student_enrollments e ON e.student_id = s.id AND e.academic_year_id = $2
     LEFT JOIN sections sec ON sec.id = e.section_id AND sec.deleted_at IS NULL
     LEFT JOIN classes c ON c.id = sec.class_id AND c.deleted_at IS NULL
     WHERE s.school_id = $1 AND g.deleted_at IS NULL AND g.user_id IS NOT NULL
     ORDER BY g.user_id, s.id
     LIMIT 40`,
    [schoolId, year.id],
  );

  const parentMap = new Map<number, { user_id: number; name: string; students: RecipientStudent[] }>();
  for (const r of parentRows) {
    const uid = Number(r.user_id);
    if (!parentMap.has(uid)) {
      parentMap.set(uid, { user_id: uid, name: r.name, students: [] });
    }
    const p = parentMap.get(uid)!;
    if (!p.students.some((st) => st.id === Number(r.student_id))) {
      p.students.push({
        id: Number(r.student_id),
        name: r.student_name,
        section: r.section_label ?? null,
      });
    }
  }
  const uniqueParents = Array.from(parentMap.values()).slice(0, 12);

  const staffRows: StaffRecipientRow[] = await manager.query(
    `SELECT DISTINCT ON (u.id) u.id AS user_id, u.name
     FROM users u
     JOIN user_roles ur ON ur.user_id = u.id
     JOIN roles r ON r.id = ur.role_id
     WHERE u.school_id = $1 AND r.code IN ('TEACHER', 'STAFF', 'DRIVER', 'ACCOUNTANT') AND u.deleted_at IS NULL
     ORDER BY u.id
     LIMIT 10`,
    [schoolId],
  );

  const nowMs = Date.now();
  const dayMs = 86_400_000;
  let surveyCount = 0;
  let questionCount = 0;
  let recipientCount = 0;
  let responseCount = 0;

  for (const spec of SURVEY_SPECS) {
    const sentAt = spec.sentOffsetDays !== undefined ? new Date(nowMs + spec.sentOffsetDays * dayMs) : null;
    const sendAt = spec.sendAtOffsetDays !== undefined ? new Date(nowMs + spec.sendAtOffsetDays * dayMs) : null;
    const closesAt = spec.closesOffsetDays !== undefined ? new Date(nowMs + spec.closesOffsetDays * dayMs) : null;
    const closedAt = spec.closedOffsetDays !== undefined ? new Date(nowMs + spec.closedOffsetDays * dayMs) : null;

    const survey = await manager.save(
      Survey,
      manager.create(Survey, {
        school_id: schoolId,
        academic_year_id: year.id,
        title: spec.title,
        description: spec.description,
        audience: spec.audience,
        class_ids: spec.audience === 'classes' && classIds.length > 0 ? classIds : null,
        section_ids: null,
        staff_groups: spec.staffGroups ?? null,
        is_anonymous: Boolean(spec.isAnonymous),
        per_child: Boolean(spec.perChild),
        status: spec.status,
        send_at: sendAt,
        closes_at: closesAt,
        sent_at: sentAt,
        closed_at: closedAt,
        reminder_sent_at: null,
        created_by: adminId,
      }),
    );
    surveyCount++;

    const savedQuestions: { entity: SurveyQuestion; spec: QuestionSpec }[] = [];
    for (let qi = 0; qi < spec.questions.length; qi++) {
      const qSpec = spec.questions[qi]!;
      const q = await manager.save(
        SurveyQuestion,
        manager.create(SurveyQuestion, {
          school_id: schoolId,
          survey_id: survey.id,
          type: qSpec.type,
          text: qSpec.text,
          options: qSpec.options,
          is_required: qSpec.is_required,
          sort_order: qi + 1,
        }),
      );
      savedQuestions.push({ entity: q, spec: qSpec });
      questionCount++;
    }

    if (spec.status !== 'open' && spec.status !== 'closed') {
      continue;
    }

    const targets: {
      user_id: number;
      student_id: number | null;
      kind: RecipientKind;
      name: string;
      students: RecipientStudent[];
    }[] = [];

    if (spec.audience === 'parents' || spec.audience === 'classes' || spec.audience === 'everyone') {
      for (const p of uniqueParents) {
        if (spec.perChild && p.students.length > 0) {
          for (const st of p.students.slice(0, 1)) {
            targets.push({
              user_id: p.user_id,
              student_id: st.id,
              kind: 'parent',
              name: p.name,
              students: [st],
            });
          }
        } else {
          targets.push({
            user_id: p.user_id,
            student_id: null,
            kind: 'parent',
            name: p.name,
            students: p.students,
          });
        }
      }
    }

    if (spec.audience === 'staff' || spec.audience === 'everyone') {
      for (const s of staffRows) {
        if (!targets.some((t) => t.user_id === Number(s.user_id))) {
          targets.push({
            user_id: Number(s.user_id),
            student_id: null,
            kind: 'staff',
            name: s.name,
            students: [],
          });
        }
      }
    }

    const answerCutoff = Math.ceil(targets.length * (spec.responseRate ?? 0.6));

    for (let ri = 0; ri < targets.length; ri++) {
      const t = targets[ri]!;
      const answered = ri < answerCutoff;
      const baseTime = sentAt ?? new Date(nowMs - 2 * dayMs);
      const answeredAt = answered ? new Date(baseTime.getTime() + (ri + 1) * 3_600_000) : null;

      const rec = await manager.save(
        SurveyRecipient,
        manager.create(SurveyRecipient, {
          school_id: schoolId,
          survey_id: survey.id,
          user_id: t.user_id,
          student_id: t.student_id,
          kind: t.kind,
          name: t.name,
          students: t.students,
          notified_at: baseTime,
          reminded_at: !answered ? new Date(baseTime.getTime() + dayMs) : null,
          answered_at: answeredAt,
        }),
      );
      recipientCount++;

      if (answered && answeredAt) {
        const resp = await manager.save(
          SurveyResponse,
          manager.create(SurveyResponse, {
            school_id: schoolId,
            survey_id: survey.id,
            recipient_id: rec.id,
            submitted_at: answeredAt,
          }),
        );
        responseCount++;

        const answers = savedQuestions.map(({ entity, spec: qSpec }) => {
          const val = qSpec.sampleAnswers[ri % qSpec.sampleAnswers.length]!;
          return manager.create(SurveyAnswer, {
            school_id: schoolId,
            response_id: resp.id,
            question_id: entity.id,
            value: val,
          });
        });
        await manager.save(SurveyAnswer, answers);
      }
    }
  }

  console.log(
    `Surveys   ${school.code}  ${templateCount} templates, ${surveyCount} surveys, ${questionCount} questions, ${recipientCount} recipients, ${responseCount} responses seeded`,
  );
}
