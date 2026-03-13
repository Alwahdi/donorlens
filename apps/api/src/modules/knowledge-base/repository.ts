import { randomUUID } from 'crypto';
import { db } from '../../infrastructure/database/index.js';
import type {
  CreateCategoryDto,
  UpdateCategoryDto,
  CreateArticleDto,
  UpdateArticleDto,
  ArticleFiltersDto,
} from './validation.js';

export class KBRepository {
  // ─── Categories ───────────────────────────────────────────────────────────────

  async listCategories() {
    return db
      .selectFrom('knowledgeBaseCategories')
      .selectAll()
      .orderBy('sort_order', 'asc')
      .orderBy('name', 'asc')
      .execute();
  }

  async getCategory(id: string) {
    return db
      .selectFrom('knowledgeBaseCategories')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async createCategory(data: CreateCategoryDto) {
    const id = randomUUID();
    const now = new Date();

    return db
      .insertInto('knowledgeBaseCategories')
      .values({
        id,
        name: data.name,
        slug: data.slug,
        description: data.description ?? null,
        icon: data.icon ?? null,
        sort_order: data.sortOrder,
        created_at: now,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async updateCategory(id: string, data: UpdateCategoryDto) {
    const updates: Record<string, any> = {};
    if (data.name !== undefined) updates.name = data.name;
    if (data.slug !== undefined) updates.slug = data.slug;
    if (data.description !== undefined) updates.description = data.description;
    if (data.icon !== undefined) updates.icon = data.icon;
    if (data.sortOrder !== undefined) updates.sort_order = data.sortOrder;

    if (Object.keys(updates).length === 0) {
      return this.getCategory(id);
    }

    return db
      .updateTable('knowledgeBaseCategories')
      .set(updates)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async deleteCategory(id: string) {
    const result = await db
      .deleteFrom('knowledgeBaseCategories')
      .where('id', '=', id)
      .executeTakeFirst();
    return (result.numDeletedRows ?? 0n) > 0n;
  }

  // ─── Articles ─────────────────────────────────────────────────────────────────

  async listArticles(filters: ArticleFiltersDto & { status?: string }) {
    const limit = filters.limit ?? 20;
    const page = filters.page ?? 1;
    const offset = (page - 1) * limit;

    let query = db.selectFrom('knowledgeBaseArticles').selectAll();

    if (filters.status) {
      query = query.where('status', '=', filters.status);
    }

    if (filters.category) {
      query = query.where('category_id', '=', filters.category);
    }

    if (filters.search) {
      const term = `%${filters.search}%`;
      query = query.where((eb) =>
        eb.or([
          eb('title', 'ilike', term),
          eb('content', 'ilike', term),
          eb('excerpt', 'ilike', term),
        ])
      );
    }

    const countResult = await db
      .selectFrom(query.as('filtered'))
      .select(db.fn.countAll<number>().as('total'))
      .executeTakeFirst();

    const total = Number(countResult?.total ?? 0);

    const data = await query.orderBy('created_at', 'desc').limit(limit).offset(offset).execute();

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getArticleBySlug(slug: string) {
    return db
      .selectFrom('knowledgeBaseArticles')
      .selectAll()
      .where('slug', '=', slug)
      .executeTakeFirst();
  }

  async getArticleById(id: string) {
    return db
      .selectFrom('knowledgeBaseArticles')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async createArticle(data: CreateArticleDto, authorId: string | null) {
    const id = randomUUID();
    const now = new Date();

    return db
      .insertInto('knowledgeBaseArticles')
      .values({
        id,
        category_id: data.categoryId ?? null,
        title: data.title,
        slug: data.slug,
        content: data.content,
        excerpt: data.excerpt ?? null,
        author_id: authorId,
        status: data.status,
        tags: data.tags,
        view_count: 0,
        helpful_count: 0,
        not_helpful_count: 0,
        created_at: now,
        updated_at: now,
        published_at: data.status === 'published' ? now : null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async updateArticle(id: string, data: UpdateArticleDto) {
    const updates: Record<string, any> = { updated_at: new Date() };
    if (data.categoryId !== undefined) updates.category_id = data.categoryId;
    if (data.title !== undefined) updates.title = data.title;
    if (data.slug !== undefined) updates.slug = data.slug;
    if (data.content !== undefined) updates.content = data.content;
    if (data.excerpt !== undefined) updates.excerpt = data.excerpt;
    if (data.status !== undefined) updates.status = data.status;
    if (data.tags !== undefined) updates.tags = data.tags;

    return db
      .updateTable('knowledgeBaseArticles')
      .set(updates)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async deleteArticle(id: string) {
    const result = await db
      .deleteFrom('knowledgeBaseArticles')
      .where('id', '=', id)
      .executeTakeFirst();
    return (result.numDeletedRows ?? 0n) > 0n;
  }

  async incrementViewCount(id: string) {
    await db
      .updateTable('knowledgeBaseArticles')
      .set((eb) => ({ view_count: eb('view_count', '+', 1) }))
      .where('id', '=', id)
      .execute();
  }

  async recordFeedback(id: string, helpful: boolean) {
    const column = helpful ? 'helpful_count' : 'not_helpful_count';
    await db
      .updateTable('knowledgeBaseArticles')
      .set((eb) => ({ [column]: eb(column, '+', 1) }))
      .where('id', '=', id)
      .execute();
  }

  async publishArticle(id: string) {
    return db
      .updateTable('knowledgeBaseArticles')
      .set({
        status: 'published',
        published_at: new Date(),
        updated_at: new Date(),
      })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async archiveArticle(id: string) {
    return db
      .updateTable('knowledgeBaseArticles')
      .set({
        status: 'archived',
        updated_at: new Date(),
      })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async searchArticles(query: string) {
    const term = `%${query}%`;
    return db
      .selectFrom('knowledgeBaseArticles')
      .selectAll()
      .where('status', '=', 'published')
      .where((eb) =>
        eb.or([
          eb('title', 'ilike', term),
          eb('content', 'ilike', term),
          eb('excerpt', 'ilike', term),
        ])
      )
      .orderBy('view_count', 'desc')
      .limit(20)
      .execute();
  }
}

export const kbRepository = new KBRepository();
