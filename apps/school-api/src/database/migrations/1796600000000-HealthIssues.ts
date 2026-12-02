import { MigrationInterface, QueryRunner } from 'typeorm';

export class HealthIssues1796600000000 implements MigrationInterface {
  name = 'HealthIssues1796600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "health_issues" (
        "id" SERIAL PRIMARY KEY,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "name" character varying(120) NOT NULL,
        "description" character varying(255)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_health_issues_name" ON "health_issues" ("name") WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE "student_health_issues" (
        "id" SERIAL PRIMARY KEY,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "created_by" integer,
        "school_id" integer NOT NULL,
        "student_id" integer NOT NULL,
        "health_issue_id" integer NOT NULL,
        "description" character varying(255),
        CONSTRAINT "FK_student_health_issues_health_issue" FOREIGN KEY ("health_issue_id") REFERENCES "health_issues"("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_student_health_issues_school" ON "student_health_issues" ("school_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_student_health_issues_student" ON "student_health_issues" ("student_id")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_student_health_issues_student_issue" ON "student_health_issues" ("student_id", "health_issue_id") WHERE "deleted_at" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "student_health_issues"`);
    await queryRunner.query(`DROP TABLE "health_issues"`);
  }
}
