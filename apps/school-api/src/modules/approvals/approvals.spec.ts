import { DataSource } from 'typeorm';
import { AuthUser } from '@app/common';
import { PERMISSIONS } from '../access/access.catalog';
import { AccountsService } from '../accounts/accounts.service';
import { DiaryService } from '../diary/diary.service';
import { FeeRequestsService } from '../fees/fee-requests.service';
import { GatePassesService } from '../gate/gate-passes.service';
import { StockService } from '../inventory/stock.service';
import { QuizzesService } from '../quizzes/quizzes.service';
import { StaffLeaveService } from '../staff-leave/staff-leave.service';
import { allowedKinds, canApprove, countSql, listSql, readableDate, SQL_KINDS } from './approvals.logic';
import { ApprovalsService } from './approvals.service';

const principal: AuthUser = {
  id: 7,
  school_id: 1,
  roles: ['PRINCIPAL'],
  permissions: [
    PERMISSIONS.LEAVE_APPROVE,
    PERMISSIONS.FEES_APPROVE,
    PERMISSIONS.ACCOUNTS_APPROVE,
    PERMISSIONS.GATE_APPROVE,
    PERMISSIONS.INVENTORY_APPROVE,
    PERMISSIONS.DIARY_MODERATE,
    PERMISSIONS.EXAMS_MANAGE,
  ],
} as AuthUser;

const ao = { ...principal, roles: ['AO'], permissions: [PERMISSIONS.GATE_APPROVE, PERMISSIONS.DIARY_MODERATE] };

describe('approval kinds', () => {
  it('lists only the kinds the permissions allow, in a fixed order', () => {
    expect(allowedKinds(principal.permissions).map((item) => item.kind)).toEqual([
      'staff_leave',
      'fee_request',
      'expense',
      'gate_pass',
      'inventory',
      'diary',
      'quiz',
    ]);
    expect(allowedKinds(ao.permissions).map((item) => item.kind)).toEqual(['gate_pass', 'diary']);
  });

  it('refuses unknown kinds and kinds without the permission', () => {
    expect(canApprove(ao.permissions, 'diary')).toBe(true);
    expect(canApprove(ao.permissions, 'quiz')).toBe(false);
    expect(canApprove(principal.permissions, 'salary')).toBe(false);
  });

  it('writes dates the way people read them', () => {
    expect(readableDate('2026-12-08')).toBe('8 Dec 2026');
    expect(readableDate('2027-01-31T00:00:00.000Z')).toBe('31 Jan 2027');
    expect(readableDate('soon')).toBe('soon');
  });

  it('scopes every query to the school, live rows and the pending status', () => {
    for (const kind of Object.values(SQL_KINDS)) {
      expect(countSql(kind)).toContain('x.school_id = $1 AND x.deleted_at IS NULL');
      expect(listSql(kind)).toContain(kind.pending);
      expect(listSql(kind)).toContain('LIMIT $2 OFFSET $3');
    }
    expect(SQL_KINDS.expense.pending).toContain(`x.kind = 'expense'`);
    expect(SQL_KINDS.diary.pending).toContain('pending_review');
    expect(SQL_KINDS.quiz.pending).toContain('pending_approval');
  });
});

describe('ApprovalsService', () => {
  const query = jest.fn();
  const staffLeaves = { approvals: jest.fn(), decide: jest.fn() };
  const feeRequests = { approve: jest.fn(), reject: jest.fn() };
  const accounts = { approve: jest.fn(), reject: jest.fn() };
  const gatePasses = { toApprove: jest.fn(), decide: jest.fn() };
  const stock = { approve: jest.fn(), reject: jest.fn() };
  const diary = { approve: jest.fn(), reject: jest.fn() };
  const quizzes = { approve: jest.fn(), reject: jest.fn() };
  const service = new ApprovalsService(
    { query } as unknown as DataSource,
    staffLeaves as unknown as StaffLeaveService,
    feeRequests as unknown as FeeRequestsService,
    accounts as unknown as AccountsService,
    gatePasses as unknown as GatePassesService,
    stock as unknown as StockService,
    diary as unknown as DiaryService,
    quizzes as unknown as QuizzesService,
  );

  beforeEach(() => jest.resetAllMocks());

  it('counts each allowed kind and adds them up', async () => {
    staffLeaves.approvals.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    gatePasses.toApprove.mockResolvedValue([{ id: 3 }]);
    query.mockResolvedValue([{ count: 4 }]);
    const summary = await service.summary(principal);
    expect(summary.kinds.find((item) => item.kind === 'staff_leave')?.count).toBe(2);
    expect(summary.kinds.find((item) => item.kind === 'gate_pass')?.count).toBe(1);
    expect(summary.kinds.find((item) => item.kind === 'quiz')?.count).toBe(4);
    expect(summary.total).toBe(2 + 1 + 4 * 5);
    expect(query).toHaveBeenCalledWith(expect.any(String), [1]);
  });

  it('does not count kinds the AO cannot approve', async () => {
    gatePasses.toApprove.mockResolvedValue([]);
    query.mockResolvedValue([{ count: 2 }]);
    const summary = await service.summary(ao as AuthUser);
    expect(summary).toEqual({
      total: 2,
      kinds: [
        { kind: 'gate_pass', label: 'Gate passes', count: 0 },
        { kind: 'diary', label: 'Diary posts', count: 2 },
      ],
    });
    expect(staffLeaves.approvals).not.toHaveBeenCalled();
  });

  it('maps a pending staff leave into an approval row', async () => {
    staffLeaves.approvals.mockResolvedValue([
      {
        id: 9,
        staff: { id: 31, name: 'Priya' },
        leave_type: { name: 'Casual leave' },
        from_date: '2026-12-04',
        to_date: '2026-12-05',
        days: 2,
        reason: 'Family function',
        status: 'pending_principal',
        created_at: new Date('2026-11-29T04:00:00Z'),
      },
    ]);
    const page = await service.list(principal, 'staff_leave', 1, 20);
    expect(page.items[0]).toMatchObject({
      id: 9,
      kind: 'staff_leave',
      title: 'Casual leave: 2 days',
      subtitle: '4 Dec 2026 to 5 Dec 2026 · Family function',
      requested_by: { id: 31, name: 'Priya' },
      status: 'pending_principal',
    });
    expect(page.total).toBe(1);
  });

  it('lists a table-backed kind with paging and amounts as numbers', async () => {
    query.mockResolvedValueOnce([
      {
        id: '5',
        title: 'Refund: Arun',
        subtitle: 'Paid twice',
        amount: '1500.00',
        status: 'pending',
        requested_at: new Date(),
        requester_id: 3,
        requester_name: 'Accounts',
      },
    ]);
    query.mockResolvedValueOnce([{ count: 21 }]);
    const page = await service.list(principal, 'fee_request', 2, 20);
    expect(query.mock.calls[0][1]).toEqual([1, 20, 20]);
    expect(page.items[0]).toMatchObject({ id: 5, amount: 1500, requested_by: { id: 3, name: 'Accounts' } });
    expect(page).toMatchObject({ total: 21, page: 2, has_next: false });
  });

  it('approves each kind through its own service', async () => {
    await service.approve(principal, 'staff_leave', 1, 'ok');
    expect(staffLeaves.decide).toHaveBeenCalledWith(principal, 1, { status: 'approved', note: 'ok' }, 1);
    await service.approve(principal, 'fee_request', 2);
    expect(feeRequests.approve).toHaveBeenCalledWith(1, 2, { comment: undefined }, principal);
    await service.approve(principal, 'expense', 3);
    expect(accounts.approve).toHaveBeenCalledWith(1, 3, { note: undefined }, principal);
    await service.approve(principal, 'gate_pass', 4);
    expect(gatePasses.decide).toHaveBeenCalledWith(1, 4, { approve: true, note: null }, principal);
    await service.approve(principal, 'inventory', 5);
    expect(stock.approve).toHaveBeenCalledWith(1, 5, { note: null }, principal);
    await service.approve(principal, 'diary', 6);
    expect(diary.approve).toHaveBeenCalledWith(1, 6, principal);
    await service.approve(principal, 'quiz', 7);
    expect(quizzes.approve).toHaveBeenCalledWith(1, 7, 7);
  });

  it('rejects each kind with the reason', async () => {
    await service.reject(principal, 'staff_leave', 1, 'Exams week');
    expect(staffLeaves.decide).toHaveBeenCalledWith(principal, 1, { status: 'rejected', note: 'Exams week' }, 1);
    await service.reject(principal, 'fee_request', 2, 'Not eligible');
    expect(feeRequests.reject).toHaveBeenCalledWith(1, 2, { comment: 'Not eligible' }, principal);
    await service.reject(principal, 'expense', 3, 'No bill');
    expect(accounts.reject).toHaveBeenCalledWith(1, 3, { note: 'No bill' }, principal);
    await service.reject(principal, 'gate_pass', 4, 'Call parent');
    expect(gatePasses.decide).toHaveBeenCalledWith(1, 4, { approve: false, note: 'Call parent' }, principal);
    await service.reject(principal, 'inventory', 5, 'Stock low');
    expect(stock.reject).toHaveBeenCalledWith(1, 5, { note: 'Stock low' }, principal);
    await service.reject(principal, 'diary', 6, 'Fix spelling');
    expect(diary.reject).toHaveBeenCalledWith(1, 6, 'Fix spelling', principal);
    await service.reject(principal, 'quiz', 7, 'Too long');
    expect(quizzes.reject).toHaveBeenCalledWith(1, 7, 7, { reason: 'Too long' });
  });

  it('returns the status the service reports, so an HOD step shows pending_principal', async () => {
    staffLeaves.decide.mockResolvedValue({ status: 'pending_principal' });
    await expect(service.approve(principal, 'staff_leave', 1)).resolves.toEqual({
      kind: 'staff_leave',
      id: 1,
      status: 'pending_principal',
    });
  });

  it('refuses a kind the user cannot approve', async () => {
    await expect(service.approve(ao as AuthUser, 'quiz', 1)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'APPROVAL_NOT_ALLOWED' }),
    });
    expect(quizzes.approve).not.toHaveBeenCalled();
  });

  it('needs a reason to reject', async () => {
    await expect(service.reject(principal, 'diary', 1, '  ')).rejects.toMatchObject({ status: 400 });
    expect(diary.reject).not.toHaveBeenCalled();
  });
});
