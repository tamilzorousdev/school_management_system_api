import { MigrationInterface, QueryRunner } from 'typeorm';

export class RepairInvertedFutureEnrollments1797415000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      WITH inverted AS (
        SELECT next_e.id AS next_id,
               prev_e.id AS prev_id,
               (
                 SELECT c.id
                 FROM classes c
                 WHERE c.school_id = prev_e.school_id
                   AND c.deleted_at IS NULL
                   AND c.grade_level > prev_c.grade_level
                 ORDER BY c.grade_level ASC, c.id ASC
                 LIMIT 1
               ) AS target_class_id
        FROM student_enrollments next_e
        JOIN academic_years next_y ON next_y.id = next_e.academic_year_id AND next_y.deleted_at IS NULL
        JOIN classes next_c ON next_c.id = next_e.class_id AND next_c.deleted_at IS NULL
        JOIN LATERAL (
          SELECT e.id, e.school_id, e.class_id, e.status
          FROM student_enrollments e
          JOIN academic_years ay ON ay.id = e.academic_year_id AND ay.deleted_at IS NULL
          WHERE e.student_id = next_e.student_id
            AND ay.start_date < next_y.start_date
          ORDER BY ay.start_date DESC
          LIMIT 1
        ) prev_e ON true
        JOIN classes prev_c ON prev_c.id = prev_e.class_id AND prev_c.deleted_at IS NULL
        WHERE next_c.grade_level < prev_c.grade_level
          AND (prev_e.status = 'promoted' OR (prev_e.status = 'studying' AND next_y.status = 'draft'))
      ),
      fixed_next AS (
        UPDATE student_enrollments e
        SET class_id = inverted.target_class_id,
            section_id = NULL,
            roll_no = NULL,
            updated_at = NOW()
        FROM inverted
        WHERE e.id = inverted.next_id
          AND inverted.target_class_id IS NOT NULL
        RETURNING inverted.prev_id
      )
      UPDATE student_enrollments p
      SET status = 'promoted',
          updated_at = NOW()
      FROM fixed_next
      WHERE p.id = fixed_next.prev_id
        AND p.status = 'studying'
    `);
  }

  public async down(): Promise<void> {}
}
