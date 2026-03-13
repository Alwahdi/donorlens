import { FastifyInstance } from 'fastify';
import { Server } from 'socket.io';
import { logger } from '../infrastructure/observability/index.js';
import { verifyTokenAsync, mapPayloadToUser } from '../infrastructure/auth/jwt.js';

let io: Server | null = null;

// ── Presence tracking ─────────────────────────────────────────────
interface PresenceEntry {
  userId: string;
  userName: string;
  entityType: string;
  entityId: string;
  joinedAt: number;
}

// orgId → Map<socketId, PresenceEntry>
const presenceByOrg = new Map<string, Map<string, PresenceEntry>>();

function getOrgPresence(orgId: string): Map<string, PresenceEntry> {
  let map = presenceByOrg.get(orgId);
  if (!map) {
    map = new Map();
    presenceByOrg.set(orgId, map);
  }
  return map;
}

function broadcastPresence(orgId: string) {
  if (!io) return;
  const map = getOrgPresence(orgId);
  const viewers: Record<string, { userId: string; userName: string }[]> = {};

  for (const entry of map.values()) {
    const key = `${entry.entityType}:${entry.entityId}`;
    if (!viewers[key]) viewers[key] = [];
    viewers[key].push({ userId: entry.userId, userName: entry.userName });
  }

  io.to(`org:${orgId}`).emit('presence:update', viewers);
}

// Reuse the same origins the HTTP server trusts
function getAllowedOrigins(): string[] {
  const env = process.env;
  return [
    'http://localhost:3000',
    'http://localhost:3002',
    'http://localhost:3003',
    env.FRONTEND_URL,
    env.ORG_WEB_URL,
    ...(env.CORS_ORIGINS?.split(',').map((s) => s.trim()) ?? []),
    ...(env.ALLOWED_ORIGINS?.split(',').map((s) => s.trim()) ?? []),
  ].filter(Boolean) as string[];
}

export async function initSocketIO(fastify: FastifyInstance) {
  const allowedOrigins = new Set(getAllowedOrigins());

  io = new Server(fastify.server, {
    cors: {
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.has(origin)) {
          cb(null, true);
        } else {
          cb(new Error('CORS rejected'));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
    path: '/socket.io',
    transports: ['websocket', 'polling'],
  });

  // Authenticate every connection via JWT
  io.use(async (socket, next) => {
    try {
      // Token from handshake auth or cookie
      const token =
        socket.handshake.auth?.token || extractTokenFromCookie(socket.handshake.headers.cookie);

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const payload = await verifyTokenAsync(token, process.env.JWT_SECRET!, {
        issuer: process.env.JWT_ISSUER,
        audience: process.env.JWT_AUDIENCE,
        clockTolerance: 30,
      });

      const user = mapPayloadToUser(payload);
      socket.data.user = user;
      next();
    } catch (err) {
      logger.warn({ err, socketId: socket.id }, 'Socket auth failed');
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    logger.info({ socketId: socket.id, userId: user?.id }, 'Client connected');

    socket.on('join-org', (orgId: string) => {
      // Only allow joining the user's own organization
      if (!user?.organizationId || user.organizationId !== orgId) {
        logger.warn(
          { socketId: socket.id, orgId, userOrgId: user?.organizationId },
          'Org join rejected'
        );
        socket.emit('error', { message: 'Not authorized for this organization' });
        return;
      }
      socket.join(`org:${orgId}`);
      logger.info({ socketId: socket.id, orgId }, 'Client joined org room');
    });

    socket.on('leave-org', (orgId: string) => {
      socket.leave(`org:${orgId}`);
      logger.info({ socketId: socket.id, orgId }, 'Client left org room');
    });

    // ── Presence: "I'm viewing this entity" ───────────────────────
    socket.on('presence:view', (data: { entityType: string; entityId: string }) => {
      const orgId = user?.organizationId;
      if (!orgId || !data.entityType || !data.entityId) return;

      const map = getOrgPresence(orgId);
      map.set(socket.id, {
        userId: user.id,
        userName: user.name || user.email || 'Unknown',
        entityType: data.entityType,
        entityId: data.entityId,
        joinedAt: Date.now(),
      });
      broadcastPresence(orgId);
    });

    // ── Support chat: join/leave session room ──────────────────
    socket.on('support:join-chat', (sessionId: string) => {
      if (!sessionId) return;
      socket.join(`support-chat:${sessionId}`);
      logger.info({ socketId: socket.id, sessionId }, 'Client joined support chat room');
    });

    socket.on('support:leave-chat', (sessionId: string) => {
      if (!sessionId) return;
      socket.leave(`support-chat:${sessionId}`);
    });

    socket.on('support:typing', (data: { sessionId: string; isTyping: boolean }) => {
      if (!data.sessionId) return;
      socket.to(`support-chat:${data.sessionId}`).emit('support:typing', {
        userId: user?.id,
        userName: user?.name || user?.email || 'Unknown',
        isTyping: data.isTyping,
      });
    });

    socket.on('presence:leave', () => {
      const orgId = user?.organizationId;
      if (!orgId) return;
      const map = getOrgPresence(orgId);
      map.delete(socket.id);
      broadcastPresence(orgId);
    });

    socket.on('disconnect', () => {
      // Clean up presence on disconnect
      const orgId = user?.organizationId;
      if (orgId) {
        const map = getOrgPresence(orgId);
        map.delete(socket.id);
        broadcastPresence(orgId);
      }
      logger.info({ socketId: socket.id }, 'Client disconnected');
    });
  });

  fastify.decorate('io', io);
  logger.info('Socket.io initialized');
}

function extractTokenFromCookie(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === 'dl_access_token' && value) return value;
  }
  return null;
}

export function getIO(): Server | null {
  return io;
}

export function emitToOrg(orgId: string, event: string, data: unknown) {
  if (io) {
    io.to(`org:${orgId}`).emit(event, data);
  }
}

export function emitToAll(event: string, data: unknown) {
  if (io) {
    io.emit(event, data);
  }
}

export interface ActivityEvent {
  type: 'donation' | 'contact' | 'campaign' | 'event' | 'task' | 'workflow' | 'form' | 'import';
  action: 'created' | 'updated' | 'deleted';
  entityId: string;
  summary: string;
  userId: string;
  userName: string;
  timestamp: string;
}

export function emitActivity(orgId: string, activity: ActivityEvent) {
  if (io) {
    io.to(`org:${orgId}`).emit('activity:new', activity);
  }
}

export function emitEntityChange(
  orgId: string,
  entityType: string,
  entityId: string,
  action: 'created' | 'updated' | 'deleted'
) {
  if (io) {
    io.to(`org:${orgId}`).emit('entity:change', {
      entityType,
      entityId,
      action,
      timestamp: new Date().toISOString(),
    });
  }
}

export function emitToSupportChat(sessionId: string, event: string, data: unknown) {
  if (io) {
    io.to(`support-chat:${sessionId}`).emit(event, data);
  }
}

export function getPresenceForEntity(orgId: string, entityType: string, entityId: string) {
  const map = getOrgPresence(orgId);
  const viewers: { userId: string; userName: string }[] = [];
  for (const entry of map.values()) {
    if (entry.entityType === entityType && entry.entityId === entityId) {
      viewers.push({ userId: entry.userId, userName: entry.userName });
    }
  }
  return viewers;
}
