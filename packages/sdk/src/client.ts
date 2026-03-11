export interface DonorLensConfig {
  /** Base URL of the DonorLens API (e.g. https://api.donorlens.com) */
  baseUrl: string;
  /** Bearer token for authentication */
  token?: string;
  /** API key (alternative to bearer token) */
  apiKey?: string;
  /** Maximum number of retries for failed requests (default: 3) */
  maxRetries?: number;
  /** Base delay in ms for exponential backoff (default: 500) */
  retryDelay?: number;
  /** Custom fetch implementation (defaults to global fetch) */
  fetch?: typeof globalThis.fetch;
  /** Default headers to include with every request */
  headers?: Record<string, string>;
}

export interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean | undefined>;
  signal?: AbortSignal;
}

export interface ApiResponse<T> {
  data: T;
  status: number;
  headers: Headers;
}

export interface ApiError {
  message: string;
  code: string;
  requestId?: string;
  traceId?: string;
  details?: Record<string, unknown>;
}

export class DonorLensApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;

  constructor(status: number, error: ApiError) {
    super(error.message);
    this.name = 'DonorLensApiError';
    this.status = status;
    this.code = error.code;
    this.requestId = error.requestId;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

export class HttpClient {
  private readonly baseUrl: string;
  private readonly maxRetries: number;
  private readonly retryDelay: number;
  private readonly _fetch: typeof globalThis.fetch;
  private readonly defaultHeaders: Record<string, string>;

  constructor(private readonly config: DonorLensConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
    this.maxRetries = config.maxRetries ?? 3;
    this.retryDelay = config.retryDelay ?? 500;
    this._fetch = config.fetch ?? globalThis.fetch;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'User-Agent': 'DonorLens-SDK/2.0',
      ...config.headers,
    };
  }

  private buildHeaders(extra?: Record<string, string>): Record<string, string> {
    const headers = { ...this.defaultHeaders, ...extra };

    if (this.config.token) {
      headers['Authorization'] = `Bearer ${this.config.token}`;
    } else if (this.config.apiKey) {
      headers['X-API-Key'] = this.config.apiKey;
    }

    return headers;
  }

  private buildUrl(
    path: string,
    params?: Record<string, string | number | boolean | undefined>
  ): string {
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const { method = 'GET', body, headers, params, signal } = options;
    const url = this.buildUrl(path, params);
    const reqHeaders = this.buildHeaders(headers);

    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      if (attempt > 0) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        const jitter = delay * 0.2 * Math.random();
        await new Promise((r) => setTimeout(r, delay + jitter));
      }

      try {
        const response = await this._fetch(url, {
          method,
          headers: reqHeaders,
          body: body !== undefined ? JSON.stringify(body) : undefined,
          signal,
        });

        if (!response.ok) {
          const errorBody = await response.json().catch(() => ({
            error: { message: response.statusText, code: 'UNKNOWN_ERROR' },
          }));

          const apiError = errorBody.error as ApiError;

          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            const retryAfter = response.headers.get('Retry-After');
            if (retryAfter) {
              await new Promise((r) => setTimeout(r, parseInt(retryAfter, 10) * 1000));
            }
            lastError = new DonorLensApiError(response.status, apiError);
            continue;
          }

          throw new DonorLensApiError(response.status, apiError);
        }

        const data = (await response.json()) as T;
        return { data, status: response.status, headers: response.headers };
      } catch (err) {
        if (err instanceof DonorLensApiError) throw err;
        lastError = err as Error;
        if (attempt >= this.maxRetries) break;
      }
    }

    throw lastError ?? new Error('Request failed after retries');
  }

  get<T>(
    path: string,
    params?: Record<string, string | number | boolean | undefined>,
    signal?: AbortSignal
  ) {
    return this.request<T>(path, { method: 'GET', params, signal });
  }

  post<T>(path: string, body?: unknown, signal?: AbortSignal) {
    return this.request<T>(path, { method: 'POST', body, signal });
  }

  put<T>(path: string, body?: unknown, signal?: AbortSignal) {
    return this.request<T>(path, { method: 'PUT', body, signal });
  }

  patch<T>(path: string, body?: unknown, signal?: AbortSignal) {
    return this.request<T>(path, { method: 'PATCH', body, signal });
  }

  delete<T>(path: string, signal?: AbortSignal) {
    return this.request<T>(path, { method: 'DELETE', signal });
  }
}
