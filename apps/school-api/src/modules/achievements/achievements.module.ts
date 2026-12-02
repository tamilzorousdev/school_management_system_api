import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AchievementOptionsController } from './achievement-options.controller';
import { AchievementOptionsService } from './achievement-options.service';
import { AchievementsController, SchoolAchievementsController } from './achievements.controller';
import { AchievementsService } from './achievements.service';
import { AchievementCategoryOption } from './entities/achievement-category.entity';
import { AchievementEventScopeOption } from './entities/achievement-event-scope.entity';
import { AchievementLevelOption } from './entities/achievement-level.entity';
import { AchievementResultOption } from './entities/achievement-result.entity';
import { StudentAchievement } from './entities/student-achievement.entity';
import { SportsOnDuty } from './entities/sports-on-duty.entity';
import { SportsOnDutyController } from './sports-on-duty.controller';
import { SportsOnDutyService } from './sports-on-duty.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StudentAchievement,
      SportsOnDuty,
      AchievementCategoryOption,
      AchievementEventScopeOption,
      AchievementLevelOption,
      AchievementResultOption,
    ]),
  ],
  controllers: [
    AchievementsController,
    SchoolAchievementsController,
    SportsOnDutyController,
    AchievementOptionsController,
  ],
  providers: [AchievementsService, SportsOnDutyService, AchievementOptionsService],
  exports: [AchievementsService, SportsOnDutyService],
})
export class AchievementsModule {}
