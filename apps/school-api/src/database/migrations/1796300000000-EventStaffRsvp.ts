import { MigrationInterface, QueryRunner } from 'typeorm';

export class EventStaffRsvp1796300000000 implements MigrationInterface {
  name = 'EventStaffRsvp1796300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "school_events" ADD "invite_staff" boolean NOT NULL DEFAULT false`);
    await queryRunner.query(
      `CREATE TABLE "event_staff_rsvps" ("id" SERIAL NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "created_by" integer, "school_id" integer NOT NULL, "event_id" integer NOT NULL, "user_id" integer NOT NULL, "response" character varying(15) NOT NULL, "responded_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_23d3a471c7c3b32592046fc86b3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_e4899c445fff8e5cb6edf3f17a" ON "event_staff_rsvps" ("school_id") `);
    await queryRunner.query(
      `CREATE INDEX "IDX_event_staff_rsvps_school_event" ON "event_staff_rsvps" ("school_id", "event_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_event_staff_rsvps_user" ON "event_staff_rsvps" ("event_id", "user_id") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "event_staff_rsvps"`);
    await queryRunner.query(`ALTER TABLE "school_events" DROP COLUMN "invite_staff"`);
  }
}
