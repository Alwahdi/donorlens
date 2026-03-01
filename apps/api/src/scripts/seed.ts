import { seedDevelopment } from '../infrastructure/database/seeds/dev.js';
import { closeDatabase } from '../infrastructure/database/client.js';
import { env } from '../infrastructure/env.js';

async function seed() {
  try {
    if (env.NODE_ENV === 'production') {
      console.log('⚠️  Skipping seed in production');
      return;
    }

    await seedDevelopment();
    console.log('🎉 Seeding completed!');
  } catch (error) {
    console.error('❌ Seed error:', error);
    process.exit(1);
  } finally {
    await closeDatabase();
  }
}

seed();
