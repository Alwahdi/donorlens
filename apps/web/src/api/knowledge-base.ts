const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

function getCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/);
  return match ? decodeURIComponent(match[1]!) : null;
}

async function fetchWithCredentials<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const method = (options?.method ?? 'GET').toUpperCase();
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string>),
  };

  if (isMutation) {
    const csrf = getCsrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;
  }

  const url = new URL(`${API_BASE_URL}${endpoint}`);

  const response = await fetch(url.toString(), {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({
      error: 'Request failed',
      message: response.statusText,
    }));
    throw new Error(error.message || error.error?.message || error.error || 'Request failed');
  }

  return response.json();
}

function buildQueryString(params?: Record<string, unknown>): string {
  if (!params) return '';
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null);
  if (entries.length === 0) return '';
  return '?' + new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
}

export interface KBCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sortOrder: number;
}

export interface KBArticle {
  id: string;
  categoryId: string | null;
  title: string;
  slug: string;
  content: string;
  excerpt: string | null;
  status: string;
  tags: string[];
  viewCount: number;
  helpfulCount: number;
  notHelpfulCount: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  categoryName?: string;
}

export interface KBArticlesParams {
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const kbApi = {
  getCategories: (): Promise<{ data: KBCategory[] }> => fetchWithCredentials('/api/kb/categories'),

  getArticles: (
    params?: KBArticlesParams
  ): Promise<{
    data: KBArticle[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> =>
    fetchWithCredentials(`/api/kb/articles${buildQueryString(params as Record<string, unknown>)}`),

  getArticle: (slug: string): Promise<{ data: KBArticle }> =>
    fetchWithCredentials(`/api/kb/articles/${slug}`),

  submitFeedback: (id: string, helpful: boolean): Promise<{ data: { success: boolean } }> =>
    fetchWithCredentials(`/api/kb/articles/${id}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ helpful }),
    }),
};
