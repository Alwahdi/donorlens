import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import type { StorageProvider } from './provider.js';

const DEFAULT_PATH = './uploads';

export class LocalStorage implements StorageProvider {
  private basePath: string;
  private apiUrl: string;

  constructor(basePath?: string, apiUrl?: string) {
    this.basePath = basePath || process.env.STORAGE_LOCAL_PATH || DEFAULT_PATH;
    this.apiUrl =
      apiUrl ||
      process.env.PUBLIC_URL ||
      process.env.FRONTEND_URL ||
      process.env.API_URL ||
      `http://localhost:${process.env.PORT || '3001'}`;
  }

  private resolveAndValidate(key: string): string {
    const filePath = join(this.basePath, key);
    if (!resolve(filePath).startsWith(resolve(this.basePath))) {
      throw new Error('Invalid storage key');
    }
    return filePath;
  }

  async put(key: string, buffer: Buffer, _contentType: string): Promise<void> {
    const filePath = this.resolveAndValidate(key);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, buffer);
  }

  async delete(key: string): Promise<void> {
    try {
      const filePath = this.resolveAndValidate(key);
      await unlink(filePath);
    } catch {
      // File may already be deleted or key is invalid
    }
  }

  getPublicUrl(key: string): string {
    this.resolveAndValidate(key);
    return `${this.apiUrl}/api/uploads/files/${key}`;
  }
}
