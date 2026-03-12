import type { FastifyRequest, FastifyReply } from 'fastify';
import { cache } from '../cache/index.js';
import { logger as rootLogger } from '../observability/index.js';

const logger = rootLogger.child({ module: 'turnstile' });
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const CACHE_TTL = 300; // 5 minutes

interface TurnstileVerifyResponse {
  success: boolean;
  'error-codes'?: string[];
  challenge_ts?: string;
  hostname?: string;
}

export async function verifyTurnstile(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  if (!secret) {
    return;
  }

  const body = (request.body ?? {}) as Record<string, unknown>;
  const token =
    (body['cfTurnstileResponse'] as string | undefined) ||
    (body['cf-turnstile-response'] as string | undefined) ||
    (request.headers['cf-turnstile-response'] as string | undefined);

  if (!token) {
    return reply.status(403).send({ error: 'Bot verification failed' });
  }

  const cacheKey = `turnstile:${token}`;
  const cached = await cache.get<boolean>(cacheKey);
  if (cached === true) {
    return;
  }

  try {
    const remoteip = request.ip;

    const params = new URLSearchParams({ secret, response: token });
    if (remoteip) params.set('remoteip', remoteip);

    const res = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString(),
    });

    const data = (await res.json()) as TurnstileVerifyResponse;

    if (!data.success) {
      logger.warn({ codes: data['error-codes'] }, 'Turnstile verification failed');
      return reply.status(403).send({ error: 'Bot verification failed' });
    }

    await cache.set(cacheKey, true, CACHE_TTL);
  } catch (err) {
    logger.error({ err }, 'Turnstile verification request failed');
    return reply.status(403).send({ error: 'Bot verification failed' });
  }
}
