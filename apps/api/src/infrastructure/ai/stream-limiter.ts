/**
 * Concurrent Stream Limiter
 *
 * Prevents a single user from opening too many simultaneous AI streams.
 * Uses Redis for distributed state tracking.
 */

import { cache } from '../cache/redis.js';
import { logger } from '../observability/logger.js';

const MAX_CONCURRENT_STREAMS = 2;
const STREAM_TTL_SECONDS = 130; // Slightly above REQUEST_TIMEOUT_MS (120s)

function streamKey(userId: string): string {
  return `ai:streams:active:${userId}`;
}

export interface StreamLimiterResult {
  allowed: boolean;
  activeCount: number;
  streamId: string;
}

class StreamLimiter {
  /**
   * Try to acquire a stream slot. Returns allowed=false if user is at max concurrent streams.
   */
  async acquire(userId: string): Promise<StreamLimiterResult> {
    const key = streamKey(userId);
    const streamId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      // Get current active streams
      const raw = await cache.get<string[]>(key);
      const activeStreams = raw ?? [];

      if (activeStreams.length >= MAX_CONCURRENT_STREAMS) {
        logger.warn(
          { userId, activeCount: activeStreams.length, max: MAX_CONCURRENT_STREAMS },
          'Concurrent stream limit reached'
        );
        return { allowed: false, activeCount: activeStreams.length, streamId };
      }

      // Add this stream
      activeStreams.push(streamId);
      await cache.set(key, activeStreams, STREAM_TTL_SECONDS);

      return { allowed: true, activeCount: activeStreams.length, streamId };
    } catch (err) {
      // If Redis is down, allow the request (fail open)
      logger.error({ err, userId }, 'Stream limiter error — failing open');
      return { allowed: true, activeCount: 0, streamId };
    }
  }

  /**
   * Release a stream slot when the stream ends.
   */
  async release(userId: string, streamId: string): Promise<void> {
    const key = streamKey(userId);

    try {
      const raw = await cache.get<string[]>(key);
      if (!raw) return;

      const remaining = raw.filter((id) => id !== streamId);
      if (remaining.length === 0) {
        await cache.del(key);
      } else {
        await cache.set(key, remaining, STREAM_TTL_SECONDS);
      }
    } catch (err) {
      logger.error({ err, userId, streamId }, 'Stream limiter release error');
    }
  }
}

export const streamLimiter = new StreamLimiter();
