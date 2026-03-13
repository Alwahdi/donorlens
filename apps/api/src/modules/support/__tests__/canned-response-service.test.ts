import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockDb = {
  selectFrom: vi.fn(),
  insertInto: vi.fn(),
  updateTable: vi.fn(),
  deleteFrom: vi.fn(),
};

vi.mock('../../../infrastructure/database/index.js', () => ({
  db: new Proxy(
    {},
    {
      get: (_, prop) => (mockDb as any)[prop],
    }
  ),
}));

import { cannedResponseService } from '../canned-response-service.js';

beforeEach(() => vi.clearAllMocks());

function mockSelectChain(result: unknown) {
  const chain = {
    selectAll: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue(Array.isArray(result) ? result : []),
    executeTakeFirst: vi.fn().mockResolvedValue(Array.isArray(result) ? result[0] : result),
  };
  mockDb.selectFrom.mockReturnValue(chain);
  return chain;
}

describe('cannedResponseService', () => {
  describe('list', () => {
    it('returns all canned responses without filters', async () => {
      const responses = [
        { id: 'cr-1', title: 'Greeting', content: 'Hello!' },
        { id: 'cr-2', title: 'Closing', content: 'Thanks!' },
      ];
      mockSelectChain(responses);

      const result = await cannedResponseService.list();
      expect(result).toEqual(responses);
      expect(mockDb.selectFrom).toHaveBeenCalledWith('supportCannedResponses');
    });

    it('filters by category when provided', async () => {
      const chain = mockSelectChain([]);

      await cannedResponseService.list({ category: 'billing' });
      expect(chain.where).toHaveBeenCalledWith('category', '=', 'billing');
    });

    it('filters by isShared when provided', async () => {
      const chain = mockSelectChain([]);

      await cannedResponseService.list({ isShared: true });
      expect(chain.where).toHaveBeenCalledWith('is_shared', '=', true);
    });

    it('applies both filters together', async () => {
      const chain = mockSelectChain([]);

      await cannedResponseService.list({ category: 'technical', isShared: false });
      expect(chain.where).toHaveBeenCalledTimes(2);
    });
  });

  describe('get', () => {
    it('returns canned response by id', async () => {
      const response = { id: 'cr-1', title: 'Greeting', content: 'Hello!' };
      mockSelectChain(response);

      const result = await cannedResponseService.get('cr-1');
      expect(result).toEqual(response);
    });

    it('returns undefined when not found', async () => {
      mockSelectChain(undefined);

      const result = await cannedResponseService.get('nonexistent');
      expect(result).toBeUndefined();
    });
  });

  describe('create', () => {
    it('inserts with all fields and returns created response', async () => {
      const created = {
        id: 'cr-new',
        title: 'Welcome',
        content: 'Welcome to DonorLens!',
        category: 'onboarding',
        shortcut_code: '/welcome',
        created_by: 'admin-1',
        is_shared: true,
      };

      const chain = {
        values: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([created]),
      };
      mockDb.insertInto.mockReturnValue(chain);

      const result = await cannedResponseService.create({
        title: 'Welcome',
        content: 'Welcome to DonorLens!',
        category: 'onboarding',
        shortcutCode: '/welcome',
        createdBy: 'admin-1',
        isShared: true,
      });

      expect(result).toEqual(created);
      expect(mockDb.insertInto).toHaveBeenCalledWith('supportCannedResponses');

      const valuesArg = chain.values.mock.calls[0][0];
      expect(valuesArg.title).toBe('Welcome');
      expect(valuesArg.content).toBe('Welcome to DonorLens!');
      expect(valuesArg.category).toBe('onboarding');
      expect(valuesArg.shortcut_code).toBe('/welcome');
      expect(valuesArg.created_by).toBe('admin-1');
      expect(valuesArg.is_shared).toBe(true);
      expect(valuesArg.id).toBeDefined();
      expect(valuesArg.created_at).toBeInstanceOf(Date);
      expect(valuesArg.updated_at).toBeInstanceOf(Date);
    });

    it('defaults optional fields to null/true', async () => {
      const chain = {
        values: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([{ id: 'cr-new' }]),
      };
      mockDb.insertInto.mockReturnValue(chain);

      await cannedResponseService.create({
        title: 'Simple',
        content: 'Simple response',
        createdBy: 'admin-1',
      });

      const valuesArg = chain.values.mock.calls[0][0];
      expect(valuesArg.category).toBeNull();
      expect(valuesArg.shortcut_code).toBeNull();
      expect(valuesArg.is_shared).toBe(true);
    });
  });

  describe('update', () => {
    it('updates partial fields and returns updated response', async () => {
      const updated = { id: 'cr-1', title: 'Updated Title', content: 'Hello!' };
      const chain = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([updated]),
      };
      mockDb.updateTable.mockReturnValue(chain);

      const result = await cannedResponseService.update('cr-1', { title: 'Updated Title' });
      expect(result).toEqual(updated);

      const setArg = chain.set.mock.calls[0][0];
      expect(setArg.title).toBe('Updated Title');
      expect(setArg.updated_at).toBeInstanceOf(Date);
    });

    it('maps shortcutCode to shortcut_code and isShared to is_shared', async () => {
      const chain = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([{ id: 'cr-1' }]),
      };
      mockDb.updateTable.mockReturnValue(chain);

      await cannedResponseService.update('cr-1', { shortcutCode: '/hi', isShared: false });

      const setArg = chain.set.mock.calls[0][0];
      expect(setArg.shortcut_code).toBe('/hi');
      expect(setArg.is_shared).toBe(false);
    });

    it('returns null when record not found (no rows returned)', async () => {
      const chain = {
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([]),
      };
      mockDb.updateTable.mockReturnValue(chain);

      const result = await cannedResponseService.update('nonexistent', { title: 'X' });
      expect(result).toBeNull();
    });
  });

  describe('delete', () => {
    it('returns true when row was deleted', async () => {
      const chain = {
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue({ numDeletedRows: 1n }),
      };
      mockDb.deleteFrom.mockReturnValue(chain);

      const result = await cannedResponseService.delete('cr-1');
      expect(result).toBe(true);
    });

    it('returns false when no row was deleted', async () => {
      const chain = {
        where: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue({ numDeletedRows: 0n }),
      };
      mockDb.deleteFrom.mockReturnValue(chain);

      const result = await cannedResponseService.delete('nonexistent');
      expect(result).toBe(false);
    });
  });
});
