import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Student } from '../students/entities/student.entity';
import { User } from '../users/entities/user.entity';
import { BehaviourNote } from './entities/behaviour-note.entity';
import { HealthIssue } from './entities/health-issue.entity';
import { StudentDocument } from './entities/student-document.entity';
import { StudentHealth } from './entities/student-health.entity';
import { StudentHealthIssue } from './entities/student-health-issue.entity';
import { Vaccination } from './entities/vaccination.entity';
import { HealthIssuesController } from './health-issues.controller';
import { HealthIssuesService } from './health-issues.service';
import { StudentRecordsController } from './student-records.controller';
import { StudentRecordsService } from './student-records.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Student,
      StudentDocument,
      StudentHealth,
      StudentHealthIssue,
      HealthIssue,
      Vaccination,
      BehaviourNote,
      User,
    ]),
  ],
  controllers: [StudentRecordsController, HealthIssuesController],
  providers: [StudentRecordsService, HealthIssuesService],
  exports: [StudentRecordsService],
})
export class StudentRecordsModule {}
