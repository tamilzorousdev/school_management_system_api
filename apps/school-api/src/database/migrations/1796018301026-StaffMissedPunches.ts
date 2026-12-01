import { MigrationInterface, QueryRunner } from 'typeorm';

export class StaffMissedPunches1796018301026 implements MigrationInterface {
  name = 'StaffMissedPunches1796018301026';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "staff_missed_punches" ("id" SERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "created_by" integer, "school_id" integer NOT NULL, "user_id" integer NOT NULL, "date" date NOT NULL, "check_in_time" character varying(5), "check_out_time" character varying(5), "reason" character varying(255) NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'pending', "decided_by" integer, "decided_at" TIMESTAMP WITH TIME ZONE, "decision_note" character varying(255), CONSTRAINT "PK_ee04411439867bfc5c1c7bf4671" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_8e26a8d8e71cfc0e15555943c6" ON "staff_missed_punches" ("school_id") `);
    await queryRunner.query(`CREATE INDEX "IDX_fc61f55f8dc6199e6d93045248" ON "staff_missed_punches" ("user_id") `);
    await queryRunner.query(`CREATE INDEX "IDX_75f8481e74f4d381ac86f5ae63" ON "staff_missed_punches" ("status") `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_staff_missed_punches_open" ON "staff_missed_punches" ("user_id", "date") WHERE status = 'pending'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."UQ_staff_missed_punches_open"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_75f8481e74f4d381ac86f5ae63"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_fc61f55f8dc6199e6d93045248"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_8e26a8d8e71cfc0e15555943c6"`);
    await queryRunner.query(`DROP TABLE "staff_missed_punches"`);
  }
}
