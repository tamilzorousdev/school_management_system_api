import { MigrationInterface, QueryRunner } from 'typeorm';

export class TransportChangeRequests1796100000000 implements MigrationInterface {
  name = 'TransportChangeRequests1796100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "transport_change_requests" (
        "id" SERIAL NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "created_by" integer,
        "school_id" integer NOT NULL,
        "student_id" integer NOT NULL,
        "request_type" character varying(10) NOT NULL,
        "route_id" integer,
        "stop_id" integer,
        "drop_stop_id" integer,
        "mode" character varying(10),
        "from_route_id" integer,
        "from_stop_id" integer,
        "reason" character varying(255) NOT NULL,
        "status" character varying(10) NOT NULL DEFAULT 'pending',
        "decided_by" integer,
        "decided_at" TIMESTAMP WITH TIME ZONE,
        "decision_note" character varying(255),
        CONSTRAINT "PK_transport_change_requests" PRIMARY KEY ("id")
      )`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_606e904e495e95c88d769b3617" ON "transport_change_requests" ("school_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_transport_change_requests_school_status" ON "transport_change_requests" ("school_id", "status")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_transport_change_requests_open" ON "transport_change_requests" ("student_id") WHERE status = 'pending'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."UQ_transport_change_requests_open"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_transport_change_requests_school_status"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_606e904e495e95c88d769b3617"`);
    await queryRunner.query(`DROP TABLE "transport_change_requests"`);
  }
}
