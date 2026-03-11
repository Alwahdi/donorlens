import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { storage } from '../../infrastructure/storage/index.js';
import { uploadRepository } from './repository.js';
import {
  ALLOWED_MIME_TYPES,
  ALL_ALLOWED_TYPES,
  MAX_FILE_SIZE,
  MAX_IMAGE_WIDTH,
  THUMBNAIL_WIDTH,
} from './validation.js';
import type { Upload, UploadPurpose } from './types.js';

function isSvg(mimeType: string): boolean {
  return mimeType === 'image/svg+xml';
}

function isIco(mimeType: string): boolean {
  return mimeType === 'image/x-icon';
}

function sanitizeSvg(buffer: Buffer): Buffer {
  let svg = buffer.toString('utf-8');
  svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '');
  svg = svg.replace(/on\w+="[^"]*"/gi, '');
  svg = svg.replace(/on\w+='[^']*'/gi, '');
  return Buffer.from(svg, 'utf-8');
}

function buildStorageKey(orgId: string, ext: string): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${orgId}/${year}/${month}/${randomUUID()}${ext}`;
}

function rowToUpload(row: any): Upload {
  return {
    id: row.id,
    organizationId: row.organizationId ?? row.organization_id,
    originalFilename: row.originalFilename ?? row.original_filename,
    url: storage.getPublicUrl(row.storageKey ?? row.storage_key),
    thumbnailUrl:
      (row.thumbnailKey ?? row.thumbnail_key)
        ? storage.getPublicUrl(row.thumbnailKey ?? row.thumbnail_key)
        : null,
    mimeType: row.mimeType ?? row.mime_type,
    fileSize: row.fileSize ?? row.file_size,
    width: row.width ?? null,
    height: row.height ?? null,
    purpose: row.purpose ?? null,
    entityId: row.entityId ?? row.entity_id ?? null,
    createdAt:
      (row.createdAt ?? row.created_at)?.toISOString?.() ?? row.createdAt ?? row.created_at,
  };
}

export const uploadService = {
  async upload(
    organizationId: string,
    userId: string,
    input: {
      buffer: Buffer;
      filename: string;
      mimetype: string;
      purpose?: string;
      entityId?: string;
    }
  ): Promise<Upload> {
    const { buffer, filename, mimetype, purpose, entityId } = input;

    if (buffer.length > MAX_FILE_SIZE) {
      throw new Error('File exceeds maximum size of 5 MB');
    }

    const allowedTypes = purpose === 'branding_favicon' ? ALL_ALLOWED_TYPES : ALLOWED_MIME_TYPES;
    if (!allowedTypes.includes(mimetype)) {
      throw new Error(`File type ${mimetype} is not allowed`);
    }

    let processedBuffer = buffer;
    let width: number | null = null;
    let height: number | null = null;
    let thumbnailKey: string | null = null;
    const ext = extname(filename).toLowerCase() || '.jpg';

    if (isSvg(mimetype)) {
      processedBuffer = sanitizeSvg(buffer);
    } else if (isIco(mimetype)) {
      // Store as-is
    } else {
      // Raster image — resize if needed + generate thumbnail
      const metadata = await sharp(buffer).metadata();
      const origWidth = metadata.width || 0;
      const origHeight = metadata.height || 0;

      if (origWidth > MAX_IMAGE_WIDTH) {
        processedBuffer = await sharp(buffer)
          .resize(MAX_IMAGE_WIDTH, undefined, { withoutEnlargement: true })
          .toBuffer();
        const resizedMeta = await sharp(processedBuffer).metadata();
        width = resizedMeta.width ?? null;
        height = resizedMeta.height ?? null;
      } else {
        width = origWidth || null;
        height = origHeight || null;
      }

      // Generate thumbnail
      const thumbBuffer = await sharp(processedBuffer)
        .resize(THUMBNAIL_WIDTH, undefined, { withoutEnlargement: true })
        .toBuffer();
      thumbnailKey = buildStorageKey(organizationId, ext).replace(ext, `-thumb${ext}`);
      await storage.put(thumbnailKey, thumbBuffer, mimetype);
    }

    const storageKey = buildStorageKey(organizationId, ext);
    await storage.put(storageKey, processedBuffer, mimetype);

    const row = await uploadRepository.create({
      organizationId,
      uploadedBy: userId,
      originalFilename: filename,
      storageKey,
      thumbnailKey,
      mimeType: mimetype,
      fileSize: processedBuffer.length,
      width,
      height,
      purpose: purpose || null,
      entityId: entityId || null,
    });

    return rowToUpload(row);
  },

  async getById(organizationId: string, id: string): Promise<Upload | null> {
    const row = await uploadRepository.getById(organizationId, id);
    return row ? rowToUpload(row) : null;
  },

  async remove(organizationId: string, id: string): Promise<void> {
    const row = await uploadRepository.getById(organizationId, id);
    if (!row) return;

    const key = row.storageKey ?? row.storage_key;
    const thumbKey = row.thumbnailKey ?? row.thumbnail_key;

    await uploadRepository.softDelete(organizationId, id);
    await storage.delete(key).catch(() => {});
    if (thumbKey) await storage.delete(thumbKey).catch(() => {});
  },
};
