import { db } from './kysely.js';
import type { Database } from './kysely.js';
import type { Transaction } from 'kysely';

/**
 * Execute a callback within a Kysely transaction.
 * If the callback throws, the transaction is rolled back.
 */
export async function withTransaction<T>(
  fn: (trx: Transaction<Database>) => Promise<T>
): Promise<T> {
  return db.transaction().execute(fn);
}
