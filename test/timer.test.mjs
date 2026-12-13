import test from 'node:test';
import assert from 'node:assert/strict';
import { tick } from '../timer/worker.js';

function mockFetch(latestCreatedAt, dispatchStatus = 204) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method || 'GET', auth: init.headers?.Authorization });
    if (url.endsWith('/runs?per_page=1')) return new Response(JSON.stringify({ workflow_runs: latestCreatedAt ? [{ created_at: latestCreatedAt }] : [] }), { status: 200 });
    return new Response(null, { status: dispatchStatus });
  };
  return calls;
}

const now = Date.parse('2026-12-13T12:00:00Z');

test('timer does nothing without a token', async () => {
  const calls = mockFetch(null);
  assert.equal(await tick({}, now), 'no token set');
  assert.equal(calls.length, 0);
});

test('timer starts a refresh when the last one is old', async () => {
  const calls = mockFetch('2026-12-13T11:15:00Z');
  assert.equal(await tick({ GH_DISPATCH_TOKEN: 'x' }, now), 'started a refresh');
  assert.equal(calls[1].method, 'POST');
  assert.match(calls[1].url, /refresh\.yml\/dispatches$/);
});

test('timer skips when a refresh started in the last 30 minutes', async () => {
  const calls = mockFetch('2026-12-13T11:40:00Z');
  assert.match(await tick({ GH_DISPATCH_TOKEN: 'x' }, now), /skipped/);
  assert.equal(calls.length, 1);
});

test('timer reports a refused start', async () => {
  mockFetch(null, 403);
  assert.equal(await tick({ GH_DISPATCH_TOKEN: 'x' }, now), 'start failed (403)');
});
