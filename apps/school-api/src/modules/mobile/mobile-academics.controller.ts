import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors, AuthUser, CurrentUser, RequireRoles, ResponseMessage } from '@app/common';
import { ROLES } from '../access/access.catalog';
import { AcademicsMobileService } from '../academics/academics-mobile.service';
import {
  MobileLessonPlanDto,
  MobileStudyMaterialDto,
  ParentAcademicsQueryDto,
  SyllabusProgressDto,
  SyllabusUnitDto,
  TeacherAcademicsQueryDto,
  TeacherLessonPlanInputDto,
  TeacherLessonPlanUpdateDto,
  TeacherStudyMaterialInputDto,
} from '../academics/dto/mobile-academics.dto';
import { MobileAccessService } from './mobile-access.service';
import { PARENT_MODULE_TAGS } from './parent-modules.catalog';
import { TEACHER_MODULE_TAGS } from './teacher-modules.catalog';

@ApiTags(TEACHER_MODULE_TAGS.MODULE_3)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.TEACHER, ROLES.HOD, ROLES.PRINCIPAL)
@Controller('mobile/teacher/academics')
export class MobileTeacherAcademicsController {
  constructor(private readonly academics: AcademicsMobileService) {}

  @Get('syllabus')
  @ApiOperation({
    summary: 'Syllabus units of the classes and subjects I teach this academic year, with completion',
  })
  @ApiEnvelope(SyllabusUnitDto, { isArray: true })
  syllabus(@CurrentUser() user: AuthUser, @Query() query: TeacherAcademicsQueryDto) {
    return this.academics.teacherSyllabus(user, query);
  }

  @Patch('syllabus/:id/progress')
  @ResponseMessage('Progress saved')
  @ApiOperation({
    summary: 'Set how much of a unit I have covered',
    description: '100 marks the unit completed. 403 NOT_YOUR_SUBJECT; 404 UNIT_NOT_FOUND.',
  })
  @ApiEnvelope(SyllabusUnitDto, { message: 'Progress saved' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  progress(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: SyllabusProgressDto) {
    return this.academics.updateProgress(user, id, dto.completion_percentage);
  }

  @Get('lesson-plans')
  @ApiOperation({ summary: 'My lesson plans, newest date first' })
  @ApiEnvelope(MobileLessonPlanDto, { isArray: true })
  lessonPlans(@CurrentUser() user: AuthUser, @Query() query: TeacherAcademicsQueryDto) {
    return this.academics.teacherLessonPlans(user, query);
  }

  @Post('lesson-plans')
  @ResponseMessage('Lesson plan saved')
  @ApiOperation({
    summary: 'Write a lesson plan for a unit and a section I teach',
    description:
      'status draft (default) or submitted for the school to review. Parents see a plan once the school approves it. ' +
      '403 NOT_YOUR_SECTION, NOT_YOUR_SUBJECT; 404 UNIT_NOT_FOUND.',
  })
  @ApiEnvelope(MobileLessonPlanDto, { status: HttpStatus.CREATED, message: 'Lesson plan saved' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  createLessonPlan(@CurrentUser() user: AuthUser, @Body() dto: TeacherLessonPlanInputDto) {
    return this.academics.createLessonPlan(user, dto);
  }

  @Patch('lesson-plans/:id')
  @ResponseMessage('Lesson plan updated')
  @ApiOperation({
    summary: 'Edit my lesson plan, submit it, or mark an approved one completed',
    description: '409 PLAN_LOCKED once approved (only status completed is allowed); 409 PLAN_NOT_APPROVED.',
  })
  @ApiEnvelope(MobileLessonPlanDto, { message: 'Lesson plan updated' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  updateLessonPlan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: TeacherLessonPlanUpdateDto,
  ) {
    return this.academics.updateLessonPlan(user, id, dto);
  }

  @Delete('lesson-plans/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete my draft or submitted lesson plan', description: '409 PLAN_LOCKED once approved.' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  deleteLessonPlan(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.academics.deleteLessonPlan(user, id);
  }

  @Get('study-materials')
  @ApiOperation({ summary: 'Study materials for the classes and subjects I teach, newest first' })
  @ApiEnvelope(MobileStudyMaterialDto, { isArray: true })
  materials(@CurrentUser() user: AuthUser, @Query() query: TeacherAcademicsQueryDto) {
    return this.academics.teacherMaterials(user, query);
  }

  @Post('study-materials')
  @ResponseMessage('Study material shared')
  @ApiOperation({
    summary: 'Share a file or a link with a class or one section',
    description:
      'Upload the file with POST /files first and send its file_id, or send external_url. Parents of the class see it at once. ' +
      '403 NOT_YOUR_SUBJECT, NOT_YOUR_SECTION.',
  })
  @ApiEnvelope(MobileStudyMaterialDto, { status: HttpStatus.CREATED, message: 'Study material shared' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  createMaterial(@CurrentUser() user: AuthUser, @Body() dto: TeacherStudyMaterialInputDto) {
    return this.academics.createMaterial(user, dto);
  }

  @Delete('study-materials/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a study material I shared', description: '403 NOT_YOUR_MATERIAL.' })
  @ApiErrors(HttpStatus.NOT_FOUND)
  deleteMaterial(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.academics.deleteMaterial(user, id);
  }
}

@ApiTags(PARENT_MODULE_TAGS.MODULE_3)
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND)
@RequireRoles(ROLES.PARENT)
@Controller('mobile/parent/children/:id/academics')
export class MobileParentAcademicsController {
  constructor(
    private readonly academics: AcademicsMobileService,
    private readonly access: MobileAccessService,
  ) {}

  @Get('syllabus')
  @ApiOperation({ summary: 'Syllabus of my child’s class this academic year, with how much is covered' })
  @ApiEnvelope(SyllabusUnitDto, { isArray: true })
  async syllabus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: ParentAcademicsQueryDto,
  ) {
    return this.academics.childSyllabus(await this.access.childSchool(user.id, id), id, query);
  }

  @Get('lesson-plans')
  @ApiOperation({
    summary: 'Lesson plans of my child’s section that the school has approved, newest date first',
  })
  @ApiEnvelope(MobileLessonPlanDto, { isArray: true })
  async lessonPlans(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: ParentAcademicsQueryDto,
  ) {
    return this.academics.childLessonPlans(await this.access.childSchool(user.id, id), id, query);
  }

  @Get('study-materials')
  @ApiOperation({ summary: 'Study materials shared with my child’s class or section, newest first' })
  @ApiEnvelope(MobileStudyMaterialDto, { isArray: true })
  async materials(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Query() query: ParentAcademicsQueryDto,
  ) {
    return this.academics.childMaterials(user, await this.access.childSchool(user.id, id), id, query);
  }
}
