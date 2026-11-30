import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('online_class_recipients')
@Index('UQ_online_class_recipients_entry_student', ['entry_id', 'student_id'], { unique: true })
export class OnlineClassRecipient {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int' })
  school_id: number;

  @Index()
  @Column({ type: 'int' })
  entry_id: number;

  @Index()
  @Column({ type: 'int' })
  student_id: number;
}
