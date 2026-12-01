import { CASHBOOK_MODE_LABELS, CASHBOOK_MODES, CashTotals } from '../fees/cashbook.logic';
import { CollectionModeDto, CollectionTodayDto } from './dto/accountant-shell.dto';

export function modeBreakdown(totals: CashTotals): CollectionModeDto[] {
  return CASHBOOK_MODES.map((mode) => ({
    mode,
    label: CASHBOOK_MODE_LABELS[mode],
    collected: totals.by_mode[mode],
    refunded: totals.refunds_by_mode[mode],
  })).filter((row) => row.collected !== 0 || row.refunded !== 0);
}

export function toCollectionToday(
  date: string,
  mine: boolean,
  totals: CashTotals,
): Omit<CollectionTodayDto, 'latest_receipts'> {
  return {
    date,
    mine,
    receipts: totals.receipts,
    fees: totals.fees,
    advance: totals.advance,
    library_fines: totals.library_fines,
    refunds: totals.refunds,
    net: totals.net,
    cash_in_hand: totals.cash_in_hand,
    by_mode: modeBreakdown(totals),
  };
}
