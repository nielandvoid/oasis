import test from 'node:test';
import assert from 'node:assert/strict';
import { installInteractionRest, safeRoute } from '../src/interaction-rest.js';

function callback(age = 0) {
  const id = BigInt(Date.now() - age - 1420070400000) << 22n;
  return { method: 'POST', fullRoute: `/interactions/${id}/private-value/callback`, body: { type: 4 } };
}

function setup(makeRequest) {
  const rest = { request: async () => 'original' };
  installInteractionRest(rest, { makeRequest });
  return rest;
}

test('valid callback succeeds and other routes keep their normal handler', async () => {
  const rest = setup(async () => Response.json({ ok: true }));
  assert.deepEqual(await rest.request(callback()), { ok: true });
  assert.equal(await rest.request({ fullRoute: '/channels/1' }), 'original');
  assert.equal(await rest.request({ fullRoute: '/webhooks/1/private-value' }), 'original');
});

test('long 429 does not sleep or replay, next callback respects cooldown', { timeout: 1000 }, async () => {
  let calls = 0;
  const rest = setup(async () => {
    calls++;
    return Response.json({}, { status: 429, headers: { 'Retry-After': '1457' } });
  });
  for (let n = 0; n < 2; n++) {
    await assert.rejects(rest.request(callback()), err => err.callbackFailed && err.status === 429 && !JSON.stringify(err).includes('private-value'));
  }
  assert.equal(calls, 1);
});

test('expired callbacks never leave the process, stalled ones are aborted', { timeout: 1200 }, async () => {
  let calls = 0;
  const rest = setup(async (_, { signal }) => {
    calls++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(Response.json({})), 800);
      signal.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('timeout', 'AbortError')); });
    });
  });
  await assert.rejects(rest.request(callback(4000)), { code: 'EXPIRED' });
  await assert.rejects(rest.request(callback(2800)), { code: 'TIMEOUT' });
  assert.equal(calls, 1);
});

test('expired Discord response keeps code without exposing callback URL', async () => {
  const rest = setup(async () => Response.json({ code: 10062, message: 'Unknown interaction' }, { status: 404 }));
  await assert.rejects(rest.request(callback()), err => err.code === 10062 && !err.url && !err.stack.includes('private-value'));
  assert.equal(safeRoute('/webhooks/1/private-value'), '/webhooks/[redacted]');
});

test('a webhook error does not leak its URL or request body', async () => {
  const rest = { request: async () => { throw Object.assign(new Error('private-value'), { status: 404, code: 10015 }); } };
  installInteractionRest(rest);
  await assert.rejects(rest.request({ fullRoute: '/webhooks/1/private-value' }), err => {
    assert.equal(err.code, 10015);
    assert.equal(err.callbackFailed, false);
    assert.doesNotMatch(err.stack, /private-value/);
    return true;
  });
});
