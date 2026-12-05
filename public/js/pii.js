/**
 * Masks sensitive numbers before any text leaves the browser (and again on
 * the server). A scam victim may read out their OTP, Aadhaar or card number
 * while the call is being transcribed; none of that should reach an AI model.
 */
const RULES = [
  // Card numbers: 13-19 digits, optional spaces or dashes
  { re: /\b(?:\d[ -]?){12,18}\d\b/g, label: '[CARD]' },
  // Aadhaar: 12 digits, often written 4-4-4
  { re: /\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g, label: '[AADHAAR]' },
  // UPI IDs: name@bank
  { re: /\b[\w.-]{2,}@[a-z]{2,}\b/gi, label: '[UPI_ID]' },
  // PAN: ABCDE1234F
  { re: /\b[A-Z]{5}\d{4}[A-Z]\b/g, label: '[PAN]' },
  // OTP-like codes: 4-8 digits standing alone
  { re: /\b\d{4,8}\b/g, label: '[CODE]' },
];

export function maskPII(text) {
  if (typeof text !== 'string') return '';
  return RULES.reduce((out, { re, label }) => out.replace(re, label), text);
}
