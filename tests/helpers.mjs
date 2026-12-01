import { createHmac } from 'node:crypto';

/** Генерує валідний initData так, як це робить Telegram (для тестів). */
export function signInitData(botToken, fields) {
  const params = new URLSearchParams(fields);
  const dataCheckString = [...params].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(botToken).digest();
  params.set('hash', createHmac('sha256', secret).update(dataCheckString).digest('hex'));
  return params.toString();
}
