import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { DiaryModule } from '../diary/diary.module';
import { FeesModule } from '../fees/fees.module';
import { GateModule } from '../gate/gate.module';
import { InventoryModule } from '../inventory/inventory.module';
import { QuizzesModule } from '../quizzes/quizzes.module';
import { StaffLeaveModule } from '../staff-leave/staff-leave.module';
import { ApprovalsService } from './approvals.service';
import { MobilePrincipalApprovalsController } from './mobile-principal.controller';

@Module({
  imports: [StaffLeaveModule, FeesModule, AccountsModule, GateModule, InventoryModule, DiaryModule, QuizzesModule],
  controllers: [MobilePrincipalApprovalsController],
  providers: [ApprovalsService],
})
export class ApprovalsModule {}
