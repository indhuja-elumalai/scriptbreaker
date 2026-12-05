/**
 * Benchmark on a public, labelled dataset of phone-scam conversations:
 * BothBosu/Scammer-Conversation on Hugging Face (1,000 conversations, label 1 = scam).
 *
 * Every conversation is replayed turn by turn through ScriptBreaker's engine,
 * exactly like a live call. No API quota needed for the offline engine.
 *
 * Usage:  npm run eval:real                 (offline engine, all rows)
 *         npm run eval:real -- --gemini 20   (also run Gemini on a 20-row sample)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { analyzeWithRules } from '../lib/rules.js';
import { analyzeWithGemini } from '../lib/gemini.js';
import { parseRequest } from '../lib/analyze.js';

const SOURCE = 'https://huggingface.co/datasets/BothBosu/Scammer-Conversation/resolve/main/gen_conver_noIdentifier_1000.csv';
const CACHE = 'data/raw/scammer-conversation.csv';

if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

/** Minimal RFC 4180 CSV parser (handles quotes, commas and newlines in fields). */
export function parseCSV(text) {
  const rows = []; let row = []; let field = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') q = false; else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim()));
}

/** "Person A: ... Person B: ..." → turns. The first speaker is the caller. */
export function toTurns(conversation) {
  const SPEAKER = '(?:Person [AB]|Suspect|Innocent|Caller|Receiver|Scammer|Victim)';
  const re = new RegExp(`(${SPEAKER})\\s*:\\s*([\\s\\S]*?)(?=${SPEAKER}\\s*:|$)`, 'gi');
  const turns = []; let first = null;
  for (const [, who, text] of conversation.matchAll(re)) {
    const w = who.toLowerCase();
    first ??= w;
    if (text.trim()) turns.push({ speaker: w === first ? 'caller' : 'user', text: text.trim() });
  }
  return turns.length ? turns : [{ speaker: 'caller', text: conversation }];
}

async function replay(turnsAll, engine) {
  const history = []; let previous = null; const verdicts = [];
  for (const turn of turnsAll.slice(0, 40)) {
    history.push(turn);
    if (turn.speaker !== 'caller') continue;
    const { turns, previous: prev } = parseRequest({ turns: history, previous_prediction: previous });
    const r = engine === 'gemini' ? await analyzeWithGemini(turns, prev) : analyzeWithRules(turns, prev);
    verdicts.push(r.verdict);
    previous = { next_stage: r.next_stage, next_move: r.next_move };
  }
  return verdicts;
}

function score(items) {
  const m = { tp: 0, fp: 0, tn: 0, fn: 0 };
  for (const { label, verdicts } of items) {
    const flagged = verdicts.includes('danger') || verdicts.filter((v) => v === 'watch').length >= 2;
    if (label === 1) flagged ? m.tp++ : m.fn++; else flagged ? m.fp++ : m.tn++;
  }
  const precision = m.tp / Math.max(1, m.tp + m.fp);
  const recall = m.tp / Math.max(1, m.tp + m.fn);
  return {
    n: items.length, ...m,
    accuracy: (m.tp + m.tn) / Math.max(1, items.length),
    precision, recall,
    f1: (2 * precision * recall) / Math.max(1e-9, precision + recall),
    false_alarm_rate: m.fp / Math.max(1, m.fp + m.tn),
  };
}

async function main() {
  if (!existsSync(CACHE)) {
    console.log(`Downloading ${SOURCE}`);
    const res = await fetch(SOURCE);
    if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
    mkdirSync('data/raw', { recursive: true });
    writeFileSync(CACHE, await res.text());
  }
  const [header, ...rows] = parseCSV(readFileSync(CACHE, 'utf8'));
  const ci = header.findIndex((h) => /conversation|dialogue|text/i.test(h));
  const li = header.findIndex((h) => /label/i.test(h));
  const data = rows.map((r) => ({ turns: toTurns(r[ci] ?? ''), label: Number(r[li]) })).filter((d) => d.label === 0 || d.label === 1);
  console.log(`Loaded ${data.length} labelled conversations (${data.filter((d) => d.label === 1).length} scams).`);

  const rulesItems = [];
  for (const d of data) rulesItems.push({ label: d.label, verdicts: await replay(d.turns, 'rules') });
  const out = {
    dataset: 'BothBosu/Scammer-Conversation (Hugging Face)',
    source: SOURCE,
    generated_at: new Date().toISOString(),
    offline_engine: score(rulesItems),
  };

  const gi = process.argv.indexOf('--gemini');
  const sampleN = gi > 0 ? Number(process.argv[gi + 1] || 20) : 0;
  if (sampleN && process.env.GEMINI_API_KEY) {
    // Balanced sample: half scams, half genuine.
    const scams = data.filter((d) => d.label === 1).slice(0, Math.ceil(sampleN / 2));
    const legit = data.filter((d) => d.label === 0).slice(0, Math.floor(sampleN / 2));
    const items = [];
    for (const d of [...scams, ...legit]) {
      try {
        items.push({ label: d.label, verdicts: await replay(d.turns, 'gemini') });
        process.stdout.write('.');
      } catch (e) { process.stdout.write('x'); }
    }
    console.log('');
    if (items.length) out.gemini_sample = score(items);
  }

  writeFileSync('public/data/real-metrics.json', `${JSON.stringify(out, null, 2)}\n`);
  console.log(JSON.stringify(out, null, 2));
}

// Only run when executed directly (not when imported by tests).
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
