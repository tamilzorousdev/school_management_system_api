import { Body, Controller, Get, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors, RequirePermissions, ResponseMessage } from '@app/common';
import { PERMISSIONS } from '../access/access.catalog';
import { AchievementOptionsService } from './achievement-options.service';
import {
  AchievementCategoryDto,
  AchievementEventScopeDto,
  AchievementLevelDto,
  AchievementLevelInputDto,
  AchievementOptionInputDto,
  AchievementOptionQueryDto,
  AchievementResultDto,
  AchievementResultInputDto,
} from './dto/achievement-options.dto';

@ApiTags('Admin · Student records')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@Controller('admin/achievement-options')
export class AchievementOptionsController {
  constructor(private readonly options: AchievementOptionsService) {}

  @Get('categories')
  @RequirePermissions(PERMISSIONS.STUDENTS_VIEW)
  @ApiOperation({ summary: 'Search achievement categories by name, for the achievement form’s picker' })
  @ApiEnvelope(AchievementCategoryDto, { isArray: true })
  listCategories(@Query() query: AchievementOptionQueryDto) {
    return this.options.listCategories(query);
  }

  @Post('categories')
  @RequirePermissions(PERMISSIONS.STUDENTS_MANAGE)
  @ResponseMessage('Category added')
  @ApiOperation({ summary: 'Add a new achievement category, used when the picker has no match' })
  @ApiEnvelope(AchievementCategoryDto, { status: HttpStatus.CREATED, message: 'Category added' })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  createCategory(@Body() dto: AchievementOptionInputDto) {
    return this.options.createCategory(dto);
  }

  @Get('event-scopes')
  @RequirePermissions(PERMISSIONS.STUDENTS_VIEW)
  @ApiOperation({ summary: 'Search achievement events by name, for the achievement form’s picker' })
  @ApiEnvelope(AchievementEventScopeDto, { isArray: true })
  listEventScopes(@Query() query: AchievementOptionQueryDto) {
    return this.options.listEventScopes(query);
  }

  @Post('event-scopes')
  @RequirePermissions(PERMISSIONS.STUDENTS_MANAGE)
  @ResponseMessage('Event added')
  @ApiOperation({ summary: 'Add a new achievement event, used when the picker has no match' })
  @ApiEnvelope(AchievementEventScopeDto, { status: HttpStatus.CREATED, message: 'Event added' })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  createEventScope(@Body() dto: AchievementOptionInputDto) {
    return this.options.createEventScope(dto);
  }

  @Get('levels')
  @RequirePermissions(PERMISSIONS.STUDENTS_VIEW)
  @ApiOperation({ summary: 'Search achievement levels by name, for the achievement form’s picker' })
  @ApiEnvelope(AchievementLevelDto, { isArray: true })
  listLevels(@Query() query: AchievementOptionQueryDto) {
    return this.options.listLevels(query);
  }

  @Post('levels')
  @RequirePermissions(PERMISSIONS.STUDENTS_MANAGE)
  @ResponseMessage('Level added')
  @ApiOperation({
    summary: 'Add a new achievement level, used when the picker has no match',
    description:
      'points_value feeds the points formula (level points × result points); sort_order places it on the leaderboard’s best-level ranking, higher outranks lower.',
  })
  @ApiEnvelope(AchievementLevelDto, { status: HttpStatus.CREATED, message: 'Level added' })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  createLevel(@Body() dto: AchievementLevelInputDto) {
    return this.options.createLevel(dto);
  }

  @Get('results')
  @RequirePermissions(PERMISSIONS.STUDENTS_VIEW)
  @ApiOperation({ summary: 'Search achievement results by name, for the achievement form’s picker' })
  @ApiEnvelope(AchievementResultDto, { isArray: true })
  listResults(@Query() query: AchievementOptionQueryDto) {
    return this.options.listResults(query);
  }

  @Post('results')
  @RequirePermissions(PERMISSIONS.STUDENTS_MANAGE)
  @ResponseMessage('Result added')
  @ApiOperation({
    summary: 'Add a new achievement result, used when the picker has no match',
    description: 'points_value multiplies the level’s points. New results do not count toward podium or win filters.',
  })
  @ApiEnvelope(AchievementResultDto, { status: HttpStatus.CREATED, message: 'Result added' })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  createResult(@Body() dto: AchievementResultInputDto) {
    return this.options.createResult(dto);
  }
}
