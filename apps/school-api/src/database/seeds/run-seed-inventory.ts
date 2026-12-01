import { IsNull } from 'typeorm';
import { ROLES } from '../../modules/access/access.catalog';
import { School } from '../../modules/schools/entities/school.entity';
import { DEMO_SCHOOL, DEMO_SCHOOL_USERS } from './demo.data';
import { seedDemoCrewAssets, seedDemoInventory } from './demo-inventory';
import { runSeed, seedCatalog, upsertUser, type SeedUser } from './seed-helpers';

if (process.env.NODE_ENV === 'production') {
  console.error('Demo data is for local and test databases only. It is refused when NODE_ENV=production.');
  process.exit(1);
}

const INVENTORY_STAFF: SeedUser[] = [
  { name: 'Divya Baskaran', mobile: '9000000405', roles: [ROLES.TEACHER] },
  { name: 'Senthil Kumar', mobile: '9000000404', roles: [ROLES.TEACHER] },
  { name: 'Joseph Selvam', mobile: '9000000402', roles: [ROLES.TEACHER] },
  { name: 'Prakash Natarajan', mobile: '9000000611', roles: [ROLES.TEACHER] },
];

runSeed('Demo Inventory Seed', async (manager) => {
  const school = await manager.findOneBy(School, { code: DEMO_SCHOOL.code, deleted_at: IsNull() });
  if (!school) {
    console.error('Demo school not found');
    return;
  }
  const roles = await seedCatalog(manager);
  for (const seed of [...DEMO_SCHOOL_USERS, ...INVENTORY_STAFF]) {
    await upsertUser(manager, roles, school.id, seed);
  }
  await seedDemoInventory(manager, school);
  await seedDemoCrewAssets(manager, school);
});
