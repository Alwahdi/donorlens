#!/usr/bin/env tsx
/**
 * Migration Generator
 *
 * Generates PostgreSQL migration files with:
 * - Standard columns (id, org, audit fields)
 * - Proper indexes
 * - Row Level Security (RLS)
 * - Triggers
 * - Foreign key constraints
 *
 * Usage:
 *   pnpm tsx tools/scripts/generate-migration.ts create-analytics-table \
 *     --fields "name:string,value:number,metadata:jsonb" \
 *     --refs "contact_id:contacts,campaign_id:campaigns"
 */

import fs from 'fs/promises';
import path from 'path';

interface FieldDefinition {
  name: string;
  type: string;
  nullable: boolean;
  unique: boolean;
  default?: string;
}

interface ReferenceDefinition {
  field: string;
  table: string;
  onDelete: 'CASCADE' | 'SET NULL' | 'RESTRICT';
}

interface MigrationOptions {
  name: string;
  tableName: string;
  fields: FieldDefinition[];
  references: ReferenceDefinition[];
  noOrg: boolean;
  noAudit: boolean;
  noSoftDelete: boolean;
}

// =============================================================================
// Field Type Mapping
// =============================================================================

function mapFieldType(type: string): string {
  const typeMap: Record<string, string> = {
    string: 'VARCHAR(255)',
    text: 'TEXT',
    number: 'NUMERIC',
    int: 'INTEGER',
    integer: 'INTEGER',
    bigint: 'BIGINT',
    float: 'REAL',
    double: 'DOUBLE PRECISION',
    boolean: 'BOOLEAN',
    bool: 'BOOLEAN',
    date: 'DATE',
    datetime: 'TIMESTAMP WITH TIME ZONE',
    timestamp: 'TIMESTAMP WITH TIME ZONE',
    json: 'JSONB',
    jsonb: 'JSONB',
    uuid: 'UUID',
    email: 'VARCHAR(255)',
    url: 'VARCHAR(500)',
    array: 'TEXT[]',
  };

  return typeMap[type.toLowerCase()] || 'TEXT';
}

// =============================================================================
// Parse Field Definitions
// =============================================================================

function parseFields(fieldsStr: string): FieldDefinition[] {
  if (!fieldsStr) return [];

  return fieldsStr.split(',').map((fieldDef) => {
    const [namePart, typePart = 'string'] = fieldDef.trim().split(':');

    // Parse modifiers (e.g., "name:string!unique")
    const modifiers = typePart.split('!');
    const baseType = modifiers[0];
    const nullable = !modifiers.includes('required');
    const unique = modifiers.includes('unique');

    // Check for default value (e.g., "status:string=active")
    const [type, defaultValue] = baseType.split('=');

    return {
      name: namePart.trim(),
      type: mapFieldType(type),
      nullable,
      unique,
      default: defaultValue,
    };
  });
}

// =============================================================================
// Parse References
// =============================================================================

function parseReferences(refsStr: string): ReferenceDefinition[] {
  if (!refsStr) return [];

  return refsStr.split(',').map((refDef) => {
    const [field, rest] = refDef.trim().split(':');
    const [table, onDelete = 'CASCADE'] = rest.split('.');

    return {
      field: field.trim(),
      table: table.trim(),
      onDelete: onDelete.toUpperCase() as ReferenceDefinition['onDelete'],
    };
  });
}

// =============================================================================
// Template: Migration SQL
// =============================================================================

function generateMigrationTemplate(options: MigrationOptions): string {
  const { tableName, fields, references, noOrg, noAudit, noSoftDelete } = options;

  let sql = `-- Migration: ${options.name}
-- Generated: ${new Date().toISOString()}

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
${fields.some((f) => f.type === 'JSONB') ? 'CREATE EXTENSION IF NOT EXISTS "uuid-ossp";' : ''}

-- =============================================================================
-- TABLE: ${tableName.toUpperCase()}
-- =============================================================================

CREATE TABLE ${tableName} (
  -- Primary key
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
`;

  // Organization reference
  if (!noOrg) {
    sql += `\n  -- Multi-tenant isolation\n`;
    sql += `  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,\n`;
  }

  // Custom fields
  if (fields.length > 0) {
    sql += `\n  -- Custom fields\n`;
    for (const field of fields) {
      const nullable = field.nullable ? '' : ' NOT NULL';
      const unique = field.unique ? ' UNIQUE' : '';
      const defaultVal = field.default ? ` DEFAULT '${field.default}'` : '';
      sql += `  ${field.name} ${field.type}${nullable}${unique}${defaultVal},\n`;
    }
  }

  // References
  if (references.length > 0) {
    sql += `\n  -- Foreign keys\n`;
    for (const ref of references) {
      sql += `  ${ref.field} UUID REFERENCES ${ref.table}(id) ON DELETE ${ref.onDelete},\n`;
    }
  }

  // Audit fields
  if (!noAudit) {
    sql += `\n  -- Audit trail\n`;
    sql += `  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),\n`;
    sql += `  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),\n`;
    if (!noSoftDelete) {
      sql += `  deleted_at TIMESTAMP WITH TIME ZONE,\n`;
    }
    sql += `  created_by UUID REFERENCES users(id),\n`;
    sql += `  updated_by UUID REFERENCES users(id),\n`;
  }

  // Remove trailing comma
  sql = sql.replace(/,\n$/, '\n');

  // Constraints
  const uniqueFields = fields.filter((f) => f.unique);
  if (!noOrg && uniqueFields.length > 0) {
    sql += `\n  -- Constraints\n`;
    for (const field of uniqueFields) {
      sql += `  CONSTRAINT ${tableName}_${field.name}_unique UNIQUE (organization_id, ${field.name})`;
      if (!noSoftDelete) {
        sql += ` WHERE deleted_at IS NULL`;
      }
      sql += `,\n`;
    }
  }

  sql += `);\n\n`;

  // Indexes
  sql += `-- =============================================================================\n`;
  sql += `-- INDEXES\n`;
  sql += `-- =============================================================================\n\n`;

  if (!noOrg) {
    sql += `-- Multi-tenant isolation (critical for performance)\n`;
    sql += `CREATE INDEX idx_${tableName}_organization_id ON ${tableName}(organization_id)`;
    if (!noSoftDelete) {
      sql += ` WHERE deleted_at IS NULL`;
    }
    sql += `;\n\n`;
  }

  if (!noSoftDelete) {
    sql += `-- Soft delete support\n`;
    sql += `CREATE INDEX idx_${tableName}_deleted_at ON ${tableName}(deleted_at);\n\n`;
  }

  if (!noAudit) {
    sql += `-- Audit queries\n`;
    sql += `CREATE INDEX idx_${tableName}_created_at ON ${tableName}(created_at DESC);\n`;
    sql += `CREATE INDEX idx_${tableName}_updated_at ON ${tableName}(updated_at DESC);\n\n`;
  }

  // Custom field indexes
  const stringFields = fields.filter((f) => f.type.includes('VARCHAR') || f.type === 'TEXT');
  if (stringFields.length > 0) {
    sql += `-- Field indexes\n`;
    for (const field of stringFields) {
      sql += `CREATE INDEX idx_${tableName}_${field.name} ON ${tableName}(${field.name})`;
      if (!noSoftDelete) {
        sql += ` WHERE deleted_at IS NULL`;
      }
      sql += `;\n`;
    }
    sql += `\n`;
  }

  // Full-text search index
  const searchableFields = fields.filter((f) => f.type.includes('VARCHAR') || f.type === 'TEXT');
  if (searchableFields.length > 0) {
    sql += `-- Full-text search\n`;
    const searchCols = searchableFields.map((f) => `coalesce(${f.name}, '')`).join(" || ' ' || ");
    sql += `CREATE INDEX idx_${tableName}_search ON ${tableName}\n`;
    sql += `  USING gin(to_tsvector('english', ${searchCols}));\n\n`;
  }

  // Reference indexes
  if (references.length > 0) {
    sql += `-- Foreign key indexes\n`;
    for (const ref of references) {
      sql += `CREATE INDEX idx_${tableName}_${ref.field} ON ${tableName}(${ref.field});\n`;
    }
    sql += `\n`;
  }

  // Triggers
  if (!noAudit) {
    sql += `-- =============================================================================\n`;
    sql += `-- TRIGGERS\n`;
    sql += `-- =============================================================================\n\n`;

    sql += `-- Auto-update updated_at timestamp\n`;
    sql += `CREATE OR REPLACE FUNCTION update_${tableName}_updated_at()\n`;
    sql += `RETURNS TRIGGER AS $$\n`;
    sql += `BEGIN\n`;
    sql += `  NEW.updated_at = NOW();\n`;
    sql += `  RETURN NEW;\n`;
    sql += `END;\n`;
    sql += `$$ LANGUAGE plpgsql;\n\n`;

    sql += `CREATE TRIGGER ${tableName}_updated_at_trigger\n`;
    sql += `  BEFORE UPDATE ON ${tableName}\n`;
    sql += `  FOR EACH ROW\n`;
    sql += `  EXECUTE FUNCTION update_${tableName}_updated_at();\n\n`;
  }

  // Row Level Security
  if (!noOrg) {
    sql += `-- =============================================================================\n`;
    sql += `-- ROW LEVEL SECURITY (RLS)\n`;
    sql += `-- =============================================================================\n\n`;

    sql += `-- Enable RLS\n`;
    sql += `ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY;\n\n`;

    sql += `-- Policy: Users can only access their organization's data\n`;
    sql += `CREATE POLICY ${tableName}_tenant_isolation ON ${tableName}\n`;
    sql += `  FOR ALL\n`;
    sql += `  USING (organization_id = current_setting('app.current_organization_id', TRUE)::UUID);\n\n`;

    sql += `-- Policy: Service role can access all data\n`;
    sql += `CREATE POLICY ${tableName}_service_role ON ${tableName}\n`;
    sql += `  FOR ALL\n`;
    sql += `  TO service_role\n`;
    sql += `  USING (true);\n\n`;
  }

  // Grants
  sql += `-- =============================================================================\n`;
  sql += `-- GRANTS\n`;
  sql += `-- =============================================================================\n\n`;

  sql += `GRANT SELECT, INSERT, UPDATE, DELETE ON ${tableName} TO authenticated;\n`;
  sql += `GRANT ALL ON ${tableName} TO service_role;\n`;

  return sql;
}

// =============================================================================
// File Writers
// =============================================================================

async function writeFile(filePath: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, content, 'utf-8');
  console.log(`  ✅ Created: ${path.relative(process.cwd(), filePath)}`);
}

// =============================================================================
// Main Generator
// =============================================================================

async function generateMigration(options: MigrationOptions): Promise<void> {
  console.log(`\n🚀 Generating migration: ${options.name}\n`);

  const migrationsPath = path.join(
    process.cwd(),
    'apps',
    'api',
    'src',
    'infrastructure',
    'database',
    'migrations'
  );

  // Get next migration number
  try {
    const existingMigrations = await fs.readdir(migrationsPath);
    const migrationNumbers = existingMigrations
      .filter((f) => f.match(/^\d{3}_/))
      .map((f) => parseInt(f.substring(0, 3)));

    const nextNumber = migrationNumbers.length > 0 ? Math.max(...migrationNumbers) + 1 : 1;

    const migrationFile = `${String(nextNumber).padStart(3, '0')}_${options.name}.sql`;
    const migrationPath = path.join(migrationsPath, migrationFile);

    const sql = generateMigrationTemplate(options);
    await writeFile(migrationPath, sql);

    console.log(`\n✅ Migration generated successfully!\n`);
    console.log(`📋 NEXT STEPS:\n`);
    console.log(`1. 📝 Review the migration:`);
    console.log(`   ${path.relative(process.cwd(), migrationPath)}\n`);
    console.log(`2. ✏️  Customize fields if needed\n`);
    console.log(`3. 🗄️  Run migration:`);
    console.log(`   pnpm tsx apps/api/src/scripts/reset-and-migrate.ts\n`);
    console.log(`4. 📦 Update Kysely types:`);
    console.log(`   Add to Database interface in infrastructure/database/kysely.ts\n`);
    console.log(`✨ FEATURES INCLUDED:\n`);
    console.log(`  ✓ UUID primary key`);
    if (!options.noOrg) console.log(`  ✓ Multi-tenant isolation`);
    if (!options.noAudit) console.log(`  ✓ Audit trail (created/updated)`);
    if (!options.noSoftDelete) console.log(`  ✓ Soft deletes`);
    console.log(`  ✓ Proper indexes`);
    console.log(`  ✓ Foreign key constraints`);
    console.log(`  ✓ Row Level Security (RLS)`);
    console.log(`  ✓ Auto-update triggers`);
    console.log(`  ✓ Full-text search index\n`);
  } catch (error: any) {
    throw new Error(`Failed to generate migration: ${error.message}`);
  }
}

// =============================================================================
// CLI
// =============================================================================

const args = process.argv.slice(2);
const migrationName = args[0];

if (!migrationName) {
  console.error('❌ Error: Migration name is required\n');
  console.log('Usage: pnpm tsx tools/scripts/generate-migration.ts <name> [options]\n');
  console.log('Options:');
  console.log('  --fields "field:type,..."    Custom fields (comma-separated)');
  console.log('  --refs "field:table,..."     Foreign key references');
  console.log('  --no-org                     Skip organization_id column');
  console.log('  --no-audit                   Skip audit columns');
  console.log('  --no-soft-delete             Skip deleted_at column\n');
  console.log('Field Types:');
  console.log('  string, text, number, int, boolean, date, datetime,');
  console.log('  json, jsonb, uuid, email, url, array\n');
  console.log('Field Modifiers:');
  console.log('  !required    Make field NOT NULL');
  console.log('  !unique      Add UNIQUE constraint');
  console.log('  =value       Set default value\n');
  console.log('Examples:');
  console.log('  # Simple table');
  console.log('  pnpm tsx tools/scripts/generate-migration.ts create-tags-table \\');
  console.log('    --fields "name:string!required!unique,color:string"\n');
  console.log('  # With foreign keys');
  console.log('  pnpm tsx tools/scripts/generate-migration.ts create-donations-table \\');
  console.log('    --fields "amount:number!required,status:string=pending" \\');
  console.log('    --refs "contact_id:contacts,campaign_id:campaigns"\n');
  console.log('  # Without organization (global table)');
  console.log('  pnpm tsx tools/scripts/generate-migration.ts create-settings-table \\');
  console.log('    --fields "key:string!required!unique,value:jsonb" \\');
  console.log('    --no-org');
  process.exit(1);
}

// Parse options
const fieldsIdx = args.indexOf('--fields');
const refsIdx = args.indexOf('--refs');
const noOrg = args.includes('--no-org');
const noAudit = args.includes('--no-audit');
const noSoftDelete = args.includes('--no-soft-delete');

const fieldsStr = fieldsIdx !== -1 ? args[fieldsIdx + 1] : '';
const refsStr = refsIdx !== -1 ? args[refsIdx + 1] : '';

// Extract table name from migration name
const tableName = migrationName
  .replace(/^create[-_]/, '')
  .replace(/[-_]table$/, '')
  .replace(/[-_]/g, '_');

const options: MigrationOptions = {
  name: migrationName,
  tableName,
  fields: parseFields(fieldsStr),
  references: parseReferences(refsStr),
  noOrg,
  noAudit,
  noSoftDelete,
};

generateMigration(options)
  .then(() => {
    console.log('🎉 Done!\n');
  })
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
