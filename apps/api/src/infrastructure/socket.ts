import { FastifyInstance } from 'fastify';
import { Server } from 'socket.io';
import { logger } from '../infrastructure/observability/index.js';
import { verifyTokenAsync, mapPayloadToUser } from '../infrastructure/auth/jwt.js';

let io: Server | null = null;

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

    socket.on('disconnect', () => {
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
