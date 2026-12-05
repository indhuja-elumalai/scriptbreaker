/**
 * Offline rule-based analyser. Used as the baseline in our benchmark and as
 * the fallback whenever Gemini is unavailable, so the app never goes silent
 * in the middle of a call.
 */
import { NEXT_MOVE_BY_STAGE, STAGE_IDS, stageIndex } from './stages.js';

const STAGE_PATTERNS = {
  authority: [
    /\b(police|cbi|ed|enforcement directorate|customs|narcotics|ncb|cyber ?cell|crime branch|officer|inspector|rbi|trai|income tax|court|judge)\b/i,
    /\b(calling from|this is) .{0,30}\b(bank|sbi|hdfc|icici|axis|fedex|dhl|blue ?dart|courier|telecom|department)\b/i,
    /\b(your (son|daughter|grandson|nephew)|it'?s me,? (mom|mum|dad|papa|amma))\b/i,
  ],
  fear: [
    /\b(arrest(ed)?|warrant|fir|case (is )?(registered|filed)|money laundering|drugs?|illegal|seized|suspended|blocked|frozen|deactivated|penalty|jail|accident|hospital|in trouble)\b/i,
    /\b(pay|a|the|heavy) fine\b|\bfine of\b/i,
    /\b(within|in) (the next )?\d+ (minutes|hours)\b/i,
    /\b(immediately|urgent(ly)?|right now|last chance|today itself)\b/i,
  ],
  isolation: [
    /\b(don'?t|do not|never) (tell|inform|share|disconnect|cut|hang up)\b/i,
    /\b(stay on (the )?(line|call|video)|keep (the )?(camera|video) on|confidential|secret|national security|alone in (a|the) room)\b/i,
  ],
  extraction: [
    /\b(otp|one[- ]time password|pin|cvv)\b|\b(share|tell|give|send|read|confirm|provide|enter|verify)\b.{0,30}\b(aadhaar|pan|account (number|details)|card (number|details)|bank details)\b/i,
    /\b(transfer|pay|send|deposit|refundable|verification amount|security deposit|processing fee|rtgs|neft|upi|gift card|crypto)\b/i,
    /\b(install|download) .{0,20}\b(anydesk|teamviewer|quick ?support|app|apk)\b/i,
  ],
};

const TACTIC_PATTERNS = {
  impersonation: STAGE_PATTERNS.authority,
  fear: [STAGE_PATTERNS.fear[0]],
  urgency: STAGE_PATTERNS.fear.slice(1),
  secrecy: [STAGE_PATTERNS.isolation[0], /\b(confidential|secret)\b/i],
  isolation: [STAGE_PATTERNS.isolation[1]],
  credential_request: [STAGE_PATTERNS.extraction[0]],
  payment_request: [STAGE_PATTERNS.extraction[1]],
  remote_access: [STAGE_PATTERNS.extraction[2]],
  too_good_to_be_true: [/\b(lottery|prize|won|guaranteed returns?|double your money|work from home .{0,20}per day|part[- ]time job)\b/i],
  emotional_manipulation: [/\b(please (help|hurry)|i'?m scared|don'?t tell (mom|dad|papa))\b/i],
};

const SCAM_TYPE_PATTERNS = [
  ['digital_arrest', /\b(cbi|police|arrest|warrant|money laundering|narcotics|customs|court)\b/i],
  ['courier_parcel', /\b(parcel|courier|fedex|dhl|package|shipment)\b/i],
  ['bank_kyc', /\b(kyc|bank|account (blocked|suspended)|card (blocked|deactivated)|rbi)\b/i],
  ['family_emergency', /\b(accident|hospital|your (son|daughter)|it'?s me)\b/i],
  ['job_investment', /\b(job|task|investment|returns|trading|crypto|part[- ]time)\b/i],
];

const matches = (patterns, text) => patterns.some((re) => re.test(text));

/** Script stages (excluding contact) whose patterns appear in a single line. */
export const stagesInText = (text) =>
  STAGE_IDS.filter((id) => id !== 'contact' && matches(STAGE_PATTERNS[id], text));

/**
 * @param {{speaker:string,text:string}[]} turns
 * @param {{next_stage?:string}|null} previousPrediction
 */
export function analyzeWithRules(turns, previousPrediction = null) {
  const callerText = turns.filter((t) => t.speaker !== 'user').map((t) => t.text);
  const all = callerText.join(' \n ');
  const latest = callerText.at(-1) ?? '';

  const stagesSeen = STAGE_IDS.filter((id) => id !== 'contact' && matches(STAGE_PATTERNS[id], all));
  if (callerText.length > 0) stagesSeen.unshift('contact');

  const latestStages = STAGE_IDS.filter((id) => id !== 'contact' && matches(STAGE_PATTERNS[id], latest));
  const furthest = stagesSeen.reduce((a, b) => (stageIndex(b) > stageIndex(a) ? b : a), 'contact');
  const stage = callerText.length ? furthest : 'none';

  const tactics = Object.keys(TACTIC_PATTERNS).filter((t) => matches(TACTIC_PATTERNS[t], all));
  const scamType = SCAM_TYPE_PATTERNS.find(([, re]) => re.test(all))?.[0] ?? 'other';

  // Risk grows with how far down the script the caller has gone.
  const depth = stagesSeen.filter((s) => s !== 'contact').length;
  const risk = Math.min(100, depth * 28 + tactics.length * 4);
  const verdict = risk >= 55 ? 'danger' : risk >= 25 ? 'watch' : 'safe';

  const { next_stage, next_move } = NEXT_MOVE_BY_STAGE[stage];
  const predictionHit = Boolean(previousPrediction?.next_stage && latestStages.includes(previousPrediction.next_stage));

  return {
    verdict,
    risk,
    stage,
    stages_seen: stagesSeen,
    tactics,
    scam_type: depth === 0 ? 'none' : scamType,
    next_stage,
    next_move,
    prediction_hit: predictionHit,
    why: depth === 0
      ? 'No scam pattern yet. Stay alert.'
      : `The caller has used ${depth} of the 4 steps of the scam script.`,
    advice: verdict === 'danger'
      ? 'Hang up now. Real officials never do this on a call. Call 1930 if you shared anything.'
      : verdict === 'watch'
        ? 'Do not share any number or code. Ask for their name and call the official number yourself.'
        : 'Keep listening. Never share an OTP or PIN on a call.',
    source: 'rules',
  };
}
