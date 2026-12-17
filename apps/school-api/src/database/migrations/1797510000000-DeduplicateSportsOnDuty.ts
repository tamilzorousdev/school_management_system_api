import { MigrationInterface, QueryRunner } from 'typeorm';

export class DeduplicateSportsOnDuty1797510000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      WITH ranked AS (
        SELECT id,
               ROW_NUMBER() OVER (
                 PARTITION BY school_id, student_id, LOWER(sport_name), LOWER(title), from_date, to_date, COALESCE(session, '')
                 ORDER BY id ASC
               ) AS rn
        FROM sports_on_duty
        WHERE deleted_at IS NULL
      )
      UPDATE sports_on_duty
      SET deleted_at = NOW()
      WHERE id IN (SELECT id FROM ranked WHERE rn > 1)
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_sports_on_duty_active_slot"
      ON "sports_on_duty" ("school_id", "student_id", LOWER("sport_name"), LOWER("title"), "from_date", "to_date", COALESCE("session", ''))
      WHERE "deleted_at" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_sports_on_duty_active_slot"`);
  }
}
