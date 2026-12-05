/**
 * The universal scam script. Nearly every impersonation scam (digital arrest,
 * KYC, courier, "your son is in trouble") walks the victim through these
 * stages in this order. Knowing the order lets us predict the next move.
 */
export const STAGES = [
  { id: 'contact', label: 'Contact', hint: 'Unexpected call or message' },
  { id: 'authority', label: 'Authority', hint: 'Claims to be police, bank, courier or family' },
  { id: 'fear', label: 'Fear', hint: 'Accusation, threat, emergency or deadline' },
  { id: 'isolation', label: 'Secrecy', hint: 'Stay on the line, tell no one' },
  { id: 'extraction', label: 'Payment', hint: 'Asks for money, OTP, Aadhaar or an app install' },
];

export const STAGE_IDS = STAGES.map((s) => s.id);

export const TACTICS = [
  'impersonation',
  'urgency',
  'fear',
  'secrecy',
  'isolation',
  'payment_request',
  'credential_request',
  'remote_access',
  'too_good_to_be_true',
  'emotional_manipulation',
];

export const SCAM_TYPES = [
  'digital_arrest',
  'bank_kyc',
  'courier_parcel',
  'family_emergency',
  'job_investment',
  'other',
  'none',
];

export const VERDICTS = ['safe', 'watch', 'danger'];

/** What the scammer typically does next, by the stage they are in now. */
export const NEXT_MOVE_BY_STAGE = {
  none: { next_stage: 'authority', next_move: 'They may claim to be from the police, a bank, a courier or a relative.' },
  contact: { next_stage: 'authority', next_move: 'They will claim to be an official: police, CBI, bank, courier or a relative.' },
  authority: { next_stage: 'fear', next_move: 'They will accuse you of something or say there is an emergency, with a deadline.' },
  fear: { next_stage: 'isolation', next_move: 'They will tell you to stay on the call and not tell your family or anyone.' },
  isolation: { next_stage: 'extraction', next_move: 'They will ask for money, an OTP, your Aadhaar or bank details, or to install an app.' },
  extraction: { next_stage: 'extraction', next_move: 'They will push harder: a "verification" transfer, a fine, or another OTP.' },
};

export const stageIndex = (id) => STAGE_IDS.indexOf(id);
