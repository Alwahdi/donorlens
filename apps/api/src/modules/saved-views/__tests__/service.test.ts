import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  findByModule: vi.fn(),
  findById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  clearDefaultForModule: vi.fn(),
  reorder: vi.fn(),
}));

import * as repo from '../repository.js';

const mockRepo = repo as unknown as Record<string, ReturnType<typeof vi.fn>>;

const USER_ID = 'user-1';
const ORG_ID = 'org-1';
const VIEW_ID = 'view-1';

const mockRow = {
  id: VIEW_ID,
  userId: USER_ID,
  organizationId: ORG_ID,
  module: 'contacts',
  name: 'Active Donors',
  description: 'Desc',
  state: { filters: { status: 'active' } },
  isDefault: false,
  isShared: false,
  icon: 'users',
  color: '#10b981',
  sortOrder: 0,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-02',
};

describe('saved-views service', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('listViews', () => {
    it('returns mapped views for module', async () => {
      mockRepo.findByModule.mockResolvedValueOnce([mockRow]);
      const { listViews } = await import('../service.js');
      const result = await listViews(USER_ID, ORG_ID, 'contacts');
      expect(result).toHaveLength(1);
      expect(result[0].module).toBe('contacts');
    });

    it('parses string state field', async () => {
      mockRepo.findByModule.mockResolvedValueOnce([
        { ...mockRow, state: JSON.stringify({ x: 1 }) },
      ]);
      const { listViews } = await import('../service.js');
      const result = await listViews(USER_ID, ORG_ID, 'contacts');
      expect(result[0].state).toEqual({ x: 1 });
    });

    it('handles snake_case fields', async () => {
      mockRepo.findByModule.mockResolvedValueOnce([
        {
          id: VIEW_ID,
          user_id: USER_ID,
          organization_id: ORG_ID,
          module: 'contacts',
          name: 'Test',
          state: {},
          is_default: true,
          is_shared: false,
          sort_order: 1,
          created_at: '2026-01-01',
          updated_at: '2026-01-02',
        },
      ]);
      const { listViews } = await import('../service.js');
      const result = await listViews(USER_ID, ORG_ID, 'contacts');
      expect(result[0].isDefault).toBe(true);
      expect(result[0].sortOrder).toBe(1);
    });
  });

  describe('createView', () => {
    it('creates and returns mapped view', async () => {
      mockRepo.create.mockResolvedValueOnce(mockRow);
      const { createView } = await import('../service.js');
      const result = await createView(USER_ID, ORG_ID, {
        module: 'contacts',
        name: 'Active Donors',
        state: { filters: {} },
      } as any);
      expect(mockRepo.create).toHaveBeenCalledWith(
        USER_ID,
        ORG_ID,
        expect.objectContaining({ module: 'contacts' })
      );
      expect(result.id).toBe(VIEW_ID);
    });
  });

  describe('updateView', () => {
    it('updates and returns view', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockRow);
      mockRepo.update.mockResolvedValueOnce({ ...mockRow, name: 'Updated' });
      const { updateView } = await import('../service.js');
      const result = await updateView(USER_ID, ORG_ID, VIEW_ID, { name: 'Updated' } as any);
      expect(result.name).toBe('Updated');
    });

    it('throws when view not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);
      const { updateView } = await import('../service.js');
      await expect(updateView(USER_ID, ORG_ID, VIEW_ID, {} as any)).rejects.toThrow(
        'View not found'
      );
    });

    it('throws when different owner', async () => {
      mockRepo.findById.mockResolvedValueOnce({ ...mockRow, userId: 'other-user' });
      const { updateView } = await import('../service.js');
      await expect(updateView(USER_ID, ORG_ID, VIEW_ID, {} as any)).rejects.toThrow(
        'View not found'
      );
    });

    it('throws when different org (findById filters by org)', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);
      const { updateView } = await import('../service.js');
      await expect(updateView(USER_ID, ORG_ID, VIEW_ID, {} as any)).rejects.toThrow(
        'View not found'
      );
    });

    it('clears default for module when setting isDefault', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockRow);
      mockRepo.update.mockResolvedValueOnce({ ...mockRow, isDefault: true });
      const { updateView } = await import('../service.js');
      await updateView(USER_ID, ORG_ID, VIEW_ID, { isDefault: true } as any);
      expect(mockRepo.clearDefaultForModule).toHaveBeenCalledWith(USER_ID, ORG_ID, 'contacts');
    });
  });

  describe('deleteView', () => {
    it('removes view', async () => {
      mockRepo.findById.mockResolvedValueOnce(mockRow);
      mockRepo.remove.mockResolvedValueOnce(undefined);
      const { deleteView } = await import('../service.js');
      await deleteView(USER_ID, ORG_ID, VIEW_ID);
      expect(mockRepo.remove).toHaveBeenCalledWith(VIEW_ID, ORG_ID);
    });

    it('throws when view not found', async () => {
      mockRepo.findById.mockResolvedValueOnce(null);
      const { deleteView } = await import('../service.js');
      await expect(deleteView(USER_ID, ORG_ID, VIEW_ID)).rejects.toThrow('View not found');
    });

    it('throws when wrong owner', async () => {
      mockRepo.findById.mockResolvedValueOnce({ ...mockRow, userId: 'other' });
      const { deleteView } = await import('../service.js');
      await expect(deleteView(USER_ID, ORG_ID, VIEW_ID)).rejects.toThrow('View not found');
    });
  });

  describe('reorderViews', () => {
    it('reorders and returns updated list', async () => {
      mockRepo.reorder.mockResolvedValueOnce(undefined);
      mockRepo.findByModule.mockResolvedValueOnce([mockRow]);
      const { reorderViews } = await import('../service.js');
      const result = await reorderViews(USER_ID, ORG_ID, 'contacts', ['view-1', 'view-2']);
      expect(mockRepo.reorder).toHaveBeenCalledWith(['view-1', 'view-2'], ORG_ID);
      expect(result).toHaveLength(1);
    });
  });
});
