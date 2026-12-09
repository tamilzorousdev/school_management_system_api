import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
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
import { TEACHER_MODULE_TAGS } from '../mobile/teacher-modules.catalog';
import { CreateQuizDto, QuizQueryDto, UpdateQuizDto } from './dto/quiz.dto';
import { QuizzesService } from './quizzes.service';
import { ApiSchoolHeader, SchoolId } from '../../shared/school-context';

@ApiTags(TEACHER_MODULE_TAGS.MODULE_5)
@ApiBearerAuth()
@ApiSchoolHeader()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@RequireRoles(ROLES.TEACHER, ROLES.HOD, ROLES.PRINCIPAL, ROLES.ADMIN, ROLES.SUPER_ADMIN)
@Controller('mobile/teacher/quizzes')
export class TeacherQuizzesController {
  constructor(private readonly quizzes: QuizzesService) {}

  @Get()
  @ApiOperation({ summary: 'List quizzes created by this teacher' })
  @ApiEnvelope(Object, { paginated: true })
  list(@SchoolId() schoolId: number, @CurrentUser() user: AuthUser, @Query() query: QuizQueryDto) {
    return this.quizzes.listTeacherQuizzes(schoolId, user.id, query);
  }

  @Post()
  @ResponseMessage('Quiz draft created')
  @ApiOperation({ summary: 'Create a new quiz draft with question bank' })
  @ApiEnvelope(Object, { status: HttpStatus.CREATED, message: 'Quiz draft created' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.FORBIDDEN)
  async create(@SchoolId() schoolId: number, @CurrentUser() user: AuthUser, @Body() dto: CreateQuizDto) {
    const canCreate = await this.quizzes.canUserCreateQuiz(schoolId, user);
    if (!canCreate) {
      throw AppException.forbidden(
        'Online test creation permission is not granted by Admin or Principal',
        'QUIZ_CREATION_NOT_PERMITTED',
      );
    }
    return this.quizzes.create(schoolId, user.id, dto, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a quiz with question bank and answers' })
  @ApiEnvelope(Object)
  @ApiErrors(HttpStatus.NOT_FOUND)
  get(@SchoolId() schoolId: number, @CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.quizzes.getTeacherQuiz(schoolId, user.id, id);
  }

  @Put(':id')
  @ResponseMessage('Quiz updated')
  @ApiOperation({ summary: 'Update a draft or rejected quiz' })
  @ApiEnvelope(Object, { message: 'Quiz updated' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  update(
    @SchoolId() schoolId: number,
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateQuizDto,
  ) {
    return this.quizzes.update(schoolId, user.id, id, dto);
  }

  @Post(':id/submit-for-approval')
  @HttpCode(HttpStatus.OK)
  @ResponseMessage('Quiz submitted for approval')
  @ApiOperation({ summary: 'Submit quiz draft to Principal / Admin for approval' })
  @ApiEnvelope(Object, { message: 'Quiz submitted for approval' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  submitApproval(@SchoolId() schoolId: number, @CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.quizzes.submitForApproval(schoolId, user.id, id);
  }

  @Delete(':id')
  @ResponseMessage('Quiz deleted')
  @ApiOperation({ summary: 'Delete a draft or rejected quiz' })
  @ApiEnvelope(undefined, { message: 'Quiz deleted' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  async delete(@SchoolId() schoolId: number, @CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    await this.quizzes.delete(schoolId, user.id, id);
    return null;
  }

  @Get(':id/analytics')
  @ApiOperation({ summary: 'Analytics for this quiz: completion rate, average score, question accuracy' })
  @ApiEnvelope(Object)
  @ApiErrors(HttpStatus.NOT_FOUND)
  async analytics(@SchoolId() schoolId: number, @CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    await this.quizzes.getTeacherQuiz(schoolId, user.id, id);
    return this.quizzes.getQuizAnalytics(schoolId, id);
  }
}
