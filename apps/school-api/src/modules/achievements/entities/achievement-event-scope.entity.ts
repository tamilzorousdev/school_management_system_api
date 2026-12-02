import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '@app/common';

@Entity('achievement_event_scopes')
export class AchievementEventScopeOption extends BaseEntity {
  @Index('UQ_achievement_event_scopes_name', { unique: true })
  @Column({ type: 'varchar', length: 60 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ type: 'boolean', default: false })
  is_outside_school: boolean;
}
