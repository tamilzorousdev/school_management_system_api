import { MigrationInterface, QueryRunner } from 'typeorm';

export class SubstitutionResponse1796200000000 implements MigrationInterface {
  name = 'SubstitutionResponse1796200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "substitutions" ADD "status" character varying(10) NOT NULL DEFAULT 'assigned'`,
    );
    await queryRunner.query(`ALTER TABLE "substitutions" ADD "responded_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "substitutions" ADD "decline_reason" character varying(255)`);
    await queryRunner.query(`ALTER TABLE "substitutions" ADD "declined_user_id" integer`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "substitutions" WHERE "status" = 'declined' AND "kind" = 'proxy'`);
    await queryRunner.query(`ALTER TABLE "substitutions" DROP COLUMN "declined_user_id"`);
    await queryRunner.query(`ALTER TABLE "substitutions" DROP COLUMN "decline_reason"`);
    await queryRunner.query(`ALTER TABLE "substitutions" DROP COLUMN "responded_at"`);
    await queryRunner.query(`ALTER TABLE "substitutions" DROP COLUMN "status"`);
  }
}
