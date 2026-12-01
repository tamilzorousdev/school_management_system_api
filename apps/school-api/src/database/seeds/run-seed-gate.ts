import { IsNull } from 'typeorm';
import { School } from '../../modules/schools/entities/school.entity';
import { DEMO_SCHOOL } from './demo.data';
import { seedDemoGate } from './demo-gate';
import { runSeed } from './seed-helpers';

if (process.env.NODE_ENV === 'production') {
  console.error('Demo data is for local and test databases only. It is refused when NODE_ENV=production.');
  process.exit(1);
}

runSeed('Demo Gate & Visitors Seed', async (manager) => {
  const school = await manager.findOneBy(School, { code: DEMO_SCHOOL.code, deleted_at: IsNull() });
  if (!school) {
    console.error('Demo school not found');
    return;
  }
  const passCount: { c: number }[] = await manager.query(
    `SELECT count(*)::int AS c FROM gate_passes WHERE school_id = $1`,
    [school.id],
  );
  if ((passCount[0]?.c ?? 0) <= 1) {
    await manager.query(`DELETE FROM gate_events WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM gate_visits WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM gate_passes WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM gate_blocklist WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM authorised_pickups WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM gate_settings WHERE school_id = $1`, [school.id]);
  }
  await seedDemoGate(manager, school);
});
