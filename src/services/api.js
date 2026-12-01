/**
 * @file Centralized HTTP layer - the ONLY module in the client that calls `fetch`.
 *
 * - Builds URLs from `VITE_API_BASE_URL` (Render in production, Vite proxy in dev).
 * - Attaches `Authorization: Bearer <token>` (token supplied by the session store).
 * - Enforces request timeouts with `AbortController`.
 * - Unwraps the server envelope `{ ok, data }` and throws a structured {@link ApiError}.
 * - Notifies the app on 401 for authenticated requests (expired session).
 *
 * Components never import this file directly; they use `useApiStore` / hooks.
 */

const RAW_BASE = (import.meta.env?.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
/** Base URL of the API, always ending with `/api`. */
export const API_BASE_URL = RAW_BASE.endsWith('/api') ? RAW_BASE : `${RAW_BASE}/api`;

export const DEFAULT_TIMEOUT_MS = 15000;
/** Render's free tier sleeps; the first request can take ~50s to wake it up. */
export const COLD_START_TIMEOUT_MS = 70000;

/**
 * Structured API error.
 */
export class ApiError extends Error {
  /**
   * @param {string} message - Hebrew, user-facing.
   * @param {{ status?: number, code?: string, details?: unknown, isNetworkError?: boolean, isTimeout?: boolean }} [info]
   */
  constructor(message, { status = 0, code = 'UNKNOWN', details, isNetworkError = false, isTimeout = false } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.isNetworkError = isNetworkError;
    this.isTimeout = isTimeout;
  }
}

/** Runtime hooks injected by the app (keeps this module free of store imports). */
const config = {
  /** Overridable for tests / alternative deployments. */
  baseUrl: API_BASE_URL,
  /** @type {() => string|null} */
  getToken: () => null,
  /** @type {(error: ApiError) => void} */
  onUnauthorized: () => {},
};

/**
 * Configures base URL, token access and the 401 handler.
 * @param {{ baseUrl?: string, getToken?: () => string|null, onUnauthorized?: (error: ApiError) => void }} options
 */
export function configureApi(options) {
  Object.assign(config, options);
}

/**
 * Serialises query params, skipping empty values.
 * @param {Record<string, unknown>} [query]
 * @returns {string} "" or "?a=1&b=2"
 */
function toQueryString(query) {
  if (!query) return '';
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

/**
 * Performs an API request.
 * @template T
 * @param {string} path - e.g. "/listings/5"
 * @param {{
 *   method?: 'GET'|'POST'|'PUT'|'PATCH'|'DELETE',
 *   body?: unknown,
 *   query?: Record<string, unknown>,
 *   timeout?: number,
 *   auth?: boolean,
 *   signal?: AbortSignal
 * }} [options] - `auth: false` skips the Authorization header.
 * @returns {Promise<T>} The `data` field of the response.
 * @throws {ApiError}
 */
export async function request(path, { method = 'GET', body, query, timeout = DEFAULT_TIMEOUT_MS, auth = true, signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), timeout);
  const onExternalAbort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', onExternalAbort, { once: true });

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = auth ? config.getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${config.baseUrl}${path}${toQueryString(query)}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    const timedOut = controller.signal.reason?.name === 'TimeoutError';
    if (signal?.aborted && !timedOut) throw new ApiError('הבקשה בוטלה', { code: 'ABORTED' });
    throw timedOut
      ? new ApiError('השרת לא הגיב בזמן. נסו שוב בעוד רגע', { code: 'TIMEOUT', isTimeout: true })
      : new ApiError('לא ניתן להתחבר לשרת. בדקו את החיבור לאינטרנט', { code: 'NETWORK_ERROR', isNetworkError: true });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }

  let payload = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok || payload?.ok === false) {
    const error = new ApiError(payload?.error?.message || `שגיאת שרת (${response.status})`, {
      status: response.status,
      code: payload?.error?.code || 'HTTP_ERROR',
      details: payload?.error?.details,
    });
    if (response.status === 401 && token) config.onUnauthorized(error);
    throw error;
  }
  return payload?.data ?? payload;
}

/* ================================================================ endpoints */

export const healthApi = {
  /** @returns {Promise<{ status: string, db: { connected: boolean, mode: string } }>} */
  get: () => request('/health', { auth: false, timeout: COLD_START_TIMEOUT_MS }),
};

export const bootstrapApi = {
  /** Initial role-tailored state. Long timeout to survive Render cold starts. */
  get: () => request('/bootstrap', { timeout: COLD_START_TIMEOUT_MS }),
};

export const authApi = {
  /** @param {{ username: string, password: string }} credentials */
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials, auth: false, timeout: COLD_START_TIMEOUT_MS }),
  /** @param {{ name: string, username: string, password: string, phone?: string, inviteCode?: string }} data */
  register: (data) => request('/auth/register', { method: 'POST', body: data, auth: false, timeout: COLD_START_TIMEOUT_MS }),
  /**
   * Registers a new apartment; the registrant becomes its lead.
   * @param {{ name: string, username: string, password: string, phone?: string, apartment: object }} data
   */
  registerApartment: (data) =>
    request('/auth/register-apartment', { method: 'POST', body: data, auth: false, timeout: COLD_START_TIMEOUT_MS }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
};

export const listingsApi = {
  /** @param {{ status?: string, city?: string, apartmentId?: number }} [query] */
  list: (query) => request('/listings', { query }),
  managed: () => request('/listings/managed'),
  /** @param {number} id */
  get: (id) => request(`/listings/${id}`),
  /** @param {number} id */
  applications: (id) => request(`/listings/${id}/applications`),
  /** @param {object} data */
  create: (data) => request('/listings', { method: 'POST', body: data }),
  /** @param {number} id @param {object} data */
  update: (id, data) => request(`/listings/${id}`, { method: 'PUT', body: data }),
  /** @param {number} id */
  remove: (id) => request(`/listings/${id}`, { method: 'DELETE' }),
};

export const applicationsApi = {
  /** @param {{ status?: string, listingId?: number }} [query] */
  list: (query) => request('/applications', { query }),
  mine: () => request('/applications/mine'),
  /** @param {{ listingId: number, message?: string }} data */
  register: (data) => request('/applications', { method: 'POST', body: data }),
  /** @param {number} id @param {'registered'|'approved'} status */
  updateStatus: (id, status) => request(`/applications/${id}/status`, { method: 'PATCH', body: { status } }),
  /** @param {number} id */
  cancel: (id) => request(`/applications/${id}`, { method: 'DELETE' }),
  /** @param {number} listingId */
  cancelForListing: (listingId) => request(`/applications/listing/${listingId}`, { method: 'DELETE' }),
};

export const expensesApi = {
  /** @param {{ apartmentId?: number, from?: string, to?: string, category?: string }} [query] */
  list: (query) => request('/expenses', { query }),
  /** @param {{ apartmentId?: number }} [query] */
  balances: (query) => request('/expenses/balances', { query }),
  /** @param {object} data */
  create: (data) => request('/expenses', { method: 'POST', body: data }),
  /** @param {{ toUserId: number, amount: number, fromUserId?: number }} data */
  settle: (data) => request('/expenses/settle', { method: 'POST', body: data }),
  /** @param {number} id @param {object} data */
  update: (id, data) => request(`/expenses/${id}`, { method: 'PUT', body: data }),
  /** @param {number} id */
  remove: (id) => request(`/expenses/${id}`, { method: 'DELETE' }),
};

export const eventsApi = {
  /** @param {{ apartmentId?: number, from?: string, to?: string }} [query] */
  list: (query) => request('/events', { query }),
  /** @param {{ apartmentId?: number, startsAt: string, endTime: string, type?: string, excludeId?: number }} query */
  availability: (query) => request('/events/availability', { query }),
  /** @param {object} data */
  create: (data) => request('/events', { method: 'POST', body: data }),
  /** @param {number} id @param {object} data */
  update: (id, data) => request(`/events/${id}`, { method: 'PUT', body: data }),
  /** @param {number} id */
  remove: (id) => request(`/events/${id}`, { method: 'DELETE' }),
};

export const viewsApi = {
  /** @param {number} listingId */
  record: (listingId) => request('/views', { method: 'POST', body: { listingId } }),
  /** @param {number} listingId */
  listingStats: (listingId) => request(`/views/listing/${listingId}`),
};

export const usersApi = {
  members: () => request('/users/me/apartment-members'),
  /** @param {number} id */
  get: (id) => request(`/users/${id}`),
  /** @param {number} id @param {object} data - Own profile only. */
  update: (id, data) => request(`/users/${id}`, { method: 'PUT', body: data }),
};

export const apartmentsApi = {
  list: () => request('/apartments'),
  /** @param {number} id */
  get: (id) => request(`/apartments/${id}`),
  /** @param {string} inviteCode */
  join: (inviteCode) => request('/apartments/join', { method: 'POST', body: { inviteCode } }),
  leave: () => request('/apartments/leave', { method: 'POST' }),
  /** @param {number} id @param {object} data */
  update: (id, data) => request(`/apartments/${id}`, { method: 'PUT', body: data }),
  /** @param {number} id */
  remove: (id) => request(`/apartments/${id}`, { method: 'DELETE' }),
  /** @param {number} id @param {number} userId */
  removeMember: (id, userId) => request(`/apartments/${id}/members/${userId}`, { method: 'DELETE' }),
  /** @param {number} id @param {number} userId - The new lead. */
  transferLead: (id, userId) => request(`/apartments/${id}/transfer-lead`, { method: 'POST', body: { userId } }),
};

export const statsApi = {
  /** The apartment dashboard of the signed-in user's apartment. */
  apartment: () => request('/stats/apartment'),
  publicStats: () => request('/stats/public', { auth: false }),
};
