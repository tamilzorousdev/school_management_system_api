import { MigrationInterface, QueryRunner } from 'typeorm';

export class ReportCardRemarks1796500000000 implements MigrationInterface {
  name = 'ReportCardRemarks1796500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "report_card_signatures" ADD "remark" character varying(500)`);
    await queryRunner.query(`ALTER TABLE "report_card_signatures" ADD "remark_by_user_id" integer`);
    await queryRunner.query(`ALTER TABLE "report_card_signatures" ADD "remark_updated_at" TIMESTAMP WITH TIME ZONE`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "report_card_signatures" DROP COLUMN "remark_updated_at"`);
    await queryRunner.query(`ALTER TABLE "report_card_signatures" DROP COLUMN "remark_by_user_id"`);
    await queryRunner.query(`ALTER TABLE "report_card_signatures" DROP COLUMN "remark"`);
  }
}
