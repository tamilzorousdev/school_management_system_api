import { Language } from '../users/entities/user.entity';
import { NotificationCategory } from './entities/notification.entity';
import { SmsMode } from './entities/notification-template.entity';
import { LIBRARY_TEMPLATE_CATALOG, LIBRARY_TEMPLATES } from './library-templates.catalog';
import { INVENTORY_TEMPLATE_CATALOG, INVENTORY_TEMPLATES } from './inventory-templates.catalog';
import { GALLERY_TEMPLATE_CATALOG, GALLERY_TEMPLATES } from './gallery-templates.catalog';
import { HOSTEL_TEMPLATE_CATALOG, HOSTEL_TEMPLATES } from './hostel-templates.catalog';

export const TEMPLATES = {
  SYSTEM_TEST: 'SYSTEM_TEST',
  ACCOUNT_INVITE: 'ACCOUNT_INVITE',
  STUDENT_ABSENT: 'STUDENT_ABSENT',
  LEAVE_STATUS: 'LEAVE_STATUS',
  BUS_STARTED: 'BUS_STARTED',
  BUS_APPROACHING: 'BUS_APPROACHING',
  BUS_ARRIVED: 'BUS_ARRIVED',
  STUDENT_BOARDED: 'STUDENT_BOARDED',
  STUDENT_ALIGHTED: 'STUDENT_ALIGHTED',
  SOS_ALERT: 'SOS_ALERT',
  SOS_ACKNOWLEDGED: 'SOS_ACKNOWLEDGED',
  SOS_RESOLVED: 'SOS_RESOLVED',
  SOS_CANCELLED: 'SOS_CANCELLED',
  SAFETY_ALERT: 'SAFETY_ALERT',
  SAFETY_ALERT_HIGH: 'SAFETY_ALERT_HIGH',
  DIARY_POSTED: 'DIARY_POSTED',
  MEETING_REMINDER: 'MEETING_REMINDER',
  MEETING_SCHEDULED: 'MEETING_SCHEDULED',
  MEETING_CANCELLED: 'MEETING_CANCELLED',
  MEETING_ENDING: 'MEETING_ENDING',
  MEETING_NOTES_SHARED: 'MEETING_NOTES_SHARED',
  DIARY_REJECTED: 'DIARY_REJECTED',
  DIARY_SUBMITTED: 'DIARY_SUBMITTED',
  ONLINE_CLASS_SCHEDULED: 'ONLINE_CLASS_SCHEDULED',
  ONLINE_CLASS_SCHEDULED_PENDING: 'ONLINE_CLASS_SCHEDULED_PENDING',
  ONLINE_CLASS_LINK_READY: 'ONLINE_CLASS_LINK_READY',
  ONLINE_CLASS_REMINDER_TOMORROW: 'ONLINE_CLASS_REMINDER_TOMORROW',
  ONLINE_CLASS_REMINDER_SOON: 'ONLINE_CLASS_REMINDER_SOON',
  ONLINE_CLASS_CANCELLED: 'ONLINE_CLASS_CANCELLED',
  HOD_ATTENDANCE_NUDGE: 'HOD_ATTENDANCE_NUDGE',
  ANNOUNCEMENT: 'ANNOUNCEMENT',
  ANNOUNCEMENT_URGENT: 'ANNOUNCEMENT_URGENT',
  ANNOUNCEMENT_UPDATED: 'ANNOUNCEMENT_UPDATED',
  EVENT_PUBLISHED: 'EVENT_PUBLISHED',
  EVENT_UPDATED: 'EVENT_UPDATED',
  EVENT_CANCELLED: 'EVENT_CANCELLED',
  EVENT_REMINDER: 'EVENT_REMINDER',
  EVENT_RSVP_REMINDER: 'EVENT_RSVP_REMINDER',
  CHAT_MESSAGE: 'CHAT_MESSAGE',
  STAFF_LEAVE_STATUS: 'STAFF_LEAVE_STATUS',
  LEAVE_APPROVAL_NEEDED: 'LEAVE_APPROVAL_NEEDED',
  SUBSTITUTE_ASSIGNED: 'SUBSTITUTE_ASSIGNED',
  SUBSTITUTE_DECLINED: 'SUBSTITUTE_DECLINED',
  PAYSLIP_READY: 'PAYSLIP_READY',
  FEE_DUE: 'FEE_DUE',
  FEE_OVERDUE: 'FEE_OVERDUE',
  FEE_DUE_SOON: 'FEE_DUE_SOON',
  FEE_APPROVAL_NEEDED: 'FEE_APPROVAL_NEEDED',
  FEE_REQUEST_APPROVED: 'FEE_REQUEST_APPROVED',
  FEE_REQUEST_REJECTED: 'FEE_REQUEST_REJECTED',
  FEE_REFUND_PAID: 'FEE_REFUND_PAID',
  FEE_PAYMENT_RECEIVED: 'FEE_PAYMENT_RECEIVED',
  FEE_PAYMENT_REVERSED: 'FEE_PAYMENT_REVERSED',
  FEE_LATE_FEE: 'FEE_LATE_FEE',
  FEE_DUE_DATE_CHANGED: 'FEE_DUE_DATE_CHANGED',
  FEE_FINE_APPROVAL_NEEDED: 'FEE_FINE_APPROVAL_NEEDED',
  FEE_FINE_APPROVED: 'FEE_FINE_APPROVED',
  FEE_FINE_REJECTED: 'FEE_FINE_REJECTED',
  FEE_FINE_CHARGED: 'FEE_FINE_CHARGED',
  TRANSPORT_FEE_UPDATED: 'TRANSPORT_FEE_UPDATED',
  FLEET_DOCUMENT_EXPIRY: 'FLEET_DOCUMENT_EXPIRY',
  TRANSPORT_ASSIGNED: 'TRANSPORT_ASSIGNED',
  TRANSPORT_REMOVED: 'TRANSPORT_REMOVED',
  TRANSPORT_CHANGE_REQUESTED: 'TRANSPORT_CHANGE_REQUESTED',
  TRANSPORT_CHANGE_DECIDED: 'TRANSPORT_CHANGE_DECIDED',
  BUS_RIDER_CHANGED: 'BUS_RIDER_CHANGED',
  CREW_DOCUMENT_EXPIRY: 'CREW_DOCUMENT_EXPIRY',
  CREW_DOCUMENT_EXPIRY_SELF: 'CREW_DOCUMENT_EXPIRY_SELF',
  CREW_BLOCKED: 'CREW_BLOCKED',
  CREW_DOCUMENT_UPLOADED: 'CREW_DOCUMENT_UPLOADED',
  STAFF_MISSED_PUNCH_REQUESTED: 'STAFF_MISSED_PUNCH_REQUESTED',
  STAFF_MISSED_PUNCH_APPROVED: 'STAFF_MISSED_PUNCH_APPROVED',
  STAFF_MISSED_PUNCH_REJECTED: 'STAFF_MISSED_PUNCH_REJECTED',
  FLEET_DOCUMENT_EXPIRY_URGENT: 'FLEET_DOCUMENT_EXPIRY_URGENT',
  CREW_DOCUMENT_EXPIRY_URGENT: 'CREW_DOCUMENT_EXPIRY_URGENT',
  BUS_DOCUMENT_EXPIRY_DRIVER: 'BUS_DOCUMENT_EXPIRY_DRIVER',
  TRANSPORT_CHANGED: 'TRANSPORT_CHANGED',
  VEHICLE_FAULT: 'VEHICLE_FAULT',
  GATE_PASS_REQUESTED: 'GATE_PASS_REQUESTED',
  GATE_PASS_DECIDED: 'GATE_PASS_DECIDED',
  GATE_RELEASED: 'GATE_RELEASED',
  GATE_EMERGENCY: 'GATE_EMERGENCY',
  GATE_CONSENT_NEEDED: 'GATE_CONSENT_NEEDED',
  GATE_CONSENT_GIVEN: 'GATE_CONSENT_GIVEN',
  GATE_REQUEST_ANSWERED: 'GATE_REQUEST_ANSWERED',
  GATE_NO_ANSWER: 'GATE_NO_ANSWER',
  GATE_MANUAL_RELEASE: 'GATE_MANUAL_RELEASE',
  GATE_BLOCKED_PERSON: 'GATE_BLOCKED_PERSON',
  GATE_PASS_RETURNED: 'GATE_PASS_RETURNED',
  GATE_PASS_OVERDUE: 'GATE_PASS_OVERDUE',
  VISITOR_WAITING: 'VISITOR_WAITING',
  VISITOR_ANSWERED: 'VISITOR_ANSWERED',
  VISITOR_ARRIVED: 'VISITOR_ARRIVED',
  VISITOR_OVERSTAY: 'VISITOR_OVERSTAY',
  SERVICE_DUE_SOON: 'SERVICE_DUE_SOON',
  SERVICE_OVERDUE: 'SERVICE_OVERDUE',
  BUS_LOW_MILEAGE: 'BUS_LOW_MILEAGE',
  BUS_BUDGET_EXCEEDED: 'BUS_BUDGET_EXCEEDED',
  BUS_PROBLEM_REPORTED: 'BUS_PROBLEM_REPORTED',
  STUDENT_NOT_AT_STOP: 'STUDENT_NOT_AT_STOP',
  STUDENT_BUS_ABSENT_TEACHER: 'STUDENT_BUS_ABSENT_TEACHER',
  GATE_EARLY_LEAVE_BUS: 'GATE_EARLY_LEAVE_BUS',
  BUS_PASS_HOLD_BOARDED: 'BUS_PASS_HOLD_BOARDED',
  BUS_PASS_HOLD_BOARDED_OFFICE: 'BUS_PASS_HOLD_BOARDED_OFFICE',
  BUS_STOP_SKIPPED: 'BUS_STOP_SKIPPED',
  DRIVER_ATTENDANT_ABSENT: 'DRIVER_ATTENDANT_ABSENT',
  TRANSPORT_INCIDENT_REPORTED: 'TRANSPORT_INCIDENT_REPORTED',
  TRANSPORT_BREAKDOWN: 'TRANSPORT_BREAKDOWN',
  TRANSPORT_INCIDENT_RESOLVED: 'TRANSPORT_INCIDENT_RESOLVED',
  BUS_OPT_OUT: 'BUS_OPT_OUT',
  BUS_PICKUP_PERSON: 'BUS_PICKUP_PERSON',
  FUEL_ENTRY_REVIEWED: 'FUEL_ENTRY_REVIEWED',
  TRIP_NOT_BOARDED: 'TRIP_NOT_BOARDED',
  STUDENTS_LEFT_ON_BUS: 'STUDENTS_LEFT_ON_BUS',
  CHILD_NOT_ON_BUS: 'CHILD_NOT_ON_BUS',
  DRIVER_LOW_RATING: 'DRIVER_LOW_RATING',
  RESULT_PUBLISHED: 'RESULT_PUBLISHED',
  QUIZ_SCHEDULED: 'QUIZ_SCHEDULED',
  QUIZ_RESULT_AVAILABLE: 'QUIZ_RESULT_AVAILABLE',
  ACHIEVEMENT_ADDED: 'ACHIEVEMENT_ADDED',
  CLASS_COMBINED: 'CLASS_COMBINED',
  STUDENT_LEAVE_REQUEST: 'STUDENT_LEAVE_REQUEST',
  MEETING_ACCEPTED: 'MEETING_ACCEPTED',
  MEETING_DECLINED: 'MEETING_DECLINED',
  ATTENDANCE_REMINDER: 'ATTENDANCE_REMINDER',
  ATTENDANCE_MISSED: 'ATTENDANCE_MISSED',
  SPECIAL_CLASS_ADDED: 'SPECIAL_CLASS_ADDED',
  SPECIAL_CLASS_ASSIGNED: 'SPECIAL_CLASS_ASSIGNED',
  SPECIAL_CLASS_CHANGED: 'SPECIAL_CLASS_CHANGED',
  SPECIAL_CLASS_CANCELLED: 'SPECIAL_CLASS_CANCELLED',
  SPECIAL_CLASS_ABSENT: 'SPECIAL_CLASS_ABSENT',
  TEACHER_RATED: 'TEACHER_RATED',
  STUDENT_FEEDBACK: 'STUDENT_FEEDBACK',
  STUDENT_FEEDBACK_UPDATED: 'STUDENT_FEEDBACK_UPDATED',
  EMERGENCY_BROADCAST: 'EMERGENCY_BROADCAST',
  EMERGENCY_APPROVAL_NEEDED: 'EMERGENCY_APPROVAL_NEEDED',
  EMERGENCY_REVIEWED: 'EMERGENCY_REVIEWED',
  BUS_SWAPPED: 'BUS_SWAPPED',
  BUS_DELAYED: 'BUS_DELAYED',
  BUS_HANDOVER: 'BUS_HANDOVER',
  BUS_HANDOVER_ONBOARD: 'BUS_HANDOVER_ONBOARD',
  BUS_PASS_ISSUED: 'BUS_PASS_ISSUED',
  BUS_FEE_REMINDER: 'BUS_FEE_REMINDER',
  BUS_PASS_HELD: 'BUS_PASS_HELD',
  BUS_PASS_ACTIVE: 'BUS_PASS_ACTIVE',
  PARENT_SIGNATURE_CHANGED: 'PARENT_SIGNATURE_CHANGED',
  SIGNATURE_SET_BY_SCHOOL: 'SIGNATURE_SET_BY_SCHOOL',
  SURVEY_NEW: 'SURVEY_NEW',
  SURVEY_REMINDER: 'SURVEY_REMINDER',
  APPRAISAL_SELF_OPEN: 'APPRAISAL_SELF_OPEN',
  APPRAISAL_SELF_REMINDER: 'APPRAISAL_SELF_REMINDER',
  APPRAISAL_HOD_REVIEW: 'APPRAISAL_HOD_REVIEW',
  APPRAISAL_HOD_REMINDER: 'APPRAISAL_HOD_REMINDER',
  APPRAISAL_PUBLISHED: 'APPRAISAL_PUBLISHED',
  APPRAISAL_APPEAL_RAISED: 'APPRAISAL_APPEAL_RAISED',
  APPRAISAL_APPEAL_DECIDED: 'APPRAISAL_APPEAL_DECIDED',
  GRIEVANCE_NEW: 'GRIEVANCE_NEW',
  GRIEVANCE_ASSIGNED: 'GRIEVANCE_ASSIGNED',
  GRIEVANCE_RESOLVED: 'GRIEVANCE_RESOLVED',
  GATE_PASS_ESCALATED: 'GATE_PASS_ESCALATED',
  OFFICE_REMINDER: 'OFFICE_REMINDER',
  ALUMNI_SUBMISSION: 'ALUMNI_SUBMISSION',
  ...LIBRARY_TEMPLATES,
  ...INVENTORY_TEMPLATES,
  ...GALLERY_TEMPLATES,
  ...HOSTEL_TEMPLATES,
} as const;

interface TemplateText {
  title: string;
  body: string;
  sms_body: string | null;
}

export interface TemplateDefinition {
  code: string;
  category: NotificationCategory;
  push: boolean;
  sms: SmsMode;
  critical: boolean;
  text: Record<Language, TemplateText>;
}

export const TEMPLATE_CATALOG: TemplateDefinition[] = [
  {
    code: TEMPLATES.SURVEY_NEW,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'New form: {{title}}',
        body: 'The school would like your answers. Please fill it in by {{closes}}.',
        sms_body: null,
      },
      ta: {
        title: 'புதிய படிவம்: {{title}}',
        body: 'பள்ளி உங்கள் பதில்களை எதிர்பார்க்கிறது. {{closes}} க்குள் நிரப்பவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SURVEY_REMINDER,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Reminder: {{title}}',
        body: 'This form closes on {{closes}}. Please answer it if you have not yet.',
        sms_body: null,
      },
      ta: {
        title: 'நினைவூட்டல்: {{title}}',
        body: 'இந்தப் படிவம் {{closes}} அன்று மூடப்படும். இன்னும் பதிலளிக்கவில்லை என்றால் பதிலளிக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.APPRAISAL_SELF_OPEN,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Self-appraisal open: {{title}}',
        body: 'Score yourself on each of your KRAs by {{due}}.',
        sms_body: null,
      },
      ta: {
        title: 'சுய மதிப்பீடு திறக்கப்பட்டது: {{title}}',
        body: 'உங்கள் ஒவ்வொரு KRA-க்கும் {{due}} க்குள் உங்களை மதிப்பிடவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.APPRAISAL_SELF_REMINDER,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Reminder: self-appraisal due {{due}}',
        body: 'Your self-appraisal for {{title}} is not sent yet.',
        sms_body: null,
      },
      ta: {
        title: 'நினைவூட்டல்: சுய மதிப்பீடு {{due}}',
        body: '{{title}} க்கான உங்கள் சுய மதிப்பீடு இன்னும் அனுப்பப்படவில்லை.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.APPRAISAL_HOD_REVIEW,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Appraisal to review: {{staff_name}}',
        body: 'Give your scores for {{staff_name}} ({{title}}) by {{due}}.',
        sms_body: null,
      },
      ta: {
        title: 'மதிப்பாய்வு செய்ய வேண்டியது: {{staff_name}}',
        body: '{{staff_name}} ({{title}}) க்கு {{due}} க்குள் உங்கள் மதிப்பெண்களை வழங்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.APPRAISAL_HOD_REMINDER,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Reminder: {{count}} appraisals to review',
        body: 'Your team reviews for {{title}} are due {{due}}.',
        sms_body: null,
      },
      ta: {
        title: 'நினைவூட்டல்: {{count}} மதிப்பாய்வுகள் நிலுவையில்',
        body: '{{title}} க்கான உங்கள் குழு மதிப்பாய்வுகள் {{due}} க்குள் முடிக்கப்பட வேண்டும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.APPRAISAL_PUBLISHED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Your appraisal result is ready',
        body: '{{title}}: {{percent}}% ({{rating}}). Open it to acknowledge or appeal.',
        sms_body: null,
      },
      ta: {
        title: 'உங்கள் மதிப்பீட்டு முடிவு தயார்',
        body: '{{title}}: {{percent}}% ({{rating}}). ஏற்றுக்கொள்ள அல்லது மேல்முறையீடு செய்ய திறக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.APPRAISAL_APPEAL_RAISED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Appraisal appeal: {{staff_name}}',
        body: '{{staff_name}} appealed the {{title}} result.',
        sms_body: null,
      },
      ta: {
        title: 'மதிப்பீட்டு மேல்முறையீடு: {{staff_name}}',
        body: '{{staff_name}} {{title}} முடிவுக்கு மேல்முறையீடு செய்துள்ளார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.APPRAISAL_APPEAL_DECIDED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Appeal {{decision}}',
        body: 'Your appeal on {{title}} was {{decision}}. Final score {{percent}}%.',
        sms_body: null,
      },
      ta: {
        title: 'மேல்முறையீடு {{decision}}',
        body: '{{title}} மீதான உங்கள் மேல்முறையீடு {{decision}}. இறுதி மதிப்பெண் {{percent}}%.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TRANSPORT_CHANGED,
    category: 'transport',
    push: false,
    sms: 'never',
    critical: false,
    text: {
      en: { title: 'School bus update', body: '{{summary}}', sms_body: null },
      ta: { title: 'பள்ளிப் பேருந்து மாற்றம்', body: '{{summary}}', sms_body: null },
    },
  },
  {
    code: TEMPLATES.PARENT_SIGNATURE_CHANGED,
    category: 'system',
    push: false,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Parent signature {{change}}',
        body: '{{parent}} ({{children}}) {{change}} on {{date}}. Signed report cards this year now show the new signature.',
        sms_body: null,
      },
      ta: {
        title: 'பெற்றோர் கையொப்ப மாற்றம்',
        body: '{{parent}} ({{children}}) {{date}} அன்று கையொப்பத்தை மாற்றினார். இந்த ஆண்டின் கையொப்பமிட்ட மதிப்பெண் அட்டைகளில் புதிய கையொப்பம் காட்டப்படும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SIGNATURE_SET_BY_SCHOOL,
    category: 'system',
    push: false,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Your signature was {{change}}',
        body: 'The school office {{change}} your {{app}} signature on {{date}}.',
        sms_body: null,
      },
      ta: {
        title: 'உங்கள் கையொப்பம் மாற்றப்பட்டது',
        body: 'பள்ளி அலுவலகம் {{date}} அன்று உங்கள் {{app}} கையொப்பத்தை மாற்றியது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.EMERGENCY_BROADCAST,
    category: 'alert',
    push: true,
    sms: 'always',
    critical: true,
    text: {
      en: {
        title: '{{title}}',
        body: '{{message}}',
        sms_body: '{{school}}: {{title}}. {{message}}',
      },
      ta: {
        title: '{{title}}',
        body: '{{message}}',
        sms_body: '{{school}}: {{title}}. {{message}}',
      },
    },
  },
  {
    code: TEMPLATES.EMERGENCY_APPROVAL_NEEDED,
    category: 'alert',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: 'Emergency broadcast waiting for approval',
        body: '{{sender}} wants to send "{{title}}" to {{audience}}. Open Emergency broadcast to approve or reject it.',
        sms_body: null,
      },
      ta: {
        title: 'அவசர அறிவிப்பு ஒப்புதலுக்காகக் காத்திருக்கிறது',
        body: '{{sender}} "{{title}}" அறிவிப்பை {{audience}}-க்கு அனுப்ப விரும்புகிறார். ஒப்புதல் அளிக்க அல்லது நிராகரிக்க அவசர அறிவிப்பைத் திறக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.EMERGENCY_REVIEWED,
    category: 'alert',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Your emergency broadcast was {{decision}}',
        body: '"{{title}}" was {{decision}} by {{reviewer}}. {{note}}',
        sms_body: null,
      },
      ta: {
        title: 'உங்கள் அவசர அறிவிப்பு {{decision_ta}}',
        body: '"{{title}}" அறிவிப்பை {{reviewer}} {{decision_ta}}. {{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_SWAPPED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: 'Different bus on {{route}} {{when}}',
        body: '{{bus}} will run {{route}} {{when}} instead of {{old_bus}}. {{reason}}',
        sms_body: null,
      },
      ta: {
        title: '{{route}} வழித்தடத்தில் {{when_ta}} வேறு பேருந்து',
        body: '{{when_ta}} {{route}} வழித்தடத்தில் {{old_bus}}-க்குப் பதிலாக {{bus}} இயங்கும். {{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_DELAYED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: '{{bus}} is running about {{minutes}} minutes late',
        body: 'The {{trip}} on {{route}} is delayed by about {{minutes}} minutes. {{reason}}',
        sms_body: null,
      },
      ta: {
        title: '{{bus}} சுமார் {{minutes}} நிமிடம் தாமதம்',
        body: '{{route}} வழித்தட {{trip_ta}} பேருந்து சுமார் {{minutes}} நிமிடம் தாமதமாக வருகிறது. {{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_HANDOVER,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: '{{new_bus}} takes over {{route}}',
        body: '{{old_bus}} broke down on the {{trip}}, so {{new_bus}} takes over and comes to the stops that are left. {{reason}}',
        sms_body: null,
      },
      ta: {
        title: '{{route}} வழித்தடத்தில் {{new_bus}} மாற்றுப் பேருந்து',
        body: '{{trip_ta}} பயணத்தில் {{old_bus}} பழுதானதால் {{new_bus}} மீதமுள்ள நிறுத்தங்களுக்கு வரும். {{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_HANDOVER_ONBOARD,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: '{{student}} is moving to {{new_bus}}',
        body: '{{old_bus}} broke down on the {{trip}}. {{student}} is safe and moves to {{new_bus}} to finish the journey. {{reason}}',
        sms_body: null,
      },
      ta: {
        title: '{{student}} {{new_bus}} பேருந்துக்கு மாறுகிறார்',
        body: '{{trip_ta}} பயணத்தில் {{old_bus}} பழுதானது. {{student}} பாதுகாப்பாக உள்ளார்; பயணத்தை முடிக்க {{new_bus}} பேருந்துக்கு மாறுகிறார். {{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_PASS_ISSUED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus pass ready for {{student}}',
        body: 'Thank you for paying the bus fee. The bus pass {{pass_no}} for {{student}} is ready in the app, valid until {{valid_until}}.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பேருந்து அனுமதிச் சீட்டு தயார்',
        body: 'பேருந்துக் கட்டணம் செலுத்தியதற்கு நன்றி. {{student}} பேருந்து அனுமதிச் சீட்டு {{pass_no}} செயலியில் உள்ளது; {{valid_until}} வரை செல்லும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_FEE_REMINDER,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus fee reminder for {{student}}',
        body: 'Dear Parent, the bus fee for {{student}} is pending. Please pay by {{grace_ends}} to keep the bus pass active.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பேருந்துக் கட்டண நினைவூட்டல்',
        body: 'அன்புள்ள பெற்றோரே, {{student}} பேருந்துக் கட்டணம் நிலுவையில் உள்ளது. பேருந்து அனுமதிச் சீட்டு தொடர {{grace_ends}}-க்குள் செலுத்தவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_PASS_HELD,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus pass on hold for {{student}}',
        body: '{{reason}} Please pay in the app or contact the school office.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பேருந்து அனுமதிச் சீட்டு நிறுத்திவைப்பு',
        body: '{{reason_ta}} செயலியில் செலுத்தவும் அல்லது பள்ளி அலுவலகத்தைத் தொடர்புகொள்ளவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_PASS_ACTIVE,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus pass active again for {{student}}',
        body: 'Thank you. The bus pass for {{student}} is active again.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பேருந்து அனுமதிச் சீட்டு மீண்டும் செயலில்',
        body: 'நன்றி. {{student}} பேருந்து அனுமதிச் சீட்டு மீண்டும் செயலில் உள்ளது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TEACHER_RATED,
    category: 'system',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Parent rating for {{teacher}}',
        body: '{{parent}} ({{student}}, {{class}}) rated {{teacher}} {{stars}} stars, behaviour {{behaviour}}.{{remark}}',
        sms_body: null,
      },
      ta: {
        title: '{{teacher}} அவர்களுக்குப் பெற்றோர் மதிப்பீடு',
        body: '{{parent}} ({{student}}, {{class}}) {{teacher}} அவர்களுக்கு {{stars}} நட்சத்திரங்கள், நடத்தை {{behaviour}} என மதிப்பிட்டார்.{{remark}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STUDENT_FEEDBACK,
    category: 'system',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Feedback on {{student}} from {{teacher}}',
        body: '{{term}}: {{summary}}.{{remark}}',
        sms_body: null,
      },
      ta: {
        title: '{{teacher}} அவர்களிடமிருந்து {{student}} பற்றிய கருத்து',
        body: '{{term}}: {{summary}}.{{remark}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STUDENT_FEEDBACK_UPDATED,
    category: 'system',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Feedback on {{student}} updated by {{teacher}}',
        body: '{{term}}: {{summary}}.{{remark}}',
        sms_body: null,
      },
      ta: {
        title: '{{teacher}} அவர்கள் {{student}} பற்றிய கருத்தைப் புதுப்பித்துள்ளார்',
        body: '{{term}}: {{summary}}.{{remark}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SYSTEM_TEST,
    category: 'system',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: 'Test notification',
        body: 'Hello {{name}}, this is a test message from {{school}}. Notifications are working.',
        sms_body: 'Dear {{name}}, this is a test message from {{school}}. -TAMILZOROUS',
      },
      ta: {
        title: 'சோதனை அறிவிப்பு',
        body: 'வணக்கம் {{name}}, இது {{school}} அனுப்பிய சோதனைச் செய்தி. அறிவிப்புகள் சரியாக வேலை செய்கின்றன.',
        sms_body: 'அன்புள்ள {{name}}, இது {{school}} அனுப்பிய சோதனைச் செய்தி. -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.ACCOUNT_INVITE,
    category: 'account',
    push: false,
    sms: 'always',
    critical: false,
    text: {
      en: {
        title: 'Welcome to {{school}}',
        body: 'Hi {{name}}, your {{app}} account is ready. Install the app and sign in with this mobile number.',
        sms_body:
          'Dear {{name}}, your {{school}} {{app}} account is ready. Install the app and sign in with this mobile number. -TAMILZOROUS',
      },
      ta: {
        title: '{{school}}-க்கு வரவேற்கிறோம்',
        body: 'வணக்கம் {{name}}, உங்கள் {{app}} கணக்கு தயார். செயலியை நிறுவி இந்த மொபைல் எண்ணுடன் உள்நுழையவும்.',
        sms_body:
          'அன்புள்ள {{name}}, உங்கள் {{school}} {{app}} கணக்கு தயார். செயலியை நிறுவி இந்த மொபைல் எண்ணுடன் உள்நுழையவும். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.STUDENT_ABSENT,
    category: 'attendance',
    push: true,
    sms: 'fallback',
    critical: true,
    text: {
      en: {
        title: '{{student}} is absent today',
        body: '{{student}} ({{class}}) was marked absent on {{date}}. Contact the class teacher if this is not correct.',
        sms_body: 'Dear parent, {{student}} ({{class}}) was marked absent on {{date}}. -TAMILZOROUS',
      },
      ta: {
        title: '{{student}} இன்று வருகை தரவில்லை',
        body: '{{student}} ({{class}}) {{date}} அன்று வருகை இல்லை எனக் குறிக்கப்பட்டுள்ளார். இது தவறு எனில் வகுப்பு ஆசிரியரைத் தொடர்பு கொள்ளவும்.',
        sms_body:
          'அன்புள்ள பெற்றோரே, {{student}} ({{class}}) {{date}} அன்று வருகை இல்லை எனக் குறிக்கப்பட்டுள்ளார். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.LEAVE_STATUS,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Leave request {{status}}',
        body: 'The leave request for {{student}} from {{from}} to {{to}} was {{status}}.',
        sms_body: null,
      },
      ta: {
        title: 'விடுப்பு கோரிக்கை {{status}}',
        body: '{{student}}-க்கான {{from}} முதல் {{to}} வரையிலான விடுப்பு கோரிக்கை {{status}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STAFF_LEAVE_STATUS,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Your leave is {{status}}',
        body: 'Your {{type}} from {{from}} to {{to}} ({{days}} days) is {{status}}.{{note}}',
        sms_body: null,
      },
      ta: {
        title: 'உங்கள் விடுப்பு {{status}}',
        body: '{{from}} முதல் {{to}} வரையிலான உங்கள் {{type}} ({{days}} நாட்கள்) {{status}}.{{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.LEAVE_APPROVAL_NEEDED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Leave waiting for you',
        body: '{{name}} applied for {{type}} from {{from}} to {{to}} ({{days}} days).',
        sms_body: null,
      },
      ta: {
        title: 'உங்கள் ஒப்புதலுக்கு விடுப்பு',
        body: '{{name}} {{from}} முதல் {{to}} வரை {{type}} ({{days}} நாட்கள்) கோரியுள்ளார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.MEETING_ACCEPTED,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{by}} accepted the meeting',
        body: '{{title}} about {{student}} on {{time}}.{{note}}',
        sms_body: null,
      },
      ta: {
        title: '{{by}} சந்திப்பை ஏற்றுக்கொண்டார்',
        body: '{{student}} பற்றிய {{title}}, {{time}}.{{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.MEETING_DECLINED,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{by}} declined the meeting',
        body: '{{title}} about {{student}} on {{time}}.{{note}} You can still join at that time, or cancel and book another time.',
        sms_body: null,
      },
      ta: {
        title: '{{by}} சந்திப்பை மறுத்தார்',
        body: '{{student}} பற்றிய {{title}}, {{time}}.{{note}} அந்த நேரத்தில் இணையலாம் அல்லது ரத்து செய்து வேறு நேரம் பதிவு செய்யலாம்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ATTENDANCE_REMINDER,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Take {{session}} attendance for {{section}}',
        body: 'The {{period}} period is over. You can still mark it until {{closes_at}}; after that it shows as missed.',
        sms_body: null,
      },
      ta: {
        title: '{{section}} {{session}} வருகைப் பதிவு எடுக்கவும்',
        body: '{{period}} பாடவேளை முடிந்தது. {{closes_at}} வரை பதிவு செய்யலாம்; அதன் பிறகு தவறியதாகக் காட்டப்படும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ATTENDANCE_MISSED,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{count}} missed {{session}} attendance',
        body: '{{sections}}. The time and the {{grace}} minute grace are over. Mark it from the attendance board.',
        sms_body: null,
      },
      ta: {
        title: '{{count}} {{session}} வருகைப் பதிவு தவறியது',
        body: '{{sections}}. நேரமும் {{grace}} நிமிட கூடுதல் நேரமும் முடிந்தது. வருகைப் பலகையில் பதிவு செய்யவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STUDENT_LEAVE_REQUEST,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Leave request for {{student}}',
        body: '{{student}} ({{class}}): leave from {{from}} to {{to}}. {{reason}}',
        sms_body: null,
      },
      ta: {
        title: '{{student}} விடுப்பு கோரிக்கை',
        body: '{{student}} ({{class}}): {{from}} முதல் {{to}} வரை விடுப்பு. {{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_STARTED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus has started',
        body: '{{bus}} has started the {{trip}} trip. Track it live in the app.',
        sms_body: null,
      },
      ta: {
        title: 'பேருந்து புறப்பட்டது',
        body: '{{bus}} {{trip}} பயணத்தைத் தொடங்கியது. செயலியில் நேரலையில் பார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_APPROACHING,
    category: 'transport',
    push: true,
    sms: 'fallback',
    critical: true,
    text: {
      en: {
        title: 'Bus is {{minutes}} min away',
        body: '{{bus}} will reach {{stop}} in about {{minutes}} minutes.',
        sms_body: '{{bus}} will reach {{stop}} in about {{minutes}} minutes. -TAMILZOROUS',
      },
      ta: {
        title: 'பேருந்து {{minutes}} நிமிடத்தில் வரும்',
        body: '{{bus}} சுமார் {{minutes}} நிமிடங்களில் {{stop}} வந்தடையும்.',
        sms_body: '{{bus}} சுமார் {{minutes}} நிமிடங்களில் {{stop}} வந்தடையும். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.BUS_ARRIVED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: { title: 'Bus reached {{place}}', body: '{{bus}} reached {{place}} at {{time}}.', sms_body: null },
      ta: {
        title: 'பேருந்து {{place}} வந்தடைந்தது',
        body: '{{bus}} {{time}} மணிக்கு {{place}} வந்தடைந்தது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STUDENT_BOARDED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} boarded the bus',
        body: '{{student}} boarded {{bus}} at {{stop}} at {{time}}.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பேருந்தில் ஏறினார்',
        body: '{{student}} {{time}} மணிக்கு {{stop}}-இல் {{bus}}-இல் ஏறினார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STUDENT_ALIGHTED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} got off the bus',
        body: '{{student}} got off {{bus}} at {{stop}} at {{time}}.{{handed}}',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பேருந்திலிருந்து இறங்கினார்',
        body: '{{student}} {{time}} மணிக்கு {{stop}}-இல் {{bus}}-இலிருந்து இறங்கினார்.{{handed_ta}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SOS_ALERT,
    category: 'alert',
    push: true,
    sms: 'always',
    critical: true,
    text: {
      en: {
        title: 'SOS from {{bus}}',
        body: '{{reporter}} raised an SOS on {{bus}} near {{location}} at {{time}}. Call {{phone}}.',
        sms_body:
          'SOS: {{reporter}} raised an alert on {{bus}} near {{location}} at {{time}}. Call {{phone}}. -TAMILZOROUS',
      },
      ta: {
        title: '{{bus}}-இலிருந்து அவசர அழைப்பு',
        body: '{{reporter}} {{time}} மணிக்கு {{location}} அருகே {{bus}}-இல் அவசர அழைப்பு விடுத்துள்ளார். {{phone}} எண்ணை அழைக்கவும்.',
        sms_body:
          'அவசரம்: {{reporter}} {{time}} மணிக்கு {{location}} அருகே {{bus}}-இல் அவசர அழைப்பு. {{phone}} எண்ணை அழைக்கவும். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.TRANSPORT_FEE_UPDATED,
    category: 'fees',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus fee updated for {{student}}',
        body: 'The bus fee for {{student}} is now {{amount}}. The unpaid invoice has been updated.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பேருந்துக் கட்டணம் மாற்றம்',
        body: '{{student}} பேருந்துக் கட்டணம் இப்போது {{amount}}. செலுத்தப்படாத கட்டணச் சீட்டு மாற்றப்பட்டது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SOS_ACKNOWLEDGED,
    category: 'alert',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: 'Help is on the way',
        body: '{{by}} from the school office has seen your SOS ({{time}}) and is acting on it. Stay safe and keep your phone on.',
        sms_body: null,
      },
      ta: {
        title: 'உதவி வருகிறது',
        body: 'பள்ளி அலுவலகத்தின் {{by}} உங்கள் அவசர அழைப்பைப் பார்த்துவிட்டார் ({{time}}). பாதுகாப்பாக இருங்கள், தொலைபேசியை இயக்கத்தில் வைத்திருங்கள்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SOS_RESOLVED,
    category: 'alert',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'SOS closed: {{bus}}',
        body: '{{by}} closed the SOS on {{bus}}: {{note}}',
        sms_body: null,
      },
      ta: {
        title: 'அவசர அழைப்பு முடிந்தது: {{bus}}',
        body: '{{bus}} அவசர அழைப்பை {{by}} முடித்தார்: {{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SOS_CANCELLED,
    category: 'alert',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'SOS cancelled: {{bus}}',
        body: '{{reporter}} cancelled the SOS on {{bus}}. {{note}}',
        sms_body: null,
      },
      ta: {
        title: 'அவசர அழைப்பு ரத்து: {{bus}}',
        body: '{{reporter}} {{bus}} அவசர அழைப்பை ரத்து செய்தார். {{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SAFETY_ALERT,
    category: 'alert',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{kind}}: {{bus}}',
        body: '{{message}} on {{bus}} at {{time}}. See the alerts centre.',
        sms_body: null,
      },
      ta: {
        title: '{{kind}}: {{bus}}',
        body: '{{time}} மணிக்கு {{bus}}-இல் {{message}}. எச்சரிக்கை மையத்தில் பார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SAFETY_ALERT_HIGH,
    category: 'alert',
    push: true,
    sms: 'fallback',
    critical: true,
    text: {
      en: {
        title: 'Urgent {{kind}}: {{bus}}',
        body: '{{message}} on {{bus}} at {{time}}. Check with the driver now.',
        sms_body: 'Urgent: {{message}} on {{bus}} at {{time}}. Check with the driver now. -TAMILZOROUS',
      },
      ta: {
        title: 'அவசர எச்சரிக்கை {{kind}}: {{bus}}',
        body: '{{time}} மணிக்கு {{bus}}-இல் {{message}}. உடனே ஓட்டுநரிடம் விசாரிக்கவும்.',
        sms_body: 'அவசரம்: {{time}} மணிக்கு {{bus}}-இல் {{message}}. உடனே ஓட்டுநரிடம் விசாரிக்கவும். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.DIARY_POSTED,
    category: 'diary',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'New {{type}} for {{student}}',
        body: '{{teacher}} posted {{type}} in {{subject}}: {{title}}',
        sms_body: null,
      },
      ta: {
        title: '{{student}}-க்கு புதிய {{type}}',
        body: '{{teacher}} {{subject}} பாடத்தில் {{type}} பதிவிட்டுள்ளார்: {{title}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.MEETING_REMINDER,
    category: 'meeting',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: 'Meeting at {{time}}',
        body: 'Your meeting with {{host}} about {{student}} starts at {{time}}. Open the app to join.',
        sms_body:
          'Reminder: your meeting with {{host}} about {{student}} starts at {{time}}. Join from the app. -TAMILZOROUS',
      },
      ta: {
        title: '{{time}} மணிக்குக் கூட்டம்',
        body: '{{student}} குறித்து {{host}} உடனான உங்கள் கூட்டம் {{time}} மணிக்குத் தொடங்கும். இணைய செயலியைத் திறக்கவும்.',
        sms_body:
          'நினைவூட்டல்: {{student}} குறித்து {{host}} உடனான கூட்டம் {{time}} மணிக்குத் தொடங்கும். செயலியில் இணையவும். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.MEETING_SCHEDULED,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'New meeting on {{time}}',
        body: '{{by}} booked a video meeting about {{student}} on {{time}}: {{title}}.',
        sms_body: null,
      },
      ta: {
        title: '{{time}} அன்று புதிய கூட்டம்',
        body: '{{student}} குறித்து {{by}} {{time}} அன்று வீடியோ கூட்டம் பதிவு செய்துள்ளார்: {{title}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.MEETING_CANCELLED,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Meeting cancelled',
        body: '{{by}} cancelled the meeting about {{student}} on {{time}}.{{reason}}',
        sms_body: null,
      },
      ta: {
        title: 'கூட்டம் ரத்து செய்யப்பட்டது',
        body: '{{time}} அன்று {{student}} குறித்த கூட்டத்தை {{by}} ரத்து செய்தார்.{{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.MEETING_NOTES_SHARED,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Notes from your meeting about {{student}}',
        body: '{{host}} shared notes from the meeting "{{title}}". Open the meeting to read them.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} குறித்த கூட்டக் குறிப்புகள்',
        body: '"{{title}}" கூட்டத்தின் குறிப்புகளை {{host}} பகிர்ந்துள்ளார். படிக்க கூட்டத்தைத் திறக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.MEETING_ENDING,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Meeting ends in {{minutes}} minutes',
        body: 'Your meeting with {{host}} about {{student}} is scheduled to end at {{time}}.',
        sms_body: null,
      },
      ta: {
        title: 'கூட்டம் {{minutes}} நிமிடங்களில் முடிவடையும்',
        body: '{{student}} குறித்து {{host}} உடனான உங்கள் கூட்டம் {{time}} மணிக்கு முடிவடைய உள்ளது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.DIARY_SUBMITTED,
    category: 'diary',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Homework submitted by {{student}}',
        body: '{{parent}} submitted homework "{{title}}" for {{student}}{{late}}',
        sms_body: null,
      },
      ta: {
        title: '{{student}} வீட்டுப்பாடம் சமர்ப்பித்தார்',
        body: '{{parent}} "{{title}}" வீட்டுப்பாடத்தை {{student}}-க்காக சமர்ப்பித்தார்{{late}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.DIARY_REJECTED,
    category: 'diary',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Diary post sent back',
        body: '{{reviewer}} sent back your {{type}} "{{title}}".{{note}}',
        sms_body: null,
      },
      ta: {
        title: 'நாட்குறிப்பு பதிவு திருப்பி அனுப்பப்பட்டது',
        body: 'உங்கள் {{type}} "{{title}}" பதிவை {{reviewer}} திருப்பி அனுப்பினார்.{{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ONLINE_CLASS_SCHEDULED,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Online class: {{title}}',
        body: '{{teacher}} scheduled an online class on {{time}}. Tap Join when it starts.',
        sms_body: null,
      },
      ta: {
        title: 'ஆன்லைன் வகுப்பு: {{title}}',
        body: '{{teacher}} {{time}} அன்று ஆன்லைன் வகுப்பு ஒன்றை ஏற்பாடு செய்துள்ளார். தொடங்கும்போது இணையவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ONLINE_CLASS_SCHEDULED_PENDING,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Online class: {{title}}',
        body: '{{teacher}} scheduled an online class on {{time}}. The join link will be shared soon.',
        sms_body: null,
      },
      ta: {
        title: 'ஆன்லைன் வகுப்பு: {{title}}',
        body: '{{teacher}} {{time}} அன்று ஆன்லைன் வகுப்பு ஒன்றை ஏற்பாடு செய்துள்ளார். இணைப்பு விரைவில் பகிரப்படும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ONLINE_CLASS_LINK_READY,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Join link ready: {{title}}',
        body: 'The join link for the online class on {{time}} is ready. Tap Join when it starts.',
        sms_body: null,
      },
      ta: {
        title: 'இணைப்பு தயார்: {{title}}',
        body: '{{time}} அன்றைய ஆன்லைன் வகுப்பின் இணைப்பு தயாராக உள்ளது. தொடங்கும்போது இணையவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ONLINE_CLASS_REMINDER_TOMORROW,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Online class tomorrow: {{title}}',
        body: "{{teacher}}'s online class is tomorrow, {{time}}.",
        sms_body: null,
      },
      ta: {
        title: 'நாளை ஆன்லைன் வகுப்பு: {{title}}',
        body: '{{teacher}} நடத்தும் ஆன்லைன் வகுப்பு நாளை {{time}} மணிக்கு நடைபெறும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ONLINE_CLASS_REMINDER_SOON,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Online class starting soon: {{title}}',
        body: "{{teacher}}'s online class starts at {{time}}. Tap Join when it starts.",
        sms_body: null,
      },
      ta: {
        title: 'ஆன்லைன் வகுப்பு விரைவில் தொடங்கும்: {{title}}',
        body: '{{teacher}} நடத்தும் ஆன்லைன் வகுப்பு {{time}} மணிக்குத் தொடங்கும். தொடங்கும்போது இணையவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ONLINE_CLASS_CANCELLED,
    category: 'meeting',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Online class cancelled: {{title}}',
        body: '{{teacher}} cancelled the online class on {{time}}.{{reason}}',
        sms_body: null,
      },
      ta: {
        title: 'ஆன்லைன் வகுப்பு ரத்து: {{title}}',
        body: '{{time}} அன்றைய ஆன்லைன் வகுப்பை {{teacher}} ரத்து செய்தார்.{{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.HOD_ATTENDANCE_NUDGE,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Mark attendance for {{section}}',
        body: '{{hod}} is asking you to mark {{period}} period attendance for {{section}}.',
        sms_body: null,
      },
      ta: {
        title: '{{section}} வருகைப் பதிவு எடுக்கவும்',
        body: '{{section}}-க்கான {{period}} பாடவேளை வருகையை பதிவு செய்யுமாறு {{hod}} கேட்டுக்கொண்டுள்ளார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ANNOUNCEMENT,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: { title: '{{title}}', body: '{{preview}}', sms_body: null },
      ta: { title: '{{title}}', body: '{{preview}}', sms_body: null },
    },
  },
  {
    code: TEMPLATES.EVENT_PUBLISHED,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: { title: 'New event: {{title}}', body: '{{when}}{{venue}}.{{reply}}', sms_body: null },
      ta: { title: 'புதிய நிகழ்வு: {{title}}', body: '{{when}}{{venue}}.{{reply}}', sms_body: null },
    },
  },
  {
    code: TEMPLATES.EVENT_UPDATED,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Event changed: {{title}}',
        body: 'Now on {{when}}{{venue}}. Please check your reply.',
        sms_body: null,
      },
      ta: {
        title: 'நிகழ்வு மாற்றம்: {{title}}',
        body: 'இப்போது {{when}}{{venue}}. உங்கள் பதிலைச் சரிபார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.EVENT_CANCELLED,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Event cancelled: {{title}}',
        body: '{{title}} on {{when}} is cancelled.{{reason}}',
        sms_body: null,
      },
      ta: {
        title: 'நிகழ்வு ரத்து: {{title}}',
        body: '{{when}} நடைபெறவிருந்த {{title}} ரத்து செய்யப்பட்டது.{{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.EVENT_REMINDER,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: { title: 'Reminder: {{title}} {{lead}}', body: '{{title}}: {{when}}{{venue}}.', sms_body: null },
      ta: { title: 'நினைவூட்டல்: {{title}}', body: '{{title}}: {{when}}{{venue}}.', sms_body: null },
    },
  },
  {
    code: TEMPLATES.EVENT_RSVP_REMINDER,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Please reply: {{title}}',
        body: 'Tell the school if your child will attend {{title}} ({{when}}). Reply by {{deadline}}.',
        sms_body: null,
      },
      ta: {
        title: 'பதில் அளிக்கவும்: {{title}}',
        body: '{{title}} ({{when}}) நிகழ்வில் உங்கள் குழந்தை கலந்துகொள்வாரா என்று {{deadline}}க்குள் தெரிவிக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ANNOUNCEMENT_UPDATED,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: { title: 'Updated: {{title}}', body: '{{preview}}', sms_body: null },
      ta: { title: 'மாற்றம்: {{title}}', body: '{{preview}}', sms_body: null },
    },
  },
  {
    code: TEMPLATES.ANNOUNCEMENT_URGENT,
    category: 'announcement',
    push: true,
    sms: 'fallback',
    critical: true,
    text: {
      en: {
        title: 'Urgent: {{title}}',
        body: '{{preview}}',
        sms_body: 'Urgent from {{school}}: {{title}}. Open the app for details. -TAMILZOROUS',
      },
      ta: {
        title: 'அவசரம்: {{title}}',
        body: '{{preview}}',
        sms_body: '{{school}} அவசர அறிவிப்பு: {{title}}. விவரங்களுக்கு செயலியைத் திறக்கவும். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.CHAT_MESSAGE,
    category: 'chat',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: { title: '{{sender}}', body: '{{preview}}', sms_body: null },
      ta: { title: '{{sender}}', body: '{{preview}}', sms_body: null },
    },
  },
  {
    code: TEMPLATES.SUBSTITUTE_ASSIGNED,
    category: 'approval',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: 'Proxy class: {{section}}, period {{period}}',
        body: 'Please take {{subject}} for {{section}} in period {{period}} ({{time}}) on {{date}}, in place of {{absent}}.{{room}}',
        sms_body: 'Proxy: {{section}} period {{period}} ({{time}}) on {{date}} for {{absent}}. - {{school}}',
      },
      ta: {
        title: 'மாற்று வகுப்பு: {{section}}, பாடவேளை {{period}}',
        body: '{{date}} அன்று {{period}} ஆம் பாடவேளையில் ({{time}}) {{absent}} அவர்களுக்குப் பதிலாக {{section}} வகுப்பில் {{subject}} எடுக்கவும்.{{room}}',
        sms_body: 'மாற்று வகுப்பு: {{section}} பாடவேளை {{period}} ({{time}}) {{date}}, {{absent}} பதிலாக. - {{school}}',
      },
    },
  },
  {
    code: TEMPLATES.SUBSTITUTE_DECLINED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Proxy declined: {{section}}, period {{period}}',
        body: '{{teacher}} can’t cover period {{period}} of {{section}} on {{date}}: {{reason}}. Please assign another teacher.',
        sms_body: null,
      },
      ta: {
        title: 'மாற்று வகுப்பு மறுப்பு: {{section}}, பாடவேளை {{period}}',
        body: '{{date}} அன்று {{section}} வகுப்பின் {{period}} ஆம் பாடவேளையை {{teacher}} எடுக்க இயலாது: {{reason}}. வேறு ஆசிரியரை நியமிக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.CLASS_COMBINED,
    category: 'approval',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: 'Combined class: {{from}} joins {{section}}, period {{period}}',
        body: '{{count}} {{group}} of {{from}} will sit in your {{section}} class in period {{period}} ({{time}}) on {{date}}, as {{absent}} is on leave.',
        sms_body:
          'Combined class: {{count}} {{group}} of {{from}} join {{section}} period {{period}} ({{time}}) on {{date}}. - {{school}}',
      },
      ta: {
        title: 'இணைந்த வகுப்பு: {{from}} → {{section}}, பாடவேளை {{period}}',
        body: '{{date}} அன்று {{period}} ஆம் பாடவேளையில் ({{time}}) {{absent}} விடுப்பில் இருப்பதால் {{from}} வகுப்பின் {{count}} {{group_ta}} உங்கள் {{section}} வகுப்பில் அமர்வார்கள்.',
        sms_body:
          'இணைந்த வகுப்பு: {{from}} {{count}} {{group_ta}} → {{section}} பாடவேளை {{period}} ({{time}}) {{date}}. - {{school}}',
      },
    },
  },
  {
    code: TEMPLATES.PAYSLIP_READY,
    category: 'account',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Payslip for {{month}} is ready',
        body: 'Your payslip for {{month}} is ready. Net pay {{net}}. Open the app to download it.',
        sms_body: null,
      },
      ta: {
        title: '{{month}} சம்பளச் சீட்டு தயார்',
        body: '{{month}} மாதத்திற்கான உங்கள் சம்பளச் சீட்டு தயார். நிகர ஊதியம் {{net}}. பதிவிறக்க ஆப்பைத் திறக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_DUE,
    category: 'fees',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: 'Fee due for {{student}}',
        body: '{{installment}} fee of {{amount}} for {{student}} is due on {{due_date}}. Open the app to see the details.',
        sms_body: 'Dear parent, {{installment}} fee of {{amount}} for {{student}} is due on {{due_date}}. -TAMILZOROUS',
      },
      ta: {
        title: '{{student}} கட்டணம் செலுத்த வேண்டும்',
        body: '{{student}}-க்கான {{installment}} கட்டணம் {{amount}}, {{due_date}} அன்றுக்குள் செலுத்த வேண்டும். விவரங்களுக்கு ஆப்பைத் திறக்கவும்.',
        sms_body:
          'அன்புள்ள பெற்றோரே, {{student}}-க்கான {{installment}} கட்டணம் {{amount}}, {{due_date}} அன்றுக்குள் செலுத்த வேண்டும். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.FEE_DUE_SOON,
    category: 'fees',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}}: fee due on {{due_date}}',
        body: '{{installment}} fee of {{amount}} for {{student}} is due on {{due_date}} ({{when}}). Pay online in the app or at the school office.',
        sms_body: null,
      },
      ta: {
        title: '{{student}}: {{due_date}} அன்று கட்டணம் செலுத்த வேண்டும்',
        body: '{{student}}-க்கான {{installment}} கட்டணம் {{amount}}, {{due_date}} அன்று செலுத்த வேண்டும் ({{when_ta}}). ஆப்பில் ஆன்லைனில் அல்லது பள்ளி அலுவலகத்தில் செலுத்தவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_OVERDUE,
    category: 'fees',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: 'Fee overdue for {{student}}',
        body: '{{amount}} for {{student}} was due on {{due_date}} and is still unpaid. Please pay at the school office.',
        sms_body: 'Dear parent, {{amount}} fee for {{student}} was due on {{due_date}} and is unpaid. -TAMILZOROUS',
      },
      ta: {
        title: '{{student}} கட்டணம் நிலுவையில் உள்ளது',
        body: '{{student}}-க்கான {{amount}} கட்டணம் {{due_date}} அன்று செலுத்த வேண்டியது, இன்னும் செலுத்தப்படவில்லை. பள்ளி அலுவலகத்தில் செலுத்தவும்.',
        sms_body:
          'அன்புள்ள பெற்றோரே, {{student}}-க்கான {{amount}} கட்டணம் {{due_date}} முதல் நிலுவையில் உள்ளது. -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.FEE_APPROVAL_NEEDED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Fee request waiting for you',
        body: '{{name}} asked for {{what}} on {{invoice}} for {{student}}: {{reason}}',
        sms_body: null,
      },
      ta: {
        title: 'உங்கள் ஒப்புதலுக்கு கட்டணக் கோரிக்கை',
        body: '{{student}}-க்கான {{invoice}}-இல் {{name}} கோரியது: {{what}}. காரணம்: {{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_REQUEST_APPROVED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Fee request approved',
        body: '{{what}} on {{invoice}} for {{student}} was approved by {{name}}.',
        sms_body: null,
      },
      ta: {
        title: 'கட்டணக் கோரிக்கை ஏற்கப்பட்டது',
        body: '{{student}}-க்கான {{invoice}}-இல் {{what}} கோரிக்கையை {{name}} ஏற்றுக்கொண்டார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_REQUEST_REJECTED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Fee request rejected',
        body: '{{what}} on {{invoice}} for {{student}} was rejected by {{name}}: {{comment}}',
        sms_body: null,
      },
      ta: {
        title: 'கட்டணக் கோரிக்கை நிராகரிக்கப்பட்டது',
        body: '{{student}}-க்கான {{invoice}}-இல் {{what}} கோரிக்கையை {{name}} நிராகரித்தார்: {{comment}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_REFUND_PAID,
    category: 'fees',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Refund of {{amount}} for {{student}}',
        body: '{{amount}} was refunded for {{student}} on {{date}} by {{mode}} (refund {{refund_no}}).',
        sms_body: null,
      },
      ta: {
        title: '{{student}}-க்கு {{amount}} திருப்பி அளிக்கப்பட்டது',
        body: '{{student}}-க்கான {{amount}} {{date}} அன்று {{mode}} மூலம் திருப்பி அளிக்கப்பட்டது (எண் {{refund_no}}).',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_PAYMENT_RECEIVED,
    category: 'fees',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Fee received for {{student}}',
        body: '{{amount}} received for {{student}} on {{date}} by {{mode}} (receipt {{receipt_no}}). Balance due: {{balance}}. The receipt is in the app.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} கட்டணம் பெறப்பட்டது',
        body: '{{student}}-க்கான {{amount}} {{date}} அன்று {{mode}} மூலம் பெறப்பட்டது (ரசீது {{receipt_no}}). மீதம் செலுத்த வேண்டியது: {{balance}}. ரசீது செயலியில் உள்ளது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_PAYMENT_REVERSED,
    category: 'fees',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Payment for {{student}} reversed',
        body: 'Receipt {{receipt_no}} of {{amount}} for {{student}} was reversed: {{reason}}. {{balance}} is now due on this installment.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} கட்டணச் செலுத்தல் திரும்பப் பெறப்பட்டது',
        body: '{{student}}-க்கான {{amount}} ரசீது {{receipt_no}} திரும்பப் பெறப்பட்டது: {{reason}}. இந்தத் தவணைக்கு இப்போது {{balance}} செலுத்த வேண்டும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_LATE_FEE,
    category: 'fees',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Late fee added for {{student}}',
        body: 'A late fee of {{amount}} was added to the {{installment}} fee of {{student}}, due on {{due_date}}. {{balance}} is now due.',
        sms_body: null,
      },
      ta: {
        title: '{{student}}-க்கு தாமதக் கட்டணம்',
        body: '{{student}}-இன் {{installment}} கட்டணம் ({{due_date}} அன்று செலுத்த வேண்டியது) செலுத்தப்படாததால் {{amount}} தாமதக் கட்டணம் சேர்க்கப்பட்டது. இப்போது {{balance}} செலுத்த வேண்டும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_FINE_APPROVAL_NEEDED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Fine waiting for you',
        body: '{{name}} asked for a fine of {{amount}} on {{student}}: {{title}}',
        sms_body: null,
      },
      ta: {
        title: 'உங்கள் ஒப்புதலுக்கு அபராதம்',
        body: '{{student}}-க்கு {{amount}} அபராதம் விதிக்க {{name}} கோரியுள்ளார்: {{title}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_FINE_APPROVED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Fine approved',
        body: 'The {{amount}} fine on {{student}} ({{title}}) was approved by {{name}}.',
        sms_body: null,
      },
      ta: {
        title: 'அபராதம் ஏற்கப்பட்டது',
        body: '{{student}}-க்கான {{amount}} அபராதத்தை ({{title}}) {{name}} ஏற்றுக்கொண்டார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_FINE_REJECTED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Fine not approved',
        body: 'The {{amount}} fine on {{student}} ({{title}}) was not approved by {{name}}: {{comment}}',
        sms_body: null,
      },
      ta: {
        title: 'அபராதம் நிராகரிக்கப்பட்டது',
        body: '{{student}}-க்கான {{amount}} அபராதத்தை ({{title}}) {{name}} நிராகரித்தார்: {{comment}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_FINE_CHARGED,
    category: 'fees',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Fine for {{student}}',
        body: 'A fine of {{amount}} was added for {{student}}: {{title}}. Please pay by {{due_date}}.',
        sms_body: null,
      },
      ta: {
        title: '{{student}}-க்கு அபராதம்',
        body: '{{student}}-க்கு {{amount}} அபராதம் விதிக்கப்பட்டது: {{title}}. {{due_date}}-க்குள் செலுத்தவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FEE_DUE_DATE_CHANGED,
    category: 'fees',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'New due date for {{student}}',
        body: 'The {{installment}} fee of {{student}} is now due on {{due_date}} (was {{old_date}}).',
        sms_body: null,
      },
      ta: {
        title: '{{student}} கட்டணத்துக்குப் புதிய தேதி',
        body: '{{student}}-இன் {{installment}} கட்டணம் இப்போது {{due_date}} அன்று செலுத்த வேண்டும் (முன்பு {{old_date}}).',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FLEET_DOCUMENT_EXPIRY,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{document}} ends on {{date}}: {{subject}}',
        body: '{{document}} for {{subject}} is valid till {{date}} ({{days}} days left). Renew it to keep the bus on the road.',
        sms_body: null,
      },
      ta: {
        title: '{{document}} {{date}} அன்று முடிகிறது: {{subject}}',
        body: '{{subject}} க்கான {{document}} {{date}} வரை மட்டுமே செல்லும் ({{days}} நாட்கள் உள்ளன). பேருந்து இயங்க புதுப்பிக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TRANSPORT_ASSIGNED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}}’s bus stop',
        body: '{{student}} is on {{route}}. Pickup: {{pickup}}. Drop: {{drop}}.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பேருந்து நிறுத்தம்',
        body: '{{student}} {{route}} வழியில் உள்ளார். ஏறும் இடம்: {{pickup}}. இறங்கும் இடம்: {{drop}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TRANSPORT_CHANGE_REQUESTED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus request: {{student}}',
        body: 'A parent asked to change the school bus for {{student}}. Review it in Transport.',
        sms_body: null,
      },
      ta: {
        title: 'பேருந்து கோரிக்கை: {{student}}',
        body: '{{student}} பள்ளிப் பேருந்தை மாற்றப் பெற்றோர் கேட்டுள்ளனர். போக்குவரத்துப் பகுதியில் பார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TRANSPORT_CHANGE_DECIDED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus request {{outcome}}',
        body: 'Your school bus request for {{student}} was {{outcome}}. Note: {{note}}',
        sms_body: null,
      },
      ta: {
        title: 'பேருந்து கோரிக்கை: {{outcome}}',
        body: '{{student}} பள்ளிப் பேருந்து கோரிக்கை: {{outcome}}. குறிப்பு: {{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TRANSPORT_REMOVED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} is off the school bus',
        body: '{{student}} no longer uses the school bus on {{route}}. Contact the transport office if this is not right.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பள்ளிப் பேருந்தில் இல்லை',
        body: '{{student}} இனி {{route}} பள்ளிப் பேருந்தைப் பயன்படுத்தமாட்டார். தவறு என்றால் போக்குவரத்து அலுவலகத்தைத் தொடர்பு கொள்ளவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_RIDER_CHANGED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Rider update: {{student}}',
        body: '{{student}} ({{class}}): {{detail}}.',
        sms_body: null,
      },
      ta: {
        title: 'பயணி மாற்றம்: {{student}}',
        body: '{{student}} ({{class}}): {{detail}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.CREW_DOCUMENT_EXPIRY,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{subject}}: {{document}} ends on {{date}}',
        body: '{{subject}}’s {{document}} is valid till {{date}} ({{days}} days left). Remind them to renew it and verify the new copy.',
        sms_body: null,
      },
      ta: {
        title: '{{subject}}: {{document}} {{date}} அன்று முடிகிறது',
        body: '{{subject}} அவர்களின் {{document}} {{date}} வரை மட்டுமே செல்லும் ({{days}} நாட்கள் உள்ளன). புதுப்பிக்க நினைவூட்டி, புதிய நகலைச் சரிபார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.CREW_DOCUMENT_EXPIRY_SELF,
    category: 'transport',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: 'Renew your documents',
        body: '{{documents}}. Renew it and give a copy to the transport office to stay on duty.',
        sms_body: 'Dear {{name}}, {{documents}}. Renew it and give a copy to the transport office to stay on duty.',
      },
      ta: {
        title: 'உங்கள் ஆவணங்களைப் புதுப்பிக்கவும்',
        body: '{{documents}}. பணியில் தொடர புதுப்பித்து, நகலைப் போக்குவரத்து அலுவலகத்தில் கொடுக்கவும்.',
        sms_body: '{{name}}, {{documents}}. பணியில் தொடர புதுப்பித்து, நகலைப் போக்குவரத்து அலுவலகத்தில் கொடுக்கவும்.',
      },
    },
  },
  {
    code: TEMPLATES.CREW_BLOCKED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: '{{subject}} is off duty',
        body: '{{document}} expired on {{date}}. {{subject}} cannot be on a bus until it is renewed, verified and approved again.',
        sms_body: null,
      },
      ta: {
        title: '{{subject}} பணியில் இல்லை',
        body: '{{document}} {{date}} அன்று காலாவதியானது. புதுப்பித்து, சரிபார்த்து, மீண்டும் அனுமதிக்கும் வரை {{subject}} பேருந்தில் பணியாற்ற முடியாது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.CREW_DOCUMENT_UPLOADED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{subject}} uploaded a renewed {{document}}',
        body: 'New copy valid till {{date}}. Check it in Drivers and attendants and verify it.',
        sms_body: null,
      },
      ta: {
        title: '{{subject}} புதுப்பித்த {{document}} பதிவேற்றியுள்ளார்',
        body: 'புதிய நகல் {{date}} வரை செல்லும். ஓட்டுநர்கள் மற்றும் உதவியாளர்கள் பகுதியில் பார்த்துச் சரிபார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STAFF_MISSED_PUNCH_REQUESTED,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Missed punch: {{subject}}',
        body: '{{subject}} asked to correct attendance for {{date}}: {{times}}. Review it in Staff attendance.',
        sms_body: null,
      },
      ta: {
        title: 'பதிவு தவறியது: {{subject}}',
        body: '{{subject}} {{date}} வருகையைத் திருத்தக் கேட்டுள்ளார்: {{times}}. பணியாளர் வருகைப் பகுதியில் பார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STAFF_MISSED_PUNCH_APPROVED,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Missed punch approved',
        body: 'Your attendance for {{date}} is corrected: {{times}}.',
        sms_body: null,
      },
      ta: {
        title: 'பதிவுத் திருத்தம் ஏற்கப்பட்டது',
        body: '{{date}} அன்றைய உங்கள் வருகை திருத்தப்பட்டது: {{times}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STAFF_MISSED_PUNCH_REJECTED,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Missed punch not approved',
        body: 'Your request for {{date}} was not approved: {{note}}',
        sms_body: null,
      },
      ta: {
        title: 'பதிவுத் திருத்தம் ஏற்கப்படவில்லை',
        body: '{{date}} அன்றைய உங்கள் கோரிக்கை ஏற்கப்படவில்லை: {{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FLEET_DOCUMENT_EXPIRY_URGENT,
    category: 'transport',
    push: true,
    sms: 'always',
    critical: true,
    text: {
      en: {
        title: '{{document}} {{when}}: {{subject}}',
        body: '{{document}} for {{subject}} {{when}}. Renew it to keep the bus on the road.',
        sms_body: '{{school}}: {{document}} for bus {{subject}} {{when}}. Renew it to keep the bus on the road.',
      },
      ta: {
        title: '{{document}}: {{subject}}',
        body: '{{subject}} பேருந்தின் {{document}} {{date}} உடன் முடிகிறது. பேருந்து இயங்க புதுப்பிக்கவும்.',
        sms_body: '{{school}}: {{subject}} பேருந்தின் {{document}} {{date}} உடன் முடிகிறது. புதுப்பிக்கவும்.',
      },
    },
  },
  {
    code: TEMPLATES.CREW_DOCUMENT_EXPIRY_URGENT,
    category: 'transport',
    push: true,
    sms: 'always',
    critical: true,
    text: {
      en: {
        title: '{{subject}}: {{document}} {{when}}',
        body: '{{subject}}’s {{document}} {{when}}. Get the renewed copy and verify it to keep them on duty.',
        sms_body: '{{school}}: {{subject}}’s {{document}} {{when}}. Get the renewed copy to keep them on duty.',
      },
      ta: {
        title: '{{subject}}: {{document}}',
        body: '{{subject}} அவர்களின் {{document}} {{date}} உடன் முடிகிறது. பணியில் தொடர புதிய நகலைப் பெற்றுச் சரிபார்க்கவும்.',
        sms_body: '{{school}}: {{subject}} அவர்களின் {{document}} {{date}} உடன் முடிகிறது. புதிய நகலைப் பெறவும்.',
      },
    },
  },
  {
    code: TEMPLATES.BUS_DOCUMENT_EXPIRY_DRIVER,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Your bus: {{document}} {{when}}',
        body: '{{document}} for your bus {{subject}} {{when}}. Remind the transport office to renew it.',
        sms_body: null,
      },
      ta: {
        title: 'உங்கள் பேருந்து: {{document}}',
        body: 'உங்கள் பேருந்து {{subject}} இன் {{document}} {{date}} உடன் முடிகிறது. புதுப்பிக்கப் போக்குவரத்து அலுவலகத்திற்கு நினைவூட்டவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ACHIEVEMENT_ADDED,
    category: 'system',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Well done, {{student}}!',
        body: '{{student}}: {{title}} ({{level}} level){{position}}.',
        sms_body: null,
      },
      ta: {
        title: 'வாழ்த்துகள், {{student}}!',
        body: '{{student}}: {{title}} ({{level}} அளவில்){{position}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TRIP_NOT_BOARDED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{count}} from {{section}} did not board the bus',
        body: 'Not on {{bus}} this morning: {{names}}. Please check before the first period.',
        sms_body: null,
      },
      ta: {
        title: '{{section}} வகுப்பில் {{count}} பேர் பேருந்தில் ஏறவில்லை',
        body: 'இன்று காலை {{bus}} பேருந்தில் இல்லை: {{names}}. முதல் பாடவேளைக்கு முன் சரிபார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.CHILD_NOT_ON_BUS,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} did not come on the {{trip}}',
        body: '{{student}} was not marked on {{bus}} for the {{trip}} today. If you did not expect this, please contact the school.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} இன்று {{trip_ta}} பேருந்தில் வரவில்லை',
        body: '{{student}} இன்று {{trip_ta}} {{bus}} பேருந்தில் ஏறியதாகக் குறிக்கப்படவில்லை. இது எதிர்பாராதது என்றால் பள்ளியைத் தொடர்புகொள்ளவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.DRIVER_LOW_RATING,
    category: 'transport',
    push: false,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{rating}}-star rating for {{driver}}',
        body: '{{parent}} ({{student}}) rated {{driver}} on {{bus}} {{rating}} out of 5. {{reason}}',
        sms_body: null,
      },
      ta: {
        title: '{{driver}} ஓட்டுநருக்கு {{rating}} நட்சத்திர மதிப்பீடு',
        body: '{{parent}} ({{student}}) {{bus}} ஓட்டுநர் {{driver}}-க்கு 5-க்கு {{rating}} மதிப்பீடு அளித்தார். {{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STUDENTS_LEFT_ON_BUS,
    category: 'transport',
    push: true,
    sms: 'fallback',
    critical: true,
    text: {
      en: {
        title: '{{count}} still on {{bus}} after the trip ended',
        body: 'Not marked off the bus: {{names}}. Please check the bus now.',
        sms_body:
          '{{count}} student(s) not marked off {{bus}} after the trip ended: {{names}}. Please check the bus now. -TAMILZOROUS',
      },
      ta: {
        title: 'பயணம் முடிந்த பின்னும் {{bus}} பேருந்தில் {{count}} பேர்',
        body: 'பேருந்திலிருந்து இறங்கியதாகக் குறிக்கப்படவில்லை: {{names}}. உடனே பேருந்தைச் சரிபார்க்கவும்.',
        sms_body:
          'பயணம் முடிந்த பின்னும் {{bus}} பேருந்திலிருந்து இறங்கியதாகக் குறிக்கப்படாதவர்கள்: {{names}}. உடனே சரிபார்க்கவும். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.RESULT_PUBLISHED,
    category: 'system',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{exam}} results: {{student}}',
        body: '{{student}} scored {{percent}}% (grade {{grade}}) in the {{exam}}. Class rank {{rank}}. Open the app for subject marks.',
        sms_body: null,
      },
      ta: {
        title: '{{exam}} முடிவுகள்: {{student}}',
        body: '{{exam}} தேர்வில் {{student}} {{percent}}% மதிப்பெண் (தரம் {{grade}}) பெற்றுள்ளார். வகுப்பு தரவரிசை {{rank}}. பாட வாரியான மதிப்பெண்களுக்கு செயலியைத் திறக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.QUIZ_SCHEDULED,
    category: 'system',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: 'Online test: {{subject}}',
        body: '{{subject}} quiz "{{title}}" is scheduled on {{date}} ({{time}}). Duration: {{duration}} mins.',
        sms_body:
          'Online test scheduled: {{subject}} - {{title}} on {{date}} {{time}}. Duration: {{duration}} mins. -TAMILZOROUS',
      },
      ta: {
        title: 'ஆன்லைன் தேர்வு: {{subject}}',
        body: '{{subject}} பாட வினாடி வினா "{{title}}" {{date}} ({{time}}) அன்று திட்டமிடப்பட்டுள்ளது. கால அளவு: {{duration}} நிமிடங்கள்.',
        sms_body:
          'ஆன்லைன் தேர்வு: {{subject}} - {{title}}, {{date}} {{time}}. கால அளவு: {{duration}} நிமிடங்கள். -TAMILZOROUS',
      },
    },
  },
  {
    code: TEMPLATES.QUIZ_RESULT_AVAILABLE,
    category: 'system',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Quiz result: {{student}}',
        body: '{{student}} scored {{score}}/{{total}} ({{percent}}%) in {{subject}} quiz "{{title}}".',
        sms_body: null,
      },
      ta: {
        title: 'வினாடி வினா முடிவு: {{student}}',
        body: '{{student}} {{subject}} "{{title}}" தேர்வில் {{score}}/{{total}} ({{percent}}%) பெற்றுள்ளார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SERVICE_DUE_SOON,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Service due soon: {{bus}}',
        body: '{{service}} for {{bus}} is due {{due}}. Book it in Maintenance.',
        sms_body: null,
      },
      ta: {
        title: 'சேவை நெருங்குகிறது: {{bus}}',
        body: '{{bus}} பேருந்தின் {{service}} {{due}} செய்ய வேண்டும். பராமரிப்பு பகுதியில் பதிவு செய்யவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SERVICE_OVERDUE,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Service overdue: {{bus}}',
        body: '{{service}} for {{bus}} is overdue ({{due}}). Get it done before more trips.',
        sms_body: null,
      },
      ta: {
        title: 'சேவை தாமதம்: {{bus}}',
        body: '{{bus}} பேருந்தின் {{service}} தாமதமாகியுள்ளது ({{due}}). விரைவில் செய்து முடிக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_LOW_MILEAGE,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Low mileage on {{bus}}',
        body: '{{bus}} gave {{kmpl}} km per litre, {{drop}}% below its normal {{normal}}. Check for a leak or an engine problem.',
        sms_body: null,
      },
      ta: {
        title: '{{bus}} பேருந்தின் மைலேஜ் குறைவு',
        body: '{{bus}} லிட்டருக்கு {{kmpl}} கி.மீ. மட்டுமே ஓடியது, வழக்கமான {{normal}}-ஐ விட {{drop}}% குறைவு. கசிவு அல்லது என்ஜின் கோளாறு உள்ளதா எனப் பார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_BUDGET_EXCEEDED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{bus}} is over its monthly budget',
        body: '{{bus}} has spent ₹{{spent}} this month against a budget of ₹{{budget}}.',
        sms_body: null,
      },
      ta: {
        title: '{{bus}} மாத பட்ஜெட்டைத் தாண்டியது',
        body: '{{bus}} இந்த மாதம் ₹{{spent}} செலவாகியுள்ளது, பட்ஜெட் ₹{{budget}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_STOP_SKIPPED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus did not stop at {{stop}}',
        body: '{{bus}} did not stop at {{stop}} this trip.{{reason}} Please contact the transport office.',
        sms_body: null,
      },
      ta: {
        title: '{{stop}} நிறுத்தத்தில் பேருந்து நிற்கவில்லை',
        body: '{{bus}} இந்தப் பயணத்தில் {{stop}} நிறுத்தத்தில் நிற்கவில்லை.{{reason}} போக்குவரத்து அலுவலகத்தைத் தொடர்பு கொள்ளவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.DRIVER_ATTENDANT_ABSENT,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'No attendant on {{bus}} today',
        body: '{{driver}} checked in without {{attendant}}. Send another attendant for {{bus}}.',
        sms_body: null,
      },
      ta: {
        title: 'இன்று {{bus}} பேருந்தில் உதவியாளர் இல்லை',
        body: '{{driver}} {{attendant}} இல்லாமல் பணிக்கு வந்துள்ளார். {{bus}} பேருந்துக்கு வேறு உதவியாளரை அனுப்பவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TRANSPORT_INCIDENT_REPORTED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: '{{type}} reported on {{bus}}',
        body: '{{by}} reported: {{note}}',
        sms_body: null,
      },
      ta: {
        title: '{{bus}} பேருந்தில் {{type}} புகார்',
        body: '{{by}} தெரிவித்தது: {{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TRANSPORT_BREAKDOWN,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: '{{bus}} broke down',
        body: '{{by}}: {{note}}. Send another bus and hand the trip over in Trips.',
        sms_body: null,
      },
      ta: {
        title: '{{bus}} பேருந்து பழுதடைந்தது',
        body: '{{by}}: {{note}}. வேறு பேருந்தை அனுப்பி, பயணங்கள் பகுதியில் பயணத்தை மாற்றவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.TRANSPORT_INCIDENT_RESOLVED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{type}} on {{bus}} closed',
        body: 'The office closed it: {{note}}',
        sms_body: null,
      },
      ta: {
        title: '{{bus}} பேருந்தின் {{type}} முடிக்கப்பட்டது',
        body: 'அலுவலகம் முடித்தது: {{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_OPT_OUT,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} will not take the bus {{day}}',
        body: 'Parent says {{student}} skips the {{trips}} {{day}}.{{reason}}',
        sms_body: null,
      },
      ta: {
        title: '{{student}} {{day}} பேருந்தில் வரமாட்டார்',
        body: '{{student}} {{day}} {{trips}} பயணத்தில் வரமாட்டார் என்று பெற்றோர் தெரிவித்தார்.{{reason}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_PICKUP_PERSON,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'New pickup person for {{student}}',
        body: '{{person}} will collect {{student}} from the bus {{day}}. Check the hand-over list.',
        sms_body: null,
      },
      ta: {
        title: '{{student}}-ஐ அழைத்துச் செல்ல புதிய நபர்',
        body: '{{day}} {{person}} பேருந்திலிருந்து {{student}}-ஐ அழைத்துச் செல்வார். ஒப்படைப்பு பட்டியலைப் பார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STUDENT_NOT_AT_STOP,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} was not at the bus stop',
        body: '{{bus}} came to {{stop}} at {{time}} and {{student}} was not there. Please call the transport office if your child still needs the bus.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பேருந்து நிறுத்தத்தில் இல்லை',
        body: '{{bus}} {{time}} மணிக்கு {{stop}} வந்தது, {{student}} அங்கு இல்லை. குழந்தைக்கு இன்னும் பேருந்து தேவைப்பட்டால் போக்குவரத்து அலுவலகத்தை அழைக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.STUDENT_BUS_ABSENT_TEACHER,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} ({{class_section}}) did not come to the bus',
        body: '{{bus}} reached {{stop}} at {{time}} for the {{trip}} and {{student}} was not there. The parent has been told. Check before marking class attendance.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} ({{class_section}}) பேருந்துக்கு வரவில்லை',
        body: '{{trip_ta}} பயணத்தில் {{bus}} {{time}} மணிக்கு {{stop}} வந்தது, {{student}} அங்கு இல்லை. பெற்றோருக்குத் தெரிவிக்கப்பட்டது. வகுப்பு வருகையைக் குறிக்கும் முன் சரிபார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_EARLY_LEAVE_BUS,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} went home early: not on the evening bus',
        body: '{{student}} ({{class_section}}) left school at {{time}} on {{date}} with {{person}} ({{relation}}) on a gate pass. Do not wait for the child on the evening drop.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} முன்கூட்டியே வீடு சென்றார்: மாலை பேருந்தில் இல்லை',
        body: '{{student}} ({{class_section}}) {{date}} அன்று {{time}} மணிக்கு {{person}} ({{relation}}) உடன் வாயில் அனுமதிச் சீட்டுடன் பள்ளியை விட்டுச் சென்றார். மாலை பயணத்தில் காத்திருக்க வேண்டாம்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_PASS_HOLD_BOARDED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} boarded with the bus pass on hold',
        body: '{{student}} got on {{bus}} at {{stop}} at {{time}}, but the bus pass is on hold ({{reason}}). Please clear it at the school office.',
        sms_body: null,
      },
      ta: {
        title: 'பேருந்து பாஸ் நிறுத்தி வைக்கப்பட்ட நிலையில் {{student}} ஏறினார்',
        body: '{{student}} {{time}} மணிக்கு {{stop}}-இல் {{bus}}-இல் ஏறினார், ஆனால் பேருந்து பாஸ் நிறுத்தி வைக்கப்பட்டுள்ளது ({{reason}}). பள்ளி அலுவலகத்தில் சரிசெய்யவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_PASS_HOLD_BOARDED_OFFICE,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Bus pass on hold: {{student}} boarded',
        body: '{{student}} ({{class_section}}) boarded {{bus}} at {{stop}} at {{time}} with the pass on hold. Reason: {{reason}}.',
        sms_body: null,
      },
      ta: {
        title: 'பாஸ் நிறுத்தம்: {{student}} பேருந்தில் ஏறினார்',
        body: '{{student}} ({{class_section}}) {{time}} மணிக்கு {{stop}}-இல் பாஸ் நிறுத்தி வைக்கப்பட்ட நிலையில் {{bus}}-இல் ஏறினார். காரணம்: {{reason}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.BUS_PROBLEM_REPORTED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Problem reported on {{bus}}',
        body: '{{by}} reported: {{problem}}. A repair ticket is open in Maintenance.',
        sms_body: null,
      },
      ta: {
        title: '{{bus}} பேருந்தில் பிரச்சனை',
        body: '{{by}} தெரிவித்தது: {{problem}}. பராமரிப்பு பகுதியில் பழுது டிக்கெட் திறக்கப்பட்டுள்ளது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.FUEL_ENTRY_REVIEWED,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Fuel entry {{decision}}',
        body: 'Your fuel entry of {{litres}} L on {{filled_on}} was {{decision}}. {{note}}',
        sms_body: null,
      },
      ta: {
        title: 'எரிபொருள் பதிவு {{decision}}',
        body: '{{filled_on}} அன்று நீங்கள் பதிவு செய்த {{litres}} லிட்டர் எரிபொருள் {{decision}}. {{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_PASS_REQUESTED,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Gate pass request: {{student}}',
        body: '{{student}} ({{class_section}}) to leave on {{date}} from {{from}}: {{reason}}. Approve in the app.',
        sms_body: null,
      },
      ta: {
        title: 'வெளியேறும் அனுமதி கோரிக்கை: {{student}}',
        body: '{{student}} ({{class_section}}) {{date}} அன்று {{from}} முதல் வெளியேற: {{reason}}. செயலியில் அனுமதிக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_PASS_ESCALATED,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Gate pass waiting {{minutes}} min: {{student}}',
        body: '{{student}} ({{class_section}}) wants to leave from {{from}}: {{reason}}. {{wing}} has not answered. Please decide.',
        sms_body: null,
      },
      ta: {
        title: 'வெளியேறும் அனுமதி {{minutes}} நிமிடம் காத்திருக்கிறது: {{student}}',
        body: '{{student}} ({{class_section}}) {{from}} முதல் வெளியேற: {{reason}}. {{wing}} இன்னும் பதில் தரவில்லை. முடிவு செய்யவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.OFFICE_REMINDER,
    category: 'approval',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{count}} items waiting for you',
        body: '{{by}} reminded you: {{count}} approvals are waiting ({{overdue}} overdue). Please clear them today.',
        sms_body: null,
      },
      ta: {
        title: '{{count}} கோரிக்கைகள் உங்களுக்காக காத்திருக்கின்றன',
        body: '{{by}} நினைவூட்டினார்: {{count}} ஒப்புதல்கள் காத்திருக்கின்றன ({{overdue}} தாமதம்). இன்றே முடிக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_PASS_DECIDED,
    category: 'attendance',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: 'Gate pass {{decision}}: {{student}}',
        body: 'Gate pass for {{student}} on {{date}} ({{from}}–{{until}}) is {{decision}}. Code {{code}}. {{note}}',
        sms_body: 'Gate pass for {{student}} on {{date}} ({{from}}–{{until}}) is {{decision}}. Code {{code}}. {{note}}',
      },
      ta: {
        title: 'வெளியேறும் அனுமதி {{decision}}: {{student}}',
        body: '{{date}} ({{from}}–{{until}}) {{student}} வெளியேறும் அனுமதி {{decision}}. குறியீடு {{code}}. {{note}}',
        sms_body:
          '{{date}} ({{from}}–{{until}}) {{student}} வெளியேறும் அனுமதி {{decision}}. குறியீடு {{code}}. {{note}}',
      },
    },
  },
  {
    code: TEMPLATES.GATE_RELEASED,
    category: 'attendance',
    push: true,
    sms: 'fallback',
    critical: false,
    text: {
      en: {
        title: '{{student}} left school',
        body: '{{student}} left school at {{time}} with {{person}} {{relation}} ({{method}}).',
        sms_body: '{{student}} left school at {{time}} with {{person}} {{relation}} ({{method}}).',
      },
      ta: {
        title: '{{student}} பள்ளியிலிருந்து வெளியேறினார்',
        body: '{{student}} {{time}} மணிக்கு {{person}} {{relation}} உடன் பள்ளியிலிருந்து வெளியேறினார் ({{method}}).',
        sms_body:
          '{{student}} {{time}} மணிக்கு {{person}} {{relation}} உடன் பள்ளியிலிருந்து வெளியேறினார் ({{method}}).',
      },
    },
  },
  {
    code: TEMPLATES.GATE_EMERGENCY,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: 'Emergency release: {{student}}',
        body: '{{person}} is at the gate to take {{student}} ({{class_section}}) now: {{reason}}. Approve or refuse.',
        sms_body: null,
      },
      ta: {
        title: 'அவசர வெளியேற்றம்: {{student}}',
        body: '{{student}} ({{class_section}}) உடனே அழைத்துச் செல்ல {{person}} வாயிலில் உள்ளார்: {{reason}}. அனுமதிக்கவும் அல்லது மறுக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_CONSENT_NEEDED,
    category: 'attendance',
    push: true,
    sms: 'always',
    critical: true,
    text: {
      en: {
        title: 'Someone is at the gate for {{student}}',
        body: '{{person}} is at the school gate to take {{student}}: {{reason}}. Agree or refuse in the app.',
        sms_body: '{{person}} is at the school gate to take {{student}}: {{reason}}. Agree or refuse in the app.',
      },
      ta: {
        title: '{{student}} க்காக ஒருவர் வாயிலில் உள்ளார்',
        body: '{{student}} ஐ அழைத்துச் செல்ல {{person}} பள்ளி வாயிலில் உள்ளார்: {{reason}}. செயலியில் ஒப்புக்கொள்ளவும் அல்லது மறுக்கவும்.',
        sms_body:
          '{{student}} ஐ அழைத்துச் செல்ல {{person}} பள்ளி வாயிலில் உள்ளார்: {{reason}}. செயலியில் ஒப்புக்கொள்ளவும் அல்லது மறுக்கவும்.',
      },
    },
  },
  {
    code: TEMPLATES.GATE_CONSENT_GIVEN,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Parent agreed: {{student}}',
        body: 'A parent agreed that {{person}} may take {{student}} ({{class_section}}). Approve the emergency release.',
        sms_body: null,
      },
      ta: {
        title: 'பெற்றோர் ஒப்புக்கொண்டனர்: {{student}}',
        body: '{{person}} {{student}} ({{class_section}}) ஐ அழைத்துச் செல்ல பெற்றோர் ஒப்புக்கொண்டனர். அவசர வெளியேற்றத்தை அனுமதிக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_REQUEST_ANSWERED,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Emergency request {{decision}}',
        body: 'Release of {{student}} ({{class_section}}) was {{decision}} by {{by}}.',
        sms_body: null,
      },
      ta: {
        title: 'அவசர கோரிக்கை பதில்',
        body: '{{student}} ({{class_section}}) வெளியேற்றம்: {{decision}} ({{by}}).',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_NO_ANSWER,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'No answer yet: call the office',
        body: 'Nobody has answered the emergency request for {{student}} ({{person}}). Call the office before releasing.',
        sms_body: null,
      },
      ta: {
        title: 'பதில் இல்லை: அலுவலகத்தை அழைக்கவும்',
        body: '{{student}} ({{person}}) அவசர கோரிக்கைக்கு இன்னும் பதில் இல்லை. வெளியேற்றும் முன் அலுவலகத்தை அழைக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_MANUAL_RELEASE,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Released by a manual check: {{student}}',
        body: '{{student}} was released at {{time}} to {{person}} after a manual check by {{by}}.',
        sms_body: null,
      },
      ta: {
        title: 'கைமுறை சரிபார்ப்பில் வெளியேற்றம்: {{student}}',
        body: '{{by}} கைமுறையாகச் சரிபார்த்து {{time}} மணிக்கு {{student}} ஐ {{person}} உடன் அனுப்பினார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_BLOCKED_PERSON,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: 'Blocked person at the gate',
        body: '{{person}} ({{mobile}}) on the blocked list came to the gate: {{purpose}}. They were not let in.',
        sms_body: null,
      },
      ta: {
        title: 'தடைசெய்யப்பட்ட நபர் வாயிலில்',
        body: 'தடைப் பட்டியலில் உள்ள {{person}} ({{mobile}}) வாயிலுக்கு வந்தார்: {{purpose}}. அனுமதிக்கப்படவில்லை.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_PASS_RETURNED,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{student}} is back in school',
        body: '{{student}} came back to school at {{time}} (gate pass {{pass_no}}).{{note}}',
        sms_body: null,
      },
      ta: {
        title: '{{student}} பள்ளிக்குத் திரும்பினார்',
        body: '{{student}} {{time}} மணிக்கு பள்ளிக்குத் திரும்பினார் (வாயில் அனுமதி {{pass_no}}).{{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GATE_PASS_OVERDUE,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: 'Not back yet: {{student}}',
        body: '{{student}} {{class_section}} left on gate pass {{pass_no}} and was expected back by {{expected}}. Not back yet.',
        sms_body: null,
      },
      ta: {
        title: 'இன்னும் திரும்பவில்லை: {{student}}',
        body: '{{student}} {{class_section}} வாயில் அனுமதி {{pass_no}} மூலம் வெளியே சென்றார்; {{expected}} க்குள் திரும்ப வேண்டும். இன்னும் திரும்பவில்லை.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.VISITOR_WAITING,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Visitor at the gate: {{visitor}}',
        body: '{{visitor}} {{company}} is at the gate for: {{purpose}}. Allow or decline.',
        sms_body: null,
      },
      ta: {
        title: 'வாயிலில் பார்வையாளர்: {{visitor}}',
        body: '{{visitor}} {{company}} வாயிலில் உள்ளார்: {{purpose}}. அனுமதிக்கவும் அல்லது மறுக்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.VISITOR_ANSWERED,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Visitor {{visitor}}: {{decision}}',
        body: '{{visitor}} was {{decision}} by {{by}}. {{note}}',
        sms_body: null,
      },
      ta: {
        title: 'பார்வையாளர் {{visitor}}: {{decision}}',
        body: '{{visitor}}: {{decision}} ({{by}}). {{note}}',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.VISITOR_ARRIVED,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Your visitor has arrived',
        body: '{{visitor}} has come in through the gate.',
        sms_body: null,
      },
      ta: {
        title: 'உங்கள் பார்வையாளர் வந்துவிட்டார்',
        body: '{{visitor}} வாயில் வழியாக உள்ளே வந்துள்ளார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.VISITOR_OVERSTAY,
    category: 'attendance',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Visitor still inside: {{visitor}}',
        body: '{{visitor}} was expected to leave by {{until}} and is still inside.',
        sms_body: null,
      },
      ta: {
        title: 'பார்வையாளர் இன்னும் உள்ளே: {{visitor}}',
        body: '{{visitor}} {{until}} க்குள் வெளியேற வேண்டியவர் இன்னும் உள்ளே இருக்கிறார்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.VEHICLE_FAULT,
    category: 'transport',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Engine fault on {{bus}}: {{code}}',
        body: '{{bus}} reported fault {{code}} ({{fault}}), severity {{severity}}. A maintenance ticket is open in Fleet maintenance.',
        sms_body: null,
      },
      ta: {
        title: '{{bus}} பேருந்தில் என்ஜின் கோளாறு: {{code}}',
        body: '{{bus}} பேருந்தில் {{code}} ({{fault}}) கோளாறு கண்டறியப்பட்டது, தீவிரம்: {{severity}}. பராமரிப்பு பகுதியில் ஒரு டிக்கெட் திறக்கப்பட்டுள்ளது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SPECIAL_CLASS_ADDED,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Special class for {{student}}',
        body: '{{student}} will attend {{title}} with {{teacher}}, {{when}}.',
        sms_body: null,
      },
      ta: {
        title: '{{student}}-க்கு சிறப்பு வகுப்பு',
        body: '{{student}} {{teacher}} அவர்களுடன் {{title}} வகுப்பில் கலந்துகொள்வார், {{when}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SPECIAL_CLASS_ASSIGNED,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'You have a {{kind}}: {{title}}',
        body: 'You take {{title}} for {{class}}, {{when}}. {{students}} students.',
        sms_body: null,
      },
      ta: {
        title: 'உங்களுக்கு {{kind}}: {{title}}',
        body: '{{class}} வகுப்புக்கு {{title}} நீங்கள் எடுக்கிறீர்கள், {{when}}. {{students}} மாணவர்கள்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SPECIAL_CLASS_CHANGED,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{title}} has changed',
        body: '{{title}} for {{class}} is now {{when}}.',
        sms_body: null,
      },
      ta: {
        title: '{{title}} மாற்றப்பட்டது',
        body: '{{class}} வகுப்புக்கான {{title}} இப்போது {{when}}.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SPECIAL_CLASS_CANCELLED,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: '{{title}} cancelled',
        body: '{{title}} for {{class}} ({{when}}) has been cancelled.',
        sms_body: null,
      },
      ta: {
        title: '{{title}} ரத்து செய்யப்பட்டது',
        body: '{{class}} வகுப்புக்கான {{title}} ({{when}}) ரத்து செய்யப்பட்டது.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.SPECIAL_CLASS_ABSENT,
    category: 'announcement',
    push: true,
    sms: 'never',
    critical: true,
    text: {
      en: {
        title: '{{student}} missed {{title}}',
        body: '{{student}} was absent from {{title}} on {{date}}.',
        sms_body: null,
      },
      ta: {
        title: '{{student}} {{title}} வகுப்புக்கு வரவில்லை',
        body: '{{date}} அன்று {{title}} வகுப்புக்கு {{student}} வரவில்லை.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.ALUMNI_SUBMISSION,
    category: 'system',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Alumni details to review',
        body: '{{name}} {{kind}}. Review it under Alumni → Submissions.',
        sms_body: null,
      },
      ta: {
        title: 'முன்னாள் மாணவர் விவரங்கள் சரிபார்க்க',
        body: '{{name}} அனுப்பிய விவரங்களை Alumni → Submissions பகுதியில் சரிபார்க்கவும்.',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GRIEVANCE_NEW,
    category: 'alert',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'New Grievance: {{ticket_no}}',
        body: '{{complainant}} logged a {{priority}} priority grievance: "{{subject}}".',
        sms_body: null,
      },
      ta: {
        title: 'புதிய புகார்: {{ticket_no}}',
        body: '{{complainant}} ஒரு புகாரை பதிவு செய்துள்ளார்: "{{subject}}".',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GRIEVANCE_ASSIGNED,
    category: 'alert',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Grievance Assigned: {{ticket_no}}',
        body: 'You have been assigned to investigate grievance "{{subject}}".',
        sms_body: null,
      },
      ta: {
        title: 'புகார் ஒதுக்கப்பட்டது: {{ticket_no}}',
        body: 'இந்த புகாரை விசாரிக்க உங்களுக்கு ஒதுக்கப்பட்டுள்ளது: "{{subject}}".',
        sms_body: null,
      },
    },
  },
  {
    code: TEMPLATES.GRIEVANCE_RESOLVED,
    category: 'system',
    push: true,
    sms: 'never',
    critical: false,
    text: {
      en: {
        title: 'Grievance Resolved: {{ticket_no}}',
        body: 'Your complaint regarding "{{subject}}" has been resolved.',
        sms_body: null,
      },
      ta: {
        title: 'புகார் தீர்க்கப்பட்டது: {{ticket_no}}',
        body: '"{{subject}}" தொடர்பான உங்கள் புகார் தீர்க்கப்பட்டது.',
        sms_body: null,
      },
    },
  },
  ...LIBRARY_TEMPLATE_CATALOG,
  ...INVENTORY_TEMPLATE_CATALOG,
  ...GALLERY_TEMPLATE_CATALOG,
  ...HOSTEL_TEMPLATE_CATALOG,
];
