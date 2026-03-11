import type { StorageProvider } from './provider.js';
import { LocalStorage } from './local.js';
import { S3Storage } from './s3.js';

export type { StorageProvider } from './provider.js';

const provider = process.env.STORAGE_PROVIDER || 'local';

export const storage: StorageProvider = provider === 's3' ? new S3Storage() : new LocalStorage();
