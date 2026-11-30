import { API_CONFIG, API_ENDPOINTS, buildApiUrl } from './config';
import type { ApiErrorPayload } from '../types/api';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiRequestOptions<TBody = unknown> {
  method?: HttpMethod;
  body?: TBody;
  params?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  requiresAuth?: boolean;
  signal?: AbortSignal;
}

export const AUTH_EXPIRED_EVENT = 'atlaswms:auth-expired';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.status = payload.status;
    this.code = payload.code;
    this.fieldErrors = payload.fieldErrors;
  }
}

let inMemoryAccessToken: string | null = null;

export function getStoredAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function getStoredRefreshToken(): string | null {
  try {
    return window.sessionStorage.getItem(API_CONFIG.tokenStorageKeys.refresh);
  } catch {
    return null;
  }
}

export function setStoredTokens(access: string, refresh?: string): void {
  inMemoryAccessToken = access;
  try {
    if (refresh !== undefined) {
      window.sessionStorage.setItem(API_CONFIG.tokenStorageKeys.refresh, refresh);
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function clearStoredTokens(): void {
  inMemoryAccessToken = null;
  try {
    window.sessionStorage.removeItem(API_CONFIG.tokenStorageKeys.access);
    window.sessionStorage.removeItem(API_CONFIG.tokenStorageKeys.refresh);
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function emitAuthExpired(message = 'Your session has expired. Please sign in again.'): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<{ message: string }>(AUTH_EXPIRED_EVENT, {
        detail: { message },
      })
    );
  }
}

export function buildQueryString(
  params?: Record<string, string | number | boolean | undefined>
): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value));
    }
  }
  const serialized = searchParams.toString();
  return serialized ? `?${serialized}` : '';
}

export function buildRequestHeaders(
  customHeaders?: Record<string, string>,
  requiresAuth = true
): Record<string, string> {
  const headers: Record<string, string> = {
    ...API_CONFIG.defaultHeaders,
    ...customHeaders,
  };

  if (requiresAuth) {
    const token = getStoredAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  return headers;
}

function extractMessages(value: unknown): string[] {
  if (typeof value === 'string') {
    return value.trim() ? [value.trim()] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry) => extractMessages(entry));
  }
  if (value && typeof value === 'object') {
    return Object.values(value).flatMap((entry) => extractMessages(entry));
  }
  return [];
}

function parseDrfError(status: number, data: unknown): ApiErrorPayload {
  const fieldErrors: Record<string, string[]> = {};
  let message = '';
  let code = `HTTP_${status}`;

  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const record = data as Record<string, unknown>;

    if (typeof record.code === 'string' && record.code.trim()) {
      code = record.code.trim();
    }

    if (record.detail !== undefined) {
      const detailMsgs = extractMessages(record.detail);
      if (detailMsgs.length > 0) {
        message = detailMsgs.join(' ');
      }
    }

    for (const [key, val] of Object.entries(record)) {
      if (key === 'detail' || key === 'code' || key === 'messages') continue;
      const msgs = extractMessages(val);
      if (msgs.length > 0) {
        fieldErrors[key] = msgs;
      }
    }

    if (!message) {
      const nonField = fieldErrors.non_field_errors ?? [];
      if (nonField.length > 0) {
        message = nonField.join(' ');
      } else {
        const firstFieldMsgs = Object.values(fieldErrors).flat();
        if (firstFieldMsgs.length > 0) {
          message = firstFieldMsgs[0];
        }
      }
    }
  } else if (typeof data === 'string' && data.trim()) {
    message = data.trim();
  }

  if (!message) {
    if (status === 401) {
      message = 'Authentication required or credentials are invalid.';
    } else if (status === 403) {
      message = 'You do not have permission to perform this action.';
    } else if (status === 404) {
      message = 'The requested resource was not found.';
    } else if (status >= 500) {
      message = 'The warehouse server encountered an unexpected error. Please try again.';
    } else {
      message = `Request failed with status ${status}.`;
    }
  }

  return {
    status,
    code,
    message,
    fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
  };
}

let inFlightRefreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) {
    return null;
  }

  inFlightRefreshPromise = (async () => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);
    try {
      const response = await fetch(buildApiUrl(API_ENDPOINTS.auth.refresh), {
        method: 'POST',
        headers: API_CONFIG.defaultHeaders,
        body: JSON.stringify({ refresh: refreshToken }),
        signal: controller.signal,
      });
      if (!response.ok) {
        return null;
      }
      const payload = (await response.json()) as { access?: string; refresh?: string };
      if (!payload.access) {
        return null;
      }
      setStoredTokens(payload.access, payload.refresh);
      return payload.access;
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
      inFlightRefreshPromise = null;
    }
  })();

  return inFlightRefreshPromise;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function apiRequest<TResponse, TBody = unknown>(
  path: string,
  options: ApiRequestOptions<TBody> = {},
  hasRetried = false
): Promise<TResponse> {
  const url = `${buildApiUrl(path)}${buildQueryString(options.params)}`;
  const method = options.method ?? 'GET';
  const requiresAuth = options.requiresAuth ?? true;

  if (requiresAuth && !inMemoryAccessToken && getStoredRefreshToken()) {
    await refreshAccessToken();
  }

  const controller = new AbortController();
  const externalSignal = options.signal;
  const abortFromExternal = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', abortFromExternal, { once: true });
    }
  }
  const timer = window.setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);

  try {
    const response = await fetch(url, {
      method,
      headers: buildRequestHeaders(options.headers, requiresAuth),
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    if (response.status === 401 && requiresAuth && !hasRetried) {
      const refreshedAccess = await refreshAccessToken();
      if (refreshedAccess) {
        return apiRequest<TResponse, TBody>(path, options, true);
      }

      clearStoredTokens();
      emitAuthExpired('Your session has expired. Please sign in again.');
      throw new ApiClientError({
        status: 401,
        code: 'SESSION_EXPIRED',
        message: 'Your session has expired. Please sign in again.',
      });
    }

    const parsedBody = await parseResponseBody(response);

    if (!response.ok) {
      throw new ApiClientError(parseDrfError(response.status, parsedBody));
    }

    return parsedBody as TResponse;
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === 'AbortError') {
      if (externalSignal?.aborted) {
        throw new ApiClientError({
          status: 0,
          code: 'REQUEST_ABORTED',
          message: 'Request was cancelled.',
        });
      }
      throw new ApiClientError({
        status: 408,
        code: 'REQUEST_TIMEOUT',
        message: 'Request timed out while waiting for the warehouse backend.',
      });
    }
    throw new ApiClientError({
      status: 0,
      code: 'NETWORK_ERROR',
      message:
        'Unable to reach the warehouse backend server. Please verify the Django server is running and try again.',
    });
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', abortFromExternal);
    }
  }
}

export function toApiErrorPayload(error: unknown): ApiErrorPayload {
  if (error instanceof ApiClientError) {
    return {
      status: error.status,
      code: error.code,
      message: error.message,
      fieldErrors: error.fieldErrors,
    };
  }
  if (error instanceof Error) {
    return {
      status: 500,
      code: 'UNEXPECTED_ERROR',
      message: error.message,
    };
  }
  return {
    status: 500,
    code: 'UNEXPECTED_ERROR',
    message: 'An unexpected error occurred.',
  };
}
