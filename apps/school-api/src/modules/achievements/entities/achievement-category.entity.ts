import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '@app/common';

@Entity('achievement_categories')
export class AchievementCategoryOption extends BaseEntity {
  @Index('UQ_achievement_categories_name', { unique: true })
  @Column({ type: 'varchar', length: 60 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string | null;

  @Column({ type: 'boolean', default: false })
  is_sports: boolean;

  @Column({ type: 'boolean', default: false })
  is_academic: boolean;
}
