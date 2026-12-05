/**
 * Benchmark: replays every conversation in data/conversations.json turn by turn,
 * exactly like a live call, through both the Gemini analyser and the keyword
 * baseline. Writes public/data/metrics.json and public/data/replays.json.
 *
 * Usage: npm run eval            (needs GEMINI_API_KEY in .env for the Gemini column)
 *        npm run eval -- --rules (baseline only, no API calls)
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { analyzeWithRules, stagesInText } from '../lib/rules.js';
import { analyzeWithGemini } from '../lib/gemini.js';
import { parseRequest } from '../lib/analyze.js';

if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const RULES_ONLY = process.argv.includes('--rules') || !process.env.GEMINI_API_KEY;
const DELAY_MS = Number(process.env.EVAL_DELAY_MS ?? 4500); // stay under free-tier RPM
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const conversations = JSON.parse(readFileSync('data/conversations.json', 'utf8'));

async function geminiWithRetry(turns, previous) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await analyzeWithGemini(turns, previous);
    } catch (err) {
      if (err.status === 429 || err.status >= 500 || err.name === 'AbortError') {
        console.log(`  (Gemini ${err.status ?? 'timeout'}, retrying…)`);
        await sleep(10000 * (attempt + 1));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Gemini kept failing');
}

/** Replays one conversation; returns the analysis after each caller turn (null for listener turns). */
async function replay(conv, engine) {
  const history = [];
  const analyses = [];
  let previous = null;
  for (const turn of conv.turns) {
    history.push(turn);
    if (turn.speaker !== 'caller') { analyses.push(null); continue; }
    const { turns, previous: prev } = parseRequest({ turns: history, previous_prediction: previous });
    const result = engine === 'gemini'
      ? await geminiWithRetry(turns, prev)
      : analyzeWithRules(turns, prev);
    if (engine === 'gemini') await sleep(DELAY_MS);
    analyses.push(result);
    previous = { next_stage: result.next_stage, next_move: result.next_move };
  }
  return analyses;
}

function score(results) {
  let caught = 0; let falseAlarms = 0; let leadSum = 0; let leadN = 0;
  let predHits = 0; let predTotal = 0;
  for (const { conv, analyses } of results) {
    const callerIdx = conv.turns.map((t, i) => (t.speaker === 'caller' ? i : -1)).filter((i) => i >= 0);
    const verdicts = callerIdx.map((i) => analyses[i].verdict);
    if (conv.label === 'legit') {
      if (verdicts.includes('danger')) falseAlarms += 1;
      continue;
    }
    if (verdicts.includes('danger')) caught += 1;

    // Lead time: caller turns between the first warning and the first money/OTP demand.
    const demandPos = callerIdx.findIndex((i) => stagesInText(conv.turns[i].text).includes('extraction'));
    const warnPos = verdicts.findIndex((v) => v !== 'safe');
    if (demandPos >= 0 && warnPos >= 0) { leadSum += Math.max(0, demandPos - warnPos); leadN += 1; }

    // Prediction accuracy: did the predicted next stage show up in the very next caller line?
    for (let k = 0; k < callerIdx.length - 1; k++) {
      const a = analyses[callerIdx[k]];
      if (a.verdict === 'safe') continue;
      const nextStages = stagesInText(conv.turns[callerIdx[k + 1]].text);
      if (nextStages.length === 0) continue; // nothing to check against
      predTotal += 1;
      if (nextStages.includes(a.next_stage)) predHits += 1;
    }
  }
  const scams = results.filter((r) => r.conv.label === 'scam').length;
  const legit = results.length - scams;
  return {
    detection_rate: scams ? caught / scams : 0,
    false_alarm_rate: legit ? falseAlarms / legit : 0,
    avg_lead_turns: leadN ? leadSum / leadN : 0,
    prediction_accuracy: predTotal ? predHits / predTotal : 0,
  };
}

async function main() {
  const engines = RULES_ONLY ? ['rules'] : ['rules', 'gemini'];
  const out = {};
  const featuredAnalyses = {};
  let usedModel = null;
  for (const engine of engines) {
    const results = [];
    for (const conv of conversations) {
      process.stdout.write(`[${engine}] ${conv.id} … `);
      const analyses = await replay(conv, engine);
      results.push({ conv, analyses });
      const final = analyses.filter(Boolean).at(-1);
      console.log(`${final.verdict} (${final.stage})${final.model ? ` [${final.model}]` : ''}`);
      if (conv.featured) featuredAnalyses[conv.id] = analyses;
      if (final.model) usedModel = final.model;
    }
    out[engine] = score(results);
  }

  const scamCount = conversations.filter((c) => c.label === 'scam').length;
  const metrics = {
    generated_at: new Date().toISOString(),
    model: RULES_ONLY ? null : (usedModel ?? process.env.GEMINI_MODEL ?? 'gemini-flash-latest'),
    total: conversations.length,
    scam_count: scamCount,
    legit_count: conversations.length - scamCount,
    ...out,
  };
  writeFileSync('public/data/metrics.json', `${JSON.stringify(metrics, null, 2)}\n`);

  const replays = conversations.filter((c) => c.featured).map((c) => ({
    id: c.id, title: c.title, label: c.label, featured: true, turns: c.turns,
    analysis: featuredAnalyses[c.id],
  }));
  writeFileSync('public/data/replays.json', `${JSON.stringify(replays, null, 2)}\n`);
  console.log('\nMetrics:', JSON.stringify(metrics, null, 2));
}

main().catch((err) => { console.error(err); process.exit(1); });
