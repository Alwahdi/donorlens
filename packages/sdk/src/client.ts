export interface DonorLensConfig {
  apiKey: string;
  baseUrl?: string;
  timeout?: number;
  maxRetries?: number;
  retryDelay?: number;
  fetch?: typeof globalThis.fetch;
}

export interface ApiError {
  message: string;
  code: string;
  requestId?: string;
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

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const SDK_VERSION = '2.0.0';

export class HttpClient {
  private readonly baseUrl: string;
  private readonly timeout: number;
  private readonly maxRetries: number;
  private readonly retryDelay: number;
  private readonly _fetch: typeof globalThis.fetch;
  private readonly defaultHeaders: Record<string, string>;

  constructor(readonly config: DonorLensConfig) {
    this.baseUrl = (config.baseUrl || 'https://api.donorlens.com').replace(/\/+$/, '');
    this.timeout = config.timeout ?? 30_000;
    this.maxRetries = config.maxRetries ?? 3;
    this.retryDelay = config.retryDelay ?? 500;
    this._fetch = config.fetch ?? globalThis.fetch;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'User-Agent': `DonorLens-SDK/${SDK_VERSION}`,
      Authorization: `Bearer ${config.apiKey}`,
    };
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
    const { method = 'GET', body, headers, params, signal: externalSignal } = options;
    const url = this.buildUrl(path, params);
    const reqHeaders = { ...this.defaultHeaders, ...headers };

    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      if (attempt > 0) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        const jitter = delay * 0.2 * Math.random();
        await new Promise((r) => setTimeout(r, delay + jitter));
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      if (externalSignal?.aborted) {
        clearTimeout(timeoutId);
        throw new Error('Request aborted');
      }

      const onAbort = () => controller.abort();
      externalSignal?.addEventListener('abort', onAbort, { once: true });

      try {
        const response = await this._fetch(url, {
          method,
          headers: reqHeaders,
          body: body !== undefined ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        externalSignal?.removeEventListener('abort', onAbort);

        if (!response.ok) {
          const errorBody = await response.json().catch(() => ({
            error: { message: response.statusText, code: 'UNKNOWN_ERROR' },
          }));

          const apiError = (errorBody.error ?? errorBody) as ApiError;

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

        if (response.status === 204) {
          return { data: undefined as T, status: response.status, headers: response.headers };
        }

        const data = (await response.json()) as T;
        return { data, status: response.status, headers: response.headers };
      } catch (err) {
        clearTimeout(timeoutId);
        externalSignal?.removeEventListener('abort', onAbort);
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

  delete<T = void>(path: string, signal?: AbortSignal) {
    return this.request<T>(path, { method: 'DELETE', signal });
  }
}
