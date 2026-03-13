import type { FastifyRequest, FastifyReply } from 'fastify';
import { pool } from '../database/client.js';
import { isPlatformAdmin } from './platform-admin.js';

export type SupportRole = 'agent' | 'manager';

const CACHE_PREFIX = 'support_agent:';
const CACHE_TTL = 300;

let _redis: any = null;

export function initSupportRoleCache(redis: any): void {
  _redis = redis;
}

export async function getSupportRole(userId: string): Promise<SupportRole | null> {
  if (_redis) {
    const cached = await _redis.get(`${CACHE_PREFIX}${userId}`);
    if (cached === 'agent' || cached === 'manager') return cached;
    if (cached === 'none') return null;
  }

  const result = await pool.query(
    'SELECT role FROM support_agents WHERE user_id = $1 AND is_available = true LIMIT 1',
    [userId]
  );

  const role = result.rows.length > 0 ? (result.rows[0].role as SupportRole) : null;

  if (_redis) {
    await _redis.set(`${CACHE_PREFIX}${userId}`, role ?? 'none', 'EX', CACHE_TTL);
  }

  return role;
}

export function requireSupportAgent(minRole: SupportRole = 'agent') {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const user = request.user as any;
    if (!user?.id) {
      return reply.status(401).send({
        error: { message: 'Authentication required', code: 'AUTHENTICATION_REQUIRED' },
      });
    }

    if (await isPlatformAdmin(user.id)) return;

    const role = await getSupportRole(user.id);

    if (!role) {
      return reply.status(403).send({
        error: { message: 'Support agent access required', code: 'SUPPORT_AGENT_REQUIRED' },
      });
    }

    if (minRole === 'manager' && role !== 'manager') {
      return reply.status(403).send({
        error: { message: 'Support manager access required', code: 'SUPPORT_MANAGER_REQUIRED' },
      });
    }

    (request as any).supportRole = role;
  };
}
