/**
 * Template Engine
 *
 * Lightweight Handlebars-style interpolation for content assist templates.
 * Supports: {{key}}, {{nested.key}}, {{key | default:"fallback"}}
 */

const PLACEHOLDER_REGEX = /\{\{([^}]+)\}\}/g;

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const keys = path.split('.');
  let current: unknown = obj;
  for (const key of keys) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

export function interpolate(template: string, context: Record<string, unknown>): string {
  return template.replace(PLACEHOLDER_REGEX, (_match, expr: string) => {
    const trimmed = expr.trim();

    // Check for default value: {{key | default:"fallback"}}
    const defaultMatch = trimmed.match(/^(.+?)\s*\|\s*default\s*:\s*"([^"]*)"$/);
    const key = defaultMatch ? defaultMatch[1]!.trim() : trimmed;
    const defaultValue = defaultMatch ? defaultMatch[2]! : '';

    const value = getNestedValue(context, key);

    if (value === undefined || value === null || value === '') {
      return defaultValue;
    }

    const str = String(value);
    return escapeHtml(str);
  });
}
