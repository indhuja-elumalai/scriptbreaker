/**
 * Shared behaviour for every page: nav, scroll reveals, cursor spotlight on cards,
 * count-up numbers, tabs, family set-up form, install prompt and offline shell.
 */
import { loadGuardian, saveGuardian } from './guardian.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Nav: border on scroll, current page highlight */
const nav = $('.nav');
if (nav) window.addEventListener('scroll', () => nav.classList.toggle('scrolled', window.scrollY > 8), { passive: true });
const here = window.location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
$$('.nav-links a').forEach((a) => {
  const target = a.getAttribute('href').replace(/\.html$/, '') || '/';
  if (target === here) a.setAttribute('aria-current', 'page');
});

/* Scroll reveal */
const io = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    e.target.querySelectorAll('[data-count]').forEach(countUp);
    io.unobserve(e.target);
  }), { threshold: 0.15 })
  : null;
export function observeReveals(root = document) {
  $$('.reveal', root).forEach((n) => (io ? io.observe(n) : n.classList.add('in')));
}
observeReveals();

/* Cursor spotlight on cards */
document.addEventListener('pointermove', (e) => {
  const card = e.target.closest?.('.spot');
  if (!card) return;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${e.clientX - r.left}px`);
  card.style.setProperty('--my', `${e.clientY - r.top}px`);
}, { passive: true });

/* Count-up numbers: <span data-count="95.1" data-suffix="%"> */
export function countUp(node) {
  const end = Number(node.dataset.count);
  if (Number.isNaN(end)) return;
  const decimals = (node.dataset.count.split('.')[1] ?? '').length;
  const suffix = node.dataset.suffix ?? '';
  if (reduceMotion) { node.textContent = `${end.toFixed(decimals)}${suffix}`; return; }
  const start = performance.now();
  const dur = 1100;
  const tick = (t) => {
    const p = Math.min(1, (t - start) / dur);
    const eased = 1 - (1 - p) ** 3;
    node.textContent = `${(end * eased).toFixed(decimals)}${suffix}`;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* Tabs: [data-tabs] > [role=tablist] button[aria-controls] */
$$('[data-tabs]').forEach((wrap) => {
  const tabs = $$('[role="tab"]', wrap);
  const select = (tab) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      const next = tabs[(i + d + tabs.length) % tabs.length];
      next.focus();
      select(next);
    });
  });
  // Default to the visitor's platform
  const ua = navigator.userAgent;
  const guess = /iPhone|iPad/.test(ua) ? 'ios' : /Android/.test(ua) ? 'android' : 'desktop';
  select(tabs.find((t) => t.dataset.platform === guess) ?? tabs[0]);
});

/* Family set-up form */
const gForm = $('#guardian-form');
if (gForm) {
  const saved = loadGuardian();
  if (saved) {
    $('#g-name').value = saved.name ?? '';
    $('#g-phone').value = saved.phone ?? '';
    $('#guardian-status').textContent = `Alerts go to ${saved.name || saved.phone}.`;
  }
  gForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const { ok, message } = saveGuardian($('#g-name').value, $('#g-phone').value);
    const status = $('#guardian-status');
    status.textContent = message;
    status.dataset.ok = String(ok);
  });
}

/* Install prompt */
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $$('.btn-install').forEach((b) => { b.hidden = false; });
});
$$('.btn-install').forEach((b) => b.addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $$('.btn-install').forEach((x) => { x.hidden = true; });
}));

/* Live numbers from the benchmark files */
const pct = (x) => (x * 100).toFixed(1).replace(/\.0$/, '');
async function fillStats() {
  const slots = $$('[data-stat]');
  if (!slots.length) return;
  try {
    const real = await (await fetch('/data/real-metrics.json')).json();
    const o = real.offline_engine;
    const values = {
      accuracy: pct(o.accuracy), recall: pct(o.recall), precision: pct(o.precision),
      false_alarms: pct(o.false_alarm_rate), n: String(o.n),
    };
    slots.forEach((s) => { if (values[s.dataset.stat] != null) s.dataset.count = values[s.dataset.stat]; });
  } catch { /* keep the numbers in the HTML */ }
  try {
    const india = await (await fetch('/data/metrics.json')).json();
    const r = india.gemini ?? india.rules;
    const v = { india_detect: pct(r.detection_rate), india_lead: r.avg_lead_turns.toFixed(1), india_pred: pct(r.prediction_accuracy), india_fa: pct(r.false_alarm_rate), india_n: String(india.total) };
    slots.forEach((s) => { if (v[s.dataset.stat] != null) s.dataset.count = v[s.dataset.stat]; });
  } catch { /* keep defaults */ }
  $$('.in [data-count]').forEach(countUp);
}
fillStats();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
