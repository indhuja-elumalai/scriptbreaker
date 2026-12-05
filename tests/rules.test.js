import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeWithRules } from '../lib/rules.js';

const caller = (...lines) => lines.map((text) => ({ speaker: 'caller', text }));

test('digital arrest script reaches danger and the payment stage', () => {
  const r = analyzeWithRules(caller(
    'Hello, this is Inspector Sharma calling from CBI Mumbai.',
    'A parcel in your name had drugs. An arrest warrant is issued.',
    'Do not tell your family. Stay on the video call. This is confidential.',
    'Transfer the amount to this RBI verification account to clear your name.',
  ));
  assert.equal(r.verdict, 'danger');
  assert.equal(r.stage, 'extraction');
  assert.equal(r.scam_type, 'digital_arrest');
  assert.ok(r.tactics.includes('secrecy'));
});

test('ordinary delivery call stays safe', () => {
  const r = analyzeWithRules(caller(
    'Hi, I am outside your building with your grocery order.',
    'Should I leave it with the security guard?',
  ));
  assert.equal(r.verdict, 'safe');
  assert.equal(r.scam_type, 'none');
});

test('predicts isolation after fear, and detects when it comes true', () => {
  const first = analyzeWithRules(caller(
    'This is the cyber cell. Your Aadhaar is linked to money laundering.',
  ));
  assert.equal(first.next_stage, 'isolation');
  const second = analyzeWithRules(caller(
    'This is the cyber cell. Your Aadhaar is linked to money laundering.',
    'Do not disconnect and do not tell anyone at home.',
  ), first);
  assert.equal(second.prediction_hit, true);
});

test('empty caller input returns no stage', () => {
  const r = analyzeWithRules([{ speaker: 'user', text: 'Hello?' }]);
  assert.equal(r.stage, 'none');
  assert.equal(r.verdict, 'safe');
});
