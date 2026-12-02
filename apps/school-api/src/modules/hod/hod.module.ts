import { Module } from '@nestjs/common';
import { AttendanceModule } from '../attendance/attendance.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StaffAttendanceModule } from '../staff-attendance/staff-attendance.module';
import { StaffLeaveModule } from '../staff-leave/staff-leave.module';
import { TimetableModule } from '../timetable/timetable.module';
import { HodService } from './hod.service';

// PerformanceService is `new`-ed directly in HodService (it only takes
// DataSource, no module wiring needed) rather than importing
// PerformanceModule here: that module imports MobileModule, which imports
// this one, and a third leg back to PerformanceModule would be circular.
@Module({
  imports: [AttendanceModule, StaffAttendanceModule, StaffLeaveModule, TimetableModule, NotificationsModule],
  providers: [HodService],
  exports: [HodService],
})
export class HodModule {}
