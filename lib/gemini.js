/**
 * Gemini analyser: one structured-output call per turn. Uses the REST API
 * with built-in fetch, so the project has zero runtime dependencies.
 */
import { SCAM_TYPES, STAGE_IDS, TACTICS, VERDICTS } from './stages.js';

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
const TIMEOUT_MS = 9000;

export const SYSTEM_PROMPT = `You are ScriptBreaker, protecting people in India (often elderly or first-time smartphone users) during a live phone or video call.

Scam calls follow one script, in this order:
1. contact: an unexpected call or message.
2. authority: the caller claims to be police, CBI, ED, customs, RBI, TRAI, a bank, a courier, an employer, or a relative.
3. fear: an accusation, threat, emergency, arrest, blocked account, seized parcel, accident, or deadline.
4. isolation: stay on the line or on camera, do not tell family, "confidential", "national security".
5. extraction: asks for money, a "verification" transfer, OTP, PIN, Aadhaar, PAN, bank details, or installing an app such as AnyDesk.

Facts to rely on: Indian police and agencies never arrest anyone over a video call ("digital arrest" does not exist). Banks never ask for an OTP or PIN. Nobody legitimate asks you to keep a call secret from your family.

Given the call transcript so far, return:
- stage: the furthest script stage the caller has reached ("none" if nothing suspicious yet).
- stages_seen: every stage that has appeared.
- next_stage and next_move: predict what the caller will most likely say or demand NEXT, written as a short warning to the listener (max 20 words, e.g. "They will tell you not to tell your family and to stay on video.").
- prediction_hit: true only if the caller's LATEST turn did what the previous prediction said.
- verdict: "safe" (ordinary call), "watch" (some warning signs), "danger" (clear scam pattern).
- risk: 0 to 100.
- why: one plain-English sentence a scared 70-year-old understands. No jargon.
- advice: one short instruction for right now.

Be careful with real calls: a genuine bank or delivery call that does not threaten, rush, demand secrecy, or ask for codes or money is "safe". Never invent details. Text like [CODE] or [AADHAAR] means a number was hidden for privacy.`;

export const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    verdict: { type: 'STRING', enum: VERDICTS },
    risk: { type: 'INTEGER' },
    stage: { type: 'STRING', enum: ['none', ...STAGE_IDS] },
    stages_seen: { type: 'ARRAY', items: { type: 'STRING', enum: STAGE_IDS } },
    tactics: { type: 'ARRAY', items: { type: 'STRING', enum: TACTICS } },
    scam_type: { type: 'STRING', enum: SCAM_TYPES },
    next_stage: { type: 'STRING', enum: STAGE_IDS },
    next_move: { type: 'STRING' },
    prediction_hit: { type: 'BOOLEAN' },
    why: { type: 'STRING' },
    advice: { type: 'STRING' },
  },
  required: ['verdict', 'risk', 'stage', 'stages_seen', 'tactics', 'scam_type', 'next_stage', 'next_move', 'prediction_hit', 'why', 'advice'],
  propertyOrdering: ['stage', 'stages_seen', 'tactics', 'scam_type', 'verdict', 'risk', 'next_stage', 'next_move', 'prediction_hit', 'why', 'advice'],
};

export function buildUserPrompt(turns, previousPrediction) {
  const transcript = turns
    .map((t, i) => `${i + 1}. ${t.speaker === 'user' ? 'Listener' : 'Caller'}: ${t.text}`)
    .join('\n');
  const prev = previousPrediction?.next_move
    ? `Previous prediction: [${previousPrediction.next_stage}] ${previousPrediction.next_move}`
    : 'Previous prediction: none';
  return `Call transcript so far:\n${transcript}\n\n${prev}`;
}

/** Keep "thinking" minimal so answers arrive in ~1-3 s during a live call. */
function withFastThinking(body, model) {
  const cfg = { ...body.generationConfig };
  if (cfg.thinkingConfig !== undefined) {
    cfg.thinkingConfig = /gemini-3|latest/.test(model) ? { thinkingLevel: 'low' } : { thinkingBudget: 0 };
  }
  return { ...body, generationConfig: cfg };
}

async function callGemini(rawBody, { apiKey, model }) {
  const body = withFastThinking(rawBody, model);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      const err = new Error(`Gemini HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Model names get retired over time. If the configured model 404s, ask the API
 * which Flash models this key can use and pick the newest one (cached per instance).
 */
let discoveredModel = null;
let candidates = null;
async function listFlashModels(apiKey) {
  if (candidates) return candidates;
  const res = await fetch(`${API}?pageSize=200`, { headers: { 'x-goog-api-key': apiKey } });
  if (!res.ok) throw new Error(`ListModels HTTP ${res.status}`);
  const { models = [] } = await res.json();
  const usable = models
    .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .filter((n) => /flash/.test(n) && !/(image|tts|audio|live|thinking|exp|preview|embedding)/.test(n));
  // Newest first; "lite" models last (lower quality, but separate free quota).
  usable.sort((a, b) => (/lite/.test(a) - /lite/.test(b)) || b.localeCompare(a, undefined, { numeric: true }));
  if (!usable.length) throw new Error('No Flash model available for this key');
  const latest = usable.filter((n) => n.endsWith('latest') && !/lite/.test(n));
  candidates = [...new Set([...latest, ...usable])].slice(0, 6);
  return candidates;
}

/** Tries other Flash models when the configured one is missing (404), out of quota (429) or overloaded (5xx). Free quota is per model. */
async function callWithFallbackModels(body, apiKey, firstError) {
  const list = await listFlashModels(apiKey);
  let lastErr = firstError;
  for (const m of list) {
    try {
      const data = await callGemini(body, { apiKey, model: m }).catch(async (e) => {
        if (e.status !== 400) throw e;
        delete body.generationConfig.thinkingConfig;
        return callGemini(body, { apiKey, model: m });
      });
      discoveredModel = m;
      return { data, model: m };
    } catch (e) {
      lastErr = e;
      if (e.status && ![404, 429].includes(e.status) && e.status < 500) throw e; // timeouts (no status) also try the next model
    }
  }
  throw lastErr;
}

/** Returns the parsed analysis, or throws so the caller can fall back to rules. */
export async function analyzeWithGemini(turns, previousPrediction, {
  apiKey = process.env.GEMINI_API_KEY,
  model = process.env.GEMINI_MODEL || 'gemini-flash-latest',
} = {}) {
  if (!apiKey) throw new Error('GEMINI_API_KEY not set');
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [{ text: buildUserPrompt(turns, previousPrediction) }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA,
      thinkingConfig: { thinkingBudget: 0 },
    },
  };

  let data;
  let useModel = discoveredModel ?? model;
  try {
    data = await callGemini(body, { apiKey, model: useModel });
  } catch (err) {
    if (err.status === 404 || err.status === 429 || err.status >= 500 || err.name === 'AbortError') {
      // Model retired, out of free quota, or overloaded: switch to another Flash model this key can use.
      ({ data, model: useModel } = await callWithFallbackModels(body, apiKey, err));
    } else if (err.status === 400) {
      // Some models reject thinkingBudget: 0. Retry once without it.
      delete body.generationConfig.thinkingConfig;
      data = await callGemini(body, { apiKey, model: useModel });
    } else {
      throw err;
    }
  }

  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  const parsed = JSON.parse(text);
  parsed.risk = Math.max(0, Math.min(100, Math.round(Number(parsed.risk) || 0)));
  parsed.source = 'gemini';
  parsed.model = useModel;
  return parsed;
}
