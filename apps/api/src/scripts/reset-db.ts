import { pool, closeDatabase } from '../infrastructure/database/client.js';
import { env } from '../infrastructure/env.js';

async function resetDatabase() {
  if (env.NODE_ENV === 'production') {
    console.error('❌ Cannot reset database in production!');
    process.exit(1);
  }

  console.log('🗑️  Resetting database...');

  try {
    await pool.query(`
      DROP SCHEMA public CASCADE;
      CREATE SCHEMA public;
      GRANT ALL ON SCHEMA public TO postgres;
      GRANT ALL ON SCHEMA public TO public;
    `);

    console.log('✅ Database reset complete!');
    console.log('💡 Run migrations next: pnpm --filter @dl/api-server migrate');
  } catch (error) {
    console.error('❌ Reset error:', error);
    process.exit(1);
  } finally {
    await closeDatabase();
  }
}

resetDatabase();
