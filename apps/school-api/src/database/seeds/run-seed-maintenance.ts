import { IsNull } from 'typeorm';
import { School } from '../../modules/schools/entities/school.entity';
import { DEMO_SCHOOL } from './demo.data';
import { seedDemoMaintenance } from './demo-maintenance';
import { runSeed } from './seed-helpers';

if (process.env.NODE_ENV === 'production') {
  console.error('Demo data is for local and test databases only. It is refused when NODE_ENV=production.');
  process.exit(1);
}

runSeed('Demo Maintenance Seed', async (manager) => {
  const school = await manager.findOneBy(School, { code: DEMO_SCHOOL.code, deleted_at: IsNull() });
  if (!school) {
    console.error('Demo school not found');
    return;
  }
  const vendorCount: { c: number }[] = await manager.query(
    `SELECT count(*)::int AS c FROM fleet_vendors WHERE school_id = $1`,
    [school.id],
  );
  if ((vendorCount[0]?.c ?? 0) <= 1) {
    await manager.query(`DELETE FROM pre_trip_checks WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM vehicle_expenses WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM fuel_logs WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM maintenance_tickets WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM maintenance_schedules WHERE school_id = $1`, [school.id]);
    await manager.query(`DELETE FROM fleet_vendors WHERE school_id = $1`, [school.id]);
  }
  await seedDemoMaintenance(manager, school);
});
