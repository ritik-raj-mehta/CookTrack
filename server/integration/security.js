import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { MemoryStore, ipKeyGenerator } from 'express-rate-limit';
import { configureSecurity, apiErrorHandler, proxyTrust } from '../src/middleware/security.js';
import { createLimiter } from '../src/middleware/rateLimits.js';
import { validateAuthInput } from '../src/middleware/authInput.js';

async function serve(t, setup, options = {}) {
  const app = express();
  configureSecurity(app, { env: { NODE_ENV: 'production', CLIENT_URL: 'https://cook.example.test' }, ...options });
  setup(app);
  app.use(apiErrorHandler);
  const server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
  return (path, options) => fetch(`http://127.0.0.1:${server.address().port}${path}`, options);
}
const limiter = (name, limit = 2, options = {}) => createLimiter(name, limit, 60_000, { store: new MemoryStore(), ...options });
const json = (body, headers = {}) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('API throttling returns retry metadata, survives forged proxy headers, and exposes CORS headers', async t => {
  const request = await serve(t, app => app.get('/api/read', (req, res) => res.json({ ok: true })), { apiLimiter: limiter('test-api', 2, { validate: { xForwardedForHeader: false } }) });
  for (let i = 0; i < 2; i++) assert.equal((await request('/api/read', { headers: { Origin: 'https://cook.example.test', 'X-Forwarded-For': `198.51.100.${i}` } })).status, 200);
  const response = await request('/api/read', { headers: { Origin: 'https://cook.example.test', 'X-Forwarded-For': '203.0.113.9' } });
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get('retry-after')) > 0);
  assert.ok(response.headers.get('ratelimit'));
  assert.match(response.headers.get('access-control-expose-headers'), /Retry-After/);
  assert.equal((await response.json()).code, 'RATE_LIMITED');
});

test('CORS rejects arbitrary Vercel origins and cookie writes need an explicit trusted origin', async t => {
  let writes = 0;
  const request = await serve(t, app => app.post('/api/write', (req, res) => { writes++; res.json({ ok: true }); }));
  assert.equal((await request('/api/write', json({}, { Origin: 'https://attacker.vercel.app' }))).status, 403);
  assert.equal((await request('/api/write', json({}, { Cookie: 'accessToken=sample' }))).status, 403);
  assert.equal((await request('/api/write', json({}, { 'Sec-Fetch-Site': 'cross-site' }))).status, 403);
  assert.equal(writes, 0);
  assert.equal((await request('/api/write', json({}, { Origin: 'https://cook.example.test', Cookie: 'accessToken=sample' }))).status, 200);
  assert.equal((await request('/api/write', json({}, { Authorization: 'Bearer tool-token' }))).status, 200);
  const preflight = await request('/api/write', { method: 'OPTIONS', headers: { Origin: 'https://cook.example.test', 'Access-Control-Request-Method': 'POST' } });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'https://cook.example.test');
  assert.equal(writes, 2);
});

test('malformed, oversized, operator-bearing and form bodies fail before route handlers', async t => {
  let writes = 0;
  const request = await serve(t, app => app.post('/api/write', (req, res) => { writes++; res.json({ ok: true }); }));
  assert.equal((await request('/api/write', json({ userEmail: { $ne: null } }))).status, 400);
  assert.equal((await request('/api/write', json({ nested: { 'field.name': 'x' } }))).status, 400);
  assert.equal((await request('/api/write', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad' })).status, 400);
  assert.equal((await request('/api/write', json({ payload: 'x'.repeat(130 * 1024) }))).status, 413);
  assert.equal((await request('/api/write', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'name=value' })).status, 415);
  assert.equal(writes, 0);
});

test('authenticated write quotas isolate users and leave reads available', async t => {
  const writes = limiter('test-writes', 2, { keyGenerator: req => req.user.Id, skip: req => req.method === 'GET' });
  const request = await serve(t, app => {
    app.use('/api/member', (req, res, next) => { req.user = { Id: req.get('X-Test-User') || 'first' }; next(); }, writes);
    app.all('/api/member', (req, res) => res.json({ ok: true }));
  });
  assert.equal((await request('/api/member', json({}))).status, 200);
  assert.equal((await request('/api/member', json({}))).status, 200);
  assert.equal((await request('/api/member', json({}))).status, 429);
  assert.equal((await request('/api/member')).status, 200);
  assert.equal((await request('/api/member', json({}, { 'X-Test-User': 'second' }))).status, 200);
});

test('successful logins do not exhaust the failed-account quota', async t => {
  const attempts = limiter('test-login', 2, { skipSuccessfulRequests: true });
  const request = await serve(t, app => app.post('/api/login', attempts, (req, res) => res.status(req.body.ok ? 200 : 401).json({})));
  for (let i = 0; i < 3; i++) assert.equal((await request('/api/login', json({ ok: true }))).status, 200);
  assert.equal((await request('/api/login', json({}))).status, 401);
  assert.equal((await request('/api/login', json({}))).status, 401);
  assert.equal((await request('/api/login', json({}))).status, 429);
});

test('auth input rejects non-string credentials and normalizes valid emails', async t => {
  const request = await serve(t, app => app.use('/api/auth', validateAuthInput, (req, res) => res.json(req.body)));
  assert.equal((await request('/api/auth/login', json({ userEmail: '.*@example.test', userPassword: {} }))).status, 400);
  assert.equal((await request('/api/auth/verify-otp', json({ email: 'cook@example.test', otp: 123456 }))).status, 400);
  const response = await request('/api/auth/login', json({ userEmail: ' Cook@Example.test ', userPassword: 'valid-password' }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).userEmail, 'cook@example.test');
});

test('security headers, private cache controls, and IPv6 subnet grouping are enabled', async t => {
  const request = await serve(t, app => app.get('/api/read', (req, res) => res.json({})));
  const response = await request('/api/read');
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok(response.headers.get('content-security-policy'));
  assert.equal(ipKeyGenerator('2001:db8:1234:5600::1'), ipKeyGenerator('2001:db8:1234:5600::2'));
  assert.equal(proxyTrust(), false);
  assert.equal(proxyTrust('1'), 1);
  assert.throws(() => proxyTrust('true'));
});

test('a failed counter store blocks requests and hides internal error details', async t => {
  class FailedStore extends MemoryStore {
    async increment() { throw new Error('private-database-details'); }
  }
  let writes = 0;
  const request = await serve(t, app => app.post('/api/write', (req, res) => { writes++; res.json({}); }), { apiLimiter: limiter('test-store-failure', 2, { store: new FailedStore() }) });
  const response = await request('/api/write', json({}));
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /private-database-details/);
  assert.equal(writes, 0);
});
