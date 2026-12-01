import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { MeetingsModule } from '../meetings/meetings.module';
import { AcademicsController } from './academics.controller';
import { AcademicsMobileService } from './academics-mobile.service';
import { AcademicsService } from './academics.service';

@Module({
  imports: [DatabaseModule, MeetingsModule],
  controllers: [AcademicsController],
  providers: [AcademicsService, AcademicsMobileService],
  exports: [AcademicsService, AcademicsMobileService],
})
export class AcademicsModule {}
