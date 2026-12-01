import { MigrationInterface, QueryRunner } from 'typeorm';

export class GatePassReturn1796100000000 implements MigrationInterface {
  name = 'GatePassReturn1796100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "gate_passes" ADD "returned_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "gate_passes" ADD "returned_by" integer`);
    await queryRunner.query(`ALTER TABLE "gate_passes" ADD "return_note" character varying(255)`);
    await queryRunner.query(`ALTER TABLE "gate_passes" ADD "expected_return_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "gate_passes" ADD "overdue_alerted_at" TIMESTAMP WITH TIME ZONE`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "gate_passes" SET "status" = 'released' WHERE "status" = 'returned'`);
    await queryRunner.query(`ALTER TABLE "gate_passes" DROP COLUMN "overdue_alerted_at"`);
    await queryRunner.query(`ALTER TABLE "gate_passes" DROP COLUMN "expected_return_at"`);
    await queryRunner.query(`ALTER TABLE "gate_passes" DROP COLUMN "return_note"`);
    await queryRunner.query(`ALTER TABLE "gate_passes" DROP COLUMN "returned_by"`);
    await queryRunner.query(`ALTER TABLE "gate_passes" DROP COLUMN "returned_at"`);
  }
}
