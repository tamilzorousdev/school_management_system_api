import { Inject, Injectable } from '@nestjs/common';
import { AuthUser } from '@app/common';
import { appConfig, AppConfig } from '../../config/configuration';
import { todayIn } from '../../shared/dates';
import { cashTotals } from '../fees/cashbook.logic';
import { AccountantHomeDto, CollectionTodayDto } from './dto/accountant-shell.dto';
import { FeeReportQueryDto, PaymentQueryDto } from '../fees/dto/fees.dto';
import { FeeReportsService } from '../fees/fee-reports.service';
import { FeesService } from '../fees/fees.service';
import { toCollectionToday } from './collection-today.logic';

const LATEST_RECEIPTS = 10;

@Injectable()
export class AccountantShellService {
  constructor(
    private readonly fees: FeesService,
    private readonly reports: FeeReportsService,
    @Inject(appConfig.KEY) private readonly app: AppConfig,
  ) {}

  async collectionToday(schoolId: number, actor: AuthUser, mine: boolean): Promise<CollectionTodayDto> {
    const date = todayIn(this.app.timeZone);
    const query = (mine ? { received_by: actor.id } : {}) as FeeReportQueryDto;
    const paymentQuery = {
      page: 1,
      limit: LATEST_RECEIPTS,
      order: 'desc',
      sort: 'created_at',
      from: date,
      to: date,
      status: 'success',
      ...(mine ? { received_by: actor.id } : {}),
    } as PaymentQueryDto;
    const [movements, latest] = await Promise.all([
      this.reports.movements(schoolId, date, date, query),
      this.fees.listPayments(schoolId, paymentQuery),
    ]);
    return { ...toCollectionToday(date, mine, cashTotals(movements)), latest_receipts: latest.items };
  }

  async home(schoolId: number, actor: AuthUser): Promise<AccountantHomeDto> {
    const [insights, today] = await Promise.all([
      this.fees.insights(schoolId),
      this.collectionToday(schoolId, actor, false),
    ]);
    return {
      academic_year: insights.academic_year,
      today,
      outstanding: insights.outstanding,
      overdue_amount: insights.overdue_amount,
      students_overdue: insights.students_overdue,
      pending_requests: insights.pending_requests,
    };
  }
}
