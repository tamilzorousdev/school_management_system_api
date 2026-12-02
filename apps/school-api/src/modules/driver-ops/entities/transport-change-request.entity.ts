import { Column, Entity, Index } from 'typeorm';
import { SchoolScopedEntity } from '@app/common';
import { TransportMode } from '../../transport/entities/student-transport.entity';

export const CHANGE_REQUEST_TYPES = ['join', 'change', 'stop'] as const;
export type ChangeRequestType = (typeof CHANGE_REQUEST_TYPES)[number];

export const CHANGE_REQUEST_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type ChangeRequestStatus = (typeof CHANGE_REQUEST_STATUSES)[number];

@Entity('transport_change_requests')
@Index('UQ_transport_change_requests_open', ['student_id'], { unique: true, where: "status = 'pending'" })
@Index('IDX_transport_change_requests_school_status', ['school_id', 'status'])
export class TransportChangeRequest extends SchoolScopedEntity {
  @Column({ type: 'int' })
  student_id: number;

  @Column({ type: 'varchar', length: 10 })
  request_type: ChangeRequestType;

  @Column({ type: 'int', nullable: true })
  route_id: number | null;

  @Column({ type: 'int', nullable: true })
  stop_id: number | null;

  @Column({ type: 'int', nullable: true })
  drop_stop_id: number | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  mode: TransportMode | null;

  @Column({ type: 'int', nullable: true })
  from_route_id: number | null;

  @Column({ type: 'int', nullable: true })
  from_stop_id: number | null;

  @Column({ type: 'varchar', length: 255 })
  reason: string;

  @Column({ type: 'varchar', length: 10, default: 'pending' })
  status: ChangeRequestStatus;

  @Column({ type: 'int', nullable: true })
  decided_by: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  decided_at: Date | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  decision_note: string | null;
}
