import { Kysely, Selectable, Insertable, Updateable, SelectQueryBuilder } from 'kysely';
import { Database, TableName, db, activeRecords } from './kysely.js';

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginationResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface FilterParams {
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  [key: string]: any;
}

/**
 * Base repository with common CRUD operations
 * All queries automatically exclude soft-deleted records
 */
export abstract class BaseRepository<
  T extends TableName,
  Row = Selectable<Database[T]>,
  InsertRow = Insertable<Database[T]>,
  UpdateRow = Updateable<Database[T]>,
> {
  protected get database(): Kysely<Database> {
    return db;
  }

  constructor(protected readonly tableName: T) {}

  /**
   * Find record by ID (excludes soft-deleted)
   */
  async findById(id: string): Promise<Row | null> {
    const result = await activeRecords(this.tableName)
      .where('id' as any, '=', id)
      .selectAll()
      .executeTakeFirst();

    return (result as Row) || null;
  }

  /**
   * Find all records for an organization (excludes soft-deleted)
   */
  async findByOrganization(organizationId: string): Promise<Row[]> {
    const results = await activeRecords(this.tableName)
      .where('organization_id' as any, '=', organizationId)
      .selectAll()
      .execute();

    return results as Row[];
  }

  /**
   * Find with pagination
   */
  async findPaginated(
    organizationId: string,
    params: PaginationParams = {}
  ): Promise<PaginationResult<Row>> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    // Get total count
    const countResult = await activeRecords(this.tableName)
      .where('organization_id' as any, '=', organizationId)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number(countResult?.count || 0);
    const totalPages = Math.ceil(total / limit);

    // Get paginated data
    const data = await activeRecords(this.tableName)
      .where('organization_id' as any, '=', organizationId)
      .selectAll()
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data: data as Row[],
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  /**
   * Create a new record
   */
  async create(data: InsertRow, userId?: string): Promise<Row> {
    const dataWithTracking = {
      ...data,
      ...(userId && { created_by: userId, updated_by: userId }),
    } as any;

    const result = await this.database
      .insertInto(this.tableName)
      .values(dataWithTracking)
      .returningAll()
      .executeTakeFirstOrThrow();

    return result as Row;
  }

  /**
   * Update a record
   */
  async update(id: string, data: UpdateRow, userId?: string): Promise<Row | null> {
    const dataWithTracking = {
      ...data,
      ...(userId && { updated_by: userId }),
      updated_at: new Date(),
    } as any;

    const result = await (this.database.updateTable(this.tableName) as any)
      .set(dataWithTracking)
      .where('id' as any, '=', id)
      .where('deleted_at' as any, 'is', null)
      .returningAll()
      .executeTakeFirst();

    return (result as Row) || null;
  }

  /**
   * Soft delete a record
   */
  async softDelete(id: string, userId?: string): Promise<boolean> {
    const result = await (this.database.updateTable(this.tableName) as any)
      .set({
        deleted_at: new Date(),
        ...(userId && { updated_by: userId }),
      })
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    return Number(result.numUpdatedRows) > 0;
  }

  /**
   * Restore a soft-deleted record
   */
  async restore(id: string, userId?: string): Promise<boolean> {
    const result = await (this.database.updateTable(this.tableName) as any)
      .set({
        deleted_at: null,
        ...(userId && { updated_by: userId }),
      })
      .where('id', '=', id)
      .where('deleted_at', 'is not', null)
      .executeTakeFirst();

    return Number(result.numUpdatedRows) > 0;
  }

  /**
   * Hard delete (only for soft-deleted records)
   */
  async hardDelete(id: string): Promise<boolean> {
    const result = await (this.database.deleteFrom(this.tableName) as any)
      .where('id', '=', id)
      .where('deleted_at', 'is not', null)
      .executeTakeFirst();

    return Number(result.numDeletedRows) > 0;
  }

  /**
   * Check if record exists
   */
  async exists(id: string): Promise<boolean> {
    const result = await activeRecords(this.tableName)
      .where('id' as any, '=', id)
      .select('id' as any)
      .executeTakeFirst();

    return !!result;
  }

  /**
   * Count records
   */
  async count(organizationId: string): Promise<number> {
    const result = await activeRecords(this.tableName)
      .where('organization_id' as any, '=', organizationId)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    return Number(result?.count || 0);
  }

  /**
   * Batch create
   */
  async createMany(data: InsertRow[], userId?: string): Promise<Row[]> {
    const dataWithTracking = data.map((item) => ({
      ...item,
      ...(userId && { created_by: userId, updated_by: userId }),
    })) as any[];

    const results = await this.database
      .insertInto(this.tableName)
      .values(dataWithTracking)
      .returningAll()
      .execute();

    return results as Row[];
  }

  /**
   * Get query builder for custom queries
   */
  protected query() {
    return activeRecords(this.tableName);
  }
}
