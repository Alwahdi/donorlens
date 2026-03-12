import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateContent } from '../service.js';

// Mock anthropic
vi.mock('../../../../infrastructure/ai/providers/anthropic.js', () => ({
  anthropic: {
    complete: vi.fn().mockResolvedValue('Polished text from Haiku.'),
  },
}));

// Mock cache
vi.mock('../../../../infrastructure/cache/index.js', () => ({
  cache: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue(undefined),
  },
}));

const { anthropic } = await import('../../../../infrastructure/ai/providers/anthropic.js');
const { cache } = await import('../../../../infrastructure/cache/index.js');

const tenant = { organizationId: 'org-1', userId: 'user-1' };

describe('Content Assist Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── T1 ──────────────────────────────────────────────────────────────────────

  describe('Tier 1 (template only)', () => {
    it('returns interpolated template instantly', async () => {
      const result = await generateContent(
        { recipeId: 'branding-thank-you', context: { orgName: 'Test Org', amount: '$100' } },
        tenant
      );
      expect(result.tier).toBe(1);
      expect(result.tokensUsed).toBe(0);
      expect(result.variants[0]).toContain('Test Org');
      expect(result.variants[0]).toContain('$100');
      expect(anthropic.complete).not.toHaveBeenCalled();
    });

    it('returns default values for missing optional context', async () => {
      const result = await generateContent(
        { recipeId: 'branding-thank-you', context: { orgName: 'Acme' } },
        tenant
      );
      expect(result.variants[0]).toContain('your donation');
    });

    it('duplicates for multiple variants', async () => {
      const result = await generateContent(
        { recipeId: 'branding-thank-you', context: { orgName: 'Acme' }, variants: 3 },
        tenant
      );
      expect(result.variants).toHaveLength(3);
      expect(result.variants[0]).toBe(result.variants[1]);
    });

    it('caches cacheable results', async () => {
      await generateContent(
        { recipeId: 'branding-thank-you', context: { orgName: 'Acme' } },
        tenant
      );
      expect(cache.set).toHaveBeenCalledWith(
        expect.stringContaining('content-assist:'),
        expect.any(Array),
        3600
      );
    });

    it('returns cached result if available', async () => {
      (cache.get as any).mockResolvedValueOnce(['Cached text']);
      const result = await generateContent(
        { recipeId: 'branding-thank-you', context: { orgName: 'Acme' } },
        tenant
      );
      expect(result.variants).toEqual(['Cached text']);
    });
  });

  // ── T2 ──────────────────────────────────────────────────────────────────────

  describe('Tier 2 (template + Haiku)', () => {
    it('calls Haiku and returns polished text', async () => {
      const result = await generateContent(
        { recipeId: 'campaign-description', context: { name: 'Spring Gala' } },
        tenant
      );
      expect(result.tier).toBe(2);
      expect(result.tokensUsed).toBeGreaterThan(0);
      expect(result.variants[0]).toBe('Polished text from Haiku.');
      expect(anthropic.complete).toHaveBeenCalledTimes(1);
    });

    it('respects tone parameter', async () => {
      await generateContent(
        { recipeId: 'campaign-description', context: { name: 'Gala' }, tone: 'warm' },
        tenant
      );
      const systemPrompt = (anthropic.complete as any).mock.calls[0][0].system;
      expect(systemPrompt).toContain('warm');
    });

    it('generates multiple variants in parallel', async () => {
      const result = await generateContent(
        { recipeId: 'campaign-description', context: { name: 'Gala' }, variants: 3 },
        tenant
      );
      expect(result.variants).toHaveLength(3);
      expect(anthropic.complete).toHaveBeenCalledTimes(3);
    });

    it('scrubs PII before sending to Haiku', async () => {
      await generateContent(
        {
          recipeId: 'campaign-description',
          context: { name: 'Gala for alice@example.com' },
        },
        tenant
      );
      const userMessage = (anthropic.complete as any).mock.calls[0][0].messages[0].content;
      expect(userMessage).not.toContain('alice@example.com');
      expect(userMessage).toContain('[EMAIL_1]');
    });

    it('rehydrates PII in response', async () => {
      (anthropic.complete as any).mockResolvedValueOnce('Contact [EMAIL_1] for details.');
      const result = await generateContent(
        {
          recipeId: 'campaign-description',
          context: { name: 'Gala for alice@example.com' },
        },
        tenant
      );
      expect(result.variants[0]).toContain('alice@example.com');
    });

    it('falls back to template on Haiku timeout', async () => {
      (anthropic.complete as any).mockImplementation(
        () =>
          new Promise((_resolve, _reject) => {
            // Never resolves — the service's 5s withTimeout will reject first
          })
      );
      const result = await generateContent(
        { recipeId: 'campaign-description', context: { name: 'Gala' } },
        tenant
      );
      expect(result.variants[0]).toContain('Gala');
      expect(result.tokensUsed).toBe(0);
    }, 15000);
  });

  // ── Validation ─────────────────────────────────────────────────────────────

  describe('validation', () => {
    it('throws 404 for unknown recipe', async () => {
      await expect(
        generateContent({ recipeId: 'nonexistent', context: {} }, tenant)
      ).rejects.toMatchObject({ statusCode: 404 });
    });

    it('throws 422 for missing required context', async () => {
      await expect(
        generateContent({ recipeId: 'branding-receipt', context: { orgName: 'X' } }, tenant)
      ).rejects.toMatchObject({ statusCode: 422 });
    });

    it('throws 400 for T3 recipe via sync endpoint', async () => {
      await expect(
        generateContent({ recipeId: 'email-body', context: { campaignName: 'Test' } }, tenant)
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });
});
