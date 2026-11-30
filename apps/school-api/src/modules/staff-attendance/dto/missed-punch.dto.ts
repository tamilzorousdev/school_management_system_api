import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator';
import { ListQueryDto } from '@app/common';
import { IsDateOnly } from '../../../shared/dates';
import { MISSED_PUNCH_STATUSES, MissedPunchStatus } from '../missed-punch.logic';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimToNull = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || null : value);
const notNull = (_dto: object, value: unknown) => value !== null && value !== undefined;

export class MissedPunchInputDto {
  @IsDateOnly('2026-11-28')
  date: string;

  @ApiPropertyOptional({ example: '08:52', nullable: true, type: String, description: 'HH:mm, school time' })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf(notNull)
  @Matches(TIME, { message: 'check_in_time must be HH:mm' })
  check_in_time?: string | null;

  @ApiPropertyOptional({ example: '16:40', nullable: true, type: String, description: 'HH:mm, school time' })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf(notNull)
  @Matches(TIME, { message: 'check_out_time must be HH:mm' })
  check_out_time?: string | null;

  @ApiProperty({ example: 'Phone battery was dead at the gate', minLength: 3, maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(3, 255, { message: 'Give a reason of 3 to 255 characters' })
  reason: string;
}

export class MissedPunchQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: MISSED_PUNCH_STATUSES })
  @IsOptional()
  @IsIn(MISSED_PUNCH_STATUSES)
  status?: MissedPunchStatus;
}

export class MissedPunchApproveDto {
  @ApiPropertyOptional({ example: 'Seen on CCTV', maxLength: 255 })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf(notNull)
  @IsString()
  @MaxLength(255)
  note?: string | null;
}

export class MissedPunchRejectDto {
  @ApiProperty({ example: 'You were on leave that day', minLength: 3, maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(3, 255, { message: 'Give a reason of 3 to 255 characters' })
  note: string;
}

export class MissedPunchPersonDto {
  @ApiProperty({ example: 31 })
  id: number;

  @ApiProperty({ example: 'Priya Venkatesh' })
  name: string;
}

export class MissedPunchDto {
  @ApiProperty({ example: 14 })
  id: number;

  @ApiProperty({ type: MissedPunchPersonDto, description: 'Who asked (user id and name)' })
  staff: MissedPunchPersonDto;

  @ApiProperty({ nullable: true, type: String, example: 'Mathematics' })
  department: string | null;

  @ApiProperty({ example: '2026-11-28' })
  date: string;

  @ApiProperty({ nullable: true, type: String, example: '08:52' })
  check_in_time: string | null;

  @ApiProperty({ nullable: true, type: String, example: '16:40' })
  check_out_time: string | null;

  @ApiProperty({ example: 'Phone battery was dead at the gate' })
  reason: string;

  @ApiProperty({ enum: MISSED_PUNCH_STATUSES })
  status: MissedPunchStatus;

  @ApiProperty({ type: MissedPunchPersonDto, nullable: true })
  decided_by: MissedPunchPersonDto | null;

  @ApiProperty({ nullable: true, type: Date })
  decided_at: Date | null;

  @ApiProperty({ nullable: true, type: String })
  decision_note: string | null;

  @ApiProperty()
  created_at: Date;
}

export class MissedPunchInsightsDto {
  @ApiProperty({ example: 3 })
  pending: number;

  @ApiProperty({ example: 12, description: 'Approved in the last 30 days' })
  approved_recent: number;

  @ApiProperty({ example: 1, description: 'Rejected in the last 30 days' })
  rejected_recent: number;
}
