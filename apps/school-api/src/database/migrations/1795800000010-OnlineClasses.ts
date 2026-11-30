import { MigrationInterface, QueryRunner } from 'typeorm';

export class OnlineClasses1795800000010 implements MigrationInterface {
  name = 'OnlineClasses1795800000010';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "online_class_sessions" ("id" SERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "created_by" integer, "school_id" integer NOT NULL, "title" character varying(150) NOT NULL, "scope" character varying(10) NOT NULL, "section_id" integer, "scheduled_at" TIMESTAMP WITH TIME ZONE NOT NULL, "meet_link" text, "link_status" character varying(10) NOT NULL DEFAULT 'pending', "status" character varying(10) NOT NULL DEFAULT 'scheduled', "cancel_reason" text, "reminder_day_sent_at" TIMESTAMP WITH TIME ZONE, "reminder_soon_sent_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_online_class_sessions_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_online_class_sessions_school_id" ON "online_class_sessions" ("school_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_online_class_sessions_scheduled_at" ON "online_class_sessions" ("scheduled_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_online_class_sessions_school_status" ON "online_class_sessions" ("school_id", "status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "online_class_recipients" ("id" SERIAL NOT NULL, "school_id" integer NOT NULL, "entry_id" integer NOT NULL, "student_id" integer NOT NULL, CONSTRAINT "PK_online_class_recipients_id" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_online_class_recipients_school_id" ON "online_class_recipients" ("school_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_online_class_recipients_entry_id" ON "online_class_recipients" ("entry_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_online_class_recipients_student_id" ON "online_class_recipients" ("student_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_online_class_recipients_entry_student" ON "online_class_recipients" ("entry_id", "student_id") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "online_class_recipients"`);
    await queryRunner.query(`DROP TABLE "online_class_sessions"`);
  }
}
