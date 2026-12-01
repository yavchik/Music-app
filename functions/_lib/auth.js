import { validateInitData, safeEqual } from './telegramAuth.js';

/**
 * Авторизація запиту до /api/*.
 *   Authorization: tma <initData>   — Telegram Mini App (підпис + ALLOWED_USER_ID)
 *   Authorization: key <ACCESS_KEY> — PWA поза Telegram
 */
export async function authorize(request, env) {
  const header = request.headers.get('Authorization') || '';
  const space = header.indexOf(' ');
  const scheme = space > 0 ? header.slice(0, space).toLowerCase() : '';
  const value = space > 0 ? header.slice(space + 1).trim() : '';

  if (scheme === 'tma') {
    const allowed = String(env.ALLOWED_USER_ID || '').trim();
    if (!env.BOT_TOKEN || !allowed) return { ok: false, status: 500, reason: 'server_not_configured' };
    const maxAgeSec = Number(env.INIT_DATA_MAX_AGE || 86400);
    const res = await validateInitData(value, env.BOT_TOKEN, { maxAgeSec });
    if (!res.ok) return { ok: false, status: 401, reason: res.reason };
    if (String(res.user.id) !== allowed) return { ok: false, status: 403, reason: 'forbidden_user' };
    return { ok: true, via: 'telegram', userId: res.user.id };
  }

  if (scheme === 'key') {
    if (!env.ACCESS_KEY) return { ok: false, status: 500, reason: 'server_not_configured' };
    if (!value || !safeEqual(value, String(env.ACCESS_KEY))) {
      return { ok: false, status: 401, reason: 'bad_key' };
    }
    return { ok: true, via: 'key' };
  }

  return { ok: false, status: 401, reason: 'no_credentials' };
}
