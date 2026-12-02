import { MigrationInterface, QueryRunner } from 'typeorm';

export class AchievementLookups1796700000000 implements MigrationInterface {
  name = 'AchievementLookups1796700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "student_achievements" ALTER COLUMN "category" TYPE character varying(60)`);
    await queryRunner.query(`ALTER TABLE "student_achievements" ALTER COLUMN "event_scope" TYPE character varying(60)`);
    await queryRunner.query(`ALTER TABLE "student_achievements" ALTER COLUMN "level" TYPE character varying(60)`);
    await queryRunner.query(`ALTER TABLE "student_achievements" ALTER COLUMN "result" TYPE character varying(60)`);

    await queryRunner.query(`
      CREATE TABLE "achievement_categories" (
        "id" SERIAL PRIMARY KEY,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "name" character varying(60) NOT NULL,
        "description" character varying(255),
        "is_sports" boolean NOT NULL DEFAULT false,
        "is_academic" boolean NOT NULL DEFAULT false
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_achievement_categories_name" ON "achievement_categories" ("name") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      INSERT INTO "achievement_categories" ("name", "is_sports", "is_academic") VALUES
        ('academic', false, true),
        ('sports', true, false),
        ('arts', false, false),
        ('cultural', false, false),
        ('competition', false, false),
        ('leadership', false, false),
        ('other', false, false)
    `);

    await queryRunner.query(`
      CREATE TABLE "achievement_event_scopes" (
        "id" SERIAL PRIMARY KEY,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "name" character varying(60) NOT NULL,
        "description" character varying(255),
        "is_outside_school" boolean NOT NULL DEFAULT false
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_achievement_event_scopes_name" ON "achievement_event_scopes" ("name") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      INSERT INTO "achievement_event_scopes" ("name", "is_outside_school") VALUES
        ('sports_day', false),
        ('in_school', false),
        ('inter_school', true),
        ('out_of_school', true)
    `);

    await queryRunner.query(`
      CREATE TABLE "achievement_levels" (
        "id" SERIAL PRIMARY KEY,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "name" character varying(60) NOT NULL,
        "points_value" smallint NOT NULL,
        "sort_order" smallint NOT NULL
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_achievement_levels_name" ON "achievement_levels" ("name") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      INSERT INTO "achievement_levels" ("name", "points_value", "sort_order") VALUES
        ('class', 1, 1),
        ('school', 2, 2),
        ('zone', 3, 3),
        ('district', 5, 4),
        ('state', 8, 5),
        ('national', 12, 6),
        ('international', 15, 7)
    `);

    await queryRunner.query(`
      CREATE TABLE "achievement_results" (
        "id" SERIAL PRIMARY KEY,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "name" character varying(60) NOT NULL,
        "points_value" smallint NOT NULL,
        "is_podium" boolean NOT NULL DEFAULT false,
        "is_win" boolean NOT NULL DEFAULT false
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_achievement_results_name" ON "achievement_results" ("name") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      INSERT INTO "achievement_results" ("name", "points_value", "is_podium", "is_win") VALUES
        ('winner', 4, true, true),
        ('runner_up', 3, true, false),
        ('third_place', 2, true, false),
        ('participated', 1, false, false)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "achievement_results"`);
    await queryRunner.query(`DROP TABLE "achievement_levels"`);
    await queryRunner.query(`DROP TABLE "achievement_event_scopes"`);
    await queryRunner.query(`DROP TABLE "achievement_categories"`);
    await queryRunner.query(`ALTER TABLE "student_achievements" ALTER COLUMN "result" TYPE character varying(15)`);
    await queryRunner.query(`ALTER TABLE "student_achievements" ALTER COLUMN "level" TYPE character varying(15)`);
    await queryRunner.query(`ALTER TABLE "student_achievements" ALTER COLUMN "event_scope" TYPE character varying(15)`);
    await queryRunner.query(`ALTER TABLE "student_achievements" ALTER COLUMN "category" TYPE character varying(15)`);
  }
}
