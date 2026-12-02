import { Column, Entity, Index } from 'typeorm';
import { SchoolScopedEntity } from '@app/common';

export type AchievementCategory = string;
export type AchievementLevel = string;
export type AchievementResult = string;
export type EventScope = string;

export const VENUE_TYPES = ['indoor', 'outdoor'] as const;
export type VenueType = (typeof VENUE_TYPES)[number];

export const PARTICIPATIONS = ['individual', 'team'] as const;
export type Participation = (typeof PARTICIPATIONS)[number];

export const SEED_LEVEL_POINTS: Record<string, number> = {
  class: 1,
  school: 2,
  zone: 3,
  district: 5,
  state: 8,
  national: 12,
  international: 15,
};

export const SEED_RESULT_FACTORS: Record<string, number> = {
  winner: 4,
  runner_up: 3,
  third_place: 2,
  participated: 1,
};

export const seedAchievementPoints = (level: AchievementLevel, result: AchievementResult) =>
  SEED_LEVEL_POINTS[level]! * SEED_RESULT_FACTORS[result]!;

@Entity('student_achievements')
@Index('IDX_student_achievements_student_date', ['student_id', 'achieved_on'])
@Index('IDX_student_achievements_school_category', ['school_id', 'category', 'achieved_on'])
export class StudentAchievement extends SchoolScopedEntity {
  @Column({ type: 'int' })
  student_id: number;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'varchar', length: 60 })
  category: AchievementCategory;

  @Column({ type: 'varchar', length: 60, default: 'school' })
  level: AchievementLevel;

  @Column({ type: 'varchar', length: 30, nullable: true })
  position: string | null;

  @Column({ type: 'varchar', length: 60, default: 'participated' })
  result: AchievementResult;

  @Column({ type: 'varchar', length: 60, default: 'in_school' })
  event_scope: EventScope;

  @Column({ type: 'varchar', length: 10, nullable: true })
  venue_type: VenueType | null;

  @Column({ type: 'varchar', length: 12, default: 'individual' })
  participation: Participation;

  @Column({ type: 'varchar', length: 80, nullable: true })
  team_name: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  prize_received: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  school_reward: string | null;

  @Column({ type: 'smallint', default: 0 })
  points: number;

  @Column({ type: 'date' })
  achieved_on: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  description: string | null;

  @Column({ type: 'int', nullable: true })
  file_id: number | null;

  @Column({ type: 'boolean', default: true })
  visible_to_parent: boolean;
}
