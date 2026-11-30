import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StaffModule } from '../staff/staff.module';
import { OnlineClassRecipient } from './entities/online-class-recipient.entity';
import { OnlineClassSession } from './entities/online-class-session.entity';
import { OnlineClassesService } from './online-classes.service';

@Module({
  imports: [TypeOrmModule.forFeature([OnlineClassSession, OnlineClassRecipient]), StaffModule],
  providers: [OnlineClassesService],
  exports: [OnlineClassesService],
})
export class OnlineClassesModule {}
