import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Max, MaxLength, Min, ValidateIf } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimToNull = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || null : value);
const notNull = (_dto: object, value: unknown) => value !== null;

export class AchievementOptionQueryDto {
  @ApiPropertyOptional({ example: 'spo', description: 'Partial, case-insensitive match on name' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  search?: string;
}

export class AchievementOptionInputDto {
  @ApiProperty({ example: 'Debate' })
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  name: string;

  @ApiPropertyOptional({ example: 'Inter-school debate competitions', nullable: true, type: String })
  @IsOptional()
  @Transform(trimToNull)
  @ValidateIf(notNull)
  @IsString()
  @MaxLength(255)
  description?: string | null;
}

export class AchievementCategoryDto {
  @ApiProperty({ example: 3 })
  id: number;

  @ApiProperty({ example: 'sports' })
  name: string;

  @ApiProperty({ nullable: true, type: String })
  description: string | null;

  @ApiProperty()
  is_sports: boolean;

  @ApiProperty()
  is_academic: boolean;
}

export class AchievementEventScopeDto {
  @ApiProperty({ example: 2 })
  id: number;

  @ApiProperty({ example: 'in_school' })
  name: string;

  @ApiProperty({ nullable: true, type: String })
  description: string | null;

  @ApiProperty()
  is_outside_school: boolean;
}

export class AchievementLevelInputDto {
  @ApiProperty({ example: 'Regional' })
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  name: string;

  @ApiProperty({ example: 4, description: 'Points this level is worth, multiplied by the result’s points' })
  @IsInt()
  @Min(1)
  @Max(100)
  points_value: number;

  @ApiProperty({
    example: 4,
    description: 'Where this level ranks against the others for the leaderboard’s best-level, higher is better',
  })
  @IsInt()
  @Min(1)
  @Max(100)
  sort_order: number;
}

export class AchievementLevelDto {
  @ApiProperty({ example: 4 })
  id: number;

  @ApiProperty({ example: 'district' })
  name: string;

  @ApiProperty({ example: 5 })
  points_value: number;

  @ApiProperty({ example: 4 })
  sort_order: number;
}

export class AchievementResultInputDto {
  @ApiProperty({ example: 'Honorable mention' })
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  name: string;

  @ApiProperty({ example: 2, description: 'Multiplies the level’s points' })
  @IsInt()
  @Min(1)
  @Max(20)
  points_value: number;
}

export class AchievementResultDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'winner' })
  name: string;

  @ApiProperty({ example: 4 })
  points_value: number;

  @ApiProperty()
  is_podium: boolean;

  @ApiProperty()
  is_win: boolean;
}
