import { FastifyInstance } from 'fastify';
import { Server } from 'socket.io';
import { logger } from '../infrastructure/observability/index.js';

let io: Server | null = null;

export async function initSocketIO(fastify: FastifyInstance) {
  io = new Server(fastify.server, {
    cors: {
      origin: (process.env.CORS_ORIGINS || process.env.ALLOWED_ORIGINS || '*').split(',').map(s => s.trim()),
      methods: ['GET', 'POST'],
      credentials: true,
    },
    path: '/socket.io',
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket) => {
    logger.info({ socketId: socket.id }, 'Client connected');

    socket.on('join-org', (orgId: string) => {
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
