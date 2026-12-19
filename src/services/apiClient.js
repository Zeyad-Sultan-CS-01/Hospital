/**
 * Single HTTP client for the whole app (fetch-based).
 *
 * - baseURL comes from the environment (never hardcoded).
 * - Auth token is injected centrally here, so services/components never
 *   deal with headers directly.
 * - Errors are normalised into a single ApiError type.
 *
 * This client is a backend integration foundation. The current screens import
 * mockApi directly, so wiring a real backend also requires a service adapter.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

/** @type {string|null} */
let authToken = null;

/** @param {string|null} [token] */
export function setAuthToken(token) {
  authToken = token ?? null;
}

/** @returns {string|null} */
export function getAuthToken() {
  return authToken;
}

export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   * @param {unknown} [payload]
   */
  constructor(message, status, payload) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

/**
 * @param {string} path
 * @param {{ method?: string, body?: unknown, headers?: Record<string,string>, signal?: AbortSignal }} [options]
 * @returns {Promise<any>}
 */
async function request(path, { method = 'GET', body, headers, signal } = {}) {
  const url = `${API_BASE_URL}${path}`;
  const finalHeaders = {
    Accept: 'application/json',
    ...(body ? { 'Content-Type': 'application/json' } : {}),
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    ...headers,
  };

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: finalHeaders,
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (cause) {
    throw new ApiError('تعذّر الاتصال بالخادم. تحقّق من الشبكة وحاول مجددًا.', 0, cause);
  }

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    throw new ApiError(payload?.message ?? 'حدث خطأ غير متوقع.', response.status, payload);
  }

  return payload;
}

export const apiClient = {
  /** @param {string} path */
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  /** @param {string} path */
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  /** @param {string} path */
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  /** @param {string} path */
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  /** @param {string} path */
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};
