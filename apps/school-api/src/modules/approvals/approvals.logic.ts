import { PERMISSIONS } from '../access/access.catalog';

export const APPROVAL_KINDS = [
  'staff_leave',
  'fee_request',
  'expense',
  'gate_pass',
  'inventory',
  'diary',
  'quiz',
] as const;
export type ApprovalKind = (typeof APPROVAL_KINDS)[number];

export interface ApprovalKindDefinition {
  kind: ApprovalKind;
  label: string;
  permission: string;
}

export const APPROVAL_DEFINITIONS: ApprovalKindDefinition[] = [
  { kind: 'staff_leave', label: 'Staff leave', permission: PERMISSIONS.LEAVE_APPROVE },
  { kind: 'fee_request', label: 'Fee requests', permission: PERMISSIONS.FEES_APPROVE },
  { kind: 'expense', label: 'Expenses', permission: PERMISSIONS.ACCOUNTS_APPROVE },
  { kind: 'gate_pass', label: 'Gate passes', permission: PERMISSIONS.GATE_APPROVE },
  { kind: 'inventory', label: 'Inventory requests', permission: PERMISSIONS.INVENTORY_APPROVE },
  { kind: 'diary', label: 'Diary posts', permission: PERMISSIONS.DIARY_MODERATE },
  { kind: 'quiz', label: 'Quizzes', permission: PERMISSIONS.EXAMS_MANAGE },
];

export function allowedKinds(permissions: string[]): ApprovalKindDefinition[] {
  return APPROVAL_DEFINITIONS.filter((definition) => permissions.includes(definition.permission));
}

export function canApprove(permissions: string[], kind: string): kind is ApprovalKind {
  return allowedKinds(permissions).some((definition) => definition.kind === kind);
}

export interface SqlKind {
  table: string;
  pending: string;
  title: string;
  subtitle: string;
  amount: string;
  requester: string;
  joins?: string;
}

export const SQL_KINDS: Record<Exclude<ApprovalKind, 'staff_leave' | 'gate_pass'>, SqlKind> = {
  fee_request: {
    table: 'fee_requests',
    pending: `x.status = 'pending'`,
    title: `INITCAP(REPLACE(x.kind, '_', ' ')) || ': ' || TRIM(CONCAT_WS(' ', s.first_name, s.last_name))`,
    subtitle: 'x.reason',
    amount: 'x.amount',
    requester: 'x.created_by',
    joins: 'LEFT JOIN students s ON s.id = x.student_id',
  },
  expense: {
    table: 'account_entries',
    pending: `x.status = 'pending' AND x.kind = 'expense'`,
    title: `x.entry_no || COALESCE(': ' || x.party, '')`,
    subtitle: 'x.note',
    amount: 'x.amount',
    requester: 'x.created_by',
  },
  inventory: {
    table: 'requisitions',
    pending: `x.status = 'pending'`,
    title: 'x.requisition_no',
    subtitle: 'x.purpose',
    amount: 'NULL',
    requester: 'x.created_by',
  },
  diary: {
    table: 'diary_entries',
    pending: `x.status = 'pending_review'`,
    title: 'x.title',
    subtitle: 'INITCAP(x.type)',
    amount: 'NULL',
    requester: 'x.created_by',
  },
  quiz: {
    table: 'online_quizzes',
    pending: `x.status = 'pending_approval'`,
    title: 'x.title',
    subtitle: 'x.description',
    amount: 'NULL',
    requester: 'x.teacher_user_id',
  },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function readableDate(date: string): string {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return date;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

export function countSql(kind: SqlKind): string {
  return `SELECT COUNT(*)::int AS count FROM ${kind.table} x
    WHERE x.school_id = $1 AND x.deleted_at IS NULL AND ${kind.pending}`;
}

export function listSql(kind: SqlKind): string {
  return `SELECT x.id, ${kind.title} AS title, ${kind.subtitle} AS subtitle, ${kind.amount} AS amount,
      x.status, x.created_at AS requested_at, u.id AS requester_id, u.name AS requester_name
    FROM ${kind.table} x
    ${kind.joins ?? ''}
    LEFT JOIN users u ON u.id = ${kind.requester}
    WHERE x.school_id = $1 AND x.deleted_at IS NULL AND ${kind.pending}
    ORDER BY x.created_at ASC, x.id ASC
    LIMIT $2 OFFSET $3`;
}
