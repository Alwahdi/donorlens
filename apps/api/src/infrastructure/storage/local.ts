import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import type { StorageProvider } from './provider.js';

const DEFAULT_PATH = './uploads';

export class LocalStorage implements StorageProvider {
  private basePath: string;
  private apiUrl: string;

  constructor(basePath?: string, apiUrl?: string) {
    this.basePath = basePath || process.env.STORAGE_LOCAL_PATH || DEFAULT_PATH;
    this.apiUrl = apiUrl || process.env.API_URL || `http://localhost:${process.env.PORT || '3001'}`;
  }

  async put(key: string, buffer: Buffer, _contentType: string): Promise<void> {
    const filePath = join(this.basePath, key);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, buffer);
  }

  async delete(key: string): Promise<void> {
    try {
      await unlink(join(this.basePath, key));
    } catch {
      // File may already be deleted
    }
  }

  getPublicUrl(key: string): string {
    return `${this.apiUrl}/api/uploads/files/${key}`;
  }
}
