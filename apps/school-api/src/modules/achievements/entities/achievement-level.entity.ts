import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '@app/common';

@Entity('achievement_levels')
export class AchievementLevelOption extends BaseEntity {
  @Index('UQ_achievement_levels_name', { unique: true })
  @Column({ type: 'varchar', length: 60 })
  name: string;

  @Column({ type: 'smallint' })
  points_value: number;

  @Column({ type: 'smallint' })
  sort_order: number;
}
