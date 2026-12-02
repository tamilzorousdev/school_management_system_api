import { Body, Controller, HttpCode, HttpStatus, Get, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors, AuthUser, CurrentUser, RequireRoles, ResponseMessage } from '@app/common';
import { ROLES } from '../access/access.catalog';
import { TEACHER_MODULE_TAGS } from '../mobile/teacher-modules.catalog';
import { StaffLeaveDecisionDto, StaffLeaveDto } from '../staff-leave/dto/staff-leave.dto';
import { HodDashboardDto, HodRemindDto } from './dto/hod.dto';
import { HodService } from './hod.service';

@ApiTags(TEACHER_MODULE_TAGS.MODULE_16)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.HOD)
@Controller('mobile/teacher/hod')
export class HodController {
  constructor(private readonly hod: HodService) {}

  @Get('dashboard')
  @ApiOperation({
    summary: 'HOD dashboard: teachers in today, unmarked classes, pending approvals, student performance, workload',
  })
  @ApiEnvelope(HodDashboardDto)
  dashboard(@CurrentUser() user: AuthUser) {
    return this.hod.dashboard(user);
  }

  @Post('approvals/:id/decision')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Decision saved')
  @ApiOperation({
    summary: 'Approve or reject a staff leave request waiting for this HOD',
    description: '409 LEAVE_NOT_PENDING, OWN_LEAVE; 403 NOT_APPROVER',
  })
  @ApiEnvelope(StaffLeaveDto, { message: 'Decision saved' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  decide(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: StaffLeaveDecisionDto) {
    return this.hod.decide(user, id, dto);
  }

  @Post('sections/:sectionId/periods/:period/remind')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Nudge the period's teacher to mark attendance",
    description: '404 SECTION_NOT_FOUND. `sent` is false when the period has no teacher assigned.',
  })
  @ApiEnvelope(HodRemindDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  remind(
    @CurrentUser() user: AuthUser,
    @Param('sectionId', ParseIntPipe) sectionId: number,
    @Param('period', ParseIntPipe) period: number,
  ) {
    return this.hod.remindTeacher(user, sectionId, period);
  }
}
