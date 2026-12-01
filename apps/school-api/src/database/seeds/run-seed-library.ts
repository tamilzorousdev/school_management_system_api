import { IsNull } from 'typeorm';
import { School } from '../../modules/schools/entities/school.entity';
import { DEMO_SCHOOL } from './demo.data';
import { seedDemoLibrary } from './demo-library';
import { runSeed } from './seed-helpers';

if (process.env.NODE_ENV === 'production') {
  console.error('Demo data is for local and test databases only. It is refused when NODE_ENV=production.');
  process.exit(1);
}

runSeed('Demo Library Seed', async (manager) => {
  const school = await manager.findOneBy(School, { code: DEMO_SCHOOL.code, deleted_at: IsNull() });
  if (!school) {
    console.error('Demo school not found');
    return;
  }
  const bookCount: { c: number }[] = await manager.query(
    `SELECT count(*)::int AS c FROM books WHERE school_id = $1`,
    [school.id],
  );
  const auditCount: { c: number }[] = await manager.query(
    `SELECT count(*)::int AS c FROM library_stock_audits WHERE school_id = $1`,
    [school.id],
  );
  if ((bookCount[0]?.c ?? 0) <= 1 || (auditCount[0]?.c ?? 0) === 0) {
    await manager.query(`DELETE FROM library_fine_payments WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM library_fines WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM library_reminders WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM library_follow_ups WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM library_copy_events WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM library_issues WHERE school_id = $1`, [school.id]);
    await manager.query(
      `DELETE FROM library_stock_audit_items WHERE audit_id IN (SELECT id FROM library_stock_audits WHERE school_id = $1)`,
      [school.id],
    );
    await manager.query(`DELETE FROM library_stock_audits WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM library_visits WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM library_members WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM book_copies WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM books WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM book_categories WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM library_settings WHERE school_id = $1`, [school.id]);
  }
  await seedDemoLibrary(manager, school);
});
