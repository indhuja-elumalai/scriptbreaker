import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, parseRequest, ValidationError } from '../lib/analyze.js';
import { maskPII } from '../public/js/pii.js';

test('masks OTPs, Aadhaar, cards, UPI IDs and PAN', () => {
  const out = maskPII('OTP 482913, Aadhaar 1234 5678 9012, card 4111 1111 1111 1111, upi ravi@okaxis, PAN ABCDE1234F');
  assert.ok(!/\d{4}/.test(out), out);
  assert.match(out, /\[CODE\]/);
  assert.match(out, /\[AADHAAR\]/);
  assert.match(out, /\[CARD\]/);
  assert.match(out, /\[UPI_ID\]/);
  assert.match(out, /\[PAN\]/);
});

test('rejects bad requests', () => {
  assert.throws(() => parseRequest(null), ValidationError);
  assert.throws(() => parseRequest({ turns: [] }), ValidationError);
  assert.throws(() => parseRequest({ turns: [{ text: 5 }] }), ValidationError);
  assert.throws(() => parseRequest({ turns: Array(41).fill({ text: 'hi' }) }), ValidationError);
});

test('masks PII and truncates long turns before analysis', () => {
  const { turns } = parseRequest({ turns: [{ speaker: 'caller', text: `my otp is 123456 ${'x'.repeat(1000)}` }] });
  assert.ok(turns[0].text.includes('[CODE]'));
  assert.ok(turns[0].text.length <= 600);
});

test('falls back to rules when no API key is set', async () => {
  const r = await analyze(
    { turns: [{ speaker: 'caller', text: 'This is CBI. Arrest warrant issued. Do not tell anyone.' }] },
    { apiKey: '' },
  );
  assert.equal(r.source, 'rules');
  assert.equal(r.fallback_reason, 'ai_unavailable');
  assert.notEqual(r.verdict, 'safe');
});

test('harmless first lines are screened offline without calling the AI', async () => {
  const r = await analyze({ turns: [{ speaker: 'caller', text: 'Hi, this is your grocery delivery.' }] }, { apiKey: 'unused' });
  assert.equal(r.source, 'rules_screen');
});
