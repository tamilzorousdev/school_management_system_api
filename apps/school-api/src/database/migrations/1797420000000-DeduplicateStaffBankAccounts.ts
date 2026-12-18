import { MigrationInterface, QueryRunner } from 'typeorm';

export class DeduplicateStaffBankAccounts1797420000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      WITH ranked AS (
        SELECT
          id,
          ROW_NUMBER() OVER (
            PARTITION BY
              school_id,
              staff_id,
              UPPER(ifsc),
              account_no_last4,
              COALESCE(pan_last4, ''),
              LOWER(TRIM(bank_name)),
              LOWER(TRIM(account_holder))
            ORDER BY is_primary DESC, id ASC
          ) AS row_num
        FROM staff_bank_accounts
      )
      DELETE FROM staff_bank_accounts
      WHERE id IN (SELECT id FROM ranked WHERE row_num > 1)
    `);
  }

  public async down(): Promise<void> {}
}
