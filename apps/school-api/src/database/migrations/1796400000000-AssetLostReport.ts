import { MigrationInterface, QueryRunner } from 'typeorm';

export class AssetLostReport1796400000000 implements MigrationInterface {
  name = 'AssetLostReport1796400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "asset_allocations" ADD "lost_reported_at" TIMESTAMP WITH TIME ZONE`);
    await queryRunner.query(`ALTER TABLE "asset_allocations" ADD "lost_report_note" character varying(255)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "asset_events" WHERE "kind" = 'reported_lost'`);
    await queryRunner.query(`ALTER TABLE "asset_allocations" DROP COLUMN "lost_report_note"`);
    await queryRunner.query(`ALTER TABLE "asset_allocations" DROP COLUMN "lost_reported_at"`);
  }
}
