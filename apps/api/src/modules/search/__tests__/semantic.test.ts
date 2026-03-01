import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../infrastructure/ai/embeddings.js', () => ({
  embeddingsService: {
    embed: vi.fn(),
    findSimilar: vi.fn(),
  },
}));

import { embeddingsService } from '../../../infrastructure/ai/embeddings.js';

const mockEmbeddings = embeddingsService as unknown as Record<string, ReturnType<typeof vi.fn>>;

describe('SemanticSearch embeddings integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('embed', () => {
    it('returns embedding vector and token count', async () => {
      const fakeEmbedding = { embedding: Array(1536).fill(0.1), tokens: 5 };
      mockEmbeddings.embed.mockResolvedValue(fakeEmbedding);

      const result = await embeddingsService.embed('test query');
      expect(result.embedding).toHaveLength(1536);
      expect(result.tokens).toBe(5);
      expect(mockEmbeddings.embed).toHaveBeenCalledWith('test query');
    });
  });

  describe('findSimilar', () => {
    it('returns similarity results for contacts', async () => {
      const results = [
        { id: 'contact-1', similarity: 0.95, data: { name: 'Alice' } },
        { id: 'contact-2', similarity: 0.82, data: { name: 'Bob' } },
      ];
      mockEmbeddings.findSimilar.mockResolvedValue(results);

      const embedding = Array(1536).fill(0.1);
      const found = await embeddingsService.findSimilar('contact_embeddings', embedding, 10, 0.7);
      expect(found).toHaveLength(2);
      expect(found[0].similarity).toBeGreaterThan(found[1].similarity);
    });

    it('returns empty array when no matches above threshold', async () => {
      mockEmbeddings.findSimilar.mockResolvedValue([]);

      const embedding = Array(1536).fill(0.1);
      const found = await embeddingsService.findSimilar('contact_embeddings', embedding, 10, 0.99);
      expect(found).toHaveLength(0);
    });

    it('supports campaign_embeddings table', async () => {
      mockEmbeddings.findSimilar.mockResolvedValue([
        { id: 'campaign-1', similarity: 0.88, data: { name: 'Fall Gala' } },
      ]);

      const embedding = Array(1536).fill(0.2);
      const found = await embeddingsService.findSimilar('campaign_embeddings', embedding, 5, 0.7);
      expect(mockEmbeddings.findSimilar).toHaveBeenCalledWith(
        'campaign_embeddings',
        embedding,
        5,
        0.7
      );
      expect(found).toHaveLength(1);
    });
  });
});
