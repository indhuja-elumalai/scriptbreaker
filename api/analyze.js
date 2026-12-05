/** Vercel serverless function: POST /api/analyze */
import { analyze, ValidationError } from '../lib/analyze.js';

// Best-effort per-instance rate limit to protect the free Gemini quota.
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 30;
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST' });
  }
  const ip = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || 'local';
  if (rateLimited(ip)) return res.status(429).json({ error: 'Too many requests. Wait a minute.' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const result = await analyze(body);
    return res.status(200).json(result);
  } catch (err) {
    if (err instanceof ValidationError || err instanceof SyntaxError) {
      return res.status(400).json({ error: err.message });
    }
    console.error('analyze failed', err);
    return res.status(500).json({ error: 'Something went wrong' });
  }
}
