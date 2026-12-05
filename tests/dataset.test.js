import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, toTurns } from '../eval/run-real.mjs';

test('parses quoted CSV fields with commas and newlines', () => {
  const rows = parseCSV('conversation,label\n"Person A: Hi, there.\nPerson B: Hello ""friend""",1\n');
  assert.deepEqual(rows[0], ['conversation', 'label']);
  assert.equal(rows[1][1], '1');
  assert.match(rows[1][0], /"friend"/);
});

test('splits a dataset conversation into caller and listener turns', () => {
  const turns = toTurns('Person A: I am calling from the bank. Person B: Who is this? Person A: Share the OTP.');
  assert.equal(turns.length, 3);
  assert.equal(turns[0].speaker, 'caller');
  assert.equal(turns[1].speaker, 'user');
  assert.equal(turns[2].text, 'Share the OTP.');
});

test('"I\'m fine" is not treated as a threat', async () => {
  const { analyzeWithRules } = await import('../lib/rules.js');
  const r = analyzeWithRules([{ speaker: 'caller', text: "Hi! I'm fine, that's fine, see you at the party." }]);
  assert.equal(r.verdict, 'safe');
});
