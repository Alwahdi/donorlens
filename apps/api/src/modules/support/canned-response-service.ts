import { randomUUID } from 'crypto';
import { db } from '../../infrastructure/database/index.js';

interface CannedResponseFilters {
  category?: string;
  isShared?: boolean;
}

interface CreateCannedResponseData {
  title: string;
  content: string;
  category?: string;
  shortcutCode?: string;
  createdBy: string;
  isShared?: boolean;
}

interface UpdateCannedResponseData {
  title?: string;
  content?: string;
  category?: string;
  shortcutCode?: string;
  isShared?: boolean;
}

export const cannedResponseService = {
  async list(filters?: CannedResponseFilters) {
    let query = db.selectFrom('supportCannedResponses').selectAll().orderBy('title', 'asc');

    if (filters?.category) {
      query = query.where('category', '=', filters.category);
    }
    if (filters?.isShared !== undefined) {
      query = query.where('is_shared', '=', filters.isShared);
    }

    return query.execute();
  },

  async get(id: string) {
    return db
      .selectFrom('supportCannedResponses')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  },

  async create(data: CreateCannedResponseData) {
    const [response] = await db
      .insertInto('supportCannedResponses')
      .values({
        id: randomUUID(),
        title: data.title,
        content: data.content,
        category: data.category ?? null,
        shortcut_code: data.shortcutCode ?? null,
        created_by: data.createdBy,
        is_shared: data.isShared ?? true,
        created_at: new Date(),
        updated_at: new Date(),
      })
      .returningAll()
      .execute();
    return response;
  },

  async update(id: string, data: UpdateCannedResponseData) {
    const updateData: Record<string, unknown> = { updated_at: new Date() };
    if (data.title !== undefined) updateData.title = data.title;
    if (data.content !== undefined) updateData.content = data.content;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.shortcutCode !== undefined) updateData.shortcut_code = data.shortcutCode;
    if (data.isShared !== undefined) updateData.is_shared = data.isShared;

    const [response] = await db
      .updateTable('supportCannedResponses')
      .set(updateData)
      .where('id', '=', id)
      .returningAll()
      .execute();
    return response ?? null;
  },

  async delete(id: string) {
    const result = await db
      .deleteFrom('supportCannedResponses')
      .where('id', '=', id)
      .executeTakeFirst();
    return Number(result.numDeletedRows) > 0;
  },
};
