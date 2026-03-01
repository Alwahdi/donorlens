#!/usr/bin/env tsx
/**
 * DonorLens Code Generator CLI
 *
 * Unified CLI for all code generation tools
 *
 * Usage:
 *   pnpm gen feature contacts         # Generate full feature
 *   pnpm gen api contacts              # Generate API client
 *   pnpm gen migration create-contacts # Generate migration
 *   pnpm gen tests contacts --all      # Generate tests
 *   pnpm gen permissions contacts      # Generate permissions
 *   pnpm gen --help                    # Show help
 */

import { spawn } from 'child_process';
import path from 'path';
import { parseArgs, printError, printHeader, printInfo } from './lib/generator-utils';

const GENERATORS = {
  feature: 'generate-frontend-feature.ts',
  'backend-feature': 'generate-backend-feature.ts',
  api: 'generate-api-client.ts',
  migration: 'generate-migration.ts',
  tests: 'generate-tests.ts',
  permissions: 'generate-permissions.ts',
  seeder: 'generate-seeder.ts',
  precommit: 'generate-precommit.ts',
  env: 'generate-env.ts',
  vscode: 'generate-vscode.ts',
  docs: 'generate-docs.ts',
} as const;

type GeneratorType = keyof typeof GENERATORS;

interface CLICommand {
  generator: GeneratorType;
  args: string[];
}

// =============================================================================
// Help Text
// =============================================================================

function printHelp() {
  printHeader('DonorLens Code Generator');

  console.log('Generate enterprise-grade code with a single command.\n');

  console.log('USAGE:');
  console.log('  pnpm gen <generator> <name> [options]\n');

  console.log('GENERATORS:');
  console.log('  feature <name>              Generate complete frontend feature');
  console.log('    Options: --app [web|admin|donor]\n');

  console.log('  backend-feature <name>      Generate backend API module');
  console.log('    Generates: routes, service, repository, validation, migration\n');

  console.log('  api <name>                  Generate type-safe API client');
  console.log('    Options: --all (generate for all modules)\n');

  console.log('  migration <name>            Generate database migration');
  console.log('    Options: --fields, --refs, --no-org, --no-audit\n');

  console.log('  tests <name>                Generate test suites');
  console.log('    Options: --unit, --integration, --e2e, --fixtures, --all\n');

  console.log('  permissions <name>          Generate permission system');
  console.log('    Options: --actions create,read,update,delete,manage\n');

  console.log('  seeder <name>               Generate database seeders');
  console.log('    Usage: pnpm seed:dev, pnpm seed:demo, pnpm seed:test\n');

  console.log('  precommit                   Setup pre-commit hooks (Husky)');
  console.log('    Includes: linting, type-check, tests, commit validation\n');

  console.log('  env                         Generate type-safe environment variables');
  console.log('    Includes: Zod schemas, .env.example files\n');

  console.log('  vscode                      Generate VSCode workspace configuration');
  console.log('    Includes: settings, extensions, debug configs, snippets\n');

  console.log('  docs <name>                 Generate documentation');
  console.log('    Options: --api, --components, --guide\n');

  console.log('EXAMPLES:');
  console.log('  # Generate complete feature');
  console.log('  pnpm gen feature contacts --app web\n');

  console.log('  # Generate API client for all modules');
  console.log('  pnpm gen api --all\n');

  console.log('  # Generate migration with fields');
  console.log('  pnpm gen migration create-contacts \\');
  console.log('    --fields "name:string!required,email:email!unique"\n');

  console.log('  # Generate all tests');
  console.log('  pnpm gen tests contacts --all\n');

  console.log('  # Generate permissions');
  console.log('  pnpm gen permissions contacts\n');

  console.log('WORKFLOWS:');
  console.log('  # Full feature workflow');
  console.log('  pnpm gen migration create-contacts --fields "name:string,email:email"');
  console.log('  pnpm gen api contacts');
  console.log('  pnpm gen permissions contacts');
  console.log('  pnpm gen feature contacts --app web');
  console.log('  pnpm gen tests contacts --all\n');

  console.log('OPTIONS:');
  console.log('  --help, -h     Show this help message');
  console.log('  --version, -v  Show version');
  console.log('  --dry-run      Preview changes without writing files\n');

  console.log('For more information, see: docs/code-generation.md\n');
}

function printVersion() {
  console.log('DonorLens Code Generator v1.0.0\n');
}

// =============================================================================
// Command Execution
// =============================================================================

async function runGenerator(command: CLICommand): Promise<void> {
  const { generator, args } = command;

  const scriptPath = path.join(__dirname, 'scripts', GENERATORS[generator]);

  console.log(`\n🚀 Running ${generator} generator...\n`);

  return new Promise((resolve, reject) => {
    const child = spawn('tsx', [scriptPath, ...args], {
      stdio: 'inherit',
      cwd: process.cwd(),
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Generator exited with code ${code}`));
      }
    });

    child.on('error', (error) => {
      reject(error);
    });
  });
}

// =============================================================================
// Feature Workflow
// =============================================================================

async function runFeatureWorkflow(featureName: string, options: string[]): Promise<void> {
  printHeader('Full Feature Generation Workflow');

  console.log(`Creating complete feature: ${featureName}\n`);

  printInfo('This will generate:');
  console.log('  1. Database migration');
  console.log('  2. API client and hooks');
  console.log('  3. Permission system');
  console.log('  4. Frontend pages and components');
  console.log('  5. Test suites\n');

  const confirm = process.argv.includes('--yes') || process.argv.includes('-y');

  if (!confirm) {
    console.log('Run with --yes to auto-confirm\n');
    return;
  }

  try {
    // 1. Generate migration
    console.log('\n📦 Step 1/5: Generating migration...');
    await runGenerator({
      generator: 'migration',
      args: [
        `create-${featureName}`,
        '--fields',
        'name:string!required,description:text',
        ...options,
      ],
    });

    // 2. Generate API client
    console.log('\n📦 Step 2/5: Generating API client...');
    await runGenerator({
      generator: 'api',
      args: [featureName, ...options],
    });

    // 3. Generate permissions
    console.log('\n📦 Step 3/5: Generating permissions...');
    await runGenerator({
      generator: 'permissions',
      args: [featureName, ...options],
    });

    // 4. Generate frontend
    console.log('\n📦 Step 4/5: Generating frontend...');
    await runGenerator({
      generator: 'feature',
      args: [featureName, ...options],
    });

    // 5. Generate tests
    console.log('\n📦 Step 5/5: Generating tests...');
    await runGenerator({
      generator: 'tests',
      args: [featureName, '--all', ...options],
    });

    printHeader('✅ Feature Generation Complete!');

    console.log('NEXT STEPS:\n');
    console.log('1. Review generated files');
    console.log('2. Run migrations: pnpm db:migrate');
    console.log('3. Seed permissions: pnpm db:seed');
    console.log('4. Start dev server: pnpm dev');
    console.log('5. Run tests: pnpm test\n');
  } catch (error: any) {
    printError(`Workflow failed: ${error.message}`);
    process.exit(1);
  }
}

// =============================================================================
// Main CLI
// =============================================================================

async function main() {
  const { args, flags } = parseArgs(process.argv.slice(2));

  // Show help
  if (flags.help || flags.h || args.length === 0) {
    printHelp();
    return;
  }

  // Show version
  if (flags.version || flags.v) {
    printVersion();
    return;
  }

  const generatorName = args[0] as GeneratorType;
  const restArgs = args.slice(1);
  const flagArgs = Object.entries(flags).flatMap(([key, value]) => {
    if (typeof value === 'boolean' && value) {
      return [`--${key}`];
    } else if (typeof value === 'string') {
      return [`--${key}`, value];
    }
    return [];
  });

  // Special workflow: full feature generation
  if (generatorName === 'feature' && flags.full) {
    await runFeatureWorkflow(restArgs[0], flagArgs);
    return;
  }

  // Check if generator exists
  if (!GENERATORS[generatorName]) {
    printError(`Unknown generator: ${generatorName}`);
    console.log('\nAvailable generators:');
    Object.keys(GENERATORS).forEach((gen) => {
      console.log(`  - ${gen}`);
    });
    console.log('\nRun "pnpm gen --help" for more information.\n');
    process.exit(1);
  }

  // Run generator
  try {
    await runGenerator({
      generator: generatorName,
      args: [...restArgs, ...flagArgs],
    });
  } catch (error: any) {
    printError(error.message);
    process.exit(1);
  }
}

main().catch((error) => {
  printError(error.message);
  process.exit(1);
});
