import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelope,
  ApiErrors,
  AuthUser,
  CurrentUser,
  PaginationDto,
  RequireRoles,
  ResponseMessage,
} from '@app/common';
import { ROLES } from '../access/access.catalog';
import { OFFICE_MODULE_TAGS } from '../mobile/office-modules.catalog';
import { APPROVAL_KINDS } from './approvals.logic';
import { ApprovalsService } from './approvals.service';
import {
  ApprovalDecisionDto,
  ApprovalItemDto,
  ApprovalsSummaryDto,
  ApproveItemDto,
  RejectItemDto,
} from './dto/approvals.dto';

@ApiTags(OFFICE_MODULE_TAGS.MODULE_5)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.PRINCIPAL, ROLES.AO)
@Controller('mobile/principal/approvals')
export class MobilePrincipalApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Get()
  @ApiOperation({
    summary: 'Approvals tab: how many requests of each kind are waiting for me',
    description:
      'Only the kinds my permissions allow are listed (staff_leave: leave.approve, fee_request: fees.approve, expense: accounts.approve, gate_pass: gate.approve, inventory: inventory.approve, diary: diary.moderate, quiz: exams.manage). total is the badge count.',
  })
  @ApiEnvelope(ApprovalsSummaryDto)
  summary(@CurrentUser() user: AuthUser) {
    return this.approvals.summary(user);
  }

  @Get(':kind')
  @ApiParam({ name: 'kind', enum: APPROVAL_KINDS })
  @ApiOperation({
    summary: 'Requests of one kind waiting for me, oldest first',
    description: '403 APPROVAL_NOT_ALLOWED when I may not approve this kind.',
  })
  @ApiEnvelope(ApprovalItemDto, { paginated: true })
  list(@CurrentUser() user: AuthUser, @Param('kind') kind: string, @Query() query: PaginationDto) {
    return this.approvals.list(user, kind, query.page, query.limit);
  }

  @Post(':kind/:id/approve')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Approved')
  @ApiParam({ name: 'kind', enum: APPROVAL_KINDS })
  @ApiOperation({
    summary: 'Approve one request',
    description:
      'Runs the same rules as the admin web. A staff leave approved by an HOD moves on to the principal (status pending_principal). 409 when someone already decided it (LEAVE_NOT_PENDING, PASS_ALREADY_DECIDED, …).',
  })
  @ApiEnvelope(ApprovalDecisionDto, { message: 'Approved' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  approve(
    @CurrentUser() user: AuthUser,
    @Param('kind') kind: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveItemDto,
  ) {
    return this.approvals.approve(user, kind, id, dto.note);
  }

  @Post(':kind/:id/reject')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Rejected')
  @ApiParam({ name: 'kind', enum: APPROVAL_KINDS })
  @ApiOperation({ summary: 'Reject one request with a reason (shown to the person who asked)' })
  @ApiEnvelope(ApprovalDecisionDto, { message: 'Rejected' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  reject(
    @CurrentUser() user: AuthUser,
    @Param('kind') kind: string,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectItemDto,
  ) {
    return this.approvals.reject(user, kind, id, dto.reason);
  }
}
