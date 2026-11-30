import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaginationDto } from '@app/common';
import { RefDto } from '../../students/dto/student-response.dto';
import {
  ONLINE_CLASS_LINK_STATUSES,
  ONLINE_CLASS_SCOPES,
  ONLINE_CLASS_STATUSES,
  OnlineClassLinkStatus,
  OnlineClassScope,
  OnlineClassStatus,
} from '../entities/online-class-session.entity';
import { MAX_STUDENTS } from '../online-classes.logic';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimToNull = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || null : value);

const ISO_WITH_ZONE = /(Z|[+-]\d{2}:\d{2})$/;

export class CreateOnlineClassDto {
  @ApiProperty({ example: 'Maths revision class', maxLength: 150 })
  @Transform(trim)
  @MaxLength(150)
  @IsString()
  @IsNotEmpty({ message: 'Enter a title' })
  title: string;

  @ApiProperty({ enum: ONLINE_CLASS_SCOPES, example: 'section', description: 'Who gets this class' })
  @IsIn(ONLINE_CLASS_SCOPES, { message: 'scope must be section or students' })
  scope: OnlineClassScope;

  @ApiPropertyOptional({ example: 4, description: 'scope=section' })
  @IsOptional()
  @Min(1)
  @IsInt()
  section_id?: number;

  @ApiPropertyOptional({
    example: [12, 15],
    type: Number,
    isArray: true,
    description: `scope=students: up to ${MAX_STUDENTS}`,
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  student_ids?: number[];

  @ApiProperty({
    example: '2026-12-12T10:00:00+05:30',
    description: 'Start time with its offset. Must be in the future.',
  })
  @Matches(ISO_WITH_ZONE, { message: 'scheduled_at must include the time zone, for example +05:30' })
  @IsISO8601({ strict: true }, { message: 'scheduled_at must be a date and time like 2026-12-12T10:00:00+05:30' })
  scheduled_at: string;

  @ApiPropertyOptional({
    example: 'https://meet.google.com/abc-defg-hij',
    description: 'Can be added later with addLink if not ready yet',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  meet_link?: string;
}

export class AddLinkDto {
  @ApiProperty({ example: 'https://meet.google.com/abc-defg-hij' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Paste the Google Meet link' })
  meet_link: string;
}

export class CancelOnlineClassDto {
  @ApiPropertyOptional({ example: 'Teacher is unwell', maxLength: 255 })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf((_dto, value) => value !== null)
  @MaxLength(255)
  @IsString()
  reason?: string | null;
}

export class TeacherOnlineClassQueryDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ONLINE_CLASS_STATUSES })
  @IsOptional()
  @IsIn(ONLINE_CLASS_STATUSES)
  status?: OnlineClassStatus;
}

export class OnlineClassListItemDto {
  @ApiProperty({ example: 21 })
  id: number;

  @ApiProperty({ example: 'Maths revision class' })
  title: string;

  @ApiProperty({ enum: ONLINE_CLASS_SCOPES, example: 'section' })
  scope: OnlineClassScope;

  @ApiProperty({ example: '6 - A', description: 'Who it was shared with' })
  target_label: string;

  @ApiProperty({ type: RefDto, nullable: true })
  section: RefDto | null;

  @ApiProperty({ example: '2026-12-12T10:00:00.000+05:30' })
  scheduled_at: Date;

  @ApiProperty({ enum: ONLINE_CLASS_LINK_STATUSES, example: 'ready' })
  link_status: OnlineClassLinkStatus;

  @ApiProperty({ example: 'https://meet.google.com/abc-defg-hij', nullable: true, type: String })
  meet_link: string | null;

  @ApiProperty({ enum: ONLINE_CLASS_STATUSES, example: 'scheduled' })
  status: OnlineClassStatus;

  @ApiProperty({ example: null, nullable: true, type: String })
  cancel_reason: string | null;

  @ApiProperty({ type: RefDto, description: 'Teacher who shared it' })
  teacher: RefDto;

  @ApiProperty({ example: 38, description: 'Students it reaches' })
  recipient_count: number;

  @ApiProperty({ example: '2026-12-11T09:12:00.000+05:30' })
  created_at: Date;
}

export class OnlineClassRecipientDto {
  @ApiProperty({ type: RefDto })
  student: RefDto;

  @ApiProperty({ example: '6 - A', nullable: true, type: String })
  class_section: string | null;
}

export class OnlineClassDetailDto extends OnlineClassListItemDto {
  @ApiProperty({ type: OnlineClassRecipientDto, isArray: true })
  recipients: OnlineClassRecipientDto[];
}

export class ParentOnlineClassDto {
  @ApiProperty({ example: 21 })
  id: number;

  @ApiProperty({ example: 'Maths revision class' })
  title: string;

  @ApiProperty({ type: RefDto, description: 'Teacher who shared it' })
  teacher: RefDto;

  @ApiProperty({ example: '2026-12-12T10:00:00.000+05:30' })
  scheduled_at: Date;

  @ApiProperty({ enum: ONLINE_CLASS_LINK_STATUSES, example: 'ready' })
  link_status: OnlineClassLinkStatus;

  @ApiProperty({ example: 'https://meet.google.com/abc-defg-hij', nullable: true, type: String })
  meet_link: string | null;

  @ApiProperty({ enum: ONLINE_CLASS_STATUSES, example: 'scheduled' })
  status: OnlineClassStatus;

  @ApiProperty({ example: null, nullable: true, type: String })
  cancel_reason: string | null;
}
