import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost, onRequest } from '../functions/api/click.js';

const post = body => new Request('https://rigwatchdeals.com.au/api/click', { method: 'POST', body });

test('click counter stores only page kind, item number and seller host', async () => {
  const points = [];
  const env = { CLICKS: { writeDataPoint: p => points.push(p) } };
  const res = await onRequestPost({ request: post(JSON.stringify({ p: 'deal', i: '123456789012', h: 'ebay.com.au', extra: 'ignored' })), env });
  assert.equal(res.status, 204);
  assert.deepEqual(points, [{ indexes: ['123456789012'], blobs: ['deal', '123456789012', 'ebay.com.au'], doubles: [1] }]);
});

test('click counter cleans odd input and ignores bad or oversized requests', async () => {
  const points = [];
  const env = { CLICKS: { writeDataPoint: p => points.push(p) } };
  await onRequestPost({ request: post(JSON.stringify({ p: '<script>', i: '12 34', h: 'a b' })), env });
  assert.deepEqual(points[0].blobs, ['script', '1234', 'ab']);
  assert.equal((await onRequestPost({ request: post('not json'), env })).status, 204);
  assert.equal((await onRequestPost({ request: post('x'.repeat(400)), env })).status, 204);
  assert.equal(points.length, 1);
});

test('click counter works without the binding and refuses other methods', async () => {
  assert.equal((await onRequestPost({ request: post('{"p":"home"}'), env: {} })).status, 204);
  assert.equal((await onRequest()).status, 405);
});
