import { MigrationInterface, QueryRunner } from 'typeorm';

export class UniqueExamInvigilatorSlot1797500000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      WITH ranked AS (
        SELECT
          id,
          ROW_NUMBER() OVER (
            PARTITION BY school_id, exam_id, teacher_user_id, exam_date, LOWER(TRIM(COALESCE(session, 'Morning')))
            ORDER BY id ASC
          ) AS row_num
        FROM exam_invigilators
        WHERE deleted_at IS NULL
      )
      UPDATE exam_invigilators
      SET deleted_at = NOW(), updated_at = NOW()
      WHERE id IN (SELECT id FROM ranked WHERE row_num > 1)
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_exam_invigilator_teacher_slot"
      ON "exam_invigilators" ("school_id", "exam_id", "teacher_user_id", "exam_date", LOWER("session"))
      WHERE deleted_at IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_exam_invigilator_teacher_slot"`);
  }
}
