/**
 * API Client Configuration
 *
 * Configures the base URL and credentials for API calls
 */

export const API_CONFIG = {
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
  credentials: 'include' as RequestCredentials, // Send cookies with requests
  headers: {
    'Content-Type': 'application/json',
  },
};

/**
 * Get API URL with proper base
 */
export function getApiUrl(path: string): string {
  const base = API_CONFIG.baseURL.replace(/\/$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}
