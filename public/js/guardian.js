/** Family contact, stored only on this phone (never sent to a server). */
const KEY = 'sb-guardian';

export function loadGuardian() {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}

export function saveGuardian(name, phone) {
  const clean = { name: String(name).trim().slice(0, 40), phone: String(phone).replace(/\D/g, '').slice(0, 15) };
  if (clean.phone.length < 10) return { ok: false, message: 'Enter the number with country code, e.g. 919876543210.' };
  try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch { return { ok: false, message: 'Could not save on this browser.' }; }
  return { ok: true, message: `Saved. Alerts will go to ${clean.name || clean.phone} on WhatsApp.` };
}
