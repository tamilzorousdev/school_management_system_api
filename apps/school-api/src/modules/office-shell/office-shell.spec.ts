import { cashTotals, Movement } from '../fees/cashbook.logic';
import { OFFICE_APP_ROLES, OFFICE_SECTION_ROLES, OFFICE_SHELL_ROLES } from '../access/entities/role.entity';
import { toCollectionToday } from './collection-today.logic';
import { normaliseCode, pickByCode } from './store-scan.logic';

const movement = (source: Movement['source'], mode: string, amount: number, receipts = 1): Movement => ({
  paid_on: '2026-12-01',
  collector_id: 7,
  mode,
  source,
  receipts,
  amount,
});

describe('toCollectionToday', () => {
  it('lists only modes with money and carries the totals', () => {
    const totals = cashTotals([
      movement('fees', 'cash', 5000, 2),
      movement('fees', 'upi', 3000),
      movement('refund', 'cash', 500),
    ]);
    const result = toCollectionToday('2026-12-01', false, totals);
    expect(result.receipts).toBe(3);
    expect(result.net).toBe(7500);
    expect(result.cash_in_hand).toBe(4500);
    expect(result.by_mode).toEqual([
      { mode: 'cash', label: 'Cash', collected: 5000, refunded: 500 },
      { mode: 'upi', label: 'UPI', collected: 3000, refunded: 0 },
    ]);
  });

  it('is all zero with no movements', () => {
    const result = toCollectionToday('2026-12-01', true, cashTotals([]));
    expect(result.mine).toBe(true);
    expect(result.by_mode).toEqual([]);
    expect(result.net).toBe(0);
  });
});

describe('scanned item codes', () => {
  it('matches the exact code ignoring case and spaces', () => {
    const items = [{ code: 'PEN-BLU-01-X' }, { code: 'PEN-BLU-01' }];
    expect(pickByCode(items, ' pen-blu-01 ')).toBe(items[1]);
    expect(pickByCode(items, 'PEN')).toBeUndefined();
    expect(normaliseCode(' ab-1 ')).toBe('AB-1');
  });
});

describe('office shell roles', () => {
  it('adds the desk roles to the office section without giving them AO or Principal powers', () => {
    expect(OFFICE_SHELL_ROLES).toEqual(['ACCOUNTANT', 'LIBRARIAN', 'STORE_KEEPER']);
    expect(OFFICE_APP_ROLES).toEqual(['AO', 'PRINCIPAL']);
    expect(OFFICE_SECTION_ROLES).toEqual([...OFFICE_APP_ROLES, ...OFFICE_SHELL_ROLES]);
    expect(OFFICE_APP_ROLES.some((code) => OFFICE_SHELL_ROLES.includes(code))).toBe(false);
  });
});
