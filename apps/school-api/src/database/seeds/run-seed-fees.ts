import { IsNull } from 'typeorm';
import { School } from '../../modules/schools/entities/school.entity';
import { DEMO_SCHOOL } from './demo.data';
import { seedDemoFees } from './demo-fees';
import { runSeed } from './seed-helpers';

if (process.env.NODE_ENV === 'production') {
  console.error('Demo fee data is for local and test databases only. It is refused when NODE_ENV=production.');
  process.exit(1);
}

const code = (process.argv[2] ?? DEMO_SCHOOL.code).toUpperCase();

runSeed(`Demo fee seed (${code})`, async (manager) => {
  const school = await manager.findOneBy(School, { code, deleted_at: IsNull() });
  if (!school) throw new Error(`School ${code} not found`);
  const [year] = await manager.query(
    `SELECT id FROM academic_years WHERE school_id = $1 AND is_current = true AND deleted_at IS NULL`,
    [school.id],
  );
  if (!year) throw new Error(`${code} has no current academic year. Set it in school setup first.`);
  await seedDemoFees(manager, school);
});
