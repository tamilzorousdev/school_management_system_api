import { Body, Controller, Delete, Get, HttpStatus, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors, RequirePermissions, ResponseMessage } from '@app/common';
import { PERMISSIONS } from '../access/access.catalog';
import { HealthIssueDto, HealthIssueInputDto, HealthIssueQueryDto } from './dto/records.dto';
import { HealthIssuesService } from './health-issues.service';

@ApiTags('Admin · Student records')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
@Controller('admin/health-issues')
export class HealthIssuesController {
  constructor(private readonly healthIssues: HealthIssuesService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.STUDENTS_VIEW)
  @ApiOperation({ summary: 'Search health issues by name, for the student health form’s picker' })
  @ApiEnvelope(HealthIssueDto, { isArray: true })
  list(@Query() query: HealthIssueQueryDto) {
    return this.healthIssues.list(query);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.STUDENTS_MANAGE)
  @ResponseMessage('Health issue added')
  @ApiOperation({ summary: 'Add a new health issue to the shared list, used when the picker has no match' })
  @ApiEnvelope(HealthIssueDto, { status: HttpStatus.CREATED, message: 'Health issue added' })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  create(@Body() dto: HealthIssueInputDto) {
    return this.healthIssues.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.STUDENTS_MANAGE)
  @ResponseMessage('Health issue updated')
  @ApiOperation({ summary: 'Rename or edit a health issue’s own description' })
  @ApiEnvelope(HealthIssueDto, { message: 'Health issue updated' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: HealthIssueInputDto) {
    return this.healthIssues.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.STUDENTS_MANAGE)
  @ResponseMessage('Health issue deleted')
  @ApiOperation({ summary: 'Permanently delete a health issue. Refused while any student still has it mapped.' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.healthIssues.remove(id);
  }
}
