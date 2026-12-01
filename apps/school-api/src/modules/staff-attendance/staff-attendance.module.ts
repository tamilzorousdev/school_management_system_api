import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StaffAttendance } from './entities/staff-attendance.entity';
import { StaffMissedPunch } from './entities/staff-missed-punch.entity';
import { MissedPunchController } from './missed-punch.controller';
import { MissedPunchService } from './missed-punch.service';
import { BiometricController, StaffAttendanceController } from './staff-attendance.controller';
import { StaffAttendanceService } from './staff-attendance.service';

@Module({
  imports: [TypeOrmModule.forFeature([StaffAttendance, StaffMissedPunch])],
  controllers: [MissedPunchController, StaffAttendanceController, BiometricController],
  providers: [StaffAttendanceService, MissedPunchService],
  exports: [StaffAttendanceService, MissedPunchService],
})
export class StaffAttendanceModule {}
