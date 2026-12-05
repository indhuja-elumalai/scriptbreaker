import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/analyze.js';

function mockRes() {
  const res = { statusCode: 200, headers: {}, body: null };
  res.setHeader = (k, v) => { res.headers[k] = v; };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
}

test('rejects non-POST requests with 405', async () => {
  const res = mockRes();
  await handler({ method: 'GET', headers: {} }, res);
  assert.equal(res.statusCode, 405);
});

test('returns 400 for malformed JSON and invalid bodies', async () => {
  const bad = mockRes();
  await handler({ method: 'POST', headers: {}, body: '{not json' }, bad);
  assert.equal(bad.statusCode, 400);
  const empty = mockRes();
  await handler({ method: 'POST', headers: {}, body: { turns: [] } }, empty);
  assert.equal(empty.statusCode, 400);
});

test('analyses a valid request and never caches the response', async () => {
  const res = mockRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '10.0.0.9' }, body: { turns: [{ speaker: 'caller', text: 'Hi, your groceries are at the gate.' }] } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  assert.ok(['safe', 'watch', 'danger'].includes(res.body.verdict));
});
