import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelope,
  ApiErrors,
  AppException,
  AuthUser,
  CurrentUser,
  RequirePermissions,
  RequireRoles,
  ResponseMessage,
} from '@app/common';
import { PERMISSIONS, ROLES } from '../access/access.catalog';
import { OFFICE_MODULE_TAGS } from '../mobile/office-modules.catalog';
import {
  CreateEmergencyDto,
  EmergencyAudienceDto,
  EmergencyBroadcastDto,
  EmergencyPreviewDto,
  EmergencyQueryDto,
  EmergencyTemplateDto,
  ReviewEmergencyDto,
} from './dto/emergency.dto';
import { EmergencyService } from './emergency.service';

export function schoolOf(user: AuthUser): number {
  if (!user.school_id) throw AppException.forbidden('Your account is not linked to a school', 'NO_SCHOOL');
  return user.school_id;
}

@ApiTags(OFFICE_MODULE_TAGS.MODULE_6)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.PRINCIPAL, ROLES.AO)
@Controller('mobile/principal/emergency-broadcasts')
export class MobileEmergencyController {
  constructor(private readonly emergency: EmergencyService) {}

  @Get('templates')
  @RequirePermissions(PERMISSIONS.EMERGENCY_SEND)
  @ApiOperation({ summary: 'Ready messages (English and Tamil) to start a broadcast from' })
  @ApiEnvelope(EmergencyTemplateDto, { isArray: true })
  templates(@CurrentUser() user: AuthUser) {
    return this.emergency.templates(schoolOf(user), false);
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.EMERGENCY_SEND)
  @ApiOperation({ summary: 'How many people an audience reaches, before raising it' })
  @ApiEnvelope(EmergencyPreviewDto)
  @ApiErrors(HttpStatus.BAD_REQUEST)
  preview(@CurrentUser() user: AuthUser, @Body() dto: EmergencyAudienceDto) {
    return this.emergency.preview(schoolOf(user), dto);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.EMERGENCY_SEND)
  @ResponseMessage('Emergency broadcast raised')
  @ApiOperation({
    summary: 'Raise an emergency broadcast',
    description:
      'Same body and rules as POST /admin/emergency-broadcasts. Without emergency.approve a whole-school or SMS broadcast waits for the principal (status pending_approval); with it, it goes out at once. Send client_id so a double tap does not send twice.',
  })
  @ApiEnvelope(EmergencyBroadcastDto, { status: HttpStatus.CREATED, message: 'Emergency broadcast raised' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateEmergencyDto) {
    return this.emergency.create(user, schoolOf(user), dto);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.EMERGENCY_VIEW)
  @ApiOperation({
    summary: 'Broadcasts, newest first; status=pending_approval lists the ones waiting for approval',
  })
  @ApiEnvelope(EmergencyBroadcastDto, { paginated: true })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  list(@CurrentUser() user: AuthUser, @Query() query: EmergencyQueryDto) {
    return this.emergency.list(schoolOf(user), query);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.EMERGENCY_VIEW)
  @ApiOperation({ summary: 'One broadcast with its delivery counts' })
  @ApiEnvelope(EmergencyBroadcastDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.emergency.detail(schoolOf(user), id);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.EMERGENCY_APPROVE)
  @ResponseMessage('Approved')
  @ApiOperation({ summary: 'Approve a waiting broadcast; it goes out now (409 NOT_PENDING_APPROVAL)' })
  @ApiEnvelope(EmergencyBroadcastDto, { message: 'Approved' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  approve(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ReviewEmergencyDto) {
    return this.emergency.approve(user, schoolOf(user), id, dto);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.EMERGENCY_APPROVE)
  @ResponseMessage('Rejected')
  @ApiOperation({ summary: 'Reject a waiting broadcast with a reason; the sender is told' })
  @ApiEnvelope(EmergencyBroadcastDto, { message: 'Rejected' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  reject(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ReviewEmergencyDto) {
    return this.emergency.reject(user, schoolOf(user), id, dto);
  }
}
