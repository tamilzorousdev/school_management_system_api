import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const MATERIAL_TYPES = ['document', 'video', 'link', 'worksheet', 'assignment'] as const;
export const TEACHER_PLAN_STATUSES = ['draft', 'submitted', 'completed'] as const;

export class TeacherAcademicsQueryDto {
  @ApiPropertyOptional({ example: 12, description: 'Only this section of mine' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  section_id?: number;

  @ApiPropertyOptional({ example: 3, description: 'Only this subject' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  subject_id?: number;

  @ApiPropertyOptional({ example: 5, description: 'Only this syllabus unit' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  unit_id?: number;
}

export class ParentAcademicsQueryDto {
  @ApiPropertyOptional({ example: 3, description: 'Only this subject' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  subject_id?: number;

  @ApiPropertyOptional({ example: 5, description: 'Only this syllabus unit' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  unit_id?: number;
}

export class SyllabusProgressDto {
  @ApiProperty({ example: 60, minimum: 0, maximum: 100 })
  @IsNumber()
  @Min(0)
  @Max(100)
  completion_percentage: number;
}

export class TeacherLessonPlanInputDto {
  @ApiProperty({ example: 5 })
  @IsInt()
  unit_id: number;

  @ApiProperty({ example: 12, description: 'A section I teach' })
  @IsInt()
  section_id: number;

  @ApiProperty({ example: '2026-12-03' })
  @IsDateString()
  planned_date: string;

  @ApiProperty({ example: 'Fractions: adding unlike denominators' })
  @IsString()
  @MinLength(2)
  @MaxLength(250)
  topic: string;

  @ApiPropertyOptional({ example: 'Add two fractions with different denominators' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  learning_objectives?: string;

  @ApiPropertyOptional({ example: 'Fraction strips' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  teaching_aid?: string;

  @ApiPropertyOptional({ example: 'Exercise 4.2, questions 1 to 5' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  homework_assigned?: string;

  @ApiPropertyOptional({ enum: ['draft', 'submitted'], default: 'draft' })
  @IsOptional()
  @IsIn(['draft', 'submitted'])
  status?: 'draft' | 'submitted';
}

export class TeacherLessonPlanUpdateDto {
  @ApiPropertyOptional({ example: '2026-12-04' })
  @IsOptional()
  @IsDateString()
  planned_date?: string;

  @ApiPropertyOptional({ example: 'Fractions: revision' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(250)
  topic?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  learning_objectives?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  teaching_aid?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  homework_assigned?: string;

  @ApiPropertyOptional({
    enum: TEACHER_PLAN_STATUSES,
    description: 'completed only after the school has approved the plan',
  })
  @IsOptional()
  @IsIn(TEACHER_PLAN_STATUSES)
  status?: (typeof TEACHER_PLAN_STATUSES)[number];
}

export class TeacherStudyMaterialInputDto {
  @ApiProperty({ example: 4 })
  @IsInt()
  class_id: number;

  @ApiProperty({ example: 3 })
  @IsInt()
  subject_id: number;

  @ApiPropertyOptional({ example: 12, description: 'Leave out to share with every section of the class' })
  @IsOptional()
  @IsInt()
  section_id?: number;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  unit_id?: number;

  @ApiProperty({ example: 'Fractions worksheet 1' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ example: 'Do it before Friday' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ enum: MATERIAL_TYPES, default: 'document' })
  @IsOptional()
  @IsIn(MATERIAL_TYPES)
  material_type?: (typeof MATERIAL_TYPES)[number];

  @ApiPropertyOptional({ example: 31, description: 'Id from POST /files; send this or external_url' })
  @IsOptional()
  @IsInt()
  file_id?: number;

  @ApiPropertyOptional({ example: 'https://youtu.be/abc', description: 'A link instead of a file' })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  external_url?: string;
}

export class SyllabusUnitDto {
  @ApiProperty({ example: 5 })
  id: number;

  @ApiProperty({ example: 4 })
  class_id: number;

  @ApiProperty({ example: 'Class 5' })
  class_name: string;

  @ApiProperty({ example: 3 })
  subject_id: number;

  @ApiProperty({ example: 'Maths' })
  subject_name: string;

  @ApiProperty({ example: 1 })
  unit_number: number;

  @ApiProperty({ example: 'Fractions' })
  unit_name: string;

  @ApiProperty({ nullable: true, type: String, example: 'Types of fractions and operations' })
  description: string | null;

  @ApiProperty({ example: 12 })
  total_planned_hours: number;

  @ApiProperty({ example: false })
  is_completed: boolean;

  @ApiProperty({ example: 60 })
  completion_percentage: number;
}

export class MobileLessonPlanDto {
  @ApiProperty({ example: 8 })
  id: number;

  @ApiProperty({ example: 5 })
  unit_id: number;

  @ApiProperty({ example: 'Fractions' })
  unit_name: string;

  @ApiProperty({ example: 'Maths' })
  subject_name: string;

  @ApiProperty({ example: 12 })
  section_id: number;

  @ApiProperty({ example: 'Class 5' })
  class_name: string;

  @ApiProperty({ example: 'A' })
  section_name: string;

  @ApiProperty({ example: 'Priya Venkatesh' })
  teacher_name: string;

  @ApiProperty({ example: '2026-12-03' })
  planned_date: string;

  @ApiProperty({ example: 'Adding unlike fractions' })
  topic: string;

  @ApiProperty({ nullable: true, type: String })
  learning_objectives: string | null;

  @ApiProperty({ nullable: true, type: String })
  teaching_aid: string | null;

  @ApiProperty({ nullable: true, type: String })
  homework_assigned: string | null;

  @ApiProperty({ example: 'approved', enum: ['draft', 'submitted', 'approved', 'completed'] })
  status: string;

  @ApiProperty({ nullable: true, type: String, example: 'Add a worked example' })
  review_notes: string | null;
}

export class MobileStudyMaterialDto {
  @ApiProperty({ example: 14 })
  id: number;

  @ApiProperty({ example: 4 })
  class_id: number;

  @ApiProperty({ example: 'Class 5' })
  class_name: string;

  @ApiProperty({ example: 3 })
  subject_id: number;

  @ApiProperty({ example: 'Maths' })
  subject_name: string;

  @ApiProperty({ nullable: true, type: Number, example: 12 })
  section_id: number | null;

  @ApiProperty({ nullable: true, type: Number, example: 5 })
  unit_id: number | null;

  @ApiProperty({ nullable: true, type: String, example: 'Fractions' })
  unit_name: string | null;

  @ApiProperty({ example: 'Fractions worksheet 1' })
  title: string;

  @ApiProperty({ nullable: true, type: String })
  description: string | null;

  @ApiProperty({ example: 'worksheet', enum: MATERIAL_TYPES })
  material_type: string;

  @ApiProperty({ nullable: true, type: String, example: 'https://youtu.be/abc' })
  external_url: string | null;

  @ApiProperty({ nullable: true, type: String, description: 'Signed download link for an uploaded file' })
  file_url: string | null;

  @ApiProperty({ nullable: true, type: String, example: 'worksheet.pdf' })
  file_name: string | null;

  @ApiProperty({ example: 'Priya Venkatesh' })
  uploader_name: string;

  @ApiProperty({ example: true, description: 'true for materials I uploaded; only these can be deleted' })
  mine: boolean;

  @ApiProperty({ example: '2026-12-01T10:00:00+05:30' })
  created_at: string;
}
