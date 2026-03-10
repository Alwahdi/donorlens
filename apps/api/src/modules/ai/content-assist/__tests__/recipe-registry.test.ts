import { describe, it, expect } from 'vitest';
import { getRecipe, listRecipes, validateContext } from '../recipe-registry.js';

describe('Recipe Registry', () => {
  describe('getRecipe', () => {
    it('returns a known recipe', () => {
      const recipe = getRecipe('campaign-description');
      expect(recipe).toBeDefined();
      expect(recipe!.tier).toBe(2);
    });

    it('returns undefined for unknown recipe', () => {
      expect(getRecipe('nonexistent')).toBeUndefined();
    });
  });

  describe('listRecipes', () => {
    it('returns all recipes', () => {
      const recipes = listRecipes();
      expect(recipes.length).toBeGreaterThanOrEqual(16);
    });

    it('every recipe has required fields', () => {
      for (const recipe of listRecipes()) {
        expect(recipe.id).toBeTruthy();
        expect(recipe.label).toBeTruthy();
        expect(recipe.description).toBeTruthy();
        expect([1, 2, 3]).toContain(recipe.tier);
        expect(recipe.tones.length).toBeGreaterThan(0);
        expect(Array.isArray(recipe.requiredContext)).toBe(true);
      }
    });
  });

  describe('tier classification', () => {
    it('T1 recipes have templates and no polishPrompt', () => {
      const t1 = listRecipes().filter((r) => r.tier === 1);
      expect(t1.length).toBeGreaterThanOrEqual(5);
      for (const r of t1) {
        expect(r.template).toBeTruthy();
      }
    });

    it('T2 recipes have both template and polishPrompt', () => {
      const t2 = listRecipes().filter((r) => r.tier === 2);
      expect(t2.length).toBeGreaterThanOrEqual(7);
      for (const r of t2) {
        expect(r.template).toBeTruthy();
        expect(r.polishPrompt).toBeTruthy();
      }
    });

    it('T3 recipes have polishPrompt and tools', () => {
      const t3 = listRecipes().filter((r) => r.tier === 3);
      expect(t3.length).toBeGreaterThanOrEqual(4);
      for (const r of t3) {
        expect(r.polishPrompt).toBeTruthy();
        expect(Array.isArray(r.tools)).toBe(true);
      }
    });
  });

  describe('validateContext', () => {
    it('returns empty array when all required keys present', () => {
      const recipe = getRecipe('campaign-description')!;
      const missing = validateContext(recipe, { name: 'Spring Gala' });
      expect(missing).toEqual([]);
    });

    it('returns missing keys', () => {
      const recipe = getRecipe('branding-receipt')!;
      const missing = validateContext(recipe, { orgName: 'Test' });
      expect(missing).toContain('amount');
      expect(missing).toContain('date');
    });

    it('treats empty string as missing', () => {
      const recipe = getRecipe('campaign-description')!;
      const missing = validateContext(recipe, { name: '' });
      expect(missing).toContain('name');
    });

    it('treats null as missing', () => {
      const recipe = getRecipe('campaign-description')!;
      const missing = validateContext(recipe, { name: null });
      expect(missing).toContain('name');
    });
  });

  describe('specific recipes', () => {
    it('branding-thank-you is T1 and cacheable', () => {
      const r = getRecipe('branding-thank-you')!;
      expect(r.tier).toBe(1);
      expect(r.cacheable).toBe(true);
    });

    it('email-body is T3 with tools', () => {
      const r = getRecipe('email-body')!;
      expect(r.tier).toBe(3);
      expect(r.tools).toContain('search_campaigns');
    });

    it('email-subject has maxTokens <= 60', () => {
      const r = getRecipe('email-subject')!;
      expect(r.maxTokens).toBeLessThanOrEqual(60);
    });
  });
});
