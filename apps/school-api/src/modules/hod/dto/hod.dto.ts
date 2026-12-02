import { ApiProperty } from '@nestjs/swagger';
import { ClassPerformanceDto } from '../../performance/dto/performance.dto';
import { StaffLeaveDto } from '../../staff-leave/dto/staff-leave.dto';
import { SlotDto, WorkloadRowDto } from '../../timetable/dto/timetable.dto';

export class HodAbsentTeacherDto {
  @ApiProperty({ example: 12 })
  user_id: number;

  @ApiProperty({ example: 'Arun Prakash' })
  name: string;

  @ApiProperty({ example: 'Teacher' })
  designation: string;
}

export class HodTeachersSummaryDto {
  @ApiProperty({ example: 24 })
  total: number;

  @ApiProperty({ example: 20 })
  present: number;

  @ApiProperty({ example: 2 })
  late: number;

  @ApiProperty({ example: 1 })
  on_leave: number;

  @ApiProperty({ example: 1 })
  not_checked_in: number;

  @ApiProperty({ type: HodAbsentTeacherDto, isArray: true })
  absent_list: HodAbsentTeacherDto[];
}

export class HodUnmarkedClassDto {
  @ApiProperty({ example: 9 })
  section_id: number;

  @ApiProperty({ example: '6 - A' })
  name: string;

  @ApiProperty({ example: 3 })
  period: number;

  @ApiProperty({ example: 'Priya Venkatesh', nullable: true, type: String })
  class_teacher_name: string | null;

  @ApiProperty({
    example: 'Mathematics',
    nullable: true,
    type: String,
    description: "This period's subject, from the timetable",
  })
  subject_name: string | null;

  @ApiProperty({
    example: 12,
    nullable: true,
    type: Number,
    description: 'Teacher to remind; null if the period has no teacher assigned',
  })
  subject_teacher_user_id: number | null;

  @ApiProperty({ example: 'Arun Prakash', nullable: true, type: String })
  subject_teacher_name: string | null;
}

export class HodStudentFigureDto {
  @ApiProperty({ example: 14 })
  student_id: number;

  @ApiProperty({ example: 'Kavin Narayanan' })
  full_name: string;

  @ApiProperty({ example: '6 - A' })
  class_section: string;

  @ApiProperty({ example: 38.5 })
  percent: number;
}

export class HodStudentsDto {
  @ApiProperty({ type: HodStudentFigureDto, isArray: true })
  below_average: HodStudentFigureDto[];

  @ApiProperty({ type: HodStudentFigureDto, isArray: true })
  top_performers: HodStudentFigureDto[];
}

export class HodRemindDto {
  @ApiProperty({ example: true, description: 'False when the period has no teacher assigned to nudge' })
  sent: boolean;
}

export class HodDashboardDto {
  @ApiProperty({ type: HodTeachersSummaryDto })
  teachers: HodTeachersSummaryDto;

  @ApiProperty({ type: HodUnmarkedClassDto, isArray: true })
  unmarked_classes: HodUnmarkedClassDto[];

  @ApiProperty({ type: StaffLeaveDto, isArray: true })
  pending_approvals: StaffLeaveDto[];

  @ApiProperty({ type: HodStudentsDto })
  students: HodStudentsDto;

  @ApiProperty({ type: WorkloadRowDto, isArray: true, description: 'School-wide teacher workload, busiest first' })
  teachers_list: WorkloadRowDto[];

  @ApiProperty({ type: SlotDto, isArray: true, description: "HOD's own timetable, since they still teach" })
  my_timetable: SlotDto[];

  @ApiProperty({
    type: ClassPerformanceDto,
    nullable: true,
    description: 'Class/section averages and pass % for every published exam this year; null until a year is set',
  })
  academic_performance: ClassPerformanceDto | null;
}
