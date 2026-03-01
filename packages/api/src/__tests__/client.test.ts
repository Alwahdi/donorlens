import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiClient, ApiError } from '../client';

function mockFetchResponse(body: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: vi.fn().mockResolvedValue(body),
  });
}

function mockFetchError(body: unknown, status: number) {
  return vi.fn().mockResolvedValue({
    ok: false,
    status,
    json: vi.fn().mockResolvedValue(body),
  });
}

describe('apiClient', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(document, 'cookie', { writable: true, value: '' });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  // ── HTTP Methods ──────────────────────────────────────────────────────────

  it('GET calls correct URL with method GET', async () => {
    globalThis.fetch = mockFetchResponse({ data: { id: '1' } });
    await apiClient.get('/api/test');

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:4000/api/test',
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('POST calls correct URL with method POST and JSON body', async () => {
    globalThis.fetch = mockFetchResponse({ data: { id: '1' } });
    await apiClient.post('/api/test', { name: 'foo' });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:4000/api/test',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ name: 'foo' }),
      })
    );
  });

  it('PUT calls correct URL with method PUT', async () => {
    globalThis.fetch = mockFetchResponse({ data: { id: '1' } });
    await apiClient.put('/api/test/1', { name: 'bar' });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:4000/api/test/1',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ name: 'bar' }),
      })
    );
  });

  it('PATCH calls correct URL with method PATCH', async () => {
    globalThis.fetch = mockFetchResponse({ data: { id: '1' } });
    await apiClient.patch('/api/test/1', { status: 'active' });

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:4000/api/test/1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ status: 'active' }),
      })
    );
  });

  it('DELETE calls correct URL with method DELETE', async () => {
    globalThis.fetch = mockFetchResponse({ data: null }, 204);
    await apiClient.delete('/api/test/1');

    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://localhost:4000/api/test/1',
      expect.objectContaining({ method: 'DELETE' })
    );
  });

  // ── CSRF Token ────────────────────────────────────────────────────────────

  it('GET does NOT send x-csrf-token header', async () => {
    document.cookie = 'dl_csrf_token=abc123';
    globalThis.fetch = mockFetchResponse({ data: {} });
    await apiClient.get('/api/test');

    const headers = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].headers;
    expect(headers).not.toHaveProperty('x-csrf-token');
  });

  it('POST sends x-csrf-token from cookie', async () => {
    document.cookie = 'dl_csrf_token=token123';
    globalThis.fetch = mockFetchResponse({ data: {} });
    await apiClient.post('/api/test', {});

    const headers = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].headers;
    expect(headers['x-csrf-token']).toBe('token123');
  });

  it('PUT sends x-csrf-token from cookie', async () => {
    document.cookie = 'dl_csrf_token=token456';
    globalThis.fetch = mockFetchResponse({ data: {} });
    await apiClient.put('/api/test/1', {});

    const headers = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].headers;
    expect(headers['x-csrf-token']).toBe('token456');
  });

  it('CSRF token is null when document.cookie is empty', async () => {
    document.cookie = '';
    globalThis.fetch = mockFetchResponse({ data: {} });
    await apiClient.post('/api/test', {});

    const headers = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].headers;
    expect(headers).not.toHaveProperty('x-csrf-token');
  });

  // ── Credentials & Headers ─────────────────────────────────────────────────

  it('always includes credentials: include', async () => {
    globalThis.fetch = mockFetchResponse({ data: {} });
    await apiClient.get('/api/test');

    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ credentials: 'include' })
    );
  });

  it('always includes Content-Type: application/json', async () => {
    globalThis.fetch = mockFetchResponse({ data: {} });
    await apiClient.get('/api/test');

    const headers = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].headers;
    expect(headers['Content-Type']).toBe('application/json');
  });

  // ── Response Handling ─────────────────────────────────────────────────────

  it('unwraps { data: T } envelope from response', async () => {
    globalThis.fetch = mockFetchResponse({ data: { id: '1', name: 'Test' } });
    const result = await apiClient.get('/api/test');
    expect(result).toEqual({ id: '1', name: 'Test' });
  });

  it('returns raw data if no data wrapper', async () => {
    globalThis.fetch = mockFetchResponse({ id: '1', name: 'Test' });
    const result = await apiClient.get('/api/test');
    expect(result).toEqual({ id: '1', name: 'Test' });
  });

  it('204 No Content returns undefined', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: vi.fn(),
    });
    const result = await apiClient.delete('/api/test/1');
    expect(result).toBeUndefined();
  });

  // ── Error Handling ────────────────────────────────────────────────────────

  it('throws ApiError with status and message on non-ok response', async () => {
    globalThis.fetch = mockFetchError({ error: { message: 'Not found' } }, 404);

    await expect(apiClient.get('/api/missing')).rejects.toThrow(ApiError);
    try {
      await apiClient.get('/api/missing');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).status).toBe(404);
      expect((err as ApiError).message).toBe('Not found');
    }
  });

  it('throws ApiError with code when error has code', async () => {
    globalThis.fetch = mockFetchError(
      { error: { message: 'Forbidden', code: 'PERMISSION_DENIED' } },
      403
    );

    try {
      await apiClient.get('/api/forbidden');
    } catch (err) {
      expect((err as ApiError).code).toBe('PERMISSION_DENIED');
    }
  });

  it('handles non-JSON error responses gracefully', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: vi.fn().mockRejectedValue(new Error('Invalid JSON')),
    });

    await expect(apiClient.get('/api/broken')).rejects.toThrow(ApiError);
    try {
      await apiClient.get('/api/broken');
    } catch (err) {
      expect((err as ApiError).status).toBe(500);
      expect((err as ApiError).message).toBe('An error occurred');
    }
  });

  it('extracts message from flat error.message when error.error is absent', async () => {
    globalThis.fetch = mockFetchError({ message: 'Server error' }, 500);

    try {
      await apiClient.get('/api/flat-error');
    } catch (err) {
      expect((err as ApiError).message).toBe('Server error');
    }
  });

  it('POST without body does not include body in request', async () => {
    globalThis.fetch = mockFetchResponse({ data: {} });
    await apiClient.post('/api/test');

    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ body: undefined })
    );
  });
});
