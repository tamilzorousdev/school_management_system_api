import { SchoolScopedEntity } from '@app/common';
import { Column, Entity, Index } from 'typeorm';

export const ONLINE_CLASS_SCOPES = ['section', 'students'] as const;
export type OnlineClassScope = (typeof ONLINE_CLASS_SCOPES)[number];

export const ONLINE_CLASS_LINK_STATUSES = ['pending', 'ready'] as const;
export type OnlineClassLinkStatus = (typeof ONLINE_CLASS_LINK_STATUSES)[number];

export const ONLINE_CLASS_STATUSES = ['scheduled', 'live', 'completed', 'cancelled'] as const;
export type OnlineClassStatus = (typeof ONLINE_CLASS_STATUSES)[number];

@Entity('online_class_sessions')
@Index('IDX_online_class_sessions_school_status', ['school_id', 'status'])
export class OnlineClassSession extends SchoolScopedEntity {
  @Column({ type: 'varchar', length: 150 })
  title: string;

  @Column({ type: 'varchar', length: 10 })
  scope: OnlineClassScope;

  @Column({ type: 'int', nullable: true })
  section_id: number | null;

  @Index()
  @Column({ type: 'timestamptz' })
  scheduled_at: Date;

  @Column({ type: 'text', nullable: true })
  meet_link: string | null;

  @Column({ type: 'varchar', length: 10, default: 'pending' })
  link_status: OnlineClassLinkStatus;

  @Column({ type: 'varchar', length: 10, default: 'scheduled' })
  status: OnlineClassStatus;

  @Column({ type: 'text', nullable: true })
  cancel_reason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  reminder_day_sent_at: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  reminder_soon_sent_at: Date | null;
}
