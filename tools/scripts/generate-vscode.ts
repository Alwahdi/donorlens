#!/usr/bin/env tsx
/**
 * VSCode Workspace Generator
 *
 * Generates VSCode workspace configuration:
 * - Settings (formatting, linting, etc.)
 * - Recommended extensions
 * - Debug configurations
 * - Tasks
 * - Code snippets
 *
 * Usage:
 *   pnpm gen:vscode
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
// Workspace Settings
// =============================================================================

function generateWorkspaceSettings(): string {
  return JSON.stringify(
    {
      // Editor
      'editor.formatOnSave': true,
      'editor.codeActionsOnSave': {
        'source.fixAll.eslint': 'explicit',
        'source.organizeImports': 'explicit',
      },
      'editor.defaultFormatter': 'esbenp.prettier-vscode',
      'editor.tabSize': 2,
      'editor.insertSpaces': true,
      'editor.rulers': [80, 120],
      'editor.bracketPairColorization.enabled': true,
      'editor.guides.bracketPairs': true,
      'editor.linkedEditing': true,
      'editor.inlineSuggest.enabled': true,

      // Files
      'files.associations': {
        '*.css': 'tailwindcss',
      },
      'files.exclude': {
        '**/.git': true,
        '**/.next': true,
        '**/.turbo': true,
        '**/node_modules': true,
        '**/dist': true,
        '**/build': true,
        '**/.DS_Store': true,
      },
      'files.watcherExclude': {
        '**/.git/objects/**': true,
        '**/.git/subtree-cache/**': true,
        '**/node_modules/**': true,
        '**/.next/**': true,
        '**/.turbo/**': true,
      },
      'files.trimTrailingWhitespace': true,
      'files.insertFinalNewline': true,

      // Search
      'search.exclude': {
        '**/.git': true,
        '**/.next': true,
        '**/.turbo': true,
        '**/node_modules': true,
        '**/dist': true,
        '**/build': true,
        '**/pnpm-lock.yaml': true,
      },

      // TypeScript
      'typescript.tsdk': 'node_modules/typescript/lib',
      'typescript.enablePromptUseWorkspaceTsdk': true,
      'typescript.preferences.importModuleSpecifier': 'relative',
      'typescript.updateImportsOnFileMove.enabled': 'always',
      'typescript.suggest.autoImports': true,
      'typescript.preferences.includePackageJsonAutoImports': 'auto',

      // JavaScript
      'javascript.updateImportsOnFileMove.enabled': 'always',
      'javascript.suggest.autoImports': true,

      // ESLint
      'eslint.validate': ['javascript', 'javascriptreact', 'typescript', 'typescriptreact'],
      'eslint.workingDirectories': [{ pattern: './apps/*/' }, { pattern: './packages/*/' }],

      // Prettier
      'prettier.requireConfig': true,

      // Tailwind CSS
      'tailwindCSS.experimental.classRegex': [
        ['cva\\(([^)]*)\\)', '["\'`]([^"\'`]*).*?["\'`]'],
        ['cn\\(([^)]*)\\)', '["\'`]([^"\'`]*).*?["\'`]'],
      ],

      // Git
      'git.ignoreLimitWarning': true,
      'git.autofetch': true,

      // Explorer
      'explorer.fileNesting.enabled': true,
      'explorer.fileNesting.patterns': {
        'package.json': 'package-lock.json, pnpm-lock.yaml, yarn.lock',
        'tsconfig.json': 'tsconfig.*.json',
        '.env': '.env.*, .envrc',
        '*.ts': '${capture}.test.ts, ${capture}.spec.ts',
        '*.tsx': '${capture}.test.tsx, ${capture}.spec.tsx',
      },

      // Terminal
      'terminal.integrated.defaultProfile.linux': 'bash',
      'terminal.integrated.defaultProfile.osx': 'zsh',
      'terminal.integrated.fontSize': 12,

      // Emmet
      'emmet.includeLanguages': {
        typescript: 'html',
        typescriptreact: 'html',
      },

      // Path Intellisense
      'path-intellisense.mappings': {
        '@dl/shared': '${workspaceFolder}/packages/shared/src',
        '@dl/api': '${workspaceFolder}/packages/api/src',
        '@dl/ui': '${workspaceFolder}/packages/ui/src',
      },
    },
    null,
    2
  );
}

// =============================================================================
// Recommended Extensions
// =============================================================================

function generateExtensions(): string {
  return JSON.stringify(
    {
      recommendations: [
        // Essential
        'dbaeumer.vscode-eslint',
        'esbenp.prettier-vscode',
        'bradlc.vscode-tailwindcss',

        // TypeScript/JavaScript
        'ms-vscode.vscode-typescript-next',
        'yoavbls.pretty-ts-errors',
        'usernamehw.errorlens',

        // React/Next.js
        'dsznajder.es7-react-js-snippets',
        'burkeholland.simple-react-snippets',

        // Database
        'mtxr.sqltools',
        'mtxr.sqltools-driver-pg',

        // Git
        'eamodio.gitlens',
        'github.vscode-pull-request-github',

        // Utilities
        'christian-kohler.path-intellisense',
        'christian-kohler.npm-intellisense',
        'ms-vscode.vscode-json-languageservice',
        'mikestead.dotenv',

        // Testing
        'orta.vscode-jest',
        'ms-playwright.playwright',

        // Code Quality
        'streetsidesoftware.code-spell-checker',
        'wayou.vscode-todo-highlight',

        // Productivity
        'formulahendry.auto-rename-tag',
        'formulahendry.auto-close-tag',
        'vincaslt.highlight-matching-tag',

        // Theme (optional)
        'GitHub.github-vscode-theme',
        'PKief.material-icon-theme',
      ],
    },
    null,
    2
  );
}

// =============================================================================
// Debug Configurations
// =============================================================================

function generateLaunchConfig(): string {
  return JSON.stringify(
    {
      version: '0.2.0',
      configurations: [
        {
          name: 'Next.js: Web App',
          type: 'node',
          request: 'launch',
          cwd: '${workspaceFolder}/apps/web',
          runtimeExecutable: 'pnpm',
          runtimeArgs: ['run', 'dev'],
          serverReadyAction: {
            pattern: 'started server on .+, url: (https?://.+)',
            uriFormat: '%s',
            action: 'debugWithChrome',
          },
        },
        {
          name: 'API Server',
          type: 'node',
          request: 'launch',
          cwd: '${workspaceFolder}/apps/api',
          runtimeExecutable: 'pnpm',
          runtimeArgs: ['run', 'dev'],
          skipFiles: ['<node_internals>/**'],
        },
        {
          name: 'Jest: Current File',
          type: 'node',
          request: 'launch',
          program: '${workspaceFolder}/node_modules/.bin/jest',
          args: ['${file}', '--runInBand'],
          console: 'integratedTerminal',
          internalConsoleOptions: 'neverOpen',
        },
        {
          name: 'Playwright: Current Test',
          type: 'node',
          request: 'launch',
          program: '${workspaceFolder}/node_modules/.bin/playwright',
          args: ['test', '${file}'],
          console: 'integratedTerminal',
        },
        {
          name: 'Attach to Process',
          type: 'node',
          request: 'attach',
          port: 9229,
          skipFiles: ['<node_internals>/**'],
        },
      ],
      compounds: [
        {
          name: 'Full Stack',
          configurations: ['Next.js: Web App', 'API Server'],
          presentation: {
            hidden: false,
            group: 'development',
            order: 1,
          },
        },
      ],
    },
    null,
    2
  );
}

// =============================================================================
// Tasks
// =============================================================================

function generateTasks(): string {
  return JSON.stringify(
    {
      version: '2.0.0',
      tasks: [
        {
          label: 'dev: all',
          type: 'shell',
          command: 'pnpm',
          args: ['dev'],
          problemMatcher: [],
          presentation: {
            reveal: 'always',
            panel: 'new',
          },
        },
        {
          label: 'build: all',
          type: 'shell',
          command: 'pnpm',
          args: ['build'],
          problemMatcher: [],
        },
        {
          label: 'test: all',
          type: 'shell',
          command: 'pnpm',
          args: ['test'],
          problemMatcher: [],
        },
        {
          label: 'lint: all',
          type: 'shell',
          command: 'pnpm',
          args: ['lint'],
          problemMatcher: ['$eslint-stylish'],
        },
        {
          label: 'type-check: all',
          type: 'shell',
          command: 'pnpm',
          args: ['type-check'],
          problemMatcher: ['$tsc'],
        },
        {
          label: 'db: migrate',
          type: 'shell',
          command: 'pnpm',
          args: ['db:migrate'],
          problemMatcher: [],
        },
        {
          label: 'db: seed dev',
          type: 'shell',
          command: 'pnpm',
          args: ['seed:dev'],
          problemMatcher: [],
        },
        {
          label: 'gen: feature',
          type: 'shell',
          command: 'pnpm',
          args: ['gen', 'feature', '${input:featureName}'],
          problemMatcher: [],
        },
        {
          label: 'clean',
          type: 'shell',
          command: 'pnpm',
          args: ['clean'],
          problemMatcher: [],
        },
      ],
      inputs: [
        {
          id: 'featureName',
          type: 'promptString',
          description: 'Enter feature name (e.g., contacts)',
        },
      ],
    },
    null,
    2
  );
}

// =============================================================================
// Code Snippets
// =============================================================================

function generateReactSnippets(): string {
  return JSON.stringify(
    {
      'React Component': {
        prefix: 'rfc',
        body: [
          "import { FC } from 'react';",
          '',
          'interface ${1:${TM_FILENAME_BASE}}Props {',
          '  $2',
          '}',
          '',
          'export const ${1:${TM_FILENAME_BASE}}: FC<${1:${TM_FILENAME_BASE}}Props> = ({ $3 }) => {',
          '  return (',
          '    <div>',
          '      $0',
          '    </div>',
          '  );',
          '};',
        ],
        description: 'React Functional Component',
      },
      'React Query Hook': {
        prefix: 'usequery',
        body: [
          "import { useQuery } from '@tanstack/react-query';",
          "import { ${1:entity}Api } from '@dl/api';",
          '',
          'export function use${1/(.*)/${1:/capitalize}/}Query(id: string) {',
          '  return useQuery({',
          "    queryKey: ['${1:entity}', id],",
          '    queryFn: () => ${1:entity}Api.getById(id),',
          '  });',
          '}',
          '$0',
        ],
        description: 'React Query Hook',
      },
      'React Mutation Hook': {
        prefix: 'usemutation',
        body: [
          "import { useMutation, useQueryClient } from '@tanstack/react-query';",
          "import { ${1:entity}Api } from '@dl/api';",
          '',
          'export function use${1/(.*)/${1:/capitalize}/}Mutations() {',
          '  const queryClient = useQueryClient();',
          '',
          '  const create = useMutation({',
          '    mutationFn: ${1:entity}Api.create,',
          '    onSuccess: () => {',
          "      queryClient.invalidateQueries({ queryKey: ['${1:entity}'] });",
          '    },',
          '  });',
          '',
          '  return { create };',
          '}',
          '$0',
        ],
        description: 'React Mutation Hook',
      },
      'Kysely Query': {
        prefix: 'kyquery',
        body: [
          "import { db } from '../infrastructure/database/kysely';",
          '',
          'export async function get${1:Entity}ById(id: string) {',
          '  return db',
          "    .selectFrom('${1/(.*)/${1:/downcase}/}s')",
          '    .selectAll()',
          "    .where('id', '=', id)",
          '    .executeTakeFirst();',
          '}',
          '$0',
        ],
        description: 'Kysely Database Query',
      },
      'Fastify Route': {
        prefix: 'route',
        body: [
          "import type { FastifyPluginAsync } from 'fastify';",
          '',
          'export const ${1:routeName}Route: FastifyPluginAsync = async (app) => {',
          "  app.get('/${2:path}', async (request, reply) => {",
          '    $0',
          '    return { success: true };',
          '  });',
          '};',
        ],
        description: 'Fastify Route',
      },
      'Zod Schema': {
        prefix: 'zschema',
        body: [
          "import { z } from 'zod';",
          '',
          'export const ${1:name}Schema = z.object({',
          '  id: z.string().uuid(),',
          '  name: z.string().min(1),',
          '  $0',
          '});',
          '',
          'export type ${1/(.*)/${1:/capitalize}/} = z.infer<typeof ${1:name}Schema>;',
        ],
        description: 'Zod Schema',
      },
      'Test Suite': {
        prefix: 'describe',
        body: [
          "describe('${1:Component}', () => {",
          "  it('should $2', () => {",
          '    $0',
          '  });',
          '});',
        ],
        description: 'Test Suite',
      },
    },
    null,
    2
  );
}

// =============================================================================
// Workspace Guide
// =============================================================================

function generateVSCodeGuide(): string {
  return dedent(`
    # VSCode Workspace Configuration Guide

    ## Overview

    This workspace is configured with:
    - ✅ Auto-formatting on save
    - ✅ ESLint auto-fix
    - ✅ TypeScript strict mode
    - ✅ Tailwind CSS IntelliSense
    - ✅ Debug configurations
    - ✅ Custom tasks
    - ✅ Code snippets

    ## Recommended Extensions

    Install all recommended extensions when prompted, or run:

    \`\`\`
    Extensions: Show Recommended Extensions
    \`\`\`

    ### Essential Extensions

    1. **ESLint** - Code linting
    2. **Prettier** - Code formatting
    3. **Tailwind CSS IntelliSense** - Tailwind class completion
    4. **TypeScript** - Enhanced TypeScript support
    5. **GitLens** - Git integration

    ## Keyboard Shortcuts

    ### Code Navigation
    - \`Cmd/Ctrl + P\` - Quick file open
    - \`Cmd/Ctrl + Shift + F\` - Global search
    - \`F12\` - Go to definition
    - \`Shift + F12\` - Find all references
    - \`Cmd/Ctrl + Shift + O\` - Go to symbol

    ### Code Editing
    - \`Cmd/Ctrl + D\` - Select next occurrence
    - \`Cmd/Ctrl + Shift + L\` - Select all occurrences
    - \`Alt + Up/Down\` - Move line up/down
    - \`Shift + Alt + Up/Down\` - Copy line up/down
    - \`Cmd/Ctrl + /\` - Toggle comment

    ### Code Actions
    - \`Cmd/Ctrl + .\` - Quick fix
    - \`F2\` - Rename symbol
    - \`Cmd/Ctrl + Shift + I\` - Format document

    ### Terminal
    - \`Ctrl + \\\`\` - Toggle terminal
    - \`Cmd/Ctrl + Shift + \\\`\` - New terminal

    ### Debugging
    - \`F5\` - Start debugging
    - \`F9\` - Toggle breakpoint
    - \`F10\` - Step over
    - \`F11\` - Step into

    ## Code Snippets

    ### React Component (\`rfc\`)
    \`\`\`typescript
    import { FC } from 'react';

    interface ComponentProps {
      // props
    }

    export const Component: FC<ComponentProps> = ({ }) => {
      return (
        <div>
          {/* content */}
        </div>
      );
    };
    \`\`\`

    ### React Query Hook (\`usequery\`)
    \`\`\`typescript
    import { useQuery } from '@tanstack/react-query';

    export function useEntityQuery(id: string) {
      return useQuery({
        queryKey: ['entity', id],
        queryFn: () => entityApi.getById(id),
      });
    }
    \`\`\`

    ### React Mutation Hook (\`usemutation\`)
    \`\`\`typescript
    import { useMutation, useQueryClient } from '@tanstack/react-query';

    export function useEntityMutations() {
      const queryClient = useQueryClient();

      const create = useMutation({
        mutationFn: entityApi.create,
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ['entity'] });
        },
      });

      return { create };
    }
    \`\`\`

    ### Kysely Query (\`kyquery\`)
    \`\`\`typescript
    import { db } from '../infrastructure/database/kysely';

    export async function getEntityById(id: string) {
      return db
        .selectFrom('entities')
        .selectAll()
        .where('id', '=', id)
        .executeTakeFirst();
    }
    \`\`\`

    ### Fastify Route (\`route\`)
    \`\`\`typescript
    import type { FastifyPluginAsync } from 'fastify';

    export const routeNameRoute: FastifyPluginAsync = async (app) => {
      app.get('/path', async (request, reply) => {
        return { success: true };
      });
    };
    \`\`\`

    ### Zod Schema (\`zschema\`)
    \`\`\`typescript
    import { z } from 'zod';

    export const nameSchema = z.object({
      id: z.string().uuid(),
      name: z.string().min(1),
    });

    export type Name = z.infer<typeof nameSchema>;
    \`\`\`

    ## Debug Configurations

    ### Full Stack Development
    Press \`F5\` and select "Full Stack" to debug both API and Web simultaneously.

    ### Current File Test
    Open a test file and press \`F5\` to debug just that test.

    ### Attach to Process
    Start your app with \`--inspect\` and attach debugger.

    ## Tasks

    Run tasks with \`Cmd/Ctrl + Shift + P\` → \`Tasks: Run Task\`

    Available tasks:
    - \`dev: all\` - Start all apps
    - \`build: all\` - Build all apps
    - \`test: all\` - Run all tests
    - \`lint: all\` - Lint all code
    - \`type-check: all\` - Type check all code
    - \`db: migrate\` - Run database migrations
    - \`db: seed dev\` - Seed development data
    - \`gen: feature\` - Generate new feature
    - \`clean\` - Clean build artifacts

    ## Workspace Settings

    ### Auto-formatting
    Code is automatically formatted on save with Prettier.

    To disable:
    \`\`\`json
    {
      "editor.formatOnSave": false
    }
    \`\`\`

    ### Auto-fix ESLint
    ESLint errors are automatically fixed on save.

    To disable:
    \`\`\`json
    {
      "editor.codeActionsOnSave": {
        "source.fixAll.eslint": false
      }
    }
    \`\`\`

    ### Import Organization
    Imports are automatically organized on save.

    To disable:
    \`\`\`json
    {
      "editor.codeActionsOnSave": {
        "source.organizeImports": false
      }
    }
    \`\`\`

    ## Path Aliases

    Import with aliases instead of relative paths:

    \`\`\`typescript
    // Instead of
    import { Button } from '../../../packages/ui/src/components/Button';

    // Use
    import { Button } from '@dl/ui';
    \`\`\`

    Configured aliases:
    - \`@dl/shared\` → \`packages/shared/src\`
    - \`@dl/api\` → \`packages/api/src\`
    - \`@dl/ui\` → \`packages/ui/src\`

    ## Tailwind IntelliSense

    Tailwind class autocomplete works in:
    - \`className\` prop
    - \`cva()\` utility
    - \`cn()\` utility

    \`\`\`typescript
    // Autocomplete works
    <div className="flex items-center">
      {/* ... */}
    </div>

    const buttonVariants = cva('rounded px-4', {
      variants: {
        variant: {
          primary: 'bg-blue-500',  // Autocomplete works
        },
      },
    });
    \`\`\`

    ## File Nesting

    Related files are automatically nested in the Explorer:

    - \`package.json\`
      - \`pnpm-lock.yaml\`
      - \`package-lock.json\`
    - \`tsconfig.json\`
      - \`tsconfig.app.json\`
      - \`tsconfig.node.json\`
    - \`.env\`
      - \`.env.local\`
      - \`.env.production\`
    - \`Component.tsx\`
      - \`Component.test.tsx\`
      - \`Component.spec.tsx\`

    ## Git Integration

    ### GitLens Features
    - Inline blame annotations
    - Commit graph
    - File history
    - Compare branches

    ### Pull Requests
    Install "GitHub Pull Requests" extension to:
    - Create PRs from VSCode
    - Review PRs
    - Comment on code

    ## Troubleshooting

    ### TypeScript not working
    1. Ensure workspace TypeScript is used: \`Cmd/Ctrl + Shift + P\` → \`TypeScript: Select TypeScript Version\` → \`Use Workspace Version\`
    2. Restart TS server: \`Cmd/Ctrl + Shift + P\` → \`TypeScript: Restart TS Server\`

    ### ESLint not working
    1. Check ESLint output: View → Output → ESLint
    2. Restart ESLint server: \`Cmd/Ctrl + Shift + P\` → \`ESLint: Restart ESLint Server\`

    ### Tailwind autocomplete not working
    1. Ensure Tailwind CSS extension is installed
    2. Restart Tailwind server: \`Cmd/Ctrl + Shift + P\` → \`Tailwind CSS: Restart IntelliSense Server\`

    ### Formatting not working
    1. Ensure Prettier extension is installed
    2. Set as default formatter: \`Cmd/Ctrl + Shift + P\` → \`Format Document With...\` → \`Prettier\`
    3. Enable format on save in settings

    ## Best Practices

    1. **Use Workspace TypeScript**: Always use workspace version for consistency
    2. **Enable Auto-save**: Set \`"files.autoSave": "onFocusChange"\` for productivity
    3. **Use Snippets**: Learn common snippets to speed up coding
    4. **Debug Instead of Console.log**: Use debugger for better debugging
    5. **Use Tasks**: Create custom tasks for common workflows
    6. **Install Recommended Extensions**: They're recommended for a reason!

    ## Multi-root Workspace (Optional)

    To work on specific apps only:

    \`\`\`json
    // workspace.code-workspace
    {
      "folders": [
        { "path": "apps/web" },
        { "path": "apps/api" },
        { "path": "packages/shared" }
      ],
      "settings": {
        // workspace settings
      }
    }
    \`\`\`

    Open with: \`File\` → \`Open Workspace from File\`
  `);
}

// =============================================================================
// Main Generator
// =============================================================================

async function generateVSCodeConfig(): Promise<void> {
  printHeader('Generating VSCode Workspace Configuration');

  const rootPath = process.cwd();
  const vscodePath = path.join(rootPath, '.vscode');

  try {
    // 1. Create .vscode directory
    printInfo('Creating .vscode directory...');
    await fs.mkdir(vscodePath, { recursive: true });

    // 2. Create settings.json
    printInfo('Creating workspace settings...');
    await writeFile(path.join(vscodePath, 'settings.json'), generateWorkspaceSettings());

    // 3. Create extensions.json
    printInfo('Creating recommended extensions...');
    await writeFile(path.join(vscodePath, 'extensions.json'), generateExtensions());

    // 4. Create launch.json
    printInfo('Creating debug configurations...');
    await writeFile(path.join(vscodePath, 'launch.json'), generateLaunchConfig());

    // 5. Create tasks.json
    printInfo('Creating tasks...');
    await writeFile(path.join(vscodePath, 'tasks.json'), generateTasks());

    // 6. Create snippets
    printInfo('Creating code snippets...');
    await writeFile(path.join(vscodePath, 'react.code-snippets'), generateReactSnippets());

    // 7. Create usage guide
    printInfo('Creating VSCode guide...');
    await writeFile(path.join(rootPath, 'VSCODE_GUIDE.md'), generateVSCodeGuide());

    printSuccess('VSCode workspace configuration generated successfully!');

    console.log('\n📋 NEXT STEPS:\n');
    console.log('1. Reload VSCode window:');
    console.log('   Cmd/Ctrl + Shift + P → "Reload Window"\n');
    console.log('2. Install recommended extensions:');
    console.log('   Extensions panel → "Show Recommended Extensions"\n');
    console.log('3. Try a snippet:');
    console.log('   Type "rfc" and press Tab\n');
    console.log('4. Start debugging:');
    console.log('   Press F5 → Select "Full Stack"\n');
    console.log('5. Read the full guide:');
    console.log('   cat VSCODE_GUIDE.md\n');

    console.log('✨ FEATURES:\n');
    console.log('  ✓ Auto-formatting on save');
    console.log('  ✓ ESLint auto-fix');
    console.log('  ✓ Debug configurations');
    console.log('  ✓ Custom tasks');
    console.log('  ✓ Code snippets');
    console.log('  ✓ Recommended extensions\n');
  } catch (error: any) {
    printError(`Failed to generate VSCode configuration: ${error.message}`);
    throw error;
  }
}

// =============================================================================
// CLI
// =============================================================================

async function main() {
  await generateVSCodeConfig();
  console.log('🎉 Done!\n');
}

main().catch((error) => {
  printError(error.message);
  process.exit(1);
});
