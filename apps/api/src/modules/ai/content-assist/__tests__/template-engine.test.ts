import { describe, it, expect } from 'vitest';
import { interpolate } from '../template-engine.js';

describe('Template Engine', () => {
  it('interpolates basic variables', () => {
    expect(interpolate('Hello {{name}}!', { name: 'Alice' })).toBe('Hello Alice!');
  });

  it('handles multiple variables', () => {
    const result = interpolate('{{greeting}} {{name}}!', {
      greeting: 'Hi',
      name: 'Bob',
    });
    expect(result).toBe('Hi Bob!');
  });

  it('handles nested keys', () => {
    const result = interpolate('Hello {{donor.firstName}}!', {
      donor: { firstName: 'Alice' },
    });
    expect(result).toBe('Hello Alice!');
  });

  it('handles deeply nested keys', () => {
    const result = interpolate('{{a.b.c}}', { a: { b: { c: 'deep' } } });
    expect(result).toBe('deep');
  });

  it('replaces missing keys with empty string', () => {
    expect(interpolate('Hello {{name}}!', {})).toBe('Hello !');
  });

  it('replaces null/undefined values with empty string', () => {
    expect(interpolate('{{a}} {{b}}', { a: null, b: undefined })).toBe(' ');
  });

  it('uses default values when key is missing', () => {
    const result = interpolate('{{name | default:"Unknown"}}', {});
    expect(result).toBe('Unknown');
  });

  it('uses default values when key is empty string', () => {
    const result = interpolate('{{name | default:"N/A"}}', { name: '' });
    expect(result).toBe('N/A');
  });

  it('ignores default when value exists', () => {
    const result = interpolate('{{name | default:"Unknown"}}', { name: 'Alice' });
    expect(result).toBe('Alice');
  });

  it('escapes HTML entities', () => {
    const result = interpolate('{{text}}', { text: '<script>alert("xss")</script>' });
    expect(result).toBe('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
  });

  it('escapes ampersands', () => {
    expect(interpolate('{{name}}', { name: 'A & B' })).toBe('A &amp; B');
  });

  it('handles numbers as values', () => {
    expect(interpolate('Goal: ${{amount}}', { amount: 5000 })).toBe('Goal: $5000');
  });

  it('handles empty template', () => {
    expect(interpolate('', { name: 'test' })).toBe('');
  });

  it('handles template with no placeholders', () => {
    expect(interpolate('Plain text', {})).toBe('Plain text');
  });

  it('handles empty context', () => {
    expect(interpolate('Hello {{name}}', {})).toBe('Hello ');
  });

  it('preserves whitespace and formatting', () => {
    const result = interpolate('Line 1: {{a}}\nLine 2: {{b}}', { a: '1', b: '2' });
    expect(result).toBe('Line 1: 1\nLine 2: 2');
  });
});
