import { KBRepository, kbRepository } from './repository.js';
import { NotFoundError } from '../../infrastructure/errors/index.js';
import type {
  CreateCategoryDto,
  UpdateCategoryDto,
  CreateArticleDto,
  UpdateArticleDto,
  ArticleFiltersDto,
} from './validation.js';

export class KBService {
  constructor(private readonly repository: KBRepository = kbRepository) {}

  // ─── Categories ───────────────────────────────────────────────────────────────

  async listCategories() {
    return this.repository.listCategories();
  }

  async getCategory(id: string) {
    const category = await this.repository.getCategory(id);
    if (!category) {
      throw new NotFoundError('Category not found', 'KB_CATEGORY_NOT_FOUND');
    }
    return category;
  }

  async createCategory(data: CreateCategoryDto) {
    return this.repository.createCategory(data);
  }

  async updateCategory(id: string, data: UpdateCategoryDto) {
    const updated = await this.repository.updateCategory(id, data);
    if (!updated) {
      throw new NotFoundError('Category not found', 'KB_CATEGORY_NOT_FOUND');
    }
    return updated;
  }

  async deleteCategory(id: string) {
    const deleted = await this.repository.deleteCategory(id);
    if (!deleted) {
      throw new NotFoundError('Category not found', 'KB_CATEGORY_NOT_FOUND');
    }
  }

  // ─── Articles ─────────────────────────────────────────────────────────────────

  async listPublishedArticles(filters: ArticleFiltersDto) {
    return this.repository.listArticles({ ...filters, status: 'published' });
  }

  async listAllArticles(filters: ArticleFiltersDto) {
    return this.repository.listArticles(filters);
  }

  async getPublishedArticleBySlug(slug: string) {
    const article = await this.repository.getArticleBySlug(slug);
    if (!article || article.status !== 'published') {
      throw new NotFoundError('Article not found', 'KB_ARTICLE_NOT_FOUND');
    }
    await this.repository.incrementViewCount(article.id);
    return article;
  }

  async getArticleById(id: string) {
    const article = await this.repository.getArticleById(id);
    if (!article) {
      throw new NotFoundError('Article not found', 'KB_ARTICLE_NOT_FOUND');
    }
    return article;
  }

  async createArticle(data: CreateArticleDto, authorId: string) {
    return this.repository.createArticle(data, authorId);
  }

  async updateArticle(id: string, data: UpdateArticleDto) {
    const updated = await this.repository.updateArticle(id, data);
    if (!updated) {
      throw new NotFoundError('Article not found', 'KB_ARTICLE_NOT_FOUND');
    }
    return updated;
  }

  async deleteArticle(id: string) {
    const deleted = await this.repository.deleteArticle(id);
    if (!deleted) {
      throw new NotFoundError('Article not found', 'KB_ARTICLE_NOT_FOUND');
    }
  }

  async recordFeedback(id: string, helpful: boolean) {
    const article = await this.repository.getArticleById(id);
    if (!article) {
      throw new NotFoundError('Article not found', 'KB_ARTICLE_NOT_FOUND');
    }
    await this.repository.recordFeedback(id, helpful);
  }

  async publishArticle(id: string) {
    const article = await this.repository.publishArticle(id);
    if (!article) {
      throw new NotFoundError('Article not found', 'KB_ARTICLE_NOT_FOUND');
    }
    return article;
  }

  async archiveArticle(id: string) {
    const article = await this.repository.archiveArticle(id);
    if (!article) {
      throw new NotFoundError('Article not found', 'KB_ARTICLE_NOT_FOUND');
    }
    return article;
  }

  async searchArticles(query: string) {
    return this.repository.searchArticles(query);
  }
}

export const kbService = new KBService();
