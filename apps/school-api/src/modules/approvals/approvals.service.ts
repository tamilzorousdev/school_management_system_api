import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppException, AuthUser, offset, paginate, Paginated } from '@app/common';
import { AccountsService } from '../accounts/accounts.service';
import { DiaryService } from '../diary/diary.service';
import { FeeRequestsService } from '../fees/fee-requests.service';
import { GatePassesService } from '../gate/gate-passes.service';
import { StockService } from '../inventory/stock.service';
import { QuizzesService } from '../quizzes/quizzes.service';
import { StaffLeaveService } from '../staff-leave/staff-leave.service';
import { GatePassDto } from '../gate/dto/gate.dto';
import { StaffLeaveDto } from '../staff-leave/dto/staff-leave.dto';
import { allowedKinds, ApprovalKind, canApprove, countSql, listSql, readableDate, SQL_KINDS } from './approvals.logic';
import { ApprovalItemDto, ApprovalsSummaryDto } from './dto/approvals.dto';

export interface ApprovalDecision {
  kind: ApprovalKind;
  id: number;
  status: string;
}

interface ListRow {
  id: number;
  title: string | null;
  subtitle: string | null;
  amount: string | number | null;
  status: string;
  requested_at: Date;
  requester_id: number | null;
  requester_name: string | null;
}

@Injectable()
export class ApprovalsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly staffLeaves: StaffLeaveService,
    private readonly feeRequests: FeeRequestsService,
    private readonly accounts: AccountsService,
    private readonly gatePasses: GatePassesService,
    private readonly stock: StockService,
    private readonly diary: DiaryService,
    private readonly quizzes: QuizzesService,
  ) {}

  async summary(actor: AuthUser): Promise<ApprovalsSummaryDto> {
    const schoolId = this.schoolOf(actor);
    const kinds = await Promise.all(
      allowedKinds(actor.permissions).map(async (definition) => ({
        kind: definition.kind,
        label: definition.label,
        count: await this.count(actor, schoolId, definition.kind),
      })),
    );
    return { total: kinds.reduce((sum, item) => sum + item.count, 0), kinds };
  }

  async list(actor: AuthUser, kind: string, page: number, limit: number): Promise<Paginated<ApprovalItemDto>> {
    const schoolId = this.schoolOf(actor);
    const allowed = this.assertKind(actor, kind);
    if (allowed === 'staff_leave') {
      return slice((await this.staffLeaves.approvals(actor)).map(fromLeave), page, limit);
    }
    if (allowed === 'gate_pass') {
      return slice((await this.gatePasses.toApprove(schoolId, actor)).map(fromPass), page, limit);
    }
    const sql = SQL_KINDS[allowed];
    const [rows, total] = await Promise.all([
      this.dataSource.query(listSql(sql), [schoolId, limit, offset(page, limit)]) as Promise<ListRow[]>,
      this.countSql(allowed, schoolId),
    ]);
    return paginate([rows.map((row) => fromRow(allowed, row)), total], page, limit);
  }

  async approve(actor: AuthUser, kind: string, id: number, note?: string): Promise<ApprovalDecision> {
    const schoolId = this.schoolOf(actor);
    const allowed = this.assertKind(actor, kind);
    const result = await this.approveOne(actor, schoolId, allowed, id, note || undefined);
    return { kind: allowed, id, status: statusOf(result, 'approved') };
  }

  async reject(actor: AuthUser, kind: string, id: number, reason: string): Promise<ApprovalDecision> {
    const schoolId = this.schoolOf(actor);
    const allowed = this.assertKind(actor, kind);
    const text = reason?.trim();
    if (!text || text.length < 3) {
      throw AppException.validation([{ field: 'reason', message: 'Give a reason of 3 to 255 characters' }]);
    }
    const result = await this.rejectOne(actor, schoolId, allowed, id, text);
    return { kind: allowed, id, status: statusOf(result, 'rejected') };
  }

  private approveOne(actor: AuthUser, schoolId: number, kind: ApprovalKind, id: number, note?: string) {
    switch (kind) {
      case 'staff_leave':
        return this.staffLeaves.decide(actor, id, { status: 'approved', note }, schoolId);
      case 'fee_request':
        return this.feeRequests.approve(schoolId, id, { comment: note }, actor);
      case 'expense':
        return this.accounts.approve(schoolId, id, { note }, actor);
      case 'gate_pass':
        return this.gatePasses.decide(schoolId, id, { approve: true, note: note ?? null }, actor);
      case 'inventory':
        return this.stock.approve(schoolId, id, { note: note ?? null }, actor);
      case 'diary':
        return this.diary.approve(schoolId, id, actor);
      case 'quiz':
        return this.quizzes.approve(schoolId, actor.id, id);
    }
  }

  private rejectOne(actor: AuthUser, schoolId: number, kind: ApprovalKind, id: number, reason: string) {
    switch (kind) {
      case 'staff_leave':
        return this.staffLeaves.decide(actor, id, { status: 'rejected', note: reason }, schoolId);
      case 'fee_request':
        return this.feeRequests.reject(schoolId, id, { comment: reason }, actor);
      case 'expense':
        return this.accounts.reject(schoolId, id, { note: reason }, actor);
      case 'gate_pass':
        return this.gatePasses.decide(schoolId, id, { approve: false, note: reason }, actor);
      case 'inventory':
        return this.stock.reject(schoolId, id, { note: reason }, actor);
      case 'diary':
        return this.diary.reject(schoolId, id, reason, actor);
      case 'quiz':
        return this.quizzes.reject(schoolId, actor.id, id, { reason });
    }
  }

  private async count(actor: AuthUser, schoolId: number, kind: ApprovalKind): Promise<number> {
    if (kind === 'staff_leave') return (await this.staffLeaves.approvals(actor)).length;
    if (kind === 'gate_pass') return (await this.gatePasses.toApprove(schoolId, actor)).length;
    return this.countSql(kind, schoolId);
  }

  private async countSql(kind: keyof typeof SQL_KINDS, schoolId: number): Promise<number> {
    const [row] = (await this.dataSource.query(countSql(SQL_KINDS[kind]), [schoolId])) as { count: number }[];
    return Number(row?.count ?? 0);
  }

  private assertKind(actor: AuthUser, kind: string): ApprovalKind {
    if (!canApprove(actor.permissions, kind)) {
      throw AppException.forbidden('You cannot approve this kind of request', 'APPROVAL_NOT_ALLOWED');
    }
    return kind;
  }

  private schoolOf(actor: AuthUser): number {
    if (!actor.school_id) throw AppException.forbidden('Your account is not linked to a school', 'NO_SCHOOL');
    return actor.school_id;
  }
}

function statusOf(result: unknown, fallback: string): string {
  const status = (result as { status?: unknown } | null)?.status;
  return typeof status === 'string' ? status : fallback;
}

function slice<T>(items: T[], page: number, limit: number): Paginated<T> {
  return paginate([items.slice(offset(page, limit), offset(page, limit) + limit), items.length], page, limit);
}

function fromLeave(leave: StaffLeaveDto): ApprovalItemDto {
  const days = Number(leave.days);
  return {
    id: leave.id,
    kind: 'staff_leave',
    title: `${leave.leave_type?.name ?? 'Leave'}: ${days} ${days === 1 ? 'day' : 'days'}`,
    subtitle:
      leave.from_date === leave.to_date
        ? `${readableDate(leave.from_date)} · ${leave.reason}`
        : `${readableDate(leave.from_date)} to ${readableDate(leave.to_date)} · ${leave.reason}`,
    requested_by: leave.staff ? { id: leave.staff.id, name: leave.staff.name } : null,
    requested_at: leave.created_at,
    amount: null,
    status: leave.status,
  };
}

function fromPass(pass: GatePassDto): ApprovalItemDto {
  const section = pass.student?.class_section ? ` (${pass.student.class_section})` : '';
  return {
    id: pass.id,
    kind: 'gate_pass',
    title: `${pass.is_emergency ? 'Emergency · ' : ''}${pass.student?.name ?? 'Student'}${section}`,
    subtitle: `${readableDate(pass.pass_date)} ${pass.from_time} · ${pass.reason}`,
    requested_by: pass.requested_by ? { id: pass.requested_by.id, name: pass.requested_by.name } : null,
    requested_at: (pass as { created_at?: Date }).created_at ?? new Date(`${pass.pass_date}T00:00:00+05:30`),
    amount: null,
    status: pass.status,
  };
}

function fromRow(kind: ApprovalKind, row: ListRow): ApprovalItemDto {
  return {
    id: Number(row.id),
    kind,
    title: row.title ?? `#${row.id}`,
    subtitle: row.subtitle,
    requested_by: row.requester_id ? { id: Number(row.requester_id), name: row.requester_name ?? '' } : null,
    requested_at: row.requested_at,
    amount: row.amount === null ? null : Number(row.amount),
    status: row.status,
  };
}
