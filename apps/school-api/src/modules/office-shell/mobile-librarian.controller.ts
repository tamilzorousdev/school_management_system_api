import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelope,
  ApiErrors,
  AuthUser,
  CurrentUser,
  RequirePermissions,
  RequireRoles,
  ResponseMessage,
} from '@app/common';
import { SchoolId } from '../../shared/school-context';
import { PERMISSIONS, ROLES } from '../access/access.catalog';
import { CatalogueService } from '../library/catalogue.service';
import { CirculationService } from '../library/circulation.service';
import { CopyDto, CopyLookupQueryDto } from '../library/dto/catalogue.dto';
import {
  IssueBooksDto,
  IssueInsightsDto,
  IssueQueryDto,
  LoanDto,
  MemberLookupQueryDto,
  MemberSummaryDto,
  ReturnBooksDto,
  ReturnedItemDto,
} from '../library/dto/circulation.dto';
import { MembersService } from '../library/members.service';
import { OFFICE_SHELL_MODULE_TAGS } from '../mobile/office-shell-modules.catalog';

@ApiTags(OFFICE_SHELL_MODULE_TAGS.LIBRARIAN)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.LIBRARIAN)
@Controller('mobile/librarian')
export class MobileLibrarianController {
  constructor(
    private readonly circulation: CirculationService,
    private readonly catalogue: CatalogueService,
    private readonly members: MembersService,
  ) {}

  @Get('home')
  @RequirePermissions(PERMISSIONS.LIBRARY_VIEW)
  @ApiOperation({
    summary: 'Librarian home: issued today, returned today, due today, overdue, on loan, fines building up',
  })
  @ApiEnvelope(IssueInsightsDto)
  home(@SchoolId() schoolId: number) {
    return this.circulation.insights(schoolId);
  }

  @Get('copies/lookup')
  @RequirePermissions(PERMISSIONS.LIBRARY_VIEW)
  @ApiOperation({ summary: 'Scan a book: the copy, its book and who has it now (COPY_NOT_FOUND otherwise)' })
  @ApiEnvelope(CopyDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  copy(@SchoolId() schoolId: number, @Query() query: CopyLookupQueryDto) {
    return this.catalogue.lookupCopy(schoolId, query.code);
  }

  @Get('members/lookup')
  @RequirePermissions(PERMISSIONS.LIBRARY_MANAGE)
  @ApiOperation({
    summary: 'Scan a member: library card, ID card QR, admission number, employee number or staff mobile',
    description: 'Returns what they hold, unpaid fines and whether they may borrow. Non-members are enrolled.',
  })
  @ApiEnvelope(MemberSummaryDto)
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  member(@SchoolId() schoolId: number, @Query() query: MemberLookupQueryDto) {
    return this.members.lookup(schoolId, query.code);
  }

  @Get('loans')
  @RequirePermissions(PERMISSIONS.LIBRARY_VIEW)
  @ApiOperation({
    summary: 'Loans: filter state=due_today or overdue for the home cards',
    description:
      'state: on_loan, due_soon, due_today, overdue. search: book title, accession number, member name or card number.',
  })
  @ApiEnvelope(LoanDto, { paginated: true })
  loans(@SchoolId() schoolId: number, @Query() query: IssueQueryDto) {
    return this.circulation.list(schoolId, query);
  }

  @Post('issues')
  @RequirePermissions(PERMISSIONS.LIBRARY_MANAGE)
  @ResponseMessage('Books issued')
  @ApiOperation({
    summary: 'Issue by scan: scanned member (member_id from the member lookup) and the scanned copy codes',
    description:
      'All or nothing: a refusal names the copy (COPY_NOT_FOUND, COPY_NOT_AVAILABLE, REFERENCE_ONLY, SAME_TITLE_HELD, BOOK_LIMIT_REACHED, FINE_PENDING, MEMBER_NOT_ACTIVE).',
  })
  @ApiEnvelope(LoanDto, { isArray: true, status: HttpStatus.CREATED, message: 'Books issued' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  issue(@SchoolId() schoolId: number, @Body() dto: IssueBooksDto, @CurrentUser() actor: AuthUser) {
    return this.circulation.issue(schoolId, dto, actor);
  }

  @Post('returns')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.LIBRARY_MANAGE)
  @ResponseMessage('Books returned')
  @ApiOperation({
    summary: 'Return by scan: the scanned copy codes',
    description: 'Late returns raise an overdue fine. A damage_fine raises a damage fine and sends the copy to repair.',
  })
  @ApiEnvelope(ReturnedItemDto, { isArray: true, message: 'Books returned' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  returns(@SchoolId() schoolId: number, @Body() dto: ReturnBooksDto, @CurrentUser() actor: AuthUser) {
    return this.circulation.returnBooks(schoolId, dto, actor);
  }
}
