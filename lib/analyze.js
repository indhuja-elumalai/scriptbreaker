/**
 * Validates input, masks personal numbers, then asks Gemini. Falls back to the
 * rule engine on any failure so a frightened user always gets an answer.
 */
import { maskPII } from '../public/js/pii.js';
import { STAGE_IDS } from './stages.js';
import { analyzeWithRules } from './rules.js';
import { analyzeWithGemini } from './gemini.js';

export const LIMITS = { maxTurns: 40, maxTurnChars: 600 };

export class ValidationError extends Error {}

/** Normalises and validates the request body. Throws ValidationError. */
export function parseRequest(body) {
  if (!body || typeof body !== 'object') throw new ValidationError('Body must be a JSON object');
  const { turns, previous_prediction: prev } = body;
  if (!Array.isArray(turns) || turns.length === 0) throw new ValidationError('turns must be a non-empty array');
  if (turns.length > LIMITS.maxTurns) throw new ValidationError(`At most ${LIMITS.maxTurns} turns`);

  const clean = turns.map((t, i) => {
    if (!t || typeof t.text !== 'string') throw new ValidationError(`turns[${i}].text must be a string`);
    const text = maskPII(t.text.trim().slice(0, LIMITS.maxTurnChars));
    return { speaker: t.speaker === 'user' ? 'user' : 'caller', text };
  }).filter((t) => t.text.length > 0);
  if (clean.length === 0) throw new ValidationError('All turns were empty');

  const previous = prev && STAGE_IDS.includes(prev.next_stage)
    ? { next_stage: prev.next_stage, next_move: String(prev.next_move ?? '').slice(0, 200) }
    : null;

  return { turns: clean, previous };
}

export async function analyze(body, options = {}) {
  const { turns, previous } = parseRequest(body);
  try {
    return await analyzeWithGemini(turns, previous, options);
  } catch (err) {
    const fallback = analyzeWithRules(turns, previous);
    fallback.fallback_reason = err.status === 429 ? 'rate_limited' : 'ai_unavailable';
    return fallback;
  }
}
