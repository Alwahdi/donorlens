import { pool } from '../infrastructure/database/client.js';

async function resetAndMigrate() {
  try {
    console.log('🗑️  Dropping all tables...');

    // Drop migration tracker first!
    await pool.query('DROP TABLE IF EXISTS migrations CASCADE');
    console.log('✅ Migration tracker dropped');

    // Drop tables in reverse order of dependencies
    const dropTables = `
      DROP TABLE IF EXISTS mfa_enforcement_audit CASCADE;
      DROP TABLE IF EXISTS user_sessions CASCADE;
      DROP TABLE IF EXISTS mfa_recovery_codes CASCADE;
      DROP TABLE IF EXISTS mfa_secrets CASCADE;
      DROP TABLE IF EXISTS token_blocklist CASCADE;
      DROP TABLE IF EXISTS user_token_revocations CASCADE;
      DROP TABLE IF EXISTS organization_members CASCADE;
      DROP TABLE IF EXISTS audit_logs CASCADE;
      DROP TABLE IF EXISTS api_keys CASCADE;
      DROP TABLE IF EXISTS webhook_deliveries CASCADE;
      DROP TABLE IF EXISTS webhooks CASCADE;
      DROP TABLE IF EXISTS donations CASCADE;
      DROP TABLE IF EXISTS campaigns CASCADE;
      DROP TABLE IF EXISTS contacts CASCADE;
      DROP TABLE IF EXISTS users CASCADE;
      DROP TABLE IF EXISTS organizations CASCADE;
    `;

    await pool.query(dropTables);
    console.log('✅ All tables dropped');

    // Close pool
    await pool.end();

    console.log('\n📦 Now run: pnpm db:migrate');
  } catch (error) {
    console.error('❌ Reset failed:', error);
    process.exit(1);
  }
}

resetAndMigrate();
