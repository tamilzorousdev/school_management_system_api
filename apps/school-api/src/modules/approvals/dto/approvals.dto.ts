import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { APPROVAL_KINDS, ApprovalKind } from '../approvals.logic';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class ApprovalKindCountDto {
  @ApiProperty({ enum: APPROVAL_KINDS, example: 'staff_leave' })
  kind: ApprovalKind;

  @ApiProperty({ example: 'Staff leave' })
  label: string;

  @ApiProperty({ example: 3 })
  count: number;
}

export class ApprovalsSummaryDto {
  @ApiProperty({ example: 7, description: 'Everything waiting for me' })
  total: number;

  @ApiProperty({
    type: [ApprovalKindCountDto],
    description: 'Only the kinds I may approve, in a fixed order, including ones with 0',
  })
  kinds: ApprovalKindCountDto[];
}

export class ApprovalPersonDto {
  @ApiProperty({ example: 41 })
  id: number;

  @ApiProperty({ example: 'Priya Venkatesh' })
  name: string;
}

export class ApprovalItemDto {
  @ApiProperty({ example: 18, description: 'Id of the record; use it with the approve and reject routes' })
  id: number;

  @ApiProperty({ enum: APPROVAL_KINDS, example: 'staff_leave' })
  kind: ApprovalKind;

  @ApiProperty({ example: 'Casual leave: 2 days' })
  title: string;

  @ApiProperty({ nullable: true, type: String, example: '04-12-2026 to 05-12-2026 · Family function' })
  subtitle: string | null;

  @ApiProperty({ type: ApprovalPersonDto, nullable: true, description: 'Who asked' })
  requested_by: ApprovalPersonDto | null;

  @ApiProperty({ example: '2026-11-29T10:15:00+05:30' })
  requested_at: Date;

  @ApiProperty({ nullable: true, type: Number, example: 1500, description: 'Rupees, for fee requests and expenses' })
  amount: number | null;

  @ApiProperty({ example: 'pending', description: 'The record status (pending, pending_hod, pending_review…)' })
  status: string;
}

export class ApprovalDecisionDto {
  @ApiProperty({ enum: APPROVAL_KINDS, example: 'diary' })
  kind: ApprovalKind;

  @ApiProperty({ example: 18 })
  id: number;

  @ApiProperty({ example: 'approved', description: 'The record status after the decision' })
  status: string;
}

export class ApproveItemDto {
  @ApiPropertyOptional({ example: 'Approved for this week', maxLength: 255 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  note?: string;
}

export class RejectItemDto {
  @ApiProperty({ example: 'Exams are on that week', minLength: 3, maxLength: 255 })
  @Transform(trim)
  @IsString()
  @Length(3, 255, { message: 'Give a reason of 3 to 255 characters' })
  reason: string;
}
