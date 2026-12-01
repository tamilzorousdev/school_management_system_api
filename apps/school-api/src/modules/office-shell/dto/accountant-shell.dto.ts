import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';
import { toBoolean } from '@app/common';
import { FeePaymentDto } from '../../fees/dto/fees.dto';

export class CollectionTodayQueryDto {
  @ApiProperty({ required: false, example: true, description: 'true: only money I received myself' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  mine?: boolean;
}

export class CollectionModeDto {
  @ApiProperty({ example: 'cash' })
  mode: string;

  @ApiProperty({ example: 'Cash' })
  label: string;

  @ApiProperty({ example: 12500 })
  collected: number;

  @ApiProperty({ example: 0 })
  refunded: number;
}

export class CollectionTodayDto {
  @ApiProperty({ example: '2026-12-01' })
  date: string;

  @ApiProperty({ example: false })
  mine: boolean;

  @ApiProperty({ example: 14, description: 'Receipts issued today (reversed payments left out)' })
  receipts: number;

  @ApiProperty({ example: 52000 })
  fees: number;

  @ApiProperty({ example: 2000 })
  advance: number;

  @ApiProperty({ example: 150 })
  library_fines: number;

  @ApiProperty({ example: 0 })
  refunds: number;

  @ApiProperty({ example: 54150, description: 'Fees + advance + library fines - refunds' })
  net: number;

  @ApiProperty({ example: 20000, description: 'Cash received less cash refunded' })
  cash_in_hand: number;

  @ApiProperty({ type: [CollectionModeDto], description: 'Only modes with money today' })
  by_mode: CollectionModeDto[];

  @ApiProperty({ type: [FeePaymentDto], description: 'Latest 10 receipts of today, newest first' })
  latest_receipts: FeePaymentDto[];
}

export class AccountantHomeDto {
  @ApiProperty({ example: '2026-27' })
  academic_year: string;

  @ApiProperty({ type: CollectionTodayDto })
  today: CollectionTodayDto;

  @ApiProperty({ example: 610000, description: 'Outstanding balance on this year invoices' })
  outstanding: number;

  @ApiProperty({ example: 182000 })
  overdue_amount: number;

  @ApiProperty({ example: 9, description: 'Students with an overdue balance' })
  students_overdue: number;

  @ApiProperty({ example: 3, description: 'Fee requests waiting for approval' })
  pending_requests: number;
}
