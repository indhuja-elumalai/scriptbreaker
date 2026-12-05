/**
 * ScriptBreaker front end. Three ways in: live listening (speech recognition),
 * typing, or a demo replay. Every new caller line is analysed against the
 * scam script and the UI shows the stage, the verdict and the predicted next move.
 */
import { STAGES } from './stages.js';
import { maskPII } from './pii.js';
import { loadGuardian } from './guardian.js';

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
const MESSAGE_VERDICT_TEXT = {
  safe: 'No scam signs in this message',
  watch: 'Be careful: warning signs',
  danger: 'This message is a scam. Do not reply, click or call back.',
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
  if (result.verdict !== prevVerdict) {
    el.verdict.classList.remove('bump');
    void el.verdict.offsetWidth; // restart animation
    el.verdict.classList.add('bump');
  }
  if (el.predictText.textContent !== result.next_move) {
    el.predictText.classList.remove('swap');
    void el.predictText.offsetWidth;
    el.predictText.classList.add('swap');
  }
  const labels = state.mode === 'message' ? MESSAGE_VERDICT_TEXT : VERDICT_TEXT;
  el.verdictLabel.textContent = labels[result.verdict] ?? labels.watch;
  el.verdictWhy.textContent = `${result.why} ${result.advice}`.trim();
  el.predictText.textContent = result.next_move;
  renderTracker(result);

  el.actions.hidden = result.verdict === 'safe';
  const what = state.mode === 'message' ? 'a suspicious message' : 'a suspicious call';
  const msg = `I am getting ${what} (${SCAM_TYPE_LABEL[result.scam_type] ?? 'possible scam'}). ScriptBreaker says: ${result.why} Please call me now.`;
  const g = loadGuardian();
  el.family.href = `https://wa.me/${g?.phone ?? ''}?text=${encodeURIComponent(msg)}`;
  el.family.textContent = g?.name ? `Alert ${g.name} now` : 'Tell my family';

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
  document.getElementById('quick').hidden = mode !== 'quick';
  document.querySelector('.transcript-wrap').hidden = mode === 'quick';
  document.querySelectorAll('.quick-btn').forEach((b) => b.setAttribute('aria-pressed', 'false'));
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

/* ---------------- Message check (paste or share) ---------------- */

function checkMessage(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return;
  openSession('message', 'Checking a message');
  el.verdictLabel.textContent = 'Checking…';
  const parts = text.split(/(?<=[.!?\n])\s+/).map((p) => p.trim()).filter(Boolean).slice(0, 40);
  parts.forEach((p) => addTurn('caller', p, { analyse: false }));
  requestAnalysis();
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

/* ---------------- Wire up ---------------- */

$('btn-listen').addEventListener('click', startListening);
$('btn-quick').addEventListener('click', () => {
  openSession('quick', 'Quick check');
  el.verdictLabel.textContent = 'Tap what the caller said';
  el.verdictWhy.textContent = 'No typing needed. Keep the call going on speaker if you like.';
});
document.querySelectorAll('.quick-btn').forEach((b) => b.addEventListener('click', () => {
  if (b.getAttribute('aria-pressed') === 'true') return;
  b.setAttribute('aria-pressed', 'true');
  addTurn('caller', b.dataset.line);
}));
$('btn-type').addEventListener('click', () => { openSession('type', 'Type what the caller says'); el.typeInput.focus(); });
$('btn-demo').addEventListener('click', () => {
  el.demoPicker.hidden = !el.demoPicker.hidden;
  if (!el.demoPicker.hidden) el.demoPicker.querySelector('button')?.focus();
});
$('btn-stop').addEventListener('click', closeSession);
$('btn-message').addEventListener('click', () => {
  const form = $('message-form');
  form.hidden = !form.hidden;
  if (!form.hidden) $('message-input').focus();
});
$('message-form').addEventListener('submit', (e) => {
  e.preventDefault();
  checkMessage($('message-input').value);
});
el.typeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  addTurn(el.typeSpeaker.value, el.typeInput.value);
  el.typeInput.value = '';
  el.typeInput.focus();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.session.hidden) closeSession(); });

renderTracker(null);
loadReplays();

// Entry points: home-screen icon (?mode=listen), shortcut (?mode=message), or Android share sheet (?text=…).
const params = new URLSearchParams(window.location.search);
const shared = [params.get('title'), params.get('text'), params.get('url')].filter(Boolean).join('\n');
if (shared) {
  checkMessage(shared);
} else if (params.get('mode') === 'message') {
  $('message-form').hidden = false;
  $('message-input').focus();
} else if (params.get('mode') === 'listen') {
  startListening();
} else if (params.get('mode') === 'quick') {
  $('btn-quick').click();
} else if (params.get('demo')) {
  el.demoPicker.hidden = false;
  el.demoPicker.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
if (window.location.search) window.history.replaceState(null, '', '/');


