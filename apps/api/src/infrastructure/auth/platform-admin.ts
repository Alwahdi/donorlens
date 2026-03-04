import type { FastifyRequest, FastifyReply } from 'fastify';
import { pool } from '../database/client.js';
import { logger } from '../observability/index.js';

const ADMIN_CACHE_PREFIX = 'platform_admin:';
const ADMIN_CACHE_TTL = 300; // 5 minutes

let _redis: any = null;

export function initPlatformAdminCache(redis: any): void {
  _redis = redis;
}

export async function isPlatformAdmin(userId: string): Promise<boolean> {
  if (_redis) {
    const cached = await _redis.get(`${ADMIN_CACHE_PREFIX}${userId}`);
    if (cached === '1') return true;
    if (cached === '0') return false;
  }

  const result = await pool.query(
    'SELECT 1 FROM platform_admins WHERE user_id = $1 LIMIT 1',
    [userId]
  );

  const isAdmin = result.rows.length > 0;

  if (_redis) {
    await _redis.set(
      `${ADMIN_CACHE_PREFIX}${userId}`,
      isAdmin ? '1' : '0',
      'EX',
      ADMIN_CACHE_TTL
    );
  }

  return isAdmin;
}

export async function seedPlatformAdmins(emails: string): Promise<void> {
  const adminEmails = emails
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (adminEmails.length === 0) return;

  const { rows: existingAdmins } = await pool.query(
    'SELECT 1 FROM platform_admins LIMIT 1'
  );

  if (existingAdmins.length > 0) {
    logger.debug('Platform admins already exist, skipping seed');
    return;
  }

  for (const email of adminEmails) {
    const { rows } = await pool.query(
      'SELECT id FROM users WHERE LOWER(email) = $1',
      [email]
    );

    if (rows.length === 0) {
      logger.warn({ email }, 'Seed admin email not found in users table — will retry on next startup');
      continue;
    }

    await pool.query(
      `INSERT INTO platform_admins (user_id, notes) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING`,
      [rows[0].id, 'Auto-seeded via SEED_ADMIN_EMAILS']
    );

    logger.info({ email }, 'Platform admin seeded');
  }
}

export async function requirePlatformAdmin(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const user = request.user as any;
  if (!user?.id) {
    return reply.status(401).send({
      error: { message: 'Authentication required', code: 'AUTHENTICATION_REQUIRED' },
    });
  }

  const isAdmin = await isPlatformAdmin(user.id);
  if (!isAdmin) {
    return reply.status(403).send({
      error: { message: 'Platform administrator access required', code: 'PLATFORM_ADMIN_REQUIRED' },
    });
  }
}
