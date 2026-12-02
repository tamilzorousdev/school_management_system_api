import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '@app/common';

@Entity('health_issues')
export class HealthIssue extends BaseEntity {
  @Index('UQ_health_issues_name', { unique: true })
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;
}
