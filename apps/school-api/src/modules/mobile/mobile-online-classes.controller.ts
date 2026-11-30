import { Body, Controller, Get, HttpStatus, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors, AuthUser, CurrentUser, RequireRoles, ResponseMessage } from '@app/common';
import { ROLES } from '../access/access.catalog';
import {
  AddLinkDto,
  CancelOnlineClassDto,
  CreateOnlineClassDto,
  OnlineClassDetailDto,
  OnlineClassListItemDto,
  ParentOnlineClassDto,
  TeacherOnlineClassQueryDto,
} from '../online-classes/dto/online-classes.dto';
import { OnlineClassesService } from '../online-classes/online-classes.service';
import { MobileAccessService } from './mobile-access.service';
import { TEACHER_MODULE_TAGS } from './teacher-modules.catalog';
import { PARENT_MODULE_TAGS } from './parent-modules.catalog';

@ApiTags(TEACHER_MODULE_TAGS.MODULE_15)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.TEACHER, ROLES.HOD, ROLES.PRINCIPAL)
@Controller('mobile/teacher/online-classes')
export class MobileTeacherOnlineClassesController {
  constructor(private readonly onlineClasses: OnlineClassesService) {}

  @Get()
  @ApiOperation({ summary: 'My online classes, soonest first, with their join link status' })
  @ApiEnvelope(OnlineClassListItemDto, { paginated: true })
  list(@CurrentUser() user: AuthUser, @Query() query: TeacherOnlineClassQueryDto) {
    return this.onlineClasses.listForTeacher(user, query);
  }

  @Post()
  @ResponseMessage('Online class shared')
  @ApiOperation({
    summary: 'Share a Google Meet link for an online class with a section or chosen students',
    description:
      'The link can be added now or later with addLink. Parents get a push either way. ' +
      '403 NOT_YOUR_SECTION; 409 NO_STUDENTS.',
  })
  @ApiEnvelope(OnlineClassDetailDto, { status: HttpStatus.CREATED, message: 'Online class shared' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOnlineClassDto) {
    return this.onlineClasses.create(user, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'One of my online classes with every student it reaches' })
  @ApiEnvelope(OnlineClassDetailDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.onlineClasses.getForTeacher(user, id);
  }

  @Post(':id/link')
  @ResponseMessage('Join link saved')
  @ApiOperation({
    summary: 'Add or replace the Google Meet link; parents get a push once it is ready',
    description: '409 ONLINE_CLASS_WRONG_STATUS once the class is not scheduled',
  })
  @ApiEnvelope(OnlineClassDetailDto, { message: 'Join link saved' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  addLink(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: AddLinkDto) {
    return this.onlineClasses.addLink(user, id, dto);
  }

  @Post(':id/cancel')
  @ResponseMessage('Online class cancelled')
  @ApiOperation({
    summary: 'Cancel an online class; parents get a push',
    description: '409 ALREADY_CANCELLED, ONLINE_CLASS_WRONG_STATUS',
  })
  @ApiEnvelope(OnlineClassDetailDto, { message: 'Online class cancelled' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CancelOnlineClassDto) {
    return this.onlineClasses.cancel(user, id, dto);
  }
}

@ApiTags(PARENT_MODULE_TAGS.MODULE_12)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND)
@RequireRoles(ROLES.PARENT)
@Controller('mobile/parent/children/:id/online-classes')
export class MobileParentOnlineClassesController {
  constructor(
    private readonly onlineClasses: OnlineClassesService,
    private readonly access: MobileAccessService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Online classes shared for this child, newest first, with the join link when ready' })
  @ApiEnvelope(ParentOnlineClassDto, { isArray: true })
  async list(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.onlineClasses.listForParent(await this.access.childSchool(user.id, id), id);
  }
}
