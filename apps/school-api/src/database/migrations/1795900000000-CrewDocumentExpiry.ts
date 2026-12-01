import { MigrationInterface, QueryRunner } from 'typeorm';

export class CrewDocumentExpiry1795900000000 implements MigrationInterface {
  name = 'CrewDocumentExpiry1795900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "staff_documents" ADD "expiry_date" date`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "staff_documents" DROP COLUMN "expiry_date"`);
  }
}
