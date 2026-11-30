import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors, AuthUser, CurrentUser, RequirePermissions, ResponseMessage } from '@app/common';
import { ApiSchoolHeader, SchoolId } from '../../shared/school-context';
import { PERMISSIONS } from '../access/access.catalog';
import {
  MissedPunchApproveDto,
  MissedPunchDto,
  MissedPunchInsightsDto,
  MissedPunchQueryDto,
  MissedPunchRejectDto,
} from './dto/missed-punch.dto';
import { MissedPunchService } from './missed-punch.service';

@ApiTags('Admin · Staff attendance')
@ApiBearerAuth()
@ApiSchoolHeader()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@Controller('admin/staff-attendance/missed-punches')
export class MissedPunchController {
  constructor(private readonly missedPunches: MissedPunchService) {}

  @Get('insights')
  @RequirePermissions(PERMISSIONS.ATTENDANCE_VIEW)
  @ApiOperation({ summary: 'Missed-punch requests waiting, and decided in the last 30 days' })
  @ApiEnvelope(MissedPunchInsightsDto)
  insights(@SchoolId() schoolId: number) {
    return this.missedPunches.insights(schoolId);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.ATTENDANCE_VIEW)
  @ApiOperation({
    summary: 'Missed-punch requests from staff',
    description: 'status = pending, approved, rejected or cancelled. Search name or mobile. sort = created_at or date.',
  })
  @ApiEnvelope(MissedPunchDto, { paginated: true })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  list(@SchoolId() schoolId: number, @Query() query: MissedPunchQueryDto) {
    return this.missedPunches.list(schoolId, query);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ATTENDANCE_MANAGE)
  @ResponseMessage('Approved; attendance updated')
  @ApiOperation({
    summary: 'Approve: writes the times into that day’s attendance (manual mark) and tells the staff member',
    description: '409 MISSED_PUNCH_NOT_PENDING when already decided; 403 OWN_REQUEST for your own request.',
  })
  @ApiEnvelope(MissedPunchDto, { message: 'Approved; attendance updated' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  approve(
    @SchoolId() schoolId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MissedPunchApproveDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.missedPunches.approve(schoolId, id, dto.note ?? null, actor);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(PERMISSIONS.ATTENDANCE_MANAGE)
  @ResponseMessage('Rejected')
  @ApiOperation({ summary: 'Reject with a reason; the staff member is told' })
  @ApiEnvelope(MissedPunchDto, { message: 'Rejected' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  reject(
    @SchoolId() schoolId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MissedPunchRejectDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.missedPunches.reject(schoolId, id, dto.note, actor);
  }
}
