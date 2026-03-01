/**
 * Database Client Adapter
 *
 * Provides a simple query interface for services that use raw SQL.
 * Uses the existing PostgreSQL pool under the hood.
 */

import { pool } from './client.js';

export interface DatabaseConnection {
  query<T = any>(text: string, params?: any[]): Promise<{ rows: T[]; rowCount: number }>;
}

export const dbClient: DatabaseConnection = {
  async query<T = any>(text: string, params?: any[]): Promise<{ rows: T[]; rowCount: number }> {
    const result = await pool.query(text, params);
    return {
      rows: result.rows as T[],
      rowCount: result.rowCount || 0,
    };
  },
};
