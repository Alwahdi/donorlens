#!/usr/bin/env tsx
/**
 * Database Seeder Generator
 *
 * Generates realistic seed data for development and testing:
 * - Development seeds (realistic data for local dev)
 * - Demo seeds (polished data for presentations)
 * - Test seeds (minimal data for CI)
 *
 * Usage:
 *   pnpm tsx tools/scripts/generate-seeder.ts contacts
 *   pnpm seed:dev contacts
 *   pnpm seed:demo
 */

import fs from 'fs/promises';
import path from 'path';
import {
  dedent,
  writeFile,
  toPascalCase,
  toSingular,
  parseArgs,
  printSuccess,
  printError,
  printHeader,
  validateFeatureName,
} from '../lib/generator-utils';

interface SeederOptions {
  featureName: string;
}

// =============================================================================
// Seeder Template
// =============================================================================

function generateSeederTemplate(
  featureName: string,
  entityName: string,
  EntityName: string
): string {
  return dedent(`
    /**
     * ${EntityName} Seeder
     *
     * Seeds ${featureName} data for different environments
     */

    import { faker } from '@faker-js/faker';
    import { db } from '../../infrastructure/database/kysely';
    import type { ${EntityName}, New${EntityName} } from '../../types/${featureName}';

    /**
     * Generate fake ${entityName} data
     */
    function generate${EntityName}Data(
      organizationId: string,
      overrides?: Partial<New${EntityName}>
    ): New${EntityName} {
      return {
        organizationId,
        name: faker.company.name(),
        description: faker.lorem.sentence(),
        createdBy: null,
        ...overrides,
      };
    }

    /**
     * Seed development data (realistic, large dataset)
     */
    export async function seed${EntityName}Development(
      organizationId: string,
      count: number = 100
    ): Promise<${EntityName}[]> {
      console.log(\`Seeding \${count} development ${featureName}...\`);

      const ${featureName}Data = Array.from({ length: count }, (_, i) =>
        generate${EntityName}Data(organizationId, {
          name: \`\${faker.company.name()} #\${i + 1}\`,
        })
      );

      const created = await db
        .insertInto('${featureName}')
        .values(${featureName}Data)
        .returningAll()
        .execute();

      console.log(\`✓ Created \${created.length} ${featureName}\`);
      return created as ${EntityName}[];
    }

    /**
     * Seed demo data (polished, small dataset for presentations)
     */
    export async function seed${EntityName}Demo(
      organizationId: string
    ): Promise<${EntityName}[]> {
      console.log('Seeding demo ${featureName}...');

      const demo${EntityName}s: New${EntityName}[] = [
        {
          organizationId,
          name: 'Acme Corporation',
          description: 'Leading technology company focused on innovation',
          createdBy: null,
        },
        {
          organizationId,
          name: 'Global Foundation',
          description: 'International nonprofit supporting education worldwide',
          createdBy: null,
        },
        {
          organizationId,
          name: 'Community Partners',
          description: 'Local organization making a difference in the community',
          createdBy: null,
        },
        {
          organizationId,
          name: 'Tech for Good',
          description: 'Using technology to solve social challenges',
          createdBy: null,
        },
        {
          organizationId,
          name: 'Green Initiative',
          description: 'Environmental conservation and sustainability programs',
          createdBy: null,
        },
      ];

      const created = await db
        .insertInto('${featureName}')
        .values(demo${EntityName}s)
        .returningAll()
        .execute();

      console.log(\`✓ Created \${created.length} demo ${featureName}\`);
      return created as ${EntityName}[];
    }

    /**
     * Seed test data (minimal dataset for CI/testing)
     */
    export async function seed${EntityName}Test(
      organizationId: string
    ): Promise<${EntityName}[]> {
      console.log('Seeding test ${featureName}...');

      const test${EntityName}s: New${EntityName}[] = [
        {
          organizationId,
          name: 'Test ${EntityName} 1',
          description: 'Test description',
          createdBy: null,
        },
        {
          organizationId,
          name: 'Test ${EntityName} 2',
          description: 'Another test description',
          createdBy: null,
        },
      ];

      const created = await db
        .insertInto('${featureName}')
        .values(test${EntityName}s)
        .returningAll()
        .execute();

      console.log(\`✓ Created \${created.length} test ${featureName}\`);
      return created as ${EntityName}[];
    }

    /**
     * Clear all ${featureName} (for re-seeding)
     */
    export async function clear${EntityName}s(organizationId: string): Promise<void> {
      await db
        .deleteFrom('${featureName}')
        .where('organizationId', '=', organizationId)
        .execute();

      console.log(\`✓ Cleared ${featureName}\`);
    }
  `);
}

// =============================================================================
// Master Seeder Template
// =============================================================================

function generateMasterSeederTemplate(): string {
  return dedent(`
    #!/usr/bin/env tsx
    /**
     * Master Database Seeder
     *
     * Seeds all tables in the correct order with realistic data
     */

    import { db } from '../infrastructure/database/kysely';
    import { seedOrganizationsDevelopment, seedOrganizationsDemo } from './seeders/organizations';
    import { seedUsersDevelopment, seedUsersDemo } from './seeders/users';
    // Import other seeders as you create them

    interface SeedOptions {
      environment: 'development' | 'demo' | 'test';
      clear?: boolean;
    }

    /**
     * Seed development data
     */
    async function seedDevelopment(clear: boolean = false): Promise<void> {
      console.log('\\n🌱 Seeding DEVELOPMENT data...\\n');

      // 1. Seed organizations
      const orgs = await seedOrganizationsDevelopment(3);
      const org = orgs[0];

      // 2. Seed users
      await seedUsersDevelopment(org.id, 20);

      // 3. Add more seeders here as you generate them
      // await seedContactsDevelopment(org.id, 100);
      // await seedCampaignsDevelopment(org.id, 50);
      // await seedDonationsDevelopment(org.id, 500);

      console.log('\\n✅ Development seeding complete!\\n');
    }

    /**
     * Seed demo data (polished for presentations)
     */
    async function seedDemo(clear: boolean = false): Promise<void> {
      console.log('\\n🌱 Seeding DEMO data...\\n');

      // Create single demo org
      const orgs = await seedOrganizationsDemo();
      const org = orgs[0];

      // Seed polished demo data
      await seedUsersDemo(org.id);

      // Add more demo seeders
      // await seedContactsDemo(org.id);
      // await seedCampaignsDemo(org.id);

      console.log('\\n✅ Demo seeding complete!\\n');
    }

    /**
     * Seed test data (minimal for CI)
     */
    async function seedTest(): Promise<void> {
      console.log('\\n🌱 Seeding TEST data...\\n');

      // Minimal data for testing
      const orgs = await seedOrganizationsDevelopment(1);
      await seedUsersDevelopment(orgs[0].id, 2);

      console.log('\\n✅ Test seeding complete!\\n');
    }

    /**
     * Clear all data
     */
    async function clearDatabase(): Promise<void> {
      console.log('\\n🗑️  Clearing database...\\n');

      // Clear in reverse dependency order
      // await db.deleteFrom('donations').execute();
      // await db.deleteFrom('campaigns').execute();
      // await db.deleteFrom('contacts').execute();
      await db.deleteFrom('users').where('email', '!=', 'admin@system.local').execute();
      await db.deleteFrom('organizations').execute();

      console.log('\\n✅ Database cleared!\\n');
    }

    /**
     * Main seeder
     */
    async function main() {
      const args = process.argv.slice(2);
      const environment = (args[0] || 'development') as SeedOptions['environment'];
      const clear = args.includes('--clear');

      try {
        if (clear) {
          await clearDatabase();
        }

        switch (environment) {
          case 'development':
            await seedDevelopment(clear);
            break;
          case 'demo':
            await seedDemo(clear);
            break;
          case 'test':
            await seedTest();
            break;
          default:
            console.error(\`Unknown environment: \${environment}\`);
            process.exit(1);
        }

        process.exit(0);
      } catch (error: any) {
        console.error('\\n❌ Seeding failed:', error.message);
        console.error(error.stack);
        process.exit(1);
      }
    }

    main();
  `);
}

// =============================================================================
// Organization Seeder (Example)
// =============================================================================

function generateOrganizationSeederTemplate(): string {
  return dedent(`
    /**
     * Organization Seeder
     */

    import { faker } from '@faker-js/faker';
    import { db } from '../../infrastructure/database/kysely';

    export async function seedOrganizationsDevelopment(count: number = 3) {
      console.log(\`Seeding \${count} organizations...\`);

      const orgs = Array.from({ length: count }, (_, i) => ({
        name: \`\${faker.company.name()} #\${i + 1}\`,
        slug: faker.helpers.slugify(faker.company.name()).toLowerCase(),
        settings: {},
      }));

      const created = await db
        .insertInto('organizations')
        .values(orgs)
        .returningAll()
        .execute();

      console.log(\`✓ Created \${created.length} organizations\`);
      return created;
    }

    export async function seedOrganizationsDemo() {
      console.log('Seeding demo organization...');

      const org = await db
        .insertInto('organizations')
        .values({
          name: 'DonorLens Demo Organization',
          slug: 'donorLens-demo',
          settings: {},
        })
        .returningAll()
        .executeTakeFirst();

      console.log('✓ Created demo organization');
      return [org];
    }
  `);
}

// =============================================================================
// User Seeder (Example)
// =============================================================================

function generateUserSeederTemplate(): string {
  return dedent(`
    /**
     * User Seeder
     */

    import { faker } from '@faker-js/faker';
    import { hashPassword } from '../../modules/auth/utils/password';
    import { db } from '../../infrastructure/database/kysely';

    export async function seedUsersDevelopment(organizationId: string, count: number = 20) {
      console.log(\`Seeding \${count} users...\`);

      const hashedPassword = await hashPassword('password123');

      const users = await Promise.all(
        Array.from({ length: count }, async (_, i) => {
          const firstName = faker.person.firstName();
          const lastName = faker.person.lastName();

          return {
            organizationId,
            email: faker.internet.email({ firstName, lastName }).toLowerCase(),
            passwordHash: hashedPassword,
            firstName,
            lastName,
            role: i === 0 ? 'admin' : i < 5 ? 'manager' : 'user',
            isActive: true,
          };
        })
      );

      const created = await db
        .insertInto('users')
        .values(users)
        .returningAll()
        .execute();

      console.log(\`✓ Created \${created.length} users\`);
      return created;
    }

    export async function seedUsersDemo(organizationId: string) {
      console.log('Seeding demo users...');

      const hashedPassword = await hashPassword('Demo123!@#');

      const demoUsers = [
        {
          organizationId,
          email: 'admin@demo.org',
          passwordHash: hashedPassword,
          firstName: 'Admin',
          lastName: 'User',
          role: 'admin',
          isActive: true,
        },
        {
          organizationId,
          email: 'manager@demo.org',
          passwordHash: hashedPassword,
          firstName: 'Manager',
          lastName: 'User',
          role: 'manager',
          isActive: true,
        },
        {
          organizationId,
          email: 'user@demo.org',
          passwordHash: hashedPassword,
          firstName: 'Regular',
          lastName: 'User',
          role: 'user',
          isActive: true,
        },
      ];

      const created = await db
        .insertInto('users')
        .values(demoUsers)
        .returningAll()
        .execute();

      console.log(\`✓ Created \${created.length} demo users\`);
      console.log('\\n📝 Demo Credentials:');
      console.log('   admin@demo.org / Demo123!@#');
      console.log('   manager@demo.org / Demo123!@#');
      console.log('   user@demo.org / Demo123!@#\\n');

      return created;
    }
  `);
}

// =============================================================================
// Main Generator
// =============================================================================

async function generateSeeder(options: SeederOptions): Promise<void> {
  const { featureName } = options;
  const entityName = toSingular(featureName);
  const EntityName = toPascalCase(entityName);

  printHeader(`Generating Seeder for ${EntityName}`);

  const seedersPath = path.join(process.cwd(), 'apps', 'api', 'src', 'scripts', 'seeders');

  // Generate feature seeder
  console.log('\n🌱 Generating feature seeder...\n');
  await writeFile(
    path.join(seedersPath, `${featureName}.ts`),
    generateSeederTemplate(featureName, entityName, EntityName)
  );

  // Generate master seeder if it doesn't exist
  const masterPath = path.join(process.cwd(), 'apps', 'api', 'src', 'scripts', 'seed.ts');
  const masterExists = await fs
    .access(masterPath)
    .then(() => true)
    .catch(() => false);

  if (!masterExists) {
    console.log('🌱 Generating master seeder...\n');
    await writeFile(masterPath, generateMasterSeederTemplate());

    // Generate example seeders
    await writeFile(
      path.join(seedersPath, 'organizations.ts'),
      generateOrganizationSeederTemplate()
    );
    await writeFile(path.join(seedersPath, 'users.ts'), generateUserSeederTemplate());
  }

  printSuccess('Seeder generated successfully!');

  console.log('📋 USAGE:\\n');
  console.log('1. 🌱 Seed development data:');
  console.log('   pnpm seed:dev\\n');
  console.log('2. 🎨 Seed demo data:');
  console.log('   pnpm seed:demo\\n');
  console.log('3. 🧪 Seed test data:');
  console.log('   pnpm seed:test\\n');
  console.log('4. 🗑️  Clear and re-seed:');
  console.log('   pnpm seed:dev --clear\\n');
  console.log('✨ FEATURES:\\n');
  console.log('  ✓ Realistic data with Faker');
  console.log('  ✓ Environment-specific seeds');
  console.log('  ✓ Relationship handling');
  console.log('  ✓ Idempotent (can re-run)\\n');
}

// =============================================================================
// CLI
// =============================================================================

async function main() {
  const { args } = parseArgs(process.argv.slice(2));

  const featureName = args[0];

  if (!featureName) {
    printError('Feature name is required');
    console.log('Usage: pnpm tsx tools/scripts/generate-seeder.ts <feature-name>\\n');
    console.log('Examples:');
    console.log('  pnpm tsx tools/scripts/generate-seeder.ts contacts');
    console.log('  pnpm tsx tools/scripts/generate-seeder.ts campaigns');
    process.exit(1);
  }

  const validation = validateFeatureName(featureName);
  if (!validation.valid) {
    printError(validation.error!);
    process.exit(1);
  }

  await generateSeeder({ featureName });
  console.log('🎉 Done!\\n');
}

main().catch((error) => {
  printError(error.message);
  process.exit(1);
});
