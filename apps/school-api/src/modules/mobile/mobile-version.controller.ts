import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, Public } from '@app/common';
import { mobileVersionConfig, MobileVersionConfig } from '../../config/configuration';
import { MobileVersionDto, MobileVersionQueryDto } from './dto/version.dto';
import { resolveMobileVersion } from './mobile-version.logic';

@ApiTags('Mobile')
@Public()
@Controller('mobile/version')
export class MobileVersionController {
  constructor(
    @Inject(mobileVersionConfig.KEY)
    private readonly config: MobileVersionConfig,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Minimum supported mobile app version and store URL for update gate',
  })
  @ApiEnvelope(MobileVersionDto)
  check(@Query() query: MobileVersionQueryDto): MobileVersionDto {
    return resolveMobileVersion(this.config, query.platform);
  }
}
