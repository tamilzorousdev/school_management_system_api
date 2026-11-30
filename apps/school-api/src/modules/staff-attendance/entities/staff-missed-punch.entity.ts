import { Column, Entity, Index } from 'typeorm';
import { SchoolScopedEntity } from '@app/common';
import { MissedPunchStatus } from '../missed-punch.logic';

@Entity('staff_missed_punches')
@Index('UQ_staff_missed_punches_open', ['user_id', 'date'], { unique: true, where: `status = 'pending'` })
export class StaffMissedPunch extends SchoolScopedEntity {
  @Index()
  @Column({ type: 'int' })
  user_id: number;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 5, nullable: true })
  check_in_time: string | null;

  @Column({ type: 'varchar', length: 5, nullable: true })
  check_out_time: string | null;

  @Column({ type: 'varchar', length: 255 })
  reason: string;

  @Index()
  @Column({ type: 'varchar', length: 10, default: 'pending' })
  status: MissedPunchStatus;

  @Column({ type: 'int', nullable: true })
  decided_by: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  decided_at: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  decision_note: string | null;
}
