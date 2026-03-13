import { z } from 'zod';

export const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const FAVICON_EXTRA_TYPES = ['image/svg+xml', 'image/x-icon'];
export const SUPPORT_EXTRA_TYPES = [
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/json',
  'application/zip',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/html',
  'text/xml',
  'application/xml',
];
export const ALL_ALLOWED_TYPES = [...ALLOWED_MIME_TYPES, ...FAVICON_EXTRA_TYPES];
export const SUPPORT_ALLOWED_TYPES = [...ALLOWED_MIME_TYPES, ...SUPPORT_EXTRA_TYPES];
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_SUPPORT_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
export const MAX_IMAGE_WIDTH = 1200;
export const THUMBNAIL_WIDTH = 300;
export const DEFAULT_STORAGE_QUOTA = 500 * 1024 * 1024; // 500 MB

export const uploadPurposeSchema = z
  .enum([
    'branding_logo',
    'branding_favicon',
    'branding_cover',
    'campaign_cover',
    'event_cover',
    'support_attachment',
  ])
  .optional();

export const uploadEntityIdSchema = z.string().uuid().optional();

const MAGIC_BYTES: Record<string, (buf: Buffer) => boolean> = {
  'image/png': (buf) =>
    buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47,

  'image/jpeg': (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,

  'image/webp': (buf) =>
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50,

  'image/gif': (buf) =>
    buf.length >= 4 && buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38,

  'image/x-icon': (buf) =>
    buf.length >= 4 && buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00,

  'image/svg+xml': (buf) => {
    const head = buf.subarray(0, Math.min(buf.length, 1000)).toString('utf-8').toLowerCase();
    return head.includes('<svg');
  },

  'application/pdf': (buf) =>
    buf.length >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46,

  'application/zip': (buf) =>
    buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04,
};

export function validateMagicBytes(buffer: Buffer, declaredMime: string): boolean {
  const checker = MAGIC_BYTES[declaredMime];
  if (!checker) return false;
  return checker(buffer);
}
