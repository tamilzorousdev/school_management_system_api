import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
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
import { ApiSchoolHeader, SchoolId } from '../../shared/school-context';
import { PERMISSIONS, ROLES } from '../access/access.catalog';
import { PARENT_MODULE_TAGS } from '../mobile/parent-modules.catalog';
import {
  ChangeRouteOptionDto,
  TransportChangeApproveDto,
  TransportChangeInsightsDto,
  TransportChangeRejectDto,
  TransportChangeRequestDto,
  TransportChangeRequestInputDto,
  TransportChangeRequestQueryDto,
} from './dto/transport-change-request.dto';
import { TransportChangeRequestsService } from './transport-change-requests.service';

@ApiTags(PARENT_MODULE_TAGS.MODULE_2)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND)
@RequireRoles(ROLES.PARENT)
@Controller('mobile/parent/children/:id/bus/change-requests')
export class MobileParentChangeRequestsController {
  constructor(private readonly changes: TransportChangeRequestsService) {}

  @Get('options')
  @ApiOperation({ summary: 'Active routes with their stops, to choose from in the request form' })
  @ApiEnvelope(ChangeRouteOptionDto, { isArray: true })
  options(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.changes.options(user, id);
  }

  @Get()
  @ApiOperation({ summary: 'My requests for this child, newest first (last 20), with the school’s answer' })
  @ApiEnvelope(TransportChangeRequestDto, { isArray: true })
  list(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.changes.mine(user, id);
  }

  @Post()
  @ResponseMessage('Request sent to the school')
  @ApiOperation({
    summary: 'Ask to start, change or stop the school bus for my child',
    description:
      'request_type join (child has no bus), change (new route or stop) or stop. One open request per child. ' +
      'The school admin and transport in-charge get a push; I get one when it is decided. ' +
      '409 ALREADY_ON_BUS, NO_BUS_ASSIGNED, CHANGE_REQUEST_PENDING.',
  })
  @ApiEnvelope(TransportChangeRequestDto, { status: HttpStatus.CREATED, message: 'Request sent to the school' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.CONFLICT)
  submit(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TransportChangeRequestInputDto,
  ) {
    return this.changes.submit(user, id, dto);
  }

  @Post(':requestId/cancel')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Request cancelled')
  @ApiOperation({ summary: 'Withdraw a request that is still waiting', description: '409 CHANGE_REQUEST_CLOSED.' })
  @ApiEnvelope(TransportChangeRequestDto, { message: 'Request cancelled' })
  @ApiErrors(HttpStatus.CONFLICT)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.changes.cancel(user, id, requestId);
  }
}

@ApiTags('Admin · Transport operations')
@ApiBearerAuth()
@ApiSchoolHeader()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@Controller('admin/transport/change-requests')
export class AdminTransportChangeRequestsController {
  constructor(private readonly changes: TransportChangeRequestsService) {}

  @Get('insights')
  @RequirePermissions(PERMISSIONS.FLEET_VIEW)
  @ApiOperation({ summary: 'Counts of bus change requests: waiting, approved and rejected in the last 30 days' })
  @ApiEnvelope(TransportChangeInsightsDto)
  insights(@SchoolId() schoolId: number) {
    return this.changes.insights(schoolId);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.FLEET_VIEW)
  @ApiOperation({ summary: 'Bus change requests from parents, newest first; filter by status' })
  @ApiEnvelope(TransportChangeRequestDto, { paginated: true })
  list(@SchoolId() schoolId: number, @Query() query: TransportChangeRequestQueryDto) {
    return this.changes.list(schoolId, query);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.FLEET_MANAGE)
  @ResponseMessage('Approved')
  @ApiOperation({
    summary: 'Approve: the child is moved to the new route and stop (or taken off the bus) and the parent is told',
    description:
      'Runs the same rules as assigning a stop by hand: 409 BUS_FULL, 400 ROUTE_INACTIVE, STOP_TIME_MISSING.',
  })
  @ApiEnvelope(TransportChangeRequestDto, { message: 'Approved' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  approve(
    @SchoolId() schoolId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TransportChangeApproveDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.changes.approve(schoolId, id, dto.note ?? null, actor);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.FLEET_MANAGE)
  @ResponseMessage('Rejected')
  @ApiOperation({ summary: 'Reject with a reason; the parent is told' })
  @ApiEnvelope(TransportChangeRequestDto, { message: 'Rejected' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  reject(
    @SchoolId() schoolId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TransportChangeRejectDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.changes.reject(schoolId, id, dto.note, actor);
  }
}
