import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors, AuthUser, CurrentUser, RequirePermissions, RequireRoles } from '@app/common';
import { SchoolId } from '../../shared/school-context';
import { PERMISSIONS, ROLES } from '../access/access.catalog';
import { FeePaymentDto, FeeReportDto, FeeReportQueryDto, PaymentQueryDto } from '../fees/dto/fees.dto';
import { FeeReportsService } from '../fees/fee-reports.service';
import { FeesService } from '../fees/fees.service';
import { OFFICE_SHELL_MODULE_TAGS } from '../mobile/office-shell-modules.catalog';
import { AccountantShellService } from './accountant-shell.service';
import { AccountantHomeDto, CollectionTodayDto, CollectionTodayQueryDto } from './dto/accountant-shell.dto';

@ApiTags(OFFICE_SHELL_MODULE_TAGS.ACCOUNTANT)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.ACCOUNTANT)
@Controller('mobile/accountant')
export class MobileAccountantController {
  constructor(
    private readonly shell: AccountantShellService,
    private readonly fees: FeesService,
    private readonly reports: FeeReportsService,
  ) {}

  @Get('home')
  @RequirePermissions(PERMISSIONS.FEES_VIEW)
  @ApiOperation({
    summary: 'Accountant home: collection today, outstanding and overdue dues, fee requests waiting',
  })
  @ApiEnvelope(AccountantHomeDto)
  home(@SchoolId() schoolId: number, @CurrentUser() user: AuthUser) {
    return this.shell.home(schoolId, user);
  }

  @Get('collection/today')
  @RequirePermissions(PERMISSIONS.FEES_VIEW)
  @ApiOperation({
    summary: 'Collection today: receipts, totals by payment mode, cash in hand and the latest receipts',
    description:
      'mine=true counts only money I received. Reversed payments and payments from advance credit are left out.',
  })
  @ApiEnvelope(CollectionTodayDto)
  collectionToday(
    @SchoolId() schoolId: number,
    @CurrentUser() user: AuthUser,
    @Query() query: CollectionTodayQueryDto,
  ) {
    return this.shell.collectionToday(schoolId, user, query.mine === true);
  }

  @Get('receipts')
  @RequirePermissions(PERMISSIONS.FEES_VIEW)
  @ApiOperation({
    summary: 'Receipts and payments, newest first',
    description:
      'Same list as the admin payments list. search: student name, admission no., receipt no., invoice no., reference. from and to are dates (YYYY-MM-DD).',
  })
  @ApiEnvelope(FeePaymentDto, { paginated: true })
  receipts(@SchoolId() schoolId: number, @Query() query: PaymentQueryDto) {
    return this.fees.listPayments(schoolId, query);
  }

  @Get('dues')
  @RequirePermissions(PERMISSIONS.FEES_VIEW)
  @ApiOperation({
    summary: 'Defaulters: students with a balance, most overdue first',
    description: 'The admin defaulters report. overdue_only=true keeps only overdue ones.',
  })
  @ApiEnvelope(FeeReportDto)
  dues(@SchoolId() schoolId: number, @Query() query: FeeReportQueryDto) {
    return this.reports.report(schoolId, 'defaulters', query);
  }
}
