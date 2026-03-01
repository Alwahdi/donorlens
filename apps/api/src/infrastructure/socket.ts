import { FastifyInstance } from 'fastify';
import { Server } from 'socket.io';
import { logger } from '../infrastructure/observability/index.js';
import { db } from '../infrastructure/database/index.js';

let io: Server | null = null;

export async function initSocketIO(fastify: FastifyInstance) {
  io = new Server(fastify.server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    path: '/socket.io',
  });

  try {
    await db.schema.createTable('notifications').ifNotExists()
      .addColumn('id', 'uuid', col => col.primaryKey().defaultTo("gen_random_uuid()"))
      .addColumn('organization_id', 'uuid', col => col.notNull())
      .addColumn('type', 'varchar(50)', col => col.notNull())
      .addColumn('title', 'varchar(255)', col => col.notNull())
      .addColumn('message', 'text', col => col.notNull())
      .addColumn('data', 'jsonb')
      .addColumn('read', 'boolean', col => col.defaultTo(false))
      .addColumn('created_at', 'timestamptz', col => col.defaultTo("now()"))
      .execute();
    
    await db.schema.createIndex('idx_notifications_org_id').ifNotExists()
      .on('notifications')
      .columns(['organization_id'])
      .execute();
      
    logger.info('Notifications table ready');
  } catch (err) {
    logger.info({ err }, 'Notifications table may already exist');
  }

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
