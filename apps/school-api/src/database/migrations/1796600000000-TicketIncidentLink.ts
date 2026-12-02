import { MigrationInterface, QueryRunner } from 'typeorm';

export class TicketIncidentLink1796600000000 implements MigrationInterface {
  name = 'TicketIncidentLink1796600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "maintenance_tickets" ADD "incident_id" integer`);
    await queryRunner.query(
      `CREATE INDEX "IDX_maintenance_tickets_incident" ON "maintenance_tickets" ("incident_id") WHERE "incident_id" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_maintenance_tickets_incident"`);
    await queryRunner.query(`ALTER TABLE "maintenance_tickets" DROP COLUMN "incident_id"`);
  }
}
