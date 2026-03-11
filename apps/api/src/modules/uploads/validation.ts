import { z } from 'zod';

export const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const FAVICON_EXTRA_TYPES = ['image/svg+xml', 'image/x-icon'];
export const ALL_ALLOWED_TYPES = [...ALLOWED_MIME_TYPES, ...FAVICON_EXTRA_TYPES];
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_WIDTH = 1200;
export const THUMBNAIL_WIDTH = 300;

export const uploadPurposeSchema = z
  .enum(['branding_logo', 'branding_favicon', 'branding_cover', 'campaign_cover', 'event_cover'])
  .optional();

export const uploadEntityIdSchema = z.string().uuid().optional();
