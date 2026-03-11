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
  DEFAULT_STORAGE_QUOTA,
  validateMagicBytes,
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
  // Strip dangerous tags
  svg = svg.replace(/<script[\s\S]*?<\/script>/gi, '');
  svg = svg.replace(/<iframe[\s\S]*?<\/iframe>/gi, '');
  svg = svg.replace(/<iframe[^>]*\/?\s*>/gi, '');
  svg = svg.replace(/<object[\s\S]*?<\/object>/gi, '');
  svg = svg.replace(/<object[^>]*\/?\s*>/gi, '');
  svg = svg.replace(/<embed[^>]*\/?\s*>/gi, '');
  svg = svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '');
  svg = svg.replace(/<foreignObject[^>]*\/?\s*>/gi, '');
  // Strip event handlers
  svg = svg.replace(/on\w+="[^"]*"/gi, '');
  svg = svg.replace(/on\w+='[^']*'/gi, '');
  // Strip javascript: URLs in href and xlink:href
  svg = svg.replace(/href\s*=\s*"javascript:[^"]*"/gi, '');
  svg = svg.replace(/href\s*=\s*'javascript:[^']*'/gi, '');
  svg = svg.replace(/xlink:href\s*=\s*"javascript:[^"]*"/gi, '');
  svg = svg.replace(/xlink:href\s*=\s*'javascript:[^']*'/gi, '');
  // Strip data:text/html URLs in attributes
  svg = svg.replace(/="data:text\/html[^"]*"/gi, '=""');
  svg = svg.replace(/='data:text\/html[^']*'/gi, "=''");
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

    if (!validateMagicBytes(buffer, mimetype)) {
      throw new Error('File content does not match declared type');
    }

    // Per-org storage quota check
    const currentUsage = await uploadRepository.getOrgUsage(organizationId);
    if (currentUsage + buffer.length > DEFAULT_STORAGE_QUOTA) {
      throw new Error('Organization storage quota exceeded (500 MB limit)');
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

  async getOrgUsage(organizationId: string): Promise<number> {
    return uploadRepository.getOrgUsage(organizationId);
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
