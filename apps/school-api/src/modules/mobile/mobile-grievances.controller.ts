import { Body, Controller, Get, HttpStatus, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  ApiEnvelope,
  ApiErrors,
  AppException,
  AuthUser,
  CurrentUser,
  RequireRoles,
  ResponseMessage,
} from '@app/common';
import { ROLES } from '../access/access.catalog';
import {
  CreateParentGrievanceDto,
  GrievanceDetailDto,
  GrievanceItemDto,
  ParentGrievanceQueryDto,
} from '../grievances/dto/grievance.dto';
import { GrievancesService } from '../grievances/grievances.service';
import { MobileAccessService } from './mobile-access.service';
import { PARENT_MODULE_TAGS } from './parent-modules.catalog';

@ApiTags(PARENT_MODULE_TAGS.MODULE_13)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.PARENT)
@Controller('mobile/parent/grievances')
export class MobileParentGrievancesController {
  constructor(
    private readonly grievances: GrievancesService,
    private readonly access: MobileAccessService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'My raised concerns, newest first, with status and SLA countdown' })
  @ApiEnvelope(GrievanceItemDto, { paginated: true })
  list(@CurrentUser() user: AuthUser, @Query() query: ParentGrievanceQueryDto) {
    return this.grievances.listForParent(this.schoolOf(user), user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One of my concerns with its public status timeline' })
  @ApiEnvelope(GrievanceDetailDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.grievances.getForParent(this.schoolOf(user), user.id, id);
  }

  @Post()
  @ResponseMessage('Concern submitted')
  @ApiOperation({ summary: 'Raise a concern or complaint; the school is notified and a ticket number is issued' })
  @ApiEnvelope(GrievanceDetailDto, { status: HttpStatus.CREATED, message: 'Concern submitted' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateParentGrievanceDto) {
    const schoolId = this.schoolOf(user);
    if (dto.student_id) {
      await this.access.childSchool(user.id, dto.student_id);
    }
    return this.grievances.createForParent(schoolId, dto, user);
  }

  private schoolOf(user: AuthUser): number {
    if (!user.school_id) throw AppException.forbidden('Your account is not linked to a school', 'NO_SCHOOL');
    return user.school_id;
  }
}
