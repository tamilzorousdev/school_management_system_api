import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, MaxLength, ValidateIf } from 'class-validator';
import { ListQueryDto } from '@app/common';
import { TRANSPORT_MODES, TransportMode } from '../../transport/entities/student-transport.entity';
import {
  CHANGE_REQUEST_STATUSES,
  CHANGE_REQUEST_TYPES,
  ChangeRequestStatus,
  ChangeRequestType,
} from '../entities/transport-change-request.entity';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimToNull = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || null : value);
const present = (_dto: object, value: unknown) => value !== null && value !== undefined;

export class TransportChangeRequestInputDto {
  @ApiProperty({
    enum: CHANGE_REQUEST_TYPES,
    example: 'change',
    description: 'join: my child starts using the bus; change: a different route or stop; stop: stop using the bus',
  })
  @IsIn(CHANGE_REQUEST_TYPES)
  request_type: ChangeRequestType;

  @ApiPropertyOptional({ example: 2, description: 'Required for join and change' })
  @IsOptional()
  @IsInt()
  route_id?: number;

  @ApiPropertyOptional({ example: 9, description: 'Pickup stop on route_id; required for join and change' })
  @IsOptional()
  @IsInt()
  stop_id?: number;

  @ApiPropertyOptional({
    example: 11,
    nullable: true,
    type: Number,
    description: 'Evening drop stop when it differs from stop_id (mode both only)',
  })
  @IsOptional()
  @ValidateIf(present)
  @IsInt()
  drop_stop_id?: number | null;

  @ApiPropertyOptional({ enum: TRANSPORT_MODES, default: 'both' })
  @IsOptional()
  @IsIn(TRANSPORT_MODES)
  mode?: TransportMode;

  @ApiProperty({ example: 'We moved to Anna Nagar', minLength: 3, maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(3, 255, { message: 'Give a reason of 3 to 255 characters' })
  reason: string;
}

export class TransportChangeRequestQueryDto extends ListQueryDto {
  @ApiPropertyOptional({ enum: CHANGE_REQUEST_STATUSES })
  @IsOptional()
  @IsIn(CHANGE_REQUEST_STATUSES)
  status?: ChangeRequestStatus;
}

export class TransportChangeApproveDto {
  @ApiPropertyOptional({ example: 'Seat available from Monday', maxLength: 255 })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf(present)
  @IsString()
  @MaxLength(255)
  note?: string | null;
}

export class TransportChangeRejectDto {
  @ApiProperty({ example: 'No seat on that route', minLength: 3, maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(3, 255, { message: 'The reason must be 3 to 255 characters' })
  note: string;
}

export class ChangePlaceDto {
  @ApiProperty({ example: 2 })
  route_id: number;

  @ApiProperty({ example: 'Route 2 · Anna Nagar' })
  route_name: string;

  @ApiProperty({ example: 9 })
  stop_id: number;

  @ApiProperty({ example: 'Anna Nagar West' })
  stop_name: string;
}

export class TransportChangeRequestDto {
  @ApiProperty({ example: 5 })
  id: number;

  @ApiProperty({ example: 31 })
  student_id: number;

  @ApiProperty({ example: 'Bharath Kumar' })
  student_name: string;

  @ApiProperty({ nullable: true, type: String, example: 'Class 5 · A' })
  class_section: string | null;

  @ApiProperty({ enum: CHANGE_REQUEST_TYPES })
  request_type: ChangeRequestType;

  @ApiProperty({ type: ChangePlaceDto, nullable: true, description: 'Where the child rides today' })
  from: ChangePlaceDto | null;

  @ApiProperty({ type: ChangePlaceDto, nullable: true, description: 'Where the parent wants the child to ride' })
  to: ChangePlaceDto | null;

  @ApiProperty({ nullable: true, type: String, example: 'Hostel Road' })
  drop_stop_name: string | null;

  @ApiProperty({ enum: TRANSPORT_MODES, nullable: true })
  mode: TransportMode | null;

  @ApiProperty({ example: 'We moved to Anna Nagar' })
  reason: string;

  @ApiProperty({ enum: CHANGE_REQUEST_STATUSES })
  status: ChangeRequestStatus;

  @ApiProperty({ nullable: true, type: String, example: 'Kumar' })
  requested_by: string | null;

  @ApiProperty({ nullable: true, type: String, example: 'School Admin' })
  decided_by: string | null;

  @ApiProperty({ nullable: true, type: String, example: '2026-12-02T10:15:00+05:30' })
  decided_at: Date | null;

  @ApiProperty({ nullable: true, type: String, example: 'No seat on that route' })
  decision_note: string | null;

  @ApiProperty({ example: '2026-12-01T09:00:00+05:30' })
  created_at: Date;
}

export class TransportChangeInsightsDto {
  @ApiProperty({ example: 3 })
  pending: number;

  @ApiProperty({ example: 7 })
  approved_recent: number;

  @ApiProperty({ example: 1 })
  rejected_recent: number;
}

export class ChangeStopOptionDto {
  @ApiProperty({ example: 9 })
  id: number;

  @ApiProperty({ example: 'Anna Nagar West' })
  name: string;

  @ApiProperty({ nullable: true, type: String, example: '07:20' })
  pickup_time: string | null;

  @ApiProperty({ nullable: true, type: String, example: '16:10' })
  drop_time: string | null;
}

export class ChangeRouteOptionDto {
  @ApiProperty({ example: 2 })
  id: number;

  @ApiProperty({ example: 'Route 2 · Anna Nagar' })
  name: string;

  @ApiProperty({ example: 1200 })
  monthly_fee: number;

  @ApiProperty({ type: ChangeStopOptionDto, isArray: true })
  stops: ChangeStopOptionDto[];
}
