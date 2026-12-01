import { getAuthHeader, notifyAuthFailure } from './platform/auth.js';

const TIMEOUT_MS = 12000;

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'unknown', retryable = true } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

function buildQuery(params) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null) continue;
    if (Array.isArray(v)) v.forEach((x) => qs.append(k, String(x)));
    else qs.append(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : '';
}

/**
 * GET /api/<path> з авторизацією, таймаутом і одним автоматичним повтором при збої мережі/5xx.
 * Кидає ApiError з людським повідомленням українською.
 */
export async function apiGet(path, params, { retries = 1, signal } = {}) {
  const url = `/api/${path}${buildQuery(params)}`;
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await requestOnce(url, signal);
    } catch (err) {
      lastError = err;
      if (signal?.aborted || !err.retryable || attempt === retries) break;
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function requestOnce(url, outerSignal) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException('timeout', 'TimeoutError')), TIMEOUT_MS);
  const onAbort = () => ctrl.abort(outerSignal.reason);
  outerSignal?.addEventListener('abort', onAbort, { once: true });

  let res;
  try {
    res = await fetch(url, { headers: { Authorization: getAuthHeader() }, signal: ctrl.signal });
  } catch (err) {
    if (outerSignal?.aborted) throw err;
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    throw new ApiError(offline ? 'Немає з’єднання з інтернетом' : 'Сервер не відповідає', { code: 'network' });
  } finally {
    clearTimeout(timer);
    outerSignal?.removeEventListener('abort', onAbort);
  }

  let body = null;
  try {
    body = await res.json();
  } catch {
    /* тіло не JSON */
  }

  if (res.status === 401 || res.status === 403) {
    notifyAuthFailure(res.status, body?.error?.code);
    throw new ApiError(res.status === 403 ? 'Доступ заборонено' : 'Потрібна авторизація', {
      status: res.status, code: body?.error?.code || 'auth', retryable: false,
    });
  }
  if (!res.ok) {
    throw new ApiError(body?.error?.message || `Помилка сервера (${res.status})`, {
      status: res.status, code: body?.error?.code || 'http', retryable: res.status >= 500 || res.status === 429,
    });
  }
  return body;
}
