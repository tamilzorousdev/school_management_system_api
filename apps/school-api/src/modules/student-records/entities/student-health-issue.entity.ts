import { Column, Entity, Index, ManyToOne, JoinColumn } from 'typeorm';
import { SchoolScopedEntity } from '@app/common';
import { HealthIssue } from './health-issue.entity';

@Entity('student_health_issues')
@Index('UQ_student_health_issues_student_issue', ['student_id', 'health_issue_id'], { unique: true })
export class StudentHealthIssue extends SchoolScopedEntity {
  @Index()
  @Column({ type: 'int' })
  student_id: number;

  @Column({ type: 'int' })
  health_issue_id: number;

  @ManyToOne(() => HealthIssue, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'health_issue_id' })
  health_issue?: HealthIssue;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;
}
