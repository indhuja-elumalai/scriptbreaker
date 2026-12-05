/**
 * ScriptBreaker front end. Three ways in: live listening (speech recognition),
 * typing, or a demo replay. Every new caller line is analysed against the
 * scam script and the UI shows the stage, the verdict and the predicted next move.
 */
import { STAGES } from './stages.js';
import { maskPII } from './pii.js';

const $ = (id) => document.getElementById(id);
const el = {
  start: $('start'), session: $('session'), modeLabel: $('mode-label'),
  verdict: $('verdict'), verdictLabel: $('verdict-label'), verdictWhy: $('verdict-why'),
  hit: $('hit'), tracker: $('tracker'), predictText: $('predict-text'),
  actions: $('actions'), family: $('btn-family'), transcript: $('transcript'),
  interim: $('interim'), typeForm: $('type-form'), typeInput: $('type-input'),
  typeSpeaker: $('type-speaker'), tts: $('tts-toggle'), demoPicker: $('demo-picker'),
};

const VERDICT_TEXT = {
  safe: 'No warning signs yet',
  watch: 'Be careful: warning signs',
  danger: 'This is a scam script. Hang up.',
};
const SCAM_TYPE_LABEL = {
  digital_arrest: 'fake police / digital arrest', bank_kyc: 'bank or KYC scam',
  courier_parcel: 'courier or parcel scam', family_emergency: 'fake relative emergency',
  job_investment: 'job or investment scam', other: 'scam call', none: 'unknown caller',
};

const state = {
  turns: [], result: null, previous: null, mode: null,
  busy: false, pending: false, demoTimer: null, recognition: null, listening: false,
};

/* ---------------- Rendering ---------------- */

function renderTracker(result) {
  const seen = new Set(result?.stages_seen ?? []);
  el.tracker.innerHTML = '';
  STAGES.forEach((s, i) => {
    const li = document.createElement('li');
    const isCurrent = result && result.stage === s.id;
    const isPredicted = result && !seen.has(s.id) && result.next_stage === s.id && result.verdict !== 'safe';
    if (isCurrent) li.className = 'current';
    else if (seen.has(s.id)) li.className = 'seen';
    else if (isPredicted) li.className = 'predicted';
    const status = isCurrent ? 'current step' : seen.has(s.id) ? 'happened' : isPredicted ? 'predicted next' : 'not yet';
    li.setAttribute('aria-label', `Step ${i + 1}, ${s.label}: ${status}. ${s.hint}`);
    li.innerHTML = `<span class="t-n" aria-hidden="true">${i + 1}</span><span class="t-label" aria-hidden="true">${s.label}</span>`;
    li.title = s.hint;
    el.tracker.appendChild(li);
  });
}

function renderResult(result) {
  const prevVerdict = state.result?.verdict;
  state.result = result;
  el.verdict.className = `verdict verdict-${result.verdict}`;
  el.verdictLabel.textContent = VERDICT_TEXT[result.verdict] ?? VERDICT_TEXT.watch;
  el.verdictWhy.textContent = `${result.why} ${result.advice}`.trim();
  el.predictText.textContent = result.next_move;
  renderTracker(result);

  el.actions.hidden = result.verdict === 'safe';
  const msg = `I am getting a suspicious call (${SCAM_TYPE_LABEL[result.scam_type] ?? 'scam call'}). ScriptBreaker says: ${result.why} Please call me now.`;
  el.family.href = `https://wa.me/?text=${encodeURIComponent(msg)}`;

  if (result.prediction_hit && result.verdict !== 'safe') {
    el.hit.hidden = false;
    speak('They just said what was predicted. This is a scam script. Hang up now.');
  } else if (result.verdict !== prevVerdict && result.verdict !== 'safe') {
    speak(`${VERDICT_TEXT[result.verdict]}. ${result.next_move}`);
  }
}

function addTurnToList(turn) {
  const li = document.createElement('li');
  li.className = turn.speaker;
  const who = document.createElement('span');
  who.className = 'who';
  who.textContent = turn.speaker === 'user' ? 'You' : 'Caller';
  li.append(who, document.createTextNode(turn.text));
  el.transcript.appendChild(li);
  el.transcript.scrollTop = el.transcript.scrollHeight;
}

function speak(text) {
  if (!el.tts.checked || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-IN';
  u.rate = 0.95;
  window.speechSynthesis.speak(u);
}

/* ---------------- Analysis ---------------- */

async function requestAnalysis() {
  if (state.busy) { state.pending = true; return; }
  state.busy = true;
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ turns: state.turns, previous_prediction: state.previous }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const result = await res.json();
    applyResult(result);
  } catch (err) {
    console.warn('Analysis failed', err);
    el.verdictWhy.textContent = 'Connection problem. Remember: never share an OTP, PIN or money on a call.';
  } finally {
    state.busy = false;
    if (state.pending) { state.pending = false; requestAnalysis(); }
  }
}

function applyResult(result) {
  renderResult(result);
  state.previous = { next_stage: result.next_stage, next_move: result.next_move };
}

function addTurn(speaker, rawText, { analyse = true } = {}) {
  const text = maskPII(String(rawText).trim()).slice(0, 600);
  if (!text) return;
  const turn = { speaker, text };
  state.turns.push(turn);
  if (state.turns.length > 40) state.turns.shift();
  addTurnToList(turn);
  if (analyse && speaker === 'caller') requestAnalysis();
}

/* ---------------- Session control ---------------- */

function openSession(mode, label) {
  stopAll();
  Object.assign(state, { turns: [], result: null, previous: null, mode });
  el.transcript.innerHTML = '';
  el.interim.textContent = '';
  el.hit.hidden = true;
  el.actions.hidden = true;
  el.verdict.className = 'verdict verdict-safe';
  el.verdictLabel.textContent = mode === 'live' ? 'Listening… no warning signs yet' : 'No warning signs yet';
  el.verdictWhy.textContent = 'Never share an OTP, PIN or money on a call.';
  el.predictText.textContent = 'If this is a scam, they will claim to be police, a bank, a courier or a relative.';
  el.modeLabel.textContent = label;
  renderTracker(null);
  el.start.hidden = true;
  el.session.hidden = false;
  el.session.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function stopAll() {
  clearTimeout(state.demoTimer);
  state.demoTimer = null;
  state.listening = false;
  try { state.recognition?.stop(); } catch { /* already stopped */ }
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function closeSession() {
  stopAll();
  el.session.hidden = true;
  el.start.hidden = false;
  el.demoPicker.hidden = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------- Live listening ---------------- */

function startListening() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    openSession('type', 'Type what the caller says');
    el.verdictWhy.textContent = 'Voice listening needs Google Chrome. You can type what the caller says below.';
    el.typeInput.focus();
    return;
  }
  openSession('live', 'Listening to your call');
  const rec = new SR();
  rec.lang = 'en-IN';
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) addTurn('caller', r[0].transcript);
      else interim += r[0].transcript;
    }
    el.interim.textContent = interim ? maskPII(interim) : '';
  };
  rec.onerror = (e) => {
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
      state.listening = false;
      el.verdictWhy.textContent = 'Microphone permission was blocked. Allow the microphone, or type what the caller says below.';
    }
  };
  // Chrome stops after silence; keep listening until the user taps Stop.
  rec.onend = () => { if (state.listening) { try { rec.start(); } catch { /* restarting */ } } };
  state.recognition = rec;
  state.listening = true;
  rec.start();
}

/* ---------------- Demo replay ---------------- */

let replays = [];

async function loadReplays() {
  try {
    const res = await fetch('/data/replays.json');
    replays = (await res.json()).filter((r) => r.featured);
  } catch { replays = []; }
  const list = el.demoPicker.querySelector('.demo-list');
  list.innerHTML = '';
  replays.forEach((r) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-ghost';
    b.innerHTML = `<span></span><span class="demo-tag ${r.label === 'legit' ? 'legit' : ''}">${r.label === 'legit' ? 'real call' : 'scam'}</span>`;
    b.firstChild.textContent = r.title;
    b.addEventListener('click', () => playReplay(r));
    list.appendChild(b);
  });
}

function playReplay(replay) {
  openSession('demo', `Demo: ${replay.title}`);
  let i = 0;
  const step = async () => {
    if (state.mode !== 'demo' || i >= replay.turns.length) return;
    const turn = replay.turns[i];
    const cached = replay.analysis?.[i];
    addTurn(turn.speaker, turn.text, { analyse: !cached });
    if (cached && turn.speaker === 'caller') applyResult(cached);
    i += 1;
    state.demoTimer = setTimeout(step, turn.speaker === 'caller' ? 3600 : 1800);
  };
  step();
}

/* ---------------- Benchmark ---------------- */

const pct = (x) => `${Math.round(x * 100)}%`;

async function loadMetrics() {
  try {
    const res = await fetch('/data/metrics.json');
    if (!res.ok) return;
    const m = await res.json();
    const g = m.gemini ?? m.rules;
    $('proof-lead').textContent = `We replayed ${m.total} phone conversations (${m.scam_count} scams, ${m.legit_count} genuine calls) turn by turn through ScriptBreaker.`;
    const cards = [
      [pct(g.detection_rate), 'of scam calls caught'],
      [`${g.avg_lead_turns.toFixed(1)}`, 'turns of warning before the money or OTP demand'],
      [pct(g.false_alarm_rate), 'false alarms on genuine calls'],
      [pct(g.prediction_accuracy), 'of next-move predictions came true'],
    ];
    $('metrics').innerHTML = cards.map(([v, l]) => `<div class="metric"><span class="metric-value">${v}</span><span class="metric-label">${l}</span></div>`).join('');
    const rows = [['Scams caught', 'detection_rate', pct], ['Warning lead (turns)', 'avg_lead_turns', (x) => x.toFixed(1)], ['False alarms', 'false_alarm_rate', pct], ['Predictions correct', 'prediction_accuracy', pct]];
    const cols = [['Gemini (ScriptBreaker)', m.gemini], ['Keyword rules (baseline)', m.rules]].filter(([, v]) => v);
    $('compare').insertAdjacentHTML('beforeend',
      `<thead><tr><th scope="col">Measure</th>${cols.map(([n]) => `<th scope="col">${n}</th>`).join('')}</tr></thead>
       <tbody>${rows.map(([label, key, fmt]) => `<tr><th scope="row">${label}</th>${cols.map(([, v]) => `<td>${fmt(v[key])}</td>`).join('')}</tr>`).join('')}</tbody>`);
    $('proof').hidden = false;
  } catch { /* benchmark not generated yet */ }
}

/* ---------------- Wire up ---------------- */

$('btn-listen').addEventListener('click', startListening);
$('btn-type').addEventListener('click', () => { openSession('type', 'Type what the caller says'); el.typeInput.focus(); });
$('btn-demo').addEventListener('click', () => {
  el.demoPicker.hidden = !el.demoPicker.hidden;
  if (!el.demoPicker.hidden) el.demoPicker.querySelector('button')?.focus();
});
$('btn-stop').addEventListener('click', closeSession);
el.typeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  addTurn(el.typeSpeaker.value, el.typeInput.value);
  el.typeInput.value = '';
  el.typeInput.focus();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.session.hidden) closeSession(); });

renderTracker(null);
loadReplays();
loadMetrics();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

