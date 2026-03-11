import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../repository.js', () => ({
  findLayout: vi.fn(),
  upsertLayout: vi.fn(),
  deleteLayout: vi.fn(),
  findUserTemplates: vi.fn(),
  saveTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
}));

vi.mock('../types.js', () => ({
  DEFAULT_LAYOUT: { widgets: [{ id: 'w1', type: 'kpi' }], globalFilters: {}, isDefault: true },
  BUILT_IN_TEMPLATES: [
    {
      id: 'tpl-fundraising',
      name: 'Fundraising',
      description: '',
      category: 'fundraising',
      widgets: [{ id: 'w-f1', type: 'chart' }],
      isBuiltIn: true,
    },
    {
      id: 'tpl-events',
      name: 'Events',
      description: '',
      category: 'events',
      widgets: [{ id: 'w-e1', type: 'list' }],
      isBuiltIn: true,
    },
  ],
}));

import * as repo from '../repository.js';
import { DEFAULT_LAYOUT, BUILT_IN_TEMPLATES } from '../types.js';

const mockRepo = repo as unknown as Record<string, ReturnType<typeof vi.fn>>;

const USER_ID = 'user-1';
const ORG_ID = 'org-1';

const mockRow = {
  id: 'layout-1',
  userId: USER_ID,
  organizationId: ORG_ID,
  name: 'My Layout',
  widgets: [{ id: 'w1', type: 'kpi' }],
  globalFilters: { dateRange: '30d' },
  isDefault: false,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-02',
};

describe('dashboard-layout service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getLayout', () => {
    it('returns mapped layout when found', async () => {
      mockRepo.findLayout.mockResolvedValueOnce(mockRow);

      const { getLayout } = await import('../service.js');
      const result = await getLayout(USER_ID, ORG_ID);

      expect(result.id).toBe('layout-1');
      expect(result.widgets).toEqual([{ id: 'w1', type: 'kpi' }]);
      expect(result.globalFilters).toEqual({ dateRange: '30d' });
    });

    it('returns default layout when not found', async () => {
      mockRepo.findLayout.mockResolvedValueOnce(null);

      const { getLayout } = await import('../service.js');
      const result = await getLayout(USER_ID, ORG_ID);

      expect(result.id).toBe('default');
      expect(result.userId).toBe(USER_ID);
      expect(result.organizationId).toBe(ORG_ID);
      expect(result.widgets).toEqual(DEFAULT_LAYOUT.widgets);
    });

    it('parses string widgets field', async () => {
      mockRepo.findLayout.mockResolvedValueOnce({
        ...mockRow,
        widgets: JSON.stringify([{ id: 'w2', type: 'chart' }]),
      });

      const { getLayout } = await import('../service.js');
      const result = await getLayout(USER_ID, ORG_ID);

      expect(result.widgets).toEqual([{ id: 'w2', type: 'chart' }]);
    });

    it('parses string globalFilters field', async () => {
      mockRepo.findLayout.mockResolvedValueOnce({
        ...mockRow,
        globalFilters: JSON.stringify({ range: '7d' }),
      });

      const { getLayout } = await import('../service.js');
      const result = await getLayout(USER_ID, ORG_ID);

      expect(result.globalFilters).toEqual({ range: '7d' });
    });

    it('handles snake_case fields', async () => {
      mockRepo.findLayout.mockResolvedValueOnce({
        id: 'layout-2',
        user_id: USER_ID,
        organization_id: ORG_ID,
        name: 'snake',
        widgets: [],
        global_filters: {},
        is_default: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-02',
      });

      const { getLayout } = await import('../service.js');
      const result = await getLayout(USER_ID, ORG_ID);

      expect(result.userId).toBe(USER_ID);
      expect(result.organizationId).toBe(ORG_ID);
      expect(result.isDefault).toBe(true);
    });
  });

  describe('saveLayout', () => {
    it('upserts and returns mapped layout', async () => {
      mockRepo.upsertLayout.mockResolvedValueOnce(mockRow);

      const { saveLayout } = await import('../service.js');
      const result = await saveLayout(USER_ID, ORG_ID, [{ id: 'w1', type: 'kpi' }] as any, {});

      expect(mockRepo.upsertLayout).toHaveBeenCalledWith(
        USER_ID,
        ORG_ID,
        [{ id: 'w1', type: 'kpi' }],
        {}
      );
      expect(result.id).toBe('layout-1');
    });
  });

  describe('resetToDefault', () => {
    it('deletes layout and returns default', async () => {
      mockRepo.deleteLayout.mockResolvedValueOnce(undefined);

      const { resetToDefault } = await import('../service.js');
      const result = await resetToDefault(USER_ID, ORG_ID);

      expect(mockRepo.deleteLayout).toHaveBeenCalledWith(USER_ID, ORG_ID);
      expect(result.id).toBe('default');
      expect(result.widgets).toEqual(DEFAULT_LAYOUT.widgets);
    });
  });

  describe('listTemplates', () => {
    it('returns built-in + user templates', async () => {
      mockRepo.findUserTemplates.mockResolvedValueOnce([
        {
          id: 'custom-1',
          name: 'template:My Custom',
          widgets: [],
          globalFilters: { description: 'Custom desc' },
          createdAt: '2026-01-01',
          updatedAt: '2026-01-02',
        },
      ]);

      const { listTemplates } = await import('../service.js');
      const result = await listTemplates(USER_ID, ORG_ID);

      expect(result.length).toBe(BUILT_IN_TEMPLATES.length + 1);
      expect(result[result.length - 1].name).toBe('My Custom');
      expect(result[result.length - 1].description).toBe('Custom desc');
      expect(result[result.length - 1].isBuiltIn).toBe(false);
    });

    it('returns only built-ins when no user templates', async () => {
      mockRepo.findUserTemplates.mockResolvedValueOnce([]);

      const { listTemplates } = await import('../service.js');
      const result = await listTemplates(USER_ID, ORG_ID);

      expect(result.length).toBe(BUILT_IN_TEMPLATES.length);
    });
  });

  describe('saveAsTemplate', () => {
    it('saves current layout as template', async () => {
      mockRepo.findLayout.mockResolvedValueOnce(mockRow);
      mockRepo.saveTemplate.mockResolvedValueOnce({
        id: 'tpl-new',
        name: 'template:My Template',
        widgets: mockRow.widgets,
        globalFilters: { description: 'Desc' },
        createdAt: '2026-01-01',
        updatedAt: '2026-01-02',
      });

      const { saveAsTemplate } = await import('../service.js');
      const result = await saveAsTemplate(USER_ID, ORG_ID, 'My Template', 'Desc');

      expect(mockRepo.saveTemplate).toHaveBeenCalledWith(
        USER_ID,
        ORG_ID,
        'My Template',
        'Desc',
        mockRow.widgets
      );
      expect(result.name).toBe('My Template');
    });
  });

  describe('deleteTemplate', () => {
    it('delegates to repository', async () => {
      mockRepo.deleteTemplate.mockResolvedValueOnce(undefined);

      const { deleteTemplate } = await import('../service.js');
      await deleteTemplate(USER_ID, ORG_ID, 'My Template');

      expect(mockRepo.deleteTemplate).toHaveBeenCalledWith(USER_ID, ORG_ID, 'My Template');
    });
  });

  describe('applyTemplate', () => {
    it('applies built-in template', async () => {
      mockRepo.upsertLayout.mockResolvedValueOnce({
        ...mockRow,
        widgets: BUILT_IN_TEMPLATES[0].widgets,
      });

      const { applyTemplate } = await import('../service.js');
      const result = await applyTemplate(USER_ID, ORG_ID, 'tpl-fundraising');

      expect(mockRepo.upsertLayout).toHaveBeenCalledWith(
        USER_ID,
        ORG_ID,
        BUILT_IN_TEMPLATES[0].widgets,
        {}
      );
    });

    it('applies user template', async () => {
      mockRepo.findUserTemplates.mockResolvedValueOnce([
        {
          id: 'custom-1',
          name: 'template:Custom',
          widgets: [{ id: 'cw', type: 'ai' }],
          globalFilters: {},
          createdAt: '2026-01-01',
          updatedAt: '2026-01-02',
        },
      ]);
      mockRepo.upsertLayout.mockResolvedValueOnce(mockRow);

      const { applyTemplate } = await import('../service.js');
      await applyTemplate(USER_ID, ORG_ID, 'custom-1');

      expect(mockRepo.upsertLayout).toHaveBeenCalled();
    });

    it('throws when template not found', async () => {
      mockRepo.findUserTemplates.mockResolvedValueOnce([]);

      const { applyTemplate } = await import('../service.js');
      await expect(applyTemplate(USER_ID, ORG_ID, 'nonexistent')).rejects.toThrow(
        'Template not found'
      );
    });
  });
});
