import { MigrationInterface, QueryRunner } from 'typeorm';

export class TimetableSlotRoomLength1796800000000 implements MigrationInterface {
  name = 'TimetableSlotRoomLength1796800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "timetable_slots" ALTER COLUMN "room" TYPE character varying(30)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "timetable_slots" ALTER COLUMN "room" TYPE character varying(20)`);
  }
}
