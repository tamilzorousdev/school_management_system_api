import { randomUUID } from 'node:crypto';
import { EntityManager } from 'typeorm';
import {
  BroadcastStatus,
  DeliveryStatus,
  EmergencyAudience,
  EmergencyBroadcast,
  EmergencyCategory,
  EmergencyChannel,
  EmergencyMessageTemplate,
  EmergencyRecipient,
  EmergencySeverity,
  EndReason,
  ExpiryUnit,
  RecipientKind,
  RecipientStudent,
  StaffGroup,
} from '../../modules/emergency/entities/emergency.entity';
import { School } from '../../modules/schools/entities/school.entity';

interface ParentRecipientRow {
  user_id: number | null;
  guardian_id: number;
  name: string;
  mobile: string | null;
  student_id: number;
  student_name: string;
  section_label: string | null;
}

interface StaffRecipientRow {
  user_id: number;
  name: string;
  mobile: string | null;
  role_code: string;
}

interface BroadcastSpec {
  key: string;
  title: string;
  message: string;
  titleTa?: string;
  messageTa?: string;
  category: EmergencyCategory;
  severity: EmergencySeverity;
  audience: EmergencyAudience;
  staffGroups?: StaffGroup[];
  channels: EmergencyChannel[];
  status: BroadcastStatus;
  offsetHours: number;
  sendAtOffsetHours?: number;
  expiryValue?: number;
  expiryUnit?: ExpiryUnit;
  endReason?: EndReason;
  reviewNote?: string;
  followUpOfKey?: string;
  includeRecipients?: boolean;
  includeFailedSample?: boolean;
}

const TEMPLATES: {
  category: EmergencyCategory;
  severity: EmergencySeverity;
  title: string;
  message: string;
  title_ta: string;
  message_ta: string;
}[] = [
  {
    category: 'weather',
    severity: 'critical',
    title: 'Heavy Rain Holiday Declared',
    message:
      'Due to heavy rainfall and waterlogging alerts, the school will remain closed today. All classes and bus routes are suspended.',
    title_ta: 'கனமழை காரணமாக பள்ளி விடுமுறை',
    message_ta:
      'கனமழை எச்சரிக்கை காரணமாக இன்று பள்ளிக்கு விடுமுறை அறிவிக்கப்படுகிறது. அனைத்து வகுப்புகளும் பள்ளி பேருந்துகளும் இயங்காது.',
  },
  {
    category: 'transport',
    severity: 'warning',
    title: 'School Bus Route Delay',
    message:
      'Morning bus service is delayed by 20–25 minutes due to traffic congestion on the main highway. Please wait at your designated stop.',
    title_ta: 'பள்ளி பேருந்து தாமதம்',
    message_ta:
      'போக்குவரத்து நெரிசல் காரணமாக காலை பள்ளி பேருந்து 20–25 நிமிடங்கள் தாமதமாக வரும். தயவுசெய்து நிறுத்தத்தில் காத்திருக்கவும்.',
  },
  {
    category: 'school_closed',
    severity: 'warning',
    title: 'Early Dismissal Notice',
    message:
      'School will close early at 1:30 PM today. Afternoon buses will depart at 1:45 PM; parents picking up students should arrive by 1:30 PM.',
    title_ta: 'பள்ளி முன்கூட்டியே முடியும் அறிவிப்பு',
    message_ta:
      'இன்று மதியம் 1:30 மணிக்கு பள்ளி முடியும். பள்ளி பேருந்துகள் 1:45 மணிக்கு புறப்படும்.',
  },
  {
    category: 'health',
    severity: 'info',
    title: 'Seasonal Health & Hydration Advisory',
    message:
      'Parents are requested to send a labelled water bottle and light cotton uniform items during peak summer heat.',
    title_ta: 'உடல்நலம் மற்றும் குடிநீர் அறிவுறுத்தல்',
    message_ta:
      'வெயில் காலம் காரணமாக மாணவர்கள் குடிநீர் பாட்டிலுடன் வருமாறு பெற்றோர்கள் அறிவுறுத்தப்படுகிறார்கள்.',
  },
  {
    category: 'security',
    severity: 'info',
    title: 'Scheduled Safety & Evacuation Drill',
    message:
      'A routine campus safety drill will be conducted between 10:30 AM and 11:00 AM today. No action is required from parents.',
    title_ta: 'பாதுகாப்பு பயிற்சி அறிவிப்பு',
    message_ta:
      'இன்று காலை 10:30 முதல் 11:00 வரை வழக்கமான பாதுகாப்பு பயிற்சி நடைபெறும்.',
  },
  {
    category: 'all_clear',
    severity: 'info',
    title: 'All Clear — Normal Schedule Resumes',
    message:
      'The earlier alert has been cleared. All classes, afternoon activities, and transport services are running on normal schedule.',
    title_ta: 'நிலைமை சீரானது — வழக்கம் போல் செயல்படும்',
    message_ta:
      'முன்னர் அறிவிக்கப்பட்ட எச்சரிக்கை விலக்கப்பட்டது. அனைத்து வகுப்புகளும் பேருந்து சேவைகளும் வழக்கம் போல் நடைபெறும்.',
  },
];

const BROADCAST_SPECS: BroadcastSpec[] = [
  {
    key: 'rain-closure',
    title: 'Heavy Rain Alert: Morning Session Delayed by 1 Hour',
    message:
      'Due to overnight rain in the district, school gates will open at 9:15 AM today. School buses will run 1 hour later than usual.',
    titleTa: 'கனமழை எச்சரிக்கை: காலை வகுப்புகள் 1 மணி நேரம் தாமதம்',
    messageTa:
      'இரவு பெய்த கனமழை காரணமாக இன்று பள்ளி 9:15 மணிக்கு தொடங்கும். பேருந்துகள் 1 மணி நேரம் தாமதமாக இயக்கப்படும்.',
    category: 'weather',
    severity: 'critical',
    audience: 'everyone',
    channels: ['push', 'sms'],
    status: 'sent',
    offsetHours: -2,
    expiryValue: 12,
    expiryUnit: 'hours',
    includeRecipients: true,
  },
  {
    key: 'bus-delay',
    title: 'Route 04 & Route 07 Bus Delay (20 mins)',
    message:
      'Road repair near Anna Nagar junction has slowed down Route 04 and Route 07 buses by approximately 20 minutes.',
    titleTa: 'வழித்தடம் 04 & 07 பேருந்து 20 நிமிடம் தாமதம்',
    messageTa:
      'சாலைப் பணி காரணமாக வழித்தடம் 04 மற்றும் 07 பேருந்துகள் சுமார் 20 நிமிடங்கள் தாமதமாக வரும்.',
    category: 'transport',
    severity: 'warning',
    audience: 'parents',
    channels: ['push', 'sms'],
    status: 'partly_failed',
    offsetHours: -18,
    expiryValue: 4,
    expiryUnit: 'hours',
    endReason: 'expired',
    includeRecipients: true,
    includeFailedSample: true,
  },
  {
    key: 'power-maintenance',
    title: 'Scheduled EB Maintenance — Block B',
    message:
      'Generator backup will be active during transformer maintenance between 11:00 AM and 12:30 PM. Labs will operate normally.',
    category: 'other',
    severity: 'info',
    audience: 'staff',
    staffGroups: ['teachers', 'office'],
    channels: ['push'],
    status: 'sent',
    offsetHours: -36,
    expiryValue: 3,
    expiryUnit: 'hours',
    endReason: 'ended',
    includeRecipients: true,
  },
  {
    key: 'power-all-clear',
    title: 'All Clear: Main Power Restored in Block B',
    message:
      'Electricity board maintenance is complete and normal grid power is restored across all classrooms and computer labs.',
    category: 'all_clear',
    severity: 'info',
    audience: 'staff',
    staffGroups: ['teachers', 'office'],
    channels: ['push'],
    status: 'sent',
    offsetHours: -33,
    followUpOfKey: 'power-maintenance',
    includeRecipients: true,
  },
  {
    key: 'health-camp',
    title: 'Annual Vision & Dental Checkup Reminder',
    message:
      'Medical team visits tomorrow for Classes 1 to 8. Parents who opted in may ensure students bring their health card.',
    category: 'health',
    severity: 'info',
    audience: 'classes',
    channels: ['push'],
    status: 'scheduled',
    offsetHours: -1,
    sendAtOffsetHours: 16,
    expiryValue: 1,
    expiryUnit: 'days',
  },
  {
    key: 'gate-check',
    title: 'Strict Gate Pass Check for Early Pickups',
    message:
      'All parents collecting students before 3:30 PM must present the digital gate pass at the main security desk.',
    category: 'security',
    severity: 'warning',
    audience: 'everyone',
    channels: ['push', 'sms'],
    status: 'pending_approval',
    offsetHours: -0.5,
    expiryValue: 6,
    expiryUnit: 'hours',
  },
  {
    key: 'early-close-rejected',
    title: 'Early Dismissal Proposal for Annual Sports Rehearsal',
    message: 'Requesting early dispersal at 2:00 PM for primary classes.',
    category: 'school_closed',
    severity: 'info',
    audience: 'parents',
    channels: ['push'],
    status: 'rejected',
    offsetHours: -72,
    reviewNote: 'Rehearsal shifted to Saturday morning instead of early dismissal.',
  },
  {
    key: 'cancelled-drill',
    title: 'Afternoon Fire Safety Drill Rescheduled',
    message: 'Cancelled due to district inspection visit.',
    category: 'security',
    severity: 'info',
    audience: 'staff',
    staffGroups: ['teachers', 'drivers', 'office'],
    channels: ['push'],
    status: 'cancelled',
    offsetHours: -96,
    reviewNote: 'Rescheduled to next Friday.',
  },
];

function computeExpiresAt(base: Date, value?: number, unit?: ExpiryUnit): Date | null {
  if (!value || !unit) return null;
  const ms = base.getTime();
  switch (unit) {
    case 'seconds':
      return new Date(ms + value * 1_000);
    case 'minutes':
      return new Date(ms + value * 60_000);
    case 'hours':
      return new Date(ms + value * 3_600_000);
    case 'days':
      return new Date(ms + value * 86_400_000);
    case 'months':
      return new Date(ms + value * 30 * 86_400_000);
    case 'years':
      return new Date(ms + value * 365 * 86_400_000);
  }
}

export async function seedDemoEmergency(manager: EntityManager, school: School): Promise<void> {
  const schoolId = school.id;

  const users: { id: number; name: string }[] = await manager.query(
    `SELECT u.id, u.name
     FROM users u
     JOIN user_roles ur ON ur.user_id = u.id
     JOIN roles r ON r.id = ur.role_id
     WHERE u.school_id = $1 AND r.code IN ('ADMIN', 'PRINCIPAL', 'SUPER_ADMIN') AND u.deleted_at IS NULL
     ORDER BY u.id
     LIMIT 2`,
    [schoolId],
  );
  const adminId = users[0]?.id ?? null;

  let templateCount = 0;
  if (!(await manager.exists(EmergencyMessageTemplate, { where: { school_id: schoolId } }))) {
    const templates = TEMPLATES.map((tpl, idx) =>
      manager.create(EmergencyMessageTemplate, {
        school_id: schoolId,
        category: tpl.category,
        severity: tpl.severity,
        title: tpl.title,
        message: tpl.message,
        title_ta: tpl.title_ta,
        message_ta: tpl.message_ta,
        is_active: true,
        sort_order: idx + 1,
        created_by: adminId,
      }),
    );
    await manager.save(EmergencyMessageTemplate, templates);
    templateCount = templates.length;
  }

  if (await manager.exists(EmergencyBroadcast, { where: { school_id: schoolId } })) {
    console.log(`Emergency ${school.code}  broadcasts already set up: kept (${templateCount} templates added)`);
    return;
  }

  const classRows: { id: number }[] = await manager.query(
    `SELECT id FROM classes WHERE school_id = $1 AND deleted_at IS NULL ORDER BY id LIMIT 3`,
    [schoolId],
  );
  const classIds = classRows.map((c) => Number(c.id));

  const parentRows: ParentRecipientRow[] = await manager.query(
    `SELECT g.user_id, g.id AS guardian_id, g.name, g.mobile,
            s.id AS student_id, TRIM(CONCAT(s.first_name, ' ', COALESCE(s.last_name, ''))) AS student_name,
            CONCAT(c.name, '-', sec.name) AS section_label
     FROM guardians g
     JOIN student_guardians sg ON sg.guardian_id = g.id
     JOIN students s ON s.id = sg.student_id AND s.deleted_at IS NULL AND s.status = 'active'
     LEFT JOIN student_enrollments e ON e.student_id = s.id AND e.status = 'active'
     LEFT JOIN sections sec ON sec.id = e.section_id AND sec.deleted_at IS NULL
     LEFT JOIN classes c ON c.id = sec.class_id AND c.deleted_at IS NULL
     WHERE s.school_id = $1 AND g.deleted_at IS NULL
     ORDER BY g.id, s.id
     LIMIT 40`,
    [schoolId],
  );

  // Deduplicate parents by guardian_id and group their students
  const parentMap = new Map<
    number,
    {
      user_id: number | null;
      guardian_id: number;
      name: string;
      mobile: string | null;
      students: RecipientStudent[];
    }
  >();
  for (const row of parentRows) {
    const gid = Number(row.guardian_id);
    if (!parentMap.has(gid)) {
      parentMap.set(gid, {
        user_id: row.user_id ? Number(row.user_id) : null,
        guardian_id: gid,
        name: row.name,
        mobile: row.mobile,
        students: [],
      });
    }
    const entry = parentMap.get(gid)!;
    if (!entry.students.some((st) => st.id === Number(row.student_id))) {
      entry.students.push({
        id: Number(row.student_id),
        name: row.student_name,
        section: row.section_label ?? null,
      });
    }
  }
  const uniqueParents = Array.from(parentMap.values()).slice(0, 12);

  const staffRows: StaffRecipientRow[] = await manager.query(
    `SELECT DISTINCT ON (u.id) u.id AS user_id, u.name, u.mobile, r.code AS role_code
     FROM users u
     JOIN user_roles ur ON ur.user_id = u.id
     JOIN roles r ON r.id = ur.role_id
     WHERE u.school_id = $1 AND r.code IN ('TEACHER', 'DRIVER', 'STAFF', 'ACCOUNTANT', 'ADMIN') AND u.deleted_at IS NULL
     ORDER BY u.id
     LIMIT 12`,
    [schoolId],
  );

  const nowMs = Date.now();
  const savedByKey = new Map<string, EmergencyBroadcast>();
  let broadcastCount = 0;
  let recipientCount = 0;

  for (const spec of BROADCAST_SPECS) {
    const sentAt = new Date(nowMs + spec.offsetHours * 3_600_000);
    const sendAt =
      spec.sendAtOffsetHours !== undefined ? new Date(nowMs + spec.sendAtOffsetHours * 3_600_000) : null;
    const expiresAt = computeExpiresAt(sentAt, spec.expiryValue, spec.expiryUnit);
    const endedAt =
      spec.endReason === 'expired'
        ? expiresAt
        : spec.endReason
          ? new Date(sentAt.getTime() + 2 * 3_600_000)
          : null;

    const targetList: {
      kind: RecipientKind;
      user_id: number | null;
      guardian_id: number | null;
      name: string;
      mobile: string | null;
      students: RecipientStudent[];
    }[] = [];

    if (spec.includeRecipients) {
      if (spec.audience === 'everyone' || spec.audience === 'parents') {
        for (const p of uniqueParents) {
          targetList.push({
            kind: 'parent',
            user_id: p.user_id,
            guardian_id: p.guardian_id,
            name: p.name,
            mobile: p.mobile,
            students: p.students,
          });
        }
      }
      if (spec.audience === 'everyone' || spec.audience === 'staff') {
        for (const s of staffRows) {
          targetList.push({
            kind: 'staff',
            user_id: Number(s.user_id),
            guardian_id: null,
            name: s.name,
            mobile: s.mobile,
            students: [],
          });
        }
      }
    }

    const isDispatched =
      spec.status === 'sent' || spec.status === 'partly_failed' || spec.status === 'sending';

    const broadcast = manager.create(EmergencyBroadcast, {
      school_id: schoolId,
      batch_id: randomUUID(),
      title: spec.title,
      message: spec.message,
      title_ta: spec.titleTa ?? null,
      message_ta: spec.messageTa ?? null,
      category: spec.category,
      severity: spec.severity,
      audience: spec.audience,
      class_ids: spec.audience === 'classes' && classIds.length > 0 ? classIds : null,
      section_ids: null,
      student_ids: null,
      include_teachers: spec.audience === 'everyone',
      staff_groups: spec.staffGroups ?? null,
      channels: spec.channels,
      status: spec.status,
      total: targetList.length,
      client_id: null,
      follow_up_of: spec.followUpOfKey ? (savedByKey.get(spec.followUpOfKey)?.id ?? null) : null,
      sent_at: sentAt,
      completed_at: isDispatched ? new Date(sentAt.getTime() + 45_000) : null,
      send_at: sendAt,
      expiry_value: spec.expiryValue ?? null,
      expiry_unit: spec.expiryUnit ?? null,
      expires_at: expiresAt,
      ended_at: endedAt,
      end_reason: spec.endReason ?? null,
      ended_by: spec.endReason === 'ended' ? adminId : null,
      reviewed_by:
        spec.status === 'pending_approval' ? null : adminId,
      reviewed_at:
        spec.status === 'pending_approval' ? null : new Date(sentAt.getTime() - 60_000),
      review_note: spec.reviewNote ?? null,
      created_by: adminId,
    });

    const saved = await manager.save(EmergencyBroadcast, broadcast);
    savedByKey.set(spec.key, saved);
    broadcastCount++;

    if (targetList.length > 0) {
      const hasPush = spec.channels.includes('push');
      const hasSms = spec.channels.includes('sms');

      const recipients = targetList.map((t, idx) => {
        const isFailed = Boolean(spec.includeFailedSample && idx % 5 === 4);
        const pushStatus: DeliveryStatus = !hasPush
          ? 'none'
          : t.user_id
            ? 'sent'
            : 'skipped';
        const smsStatus: DeliveryStatus = !hasSms
          ? 'none'
          : !t.mobile
            ? 'skipped'
            : isFailed
              ? 'failed'
              : 'sent';

        const readAt =
          pushStatus === 'sent' && idx % 3 !== 2
            ? new Date(sentAt.getTime() + (idx + 1) * 90_000)
            : null;
        const acknowledgedAt =
          readAt && spec.severity === 'critical' && idx % 2 === 0
            ? new Date(readAt.getTime() + 45_000)
            : null;

        return manager.create(EmergencyRecipient, {
          school_id: schoolId,
          broadcast_id: saved.id,
          kind: t.kind,
          user_id: t.user_id,
          guardian_id: t.guardian_id,
          name: t.name,
          mobile: t.mobile,
          language: idx % 4 === 0 ? 'ta' : 'en',
          students: t.students,
          push_status: pushStatus,
          push_attempts: pushStatus === 'sent' ? 1 : 0,
          push_error: null,
          push_next_at: null,
          sms_status: smsStatus,
          sms_attempts: smsStatus === 'sent' || smsStatus === 'failed' ? 1 : 0,
          sms_error: smsStatus === 'failed' ? 'Carrier DND / unreachable handset' : null,
          sms_next_at: null,
          read_at: readAt,
          acknowledged_at: acknowledgedAt,
        });
      });

      await manager.save(EmergencyRecipient, recipients);
      recipientCount += recipients.length;
    }
  }

  console.log(
    `Emergency ${school.code}  ${templateCount} templates, ${broadcastCount} broadcasts, ${recipientCount} recipients seeded`,
  );
}
