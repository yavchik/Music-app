// Перевірка Telegram Mini App initData за алгоритмом із документації:
// https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
//   secret_key = HMAC_SHA256(key = "WebAppData", msg = bot_token)
//   hash       = hex(HMAC_SHA256(key = secret_key, msg = data_check_string))
// data_check_string — усі поля, крім hash, відсортовані за ключем, у форматі key=value через \n.

const encoder = new TextEncoder();

async function hmac(keyBytes, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Порівняння рядків за сталий час (щоб не було timing-атак). */
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  let diff = ab.length ^ bb.length;
  const len = Math.max(ab.length, bb.length);
  for (let i = 0; i < len; i++) diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  return diff === 0;
}

/**
 * @param {string} initData  сирий рядок Telegram.WebApp.initData
 * @param {string} botToken
 * @param {{maxAgeSec?: number, now?: number}} [opts]
 * @returns {Promise<{ok: true, user: object, authDate: number} | {ok: false, reason: string}>}
 */
export async function validateInitData(initData, botToken, opts = {}) {
  const { maxAgeSec = 86400, now = Math.floor(Date.now() / 1000) } = opts;
  if (!initData || !botToken) return { ok: false, reason: 'missing' };

  let params;
  try {
    params = new URLSearchParams(initData);
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  const hash = params.get('hash');
  if (!hash) return { ok: false, reason: 'no_hash' };

  const pairs = [];
  for (const [k, v] of params) if (k !== 'hash') pairs.push(`${k}=${v}`);
  pairs.sort();
  const dataCheckString = pairs.join('\n');

  const secretKey = await hmac(encoder.encode('WebAppData'), botToken);
  const expected = toHex(await hmac(secretKey, dataCheckString));
  if (!safeEqual(expected, hash.toLowerCase())) return { ok: false, reason: 'bad_signature' };

  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate) || authDate <= 0) return { ok: false, reason: 'no_auth_date' };
  if (maxAgeSec > 0 && now - authDate > maxAgeSec) return { ok: false, reason: 'expired' };

  let user;
  try {
    user = JSON.parse(params.get('user') || 'null');
  } catch {
    return { ok: false, reason: 'bad_user' };
  }
  if (!user || typeof user.id !== 'number') return { ok: false, reason: 'no_user' };

  return { ok: true, user, authDate };
}
