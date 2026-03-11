import { FastifyInstance } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requirePlatformAdmin } from '../../infrastructure/auth/platform-admin.js';
import { sendSuccess, sendNotFound, sendError } from '../../infrastructure/http/response.js';
import { logger } from '../../infrastructure/observability/index.js';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createReadStream } from 'node:fs';

const execAsync = promisify(exec);

const BACKUP_DIR = process.env.BACKUP_DIR || '/opt/donorlens/backups';
const BACKUP_SCRIPT = process.env.BACKUP_SCRIPT || '/opt/donorlens/backup.sh';

interface BackupInfo {
  filename: string;
  size: number;
  sizeHuman: string;
  createdAt: string;
  type: 'db' | 'redis';
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

async function listBackups(): Promise<BackupInfo[]> {
  try {
    const files = await fs.readdir(BACKUP_DIR);
    const backups: BackupInfo[] = [];

    for (const file of files) {
      if (!file.startsWith('donorlens_')) continue;

      const filePath = path.join(BACKUP_DIR, file);
      const stat = await fs.stat(filePath);

      const type = file.includes('_db_') ? 'db' : file.includes('_redis_') ? 'redis' : null;
      if (!type) continue;

      backups.push({
        filename: file,
        size: stat.size,
        sizeHuman: formatBytes(stat.size),
        createdAt: stat.mtime.toISOString(),
        type,
      });
    }

    return backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error: any) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

export async function backupRoutes(app: FastifyInstance) {
  const adminPreHandler = [requireAuth, requirePlatformAdmin];

  // ── List Backups ──────────────────────────────────────────────────────
  app.get('/api/admin/backups', { preHandler: adminPreHandler }, async (_request, reply) => {
    const backups = await listBackups();

    let totalSize = 0;
    for (const b of backups) totalSize += b.size;

    return sendSuccess(reply, {
      backups,
      summary: {
        total: backups.length,
        totalSize: formatBytes(totalSize),
        dbBackups: backups.filter((b) => b.type === 'db').length,
        redisBackups: backups.filter((b) => b.type === 'redis').length,
      },
    });
  });

  // ── Trigger Manual Backup ─────────────────────────────────────────────
  app.post(
    '/api/admin/backups/trigger',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const user = request.user as any;

      logger.info({ userId: user.id }, 'Manual backup triggered by platform admin');

      try {
        await fs.access(BACKUP_SCRIPT, fs.constants.X_OK);
      } catch {
        return sendError(
          reply,
          'Backup script not found or not executable',
          'BACKUP_SCRIPT_NOT_FOUND',
          500
        );
      }

      try {
        const { stdout, stderr } = await execAsync(BACKUP_SCRIPT, {
          timeout: 300_000, // 5 minute timeout
          env: { ...process.env, BACKUP_DIR },
        });

        logger.info({ userId: user.id, stdout: stdout.slice(-500) }, 'Manual backup completed');

        return sendSuccess(reply, {
          message: 'Backup completed successfully',
          log: stdout.split('\n').filter(Boolean).slice(-10),
          ...(stderr ? { warnings: stderr.split('\n').filter(Boolean) } : {}),
        });
      } catch (error: any) {
        logger.error({ err: error, userId: user.id }, 'Manual backup failed');
        return sendError(reply, `Backup failed: ${error.message}`, 'BACKUP_FAILED', 500, {
          stderr: error.stderr?.split('\n').filter(Boolean).slice(-10),
        });
      }
    }
  );

  // ── Download Backup ───────────────────────────────────────────────────
  app.get(
    '/api/admin/backups/:filename/download',
    { preHandler: adminPreHandler },
    async (request, reply) => {
      const { filename } = request.params as { filename: string };

      // Sanitize filename to prevent path traversal
      const sanitized = path.basename(filename);
      if (sanitized !== filename || !filename.startsWith('donorlens_')) {
        return sendNotFound(reply, 'Backup not found');
      }

      const filePath = path.join(BACKUP_DIR, sanitized);

      try {
        const stat = await fs.stat(filePath);

        const user = request.user as any;
        logger.info({ userId: user.id, filename: sanitized }, 'Backup download initiated');

        reply.header('Content-Type', 'application/gzip');
        reply.header('Content-Disposition', `attachment; filename="${sanitized}"`);
        reply.header('Content-Length', stat.size);

        return reply.send(createReadStream(filePath));
      } catch (error: any) {
        if (error.code === 'ENOENT') {
          return sendNotFound(reply, 'Backup not found');
        }
        throw error;
      }
    }
  );
}
