import { IsNull } from 'typeorm';
import { School } from '../../modules/schools/entities/school.entity';
import { DEMO_SCHOOL } from './demo.data';
import { seedDemoDriverRatings } from './demo-driver-ratings';
import { runSeed } from './seed-helpers';

if (process.env.NODE_ENV === 'production') {
  console.error('Demo data is for local and test databases only. It is refused when NODE_ENV=production.');
  process.exit(1);
}

runSeed('Demo Driver Ratings Seed', async (manager) => {
  const school = await manager.findOneBy(School, { code: DEMO_SCHOOL.code, deleted_at: IsNull() });
  if (!school) {
    console.error('Demo school not found');
    return;
  }
  const ratingCount: { c: number }[] = await manager.query(
    `SELECT count(*)::int AS c FROM driver_ratings WHERE school_id = $1`,
    [school.id],
  );
  if ((ratingCount[0]?.c ?? 0) <= 1) {
    await manager.query(`DELETE FROM driver_ratings WHERE school_id = $1`, [school.id]);
  }
  await seedDemoDriverRatings(manager, school);
});
