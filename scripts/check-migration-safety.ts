/**
 * Migration Safety Checker
 *
 * Scans SQL migration files for dangerous operations that could cause
 * data loss or extended table locks in production. Runs in CI on PRs
 * to catch risky migrations before they reach main.
 *
 * Usage: npx tsx scripts/check-migration-safety.ts
 *
 * When run in a git context, only checks migrations that are new or
 * modified compared to the base branch (main). Falls back to checking
 * all migrations if git comparison fails.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
import { execSync } from 'node:child_process';

const MIGRATIONS_DIR = join(process.cwd(), 'apps/api/src/infrastructure/database/migrations');

interface DangerousPattern {
  pattern: RegExp;
  severity: 'error' | 'warning';
  message: string;
  suggestion: string;
}

const DANGEROUS_PATTERNS: DangerousPattern[] = [
  {
    pattern: /DROP\s+TABLE(?!\s+IF\s+EXISTS)/i,
    severity: 'error',
    message: 'DROP TABLE without IF EXISTS',
    suggestion: 'Use DROP TABLE IF EXISTS, or consider renaming the table first',
  },
  {
    pattern: /DROP\s+TABLE\s+IF\s+EXISTS/i,
    severity: 'warning',
    message: 'DROP TABLE detected',
    suggestion: 'Ensure data has been migrated before dropping',
  },
  {
    pattern: /TRUNCATE/i,
    severity: 'error',
    message: 'TRUNCATE detected — will delete all rows',
    suggestion: 'Use DELETE with a WHERE clause for selective removal',
  },
  {
    pattern: /ALTER\s+TABLE\s+\w+\s+DROP\s+COLUMN/i,
    severity: 'error',
    message: 'DROP COLUMN detected — irreversible data loss',
    suggestion:
      'Deploy code that stops reading the column first, then drop in a follow-up migration',
  },
  {
    pattern: /ALTER\s+TABLE\s+\w+\s+ALTER\s+COLUMN\s+\w+\s+TYPE/i,
    severity: 'warning',
    message: 'ALTER COLUMN TYPE detected — may acquire ACCESS EXCLUSIVE lock',
    suggestion:
      'For large tables, create a new column, backfill, then swap. Or use a concurrent approach',
  },
  {
    pattern: /DELETE\s+FROM\s+\w+\s*;/i,
    severity: 'error',
    message: 'Unbounded DELETE (no WHERE clause)',
    suggestion: 'Add a WHERE clause to limit the scope of deletion',
  },
  {
    pattern: /ALTER\s+TABLE\s+\w+\s+RENAME\s+TO/i,
    severity: 'warning',
    message: 'Table rename detected — may break running code',
    suggestion: 'Ensure all application code is updated before this migration runs',
  },
  {
    pattern: /CREATE\s+INDEX(?!\s+CONCURRENTLY)/i,
    severity: 'warning',
    message: 'CREATE INDEX without CONCURRENTLY',
    suggestion: 'Use CREATE INDEX CONCURRENTLY for large tables to avoid blocking writes',
  },
  {
    pattern: /ALTER\s+TABLE\s+\w+\s+ADD\s+CONSTRAINT\s+\w+\s+FOREIGN\s+KEY/i,
    severity: 'warning',
    message: 'Adding FOREIGN KEY constraint — acquires SHARE ROW EXCLUSIVE lock',
    suggestion: 'For large tables, add the constraint as NOT VALID first, then VALIDATE separately',
  },
  {
    pattern: /NOT\s+NULL(?!\s+DEFAULT)/i,
    severity: 'warning',
    message: 'NOT NULL constraint without DEFAULT on existing column',
    suggestion: 'Add a DEFAULT value to avoid failures on existing rows, or backfill first',
  },
];

function getChangedMigrations(): string[] | null {
  try {
    const baseBranch = process.env.GITHUB_BASE_REF || 'main';
    const diffOutput = execSync(
      `git diff --name-only --diff-filter=AM origin/${baseBranch}...HEAD -- "${MIGRATIONS_DIR}"`,
      { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }
    );
    const files = diffOutput
      .trim()
      .split('\n')
      .filter((f) => f.endsWith('.sql'));
    return files.length > 0 ? files : [];
  } catch {
    return null;
  }
}

function getAllMigrations(): string[] {
  try {
    return readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => join(MIGRATIONS_DIR, f));
  } catch {
    return [];
  }
}

interface Finding {
  file: string;
  line: number;
  severity: 'error' | 'warning';
  message: string;
  suggestion: string;
  content: string;
}

function checkFile(filePath: string): Finding[] {
  const findings: Finding[] = [];
  const content = readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const fileName = basename(filePath);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Skip SQL comments
    if (line.trim().startsWith('--')) continue;

    for (const pattern of DANGEROUS_PATTERNS) {
      if (pattern.pattern.test(line)) {
        findings.push({
          file: fileName,
          line: i + 1,
          severity: pattern.severity,
          message: pattern.message,
          suggestion: pattern.suggestion,
          content: line.trim(),
        });
      }
    }
  }

  return findings;
}

const allowDestructive = process.argv.includes('--allow-destructive');

function main(): void {
  console.log('Migration Safety Check');
  if (allowDestructive) {
    console.log('NOTE: --allow-destructive flag set — errors downgraded to warnings');
  }
  console.log('='.repeat(60));

  const changedFiles = getChangedMigrations();
  let filesToCheck: string[];

  if (changedFiles !== null) {
    if (changedFiles.length === 0) {
      console.log('No new or modified migrations detected. All clear.');
      process.exit(0);
    }
    filesToCheck = changedFiles.map((f) => (f.startsWith('/') ? f : join(process.cwd(), f)));
    console.log(`Checking ${filesToCheck.length} changed migration(s):\n`);
  } else {
    console.log('Could not determine changed files — checking all migrations.\n');
    filesToCheck = getAllMigrations();
  }

  if (filesToCheck.length === 0) {
    console.log('No migration files found.');
    process.exit(0);
  }

  let errors = 0;
  let warnings = 0;
  const allFindings: Finding[] = [];

  for (const file of filesToCheck) {
    const findings = checkFile(file);
    allFindings.push(...findings);
    for (const f of findings) {
      if (f.severity === 'error') errors++;
      else warnings++;
    }
  }

  if (allFindings.length === 0) {
    console.log(`Checked ${filesToCheck.length} file(s) — no issues found.`);
    process.exit(0);
  }

  // Group by file
  const byFile = new Map<string, Finding[]>();
  for (const f of allFindings) {
    const existing = byFile.get(f.file) || [];
    existing.push(f);
    byFile.set(f.file, existing);
  }

  for (const [file, findings] of byFile) {
    console.log(`\n${file}:`);
    for (const f of findings) {
      const icon = f.severity === 'error' ? 'ERROR' : 'WARN';
      console.log(`  [${icon}] Line ${f.line}: ${f.message}`);
      console.log(`         ${f.content}`);
      console.log(`         Suggestion: ${f.suggestion}`);

      // Emit GitHub Actions annotations
      if (process.env.GITHUB_ACTIONS) {
        const level = f.severity === 'error' ? 'error' : 'warning';
        console.log(`::${level} file=${f.file},line=${f.line}::${f.message} — ${f.suggestion}`);
      }
    }
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Results: ${errors} error(s), ${warnings} warning(s)`);

  if (errors > 0 && !allowDestructive) {
    console.log('\nMigration safety check FAILED. Fix errors or re-run with --allow-destructive.');
    process.exit(1);
  }

  if (errors > 0 && allowDestructive) {
    console.log(
      '\nMigration safety check passed (--allow-destructive override). Review carefully before merging.'
    );
    process.exit(0);
  }

  console.log('\nMigration safety check passed with warnings.');
  process.exit(0);
}

main();
