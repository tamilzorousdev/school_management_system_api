import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
  ValidateNested,
} from 'class-validator';
import { StockInsightsDto, StockItemDto } from '../../inventory/dto/operations.dto';
import { trim } from '../../inventory/dto/master.dto';
import { IsDateOnly } from '../../../shared/dates';

export class StockCodeQueryDto {
  @ApiProperty({ example: 'PEN-BLU-01', description: 'Scanned item code or barcode' })
  @Transform(trim)
  @IsString()
  @Length(1, 60)
  code: string;
}

export class StoreHomeDto {
  @ApiProperty({ type: StockInsightsDto })
  summary: StockInsightsDto;

  @ApiProperty({ type: [StockItemDto], description: 'Up to 5 items at or below the reorder level' })
  low_items: StockItemDto[];
}

export class ScanReceiveLineDto {
  @ApiProperty({ example: 'PEN-BLU-01' })
  @Transform(trim)
  @IsString()
  @Length(1, 60)
  code: string;

  @ApiProperty({ example: 20 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  quantity: number;

  @ApiProperty({ example: 8 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  rate: number;
}

export class ScanReceiveDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  store_id: number;

  @ApiPropertyOptional({ example: 'INV-221' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 40)
  invoice_no?: string;

  @IsDateOnly('2026-12-01', true)
  received_on?: string;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsInt()
  vendor_id?: number;

  @ApiProperty({ type: [ScanReceiveLineDto], description: 'One line per scanned item code' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ScanReceiveLineDto)
  lines: ScanReceiveLineDto[];
}

export class ScanIssueLineDto {
  @ApiProperty({ example: 'PEN-BLU-01' })
  @Transform(trim)
  @IsString()
  @Length(1, 60)
  code: string;

  @ApiProperty({ example: 5 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  quantity: number;
}

export class ScanIssueDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  store_id: number;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsInt()
  department_id?: number;

  @ApiPropertyOptional({ description: 'Staff member (user id) it is given to', example: 14 })
  @IsOptional()
  @IsInt()
  user_id?: number;

  @ApiPropertyOptional({ example: 8 })
  @IsOptional()
  @IsInt()
  section_id?: number;

  @ApiProperty({ example: 'Chart work for 6-A' })
  @Transform(trim)
  @IsString()
  @Length(3, 255)
  purpose: string;

  @ApiProperty({ type: [ScanIssueLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ScanIssueLineDto)
  lines: ScanIssueLineDto[];
}
