import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateInitData, safeEqual } from '../functions/_lib/telegramAuth.js';
import { authorize } from '../functions/_lib/auth.js';
import { signInitData } from './helpers.mjs';

const TOKEN = '123456:TEST-token';
const now = Math.floor(Date.now() / 1000);
const user = (id) => JSON.stringify({ id, first_name: 'Тест', username: 'me' });

test('валідний initData проходить', async () => {
  const init = signInitData(TOKEN, { auth_date: String(now), query_id: 'AAA', user: user(42) });
  const res = await validateInitData(init, TOKEN);
  assert.equal(res.ok, true);
  assert.equal(res.user.id, 42);
});

test('підроблений підпис відхиляється', async () => {
  const init = signInitData('999:other-token', { auth_date: String(now), user: user(42) });
  assert.equal((await validateInitData(init, TOKEN)).reason, 'bad_signature');
});

test('змінений user після підпису відхиляється', async () => {
  const init = signInitData(TOKEN, { auth_date: String(now), user: user(42) });
  const tampered = init.replace(encodeURIComponent('"id":42'), encodeURIComponent('"id":43'));
  assert.notEqual(tampered, init);
  assert.equal((await validateInitData(tampered, TOKEN)).ok, false);
});

test('застарілий initData відхиляється', async () => {
  const init = signInitData(TOKEN, { auth_date: String(now - 90000), user: user(42) });
  assert.equal((await validateInitData(init, TOKEN, { maxAgeSec: 86400 })).reason, 'expired');
});

test('поле signature входить у data-check-string', async () => {
  const init = signInitData(TOKEN, { auth_date: String(now), signature: 'abc', user: user(42) });
  assert.equal((await validateInitData(init, TOKEN)).ok, true);
});

test('порожні дані', async () => {
  assert.equal((await validateInitData('', TOKEN)).ok, false);
  assert.equal((await validateInitData('a=1', TOKEN)).reason, 'no_hash');
});

test('safeEqual', () => {
  assert.equal(safeEqual('abc', 'abc'), true);
  assert.equal(safeEqual('abc', 'abd'), false);
  assert.equal(safeEqual('abc', 'abcd'), false);
  assert.equal(safeEqual(undefined, 'a'), false);
});

const env = { BOT_TOKEN: TOKEN, ALLOWED_USER_ID: '42', ACCESS_KEY: 'secret-key-123' };
const req = (auth) => new Request('https://x/api/me', { headers: auth ? { Authorization: auth } : {} });

test('authorize: власник через Telegram', async () => {
  const init = signInitData(TOKEN, { auth_date: String(now), user: user(42) });
  const res = await authorize(req(`tma ${init}`), env);
  assert.deepEqual([res.ok, res.via], [true, 'telegram']);
});

test('authorize: чужий користувач Telegram з валідним підписом → 403', async () => {
  const init = signInitData(TOKEN, { auth_date: String(now), user: user(7) });
  const res = await authorize(req(`tma ${init}`), env);
  assert.deepEqual([res.ok, res.status], [false, 403]);
});

test('authorize: ключ PWA', async () => {
  assert.equal((await authorize(req('key secret-key-123'), env)).ok, true);
  assert.equal((await authorize(req('key wrong'), env)).status, 401);
  assert.equal((await authorize(req(null), env)).status, 401);
  assert.equal((await authorize(req('Bearer secret-key-123'), env)).status, 401);
});

test('authorize: без налаштувань сервера — 500, а не відкритий доступ', async () => {
  assert.equal((await authorize(req('key x'), {})).status, 500);
  assert.equal((await authorize(req('tma x'), {})).status, 500);
});
