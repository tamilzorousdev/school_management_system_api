import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export const MOBILE_PLATFORMS = ['android', 'ios'] as const;
export type MobilePlatform = (typeof MOBILE_PLATFORMS)[number];

export class MobileVersionQueryDto {
  @ApiPropertyOptional({ enum: MOBILE_PLATFORMS, example: 'android' })
  @IsOptional()
  @IsIn(MOBILE_PLATFORMS)
  platform?: MobilePlatform;
}

export class MobileVersionDto {
  @ApiProperty({
    example: '1.0.0',
    description: 'Minimum app version required to enter the app without forcing an update',
  })
  min_version: string;

  @ApiPropertyOptional({ example: '1.1.0', nullable: true, type: String })
  latest_version: string | null;

  @ApiPropertyOptional({
    example: 'https://play.google.com/store/apps/details?id=com.sms.app',
    nullable: true,
    type: String,
  })
  store_url: string | null;
}
