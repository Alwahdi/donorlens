#!/usr/bin/env tsx
/**
 * Pre-commit Hooks Generator
 *
 * Sets up Husky with pre-commit hooks for:
 * - Linting staged files (ESLint)
 * - Type checking (TypeScript)
 * - Running tests for changed files
 * - Conventional commit message validation
 *
 * Usage:
 *   pnpm gen:precommit
 */

import fs from 'fs/promises';
import path from 'path';
import {
  dedent,
  writeFile,
  printSuccess,
  printError,
  printHeader,
  printInfo,
} from '../lib/generator-utils';

// =============================================================================
// Husky Configuration
// =============================================================================

function generateHuskyPreCommit(): string {
  return dedent(`
    #!/usr/bin/env sh
    . "$(dirname -- "$0")/_/husky.sh"

    # Run lint-staged for code quality checks
    pnpm lint-staged

    # Type check changed TypeScript files
    echo "🔍 Type checking..."
    pnpm turbo run type-check --filter=...[HEAD]

    # Run tests for affected packages
    echo "🧪 Running tests..."
    pnpm turbo run test --filter=...[HEAD] -- --passWithNoTests
  `);
}

function generateHuskyCommitMsg(): string {
  return dedent(`
    #!/usr/bin/env sh
    . "$(dirname -- "$0")/_/husky.sh"

    # Validate commit message format
    pnpm commitlint --edit "$1"
  `);
}

function generateHuskyPrePush(): string {
  return dedent(`
    #!/usr/bin/env sh
    . "$(dirname -- "$0")/_/husky.sh"

    # Run all tests before pushing
    echo "🧪 Running all tests..."
    pnpm turbo run test

    # Build all packages to ensure no build errors
    echo "🏗️  Building all packages..."
    pnpm turbo run build
  `);
}

// =============================================================================
// Lint-Staged Configuration
// =============================================================================

function generateLintStagedConfig(): string {
  return dedent(`
    module.exports = {
      // TypeScript/JavaScript files
      '**/*.{ts,tsx,js,jsx}': [
        'eslint --fix',
        'prettier --write',
      ],

      // JSON, YAML, Markdown files
      '**/*.{json,yaml,yml,md}': [
        'prettier --write',
      ],

      // CSS files
      '**/*.{css,scss,sass}': [
        'prettier --write',
      ],

      // Migration files - prevent accidental edits
      '**/migrations/**/*.sql': () => {
        console.warn('⚠️  Warning: You are modifying migration files. Ensure this is intentional.');
        return [];
      },
    };
  `);
}

// =============================================================================
// Commitlint Configuration
// =============================================================================

function generateCommitlintConfig(): string {
  return dedent(`
    module.exports = {
      extends: ['@commitlint/config-conventional'],
      rules: {
        'type-enum': [
          2,
          'always',
          [
            'feat',      // New feature
            'fix',       // Bug fix
            'docs',      // Documentation changes
            'style',     // Code style changes (formatting, etc)
            'refactor',  // Code refactoring
            'perf',      // Performance improvements
            'test',      // Adding or updating tests
            'build',     // Build system changes
            'ci',        // CI configuration changes
            'chore',     // Other changes (dependencies, etc)
            'revert',    // Revert previous commit
            'wip',       // Work in progress (avoid in main branch)
          ],
        ],
        'scope-enum': [
          2,
          'always',
          [
            'api',
            'web',
            'admin',
            'donor',
            'shared',
            'db',
            'auth',
            'ui',
            'docs',
            'deps',
            'config',
            'gen',       // Code generation
            'test',
            'ci',
          ],
        ],
        'subject-case': [0], // Allow any case
        'header-max-length': [2, 'always', 100],
      },
    };
  `);
}

// =============================================================================
// Package.json Scripts
// =============================================================================

function generatePackageJsonScripts(): Record<string, string> {
  return {
    prepare: 'husky install',
    'type-check': 'turbo run type-check',
    'lint-staged': 'lint-staged',
    commit: 'git-cz',
  };
}

// =============================================================================
// Package.json DevDependencies
// =============================================================================

function generateDevDependencies(): Record<string, string> {
  return {
    husky: '^9.0.11',
    'lint-staged': '^15.2.10',
    '@commitlint/cli': '^19.5.0',
    '@commitlint/config-conventional': '^19.5.0',
    commitizen: '^4.3.1',
    'cz-conventional-changelog': '^3.3.0',
  };
}

// =============================================================================
// Commitizen Configuration
// =============================================================================

function generateCommitizenConfig(): Record<string, any> {
  return {
    path: 'cz-conventional-changelog',
    types: {
      feat: {
        description: 'A new feature',
        title: 'Features',
      },
      fix: {
        description: 'A bug fix',
        title: 'Bug Fixes',
      },
      docs: {
        description: 'Documentation changes',
        title: 'Documentation',
      },
      style: {
        description: 'Code style changes (formatting, missing semi colons, etc)',
        title: 'Styles',
      },
      refactor: {
        description: 'A code change that neither fixes a bug nor adds a feature',
        title: 'Code Refactoring',
      },
      perf: {
        description: 'A code change that improves performance',
        title: 'Performance Improvements',
      },
      test: {
        description: 'Adding missing tests or correcting existing tests',
        title: 'Tests',
      },
      build: {
        description: 'Changes that affect the build system or external dependencies',
        title: 'Builds',
      },
      ci: {
        description: 'Changes to CI configuration files and scripts',
        title: 'Continuous Integrations',
      },
      chore: {
        description: "Other changes that don't modify src or test files",
        title: 'Chores',
      },
      revert: {
        description: 'Reverts a previous commit',
        title: 'Reverts',
      },
    },
    scopes: [
      { name: 'api' },
      { name: 'web' },
      { name: 'admin' },
      { name: 'donor' },
      { name: 'shared' },
      { name: 'db' },
      { name: 'auth' },
      { name: 'ui' },
      { name: 'docs' },
      { name: 'deps' },
      { name: 'config' },
      { name: 'gen' },
      { name: 'test' },
      { name: 'ci' },
    ],
  };
}

// =============================================================================
// Installation Instructions
// =============================================================================

function generateInstallInstructions(): string {
  return dedent(`
    # Pre-commit Hooks Installation Instructions

    ## 1. Install dependencies
    pnpm install

    ## 2. Initialize Husky
    pnpm prepare

    ## 3. Test the hooks

    ### Test pre-commit hook
    git add .
    git commit -m "test: verify pre-commit hooks"

    ### Test commit message validation
    git commit --allow-empty -m "invalid message"  # Should fail
    git commit --allow-empty -m "test: valid message"  # Should pass

    ### Use commitizen for guided commits
    pnpm commit  # Interactive commit message builder

    ## 4. Hook Behaviors

    ### Pre-commit Hook
    - Runs ESLint on staged files
    - Formats code with Prettier
    - Type checks changed TypeScript files
    - Runs tests for affected packages
    - Prevents commit if any check fails

    ### Commit Message Hook
    - Validates commit message format
    - Ensures conventional commits format: type(scope): subject
    - Valid types: feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert
    - Valid scopes: api, web, admin, donor, shared, db, auth, ui, docs, deps, config, gen, test, ci

    ### Pre-push Hook
    - Runs all tests across the monorepo
    - Builds all packages to ensure no build errors
    - Prevents push if any check fails

    ## 5. Skipping Hooks (Use Sparingly!)

    ### Skip pre-commit hook
    git commit --no-verify -m "feat: emergency hotfix"

    ### Skip pre-push hook
    git push --no-verify

    ## 6. Conventional Commit Examples

    ### Feature
    feat(api): add user authentication endpoint
    feat(web): implement contact list page

    ### Bug Fix
    fix(admin): resolve pagination issue
    fix(db): correct foreign key constraint

    ### Documentation
    docs(readme): update installation guide
    docs(api): add API endpoint documentation

    ### Refactoring
    refactor(shared): extract common utilities
    refactor(auth): simplify token validation

    ### Performance
    perf(api): optimize database queries
    perf(web): implement lazy loading

    ### Tests
    test(api): add integration tests for auth
    test(web): add unit tests for components

    ### Build/CI
    build(deps): upgrade next.js to v15
    ci(github): add automated testing workflow

    ### Chores
    chore(deps): update dependencies
    chore(config): update eslint rules

    ## 7. Best Practices

    1. **Commit Often**: Make small, focused commits
    2. **Write Clear Messages**: Describe what and why, not how
    3. **Run Tests Locally**: Don't rely solely on pre-commit hooks
    4. **Fix Issues Immediately**: Don't skip hooks to "fix later"
    5. **Use Commitizen**: Run \`pnpm commit\` for guided commit messages
    6. **Review Staged Changes**: Use \`git diff --staged\` before committing
    7. **Keep Commits Atomic**: One logical change per commit

    ## 8. Troubleshooting

    ### Hooks not running
    - Ensure Husky is installed: \`pnpm prepare\`
    - Check .husky directory exists
    - Verify hooks are executable: \`chmod +x .husky/*\`

    ### Type check fails
    - Run \`pnpm turbo run type-check\` to see errors
    - Fix TypeScript errors before committing

    ### Tests fail
    - Run \`pnpm turbo run test\` to see failures
    - Fix failing tests before committing

    ### Lint errors
    - Run \`pnpm turbo run lint\` to see errors
    - Many errors can be auto-fixed: \`pnpm turbo run lint -- --fix\`
  `);
}

// =============================================================================
// Main Generator
// =============================================================================

async function generatePreCommitHooks(): Promise<void> {
  printHeader('Generating Pre-commit Hooks');

  const rootPath = process.cwd();

  try {
    // 1. Create Husky directory and hooks
    printInfo('Creating Husky hooks...');
    const huskyPath = path.join(rootPath, '.husky');
    await fs.mkdir(huskyPath, { recursive: true });

    await writeFile(path.join(huskyPath, 'pre-commit'), generateHuskyPreCommit());

    await writeFile(path.join(huskyPath, 'commit-msg'), generateHuskyCommitMsg());

    await writeFile(path.join(huskyPath, 'pre-push'), generateHuskyPrePush());

    // Make hooks executable
    await fs.chmod(path.join(huskyPath, 'pre-commit'), 0o755);
    await fs.chmod(path.join(huskyPath, 'commit-msg'), 0o755);
    await fs.chmod(path.join(huskyPath, 'pre-push'), 0o755);

    // 2. Create lint-staged configuration
    printInfo('Creating lint-staged configuration...');
    await writeFile(path.join(rootPath, '.lintstagedrc.js'), generateLintStagedConfig());

    // 3. Create commitlint configuration
    printInfo('Creating commitlint configuration...');
    await writeFile(path.join(rootPath, '.commitlintrc.js'), generateCommitlintConfig());

    // 4. Create installation instructions
    printInfo('Creating installation instructions...');
    await writeFile(path.join(rootPath, 'PRE_COMMIT_HOOKS.md'), generateInstallInstructions());

    // 5. Update package.json
    printInfo('Updating package.json...');
    const packageJsonPath = path.join(rootPath, 'package.json');
    const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));

    // Add scripts
    packageJson.scripts = {
      ...packageJson.scripts,
      ...generatePackageJsonScripts(),
    };

    // Add devDependencies
    packageJson.devDependencies = {
      ...packageJson.devDependencies,
      ...generateDevDependencies(),
    };

    // Add commitizen config
    packageJson.config = {
      ...packageJson.config,
      commitizen: generateCommitizenConfig(),
    };

    await fs.writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');

    printSuccess('Pre-commit hooks generated successfully!');

    console.log('\n📋 NEXT STEPS:\n');
    console.log('1. Install dependencies:');
    console.log('   pnpm install\n');
    console.log('2. Initialize Husky:');
    console.log('   pnpm prepare\n');
    console.log('3. Test the hooks:');
    console.log('   git add .');
    console.log('   pnpm commit  # Interactive commit builder\n');
    console.log('4. Read the full guide:');
    console.log('   cat PRE_COMMIT_HOOKS.md\n');

    console.log('✨ FEATURES:\n');
    console.log('  ✓ Automatic linting on commit');
    console.log('  ✓ Type checking on commit');
    console.log('  ✓ Tests for changed files');
    console.log('  ✓ Conventional commit validation');
    console.log('  ✓ Interactive commit builder (pnpm commit)');
    console.log('  ✓ Pre-push validation\n');
  } catch (error: any) {
    printError(`Failed to generate pre-commit hooks: ${error.message}`);
    throw error;
  }
}

// =============================================================================
// CLI
// =============================================================================

async function main() {
  await generatePreCommitHooks();
  console.log('🎉 Done!\n');
}

main().catch((error) => {
  printError(error.message);
  process.exit(1);
});
