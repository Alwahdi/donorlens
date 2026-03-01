/**
 * Code Generator Utilities
 *
 * Shared utilities for all code generators:
 * - Template rendering with proper indentation
 * - File system operations with validation
 * - AST manipulation helpers
 * - Type-safe generation helpers
 */

import fs from 'fs/promises';
import path from 'path';
import { Project, SourceFile, VariableDeclarationKind } from 'ts-morph';

// =============================================================================
// String Utilities
// =============================================================================

export function toPascalCase(str: string): string {
  return str
    .split(/[-_\s]+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join('');
}

export function toCamelCase(str: string): string {
  const pascal = toPascalCase(str);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

export function toKebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

export function toSnakeCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .replace(/[\s-]+/g, '_')
    .toLowerCase();
}

export function toSingular(str: string): string {
  if (str.endsWith('ies')) return str.slice(0, -3) + 'y';
  if (str.endsWith('ses')) return str.slice(0, -2);
  if (str.endsWith('s')) return str.slice(0, -1);
  return str;
}

export function toPlural(str: string): string {
  if (str.endsWith('y')) return str.slice(0, -1) + 'ies';
  if (str.endsWith('s')) return str + 'es';
  return str + 's';
}

// =============================================================================
// Template Rendering
// =============================================================================

interface TemplateContext {
  [key: string]: any;
}

/**
 * Render template with proper indentation preservation
 */
export function renderTemplate(template: string, context: TemplateContext): string {
  let result = template;

  // Replace {{variable}} with context values
  for (const [key, value] of Object.entries(context)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g');
    result = result.replace(regex, String(value));
  }

  // Remove empty lines
  result = result.replace(/^\s*\n/gm, '');

  return result;
}

/**
 * Dedent template strings for better readability
 */
export function dedent(str: string): string {
  const lines = str.split('\n');

  // Remove first/last empty lines
  if (lines[0]?.trim() === '') lines.shift();
  if (lines[lines.length - 1]?.trim() === '') lines.pop();

  // Find minimum indentation
  const minIndent = lines
    .filter((line) => line.trim())
    .reduce((min, line) => {
      const indent = line.match(/^\s*/)?.[0].length || 0;
      return Math.min(min, indent);
    }, Infinity);

  // Remove minimum indentation from all lines
  return lines.map((line) => line.slice(minIndent)).join('\n');
}

// =============================================================================
// File System Operations
// =============================================================================

export interface FileWriteOptions {
  overwrite?: boolean;
  backup?: boolean;
  dry?: boolean;
}

/**
 * Write file with safety checks
 */
export async function writeFile(
  filePath: string,
  content: string,
  options: FileWriteOptions = {}
): Promise<void> {
  const { overwrite = false, backup = true, dry = false } = options;

  // Check if file exists
  const exists = await fs
    .access(filePath)
    .then(() => true)
    .catch(() => false);

  if (exists && !overwrite) {
    throw new Error(`File already exists: ${filePath}`);
  }

  // Create backup if exists
  if (exists && backup && !dry) {
    const backupPath = `${filePath}.backup`;
    await fs.copyFile(filePath, backupPath);
    console.log(`  💾 Backup: ${path.relative(process.cwd(), backupPath)}`);
  }

  // Write file
  if (!dry) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, content, 'utf-8');
  }

  console.log(
    `  ${dry ? '🔍' : '✅'} ${dry ? 'Would write' : 'Created'}: ${path.relative(process.cwd(), filePath)}`
  );
}

/**
 * Read file with error handling
 */
export async function readFile(filePath: string): Promise<string | null> {
  try {
    return await fs.readFile(filePath, 'utf-8');
  } catch {
    return null;
  }
}

/**
 * Check if directory exists
 */
export async function directoryExists(dirPath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(dirPath);
    return stat.isDirectory();
  } catch {
    return false;
  }
}

/**
 * List files in directory
 */
export async function listFiles(dirPath: string, pattern?: RegExp): Promise<string[]> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile()).map((entry) => entry.name);

    if (pattern) {
      return files.filter((file) => pattern.test(file));
    }

    return files;
  } catch {
    return [];
  }
}

// =============================================================================
// TypeScript AST Manipulation
// =============================================================================

export class TypeScriptGenerator {
  private project: Project;

  constructor() {
    this.project = new Project({
      compilerOptions: {
        target: 99, // ESNext
        module: 99, // ESNext
        jsx: 2, // React
        declaration: true,
        strict: true,
      },
    });
  }

  /**
   * Create a new source file
   */
  createSourceFile(filePath: string): SourceFile {
    return this.project.createSourceFile(filePath, '', { overwrite: true });
  }

  /**
   * Add import statement
   */
  addImport(
    sourceFile: SourceFile,
    moduleSpecifier: string,
    namedImports?: string[],
    defaultImport?: string,
    isTypeOnly?: boolean
  ): void {
    sourceFile.addImportDeclaration({
      moduleSpecifier,
      namedImports: namedImports?.map((name) => ({ name })),
      defaultImport,
      isTypeOnly,
    });
  }

  /**
   * Add interface
   */
  addInterface(
    sourceFile: SourceFile,
    name: string,
    properties: Array<{ name: string; type: string; optional?: boolean; docs?: string }>
  ): void {
    sourceFile.addInterface({
      name,
      isExported: true,
      properties: properties.map((prop) => ({
        name: prop.name,
        type: prop.type,
        hasQuestionToken: prop.optional,
        docs: prop.docs ? [prop.docs] : undefined,
      })),
    });
  }

  /**
   * Add type alias
   */
  addTypeAlias(sourceFile: SourceFile, name: string, type: string): void {
    sourceFile.addTypeAlias({
      name,
      type,
      isExported: true,
    });
  }

  /**
   * Add function
   */
  addFunction(
    sourceFile: SourceFile,
    name: string,
    parameters: Array<{ name: string; type: string }>,
    returnType: string,
    body: string,
    isAsync?: boolean,
    isExported?: boolean
  ): void {
    sourceFile.addFunction({
      name,
      parameters,
      returnType,
      isAsync,
      isExported,
      statements: body,
    });
  }

  /**
   * Format and get text
   */
  getText(sourceFile: SourceFile): string {
    return sourceFile.getFullText();
  }

  /**
   * Save all files
   */
  async save(): Promise<void> {
    await this.project.save();
  }
}

// =============================================================================
// Validation
// =============================================================================

/**
 * Validate feature name
 */
export function validateFeatureName(name: string): { valid: boolean; error?: string } {
  if (!name) {
    return { valid: false, error: 'Feature name is required' };
  }

  if (!/^[a-z][a-z0-9-]*$/.test(name)) {
    return {
      valid: false,
      error: 'Feature name must be lowercase kebab-case (e.g., contacts, email-campaigns)',
    };
  }

  return { valid: true };
}

/**
 * Validate field definition
 */
export function validateFieldDefinition(field: string): { valid: boolean; error?: string } {
  const pattern = /^[a-zA-Z_][a-zA-Z0-9_]*:[a-z]+(\[[a-zA-Z0-9_]+\])?(!required|!unique|=.+)*$/;

  if (!pattern.test(field)) {
    return {
      valid: false,
      error: `Invalid field definition: ${field}. Expected format: name:type or name:type!required`,
    };
  }

  return { valid: true };
}

// =============================================================================
// CLI Helpers
// =============================================================================

export interface CLIOptions {
  args: string[];
  flags: Record<string, boolean>;
  params: Record<string, string>;
}

/**
 * Parse CLI arguments
 */
export function parseArgs(argv: string[]): CLIOptions {
  const args: string[] = [];
  const flags: Record<string, boolean> = {};
  const params: Record<string, string> = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];

      if (next && !next.startsWith('-')) {
        params[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else if (arg.startsWith('-')) {
      flags[arg.slice(1)] = true;
    } else {
      args.push(arg);
    }
  }

  return { args, flags, params };
}

/**
 * Print success message
 */
export function printSuccess(message: string): void {
  console.log(`\n✅ ${message}\n`);
}

/**
 * Print error message
 */
export function printError(message: string): void {
  console.error(`\n❌ Error: ${message}\n`);
}

/**
 * Print info message
 */
export function printInfo(message: string): void {
  console.log(`\nℹ️  ${message}\n`);
}

/**
 * Print section header
 */
export function printHeader(title: string): void {
  console.log(`\n${'='.repeat(80)}`);
  console.log(`  ${title}`);
  console.log(`${'='.repeat(80)}\n`);
}

// =============================================================================
// Progress Tracking
// =============================================================================

export class ProgressTracker {
  private steps: string[] = [];
  private current = 0;

  constructor(private total: number) {}

  addStep(name: string): void {
    this.steps.push(name);
  }

  next(message?: string): void {
    this.current++;
    const percentage = Math.round((this.current / this.total) * 100);
    const step = this.steps[this.current - 1] || 'Processing';
    console.log(
      `[${this.current}/${this.total}] ${percentage}% - ${step}${message ? `: ${message}` : ''}`
    );
  }

  complete(): void {
    console.log(`\n✅ Complete! (${this.current}/${this.total} steps)\n`);
  }
}

// =============================================================================
// Export Helpers
// =============================================================================

export interface ExportInfo {
  name: string;
  path: string;
  type: 'default' | 'named';
}

/**
 * Generate barrel export file
 */
export function generateBarrelExport(exports: ExportInfo[]): string {
  const namedExports = exports.filter((e) => e.type === 'named');
  const defaultExports = exports.filter((e) => e.type === 'default');

  let content = '/**\n * Auto-generated barrel export\n */\n\n';

  // Named exports
  for (const exp of namedExports) {
    content += `export * from '${exp.path}';\n`;
  }

  if (namedExports.length > 0 && defaultExports.length > 0) {
    content += '\n';
  }

  // Default exports
  for (const exp of defaultExports) {
    content += `export { default as ${exp.name} } from '${exp.path}';\n`;
  }

  return content;
}
