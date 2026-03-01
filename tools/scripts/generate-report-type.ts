#!/usr/bin/env tsx
/**
 * Code generator: scaffold a new report type
 *
 * Usage:
 *   pnpm tsx tools/scripts/generate-report-type.ts <snake_case_name>
 *
 * Example:
 *   pnpm tsx tools/scripts/generate-report-type.ts major_donors
 *
 * Creates:
 *   apps/api/src/modules/reports/runners/<name>.runner.ts
 *
 * Then manually:
 *   1. Add to runnerRegistry in runner.registry.ts
 *   2. Add to ReportType union in types.ts (backend + @dl/api)
 *   3. Add label/description to REPORT_TYPES in the frontend page
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const name = process.argv[2];

if (!name || !/^[a-z][a-z0-9_]*$/.test(name)) {
  console.error('Usage: tsx generate-report-type.ts <snake_case_name>');
  console.error('Example: tsx generate-report-type.ts major_donors');
  process.exit(1);
}

const className = name.replace(/(^|_)([a-z])/g, (_, __, c: string) => c.toUpperCase()) + 'Runner';
const outputPath = path.resolve(
  __dirname,
  '../../apps/api/src/modules/reports/runners',
  `${name.replace(/_/g, '-')}.runner.ts`
);

if (fs.existsSync(outputPath)) {
  console.error(`File already exists: ${outputPath}`);
  process.exit(1);
}

const template = `import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class ${className} extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    const { start, end } = this.fiscalYearRange(params.fiscalYear);

    // TODO: implement query
    const rows = await this.db
      .selectFrom('contacts as c')
      .where('c.organization_id', '=', organizationId)
      .select([
        'c.id',
        'c.first_name as firstName',
        'c.last_name  as lastName',
      ] as any)
      .limit(params.limit ?? 500)
      .execute();

    return {
      columns: [
        this.col('id',        'ID'),
        this.col('firstName', 'First Name'),
        this.col('lastName',  'Last Name'),
      ],
      rows: rows as any[],
      summary: {
        totalRows: rows.length,
      },
    };
  }
}
`;

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, template, 'utf8');

console.log(`✓ Created ${outputPath}`);
console.log('');
console.log('Next steps:');
console.log(`  1. Implement the query in ${name.replace(/_/g, '-')}.runner.ts`);
console.log(`  2. Add to runner.registry.ts:`);
console.log(`       import { ${className} } from './${name.replace(/_/g, '-')}.runner.js';`);
console.log(`       runnerRegistry.set('${name}', ${className});`);
console.log(`  3. Add '${name}' to ReportType union in:`);
console.log(`       apps/api/src/modules/reports/types.ts`);
console.log(`       packages/api/src/types/reports.ts`);
console.log(`  4. Add label/description to REPORT_TYPES in:`);
console.log(`       apps/web/src/app/(dashboard)/dashboard/reports/page.tsx`);
