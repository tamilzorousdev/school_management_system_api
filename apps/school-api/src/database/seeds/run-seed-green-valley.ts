import { seedGreenValley } from './demo-green-valley';
import { runSeed, seedCatalog } from './seed-helpers';

if (process.env.NODE_ENV === 'production') {
  console.error('Demo data is for local and test databases only. It is refused when NODE_ENV=production.');
  process.exit(1);
}

runSeed('Green Valley seed', async (manager) => {
  const roles = await seedCatalog(manager);
  await seedGreenValley(manager, roles);
});
