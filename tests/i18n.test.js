import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, LANGS } from '../public/js/i18n.js';

test('every language has every Quick-check string and stage warning', () => {
  const keys = Object.keys(STRINGS.en).filter((k) => k !== 'stage');
  const stages = Object.keys(STRINGS.en.stage);
  for (const code of Object.keys(LANGS)) {
    for (const k of keys) assert.ok(STRINGS[code][k], `${code} missing "${k}"`);
    for (const st of stages) assert.ok(STRINGS[code].stage[st], `${code} missing stage "${st}"`);
  }
});

test('auto-alert template keeps its placeholders in every language', () => {
  for (const code of Object.keys(LANGS)) {
    assert.match(STRINGS[code].autoAlert, /\{name\}/);
    assert.match(STRINGS[code].autoAlert, /\{n\}/);
  }
});
