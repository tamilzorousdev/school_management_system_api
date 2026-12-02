import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '@app/common';

@Entity('achievement_results')
export class AchievementResultOption extends BaseEntity {
  @Index('UQ_achievement_results_name', { unique: true })
  @Column({ type: 'varchar', length: 60 })
  name: string;

  @Column({ type: 'smallint' })
  points_value: number;

  @Column({ type: 'boolean', default: false })
  is_podium: boolean;

  @Column({ type: 'boolean', default: false })
  is_win: boolean;
}
