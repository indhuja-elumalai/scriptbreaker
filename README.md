# ScriptBreaker

![tests](https://github.com/indhuja-elumalai/scriptbreaker/actions/workflows/test.yml/badge.svg)

**Know the scammer's next line before they say it.**

ScriptBreaker listens to a suspicious call (or reads a suspicious SMS/WhatsApp message), tracks where the caller is in the scam script, and **predicts what they will say next**. When the prediction comes true, the person sees it for what it is: a script, not a real police officer or bank. They hang up before any money or data is lost.

Built for **PromptWars × Quad Bengaluru: Fraud Shield: Fighting AI-Powered Scams**. Stage: **The hook**. We break the trust-and-panic phase (official names, AI-cloned voices, threats, deadlines, "stay on the line and keep it secret") while it is happening, and the message check also catches the first contact.

🔗 **Live:** https://scriptbreaker-gilt.vercel.app · Free · No sign-up · Works on any phone browser


## At a glance
| | |
|---|---|
| **Problem** | Digital-arrest and impersonation scams hook victims with authority, fear and secrecy (₹1,918 crore lost in 2024). |
| **Stage** | The hook: we break the trust-and-panic phase while it happens. |
| **Idea** | Scams follow a fixed script, so ScriptBreaker **predicts the scammer's next line**. When it comes true, the victim sees the script and hangs up. |
| **For** | Elderly people and first-time smartphone users, set up once by family. Big tap buttons, no typing, in English, हिन्दी, ಕನ್ನಡ and தமிழ். |
| **AI** | Google Gemini with strict structured output (`responseSchema`), automatic model failover, and a hybrid offline engine so it never goes silent. |
| **Evidence** | 95.1% accuracy on 1,000 public labelled conversations; India test set with genuine calls; 17 automated tests in CI. |
| **Privacy** | OTP, Aadhaar, card, UPI and PAN numbers are masked on the phone before anything is sent. No accounts, no database. |
| **Try it** | https://scriptbreaker-gilt.vercel.app → **Someone is calling me**, or **Watch a 20-second demo**. |


## Chosen vertical
**Fraud Shield: Fighting AI-Powered Scams, stage: The hook.** Persona: an elderly parent or first-time smartphone user being pressured on a call by a fake officer, bank or "relative", with an adult child who sets the app up for them.

## Decision logic (how the assistant adapts to context)
| Context | What ScriptBreaker decides |
|---|---|
| Which script stages the caller has reached | Verdict (safe / careful / scam), risk score and the **predicted next stage** (Contact → Authority → Fear → Secrecy → Payment) |
| Previous prediction vs. latest line | Fires **"✓ Predicted"** when the caller does what was forecast |
| Offline engine finds nothing suspicious | Answers instantly **without calling the AI** (saves quota); Gemini is consulted on warning signs or every third line |
| Gemini slow, out of quota, retired model | Switches model, enforces a 4.5 s deadline, then falls back to the offline engine; never leaves the user waiting |
| Family contact saved on this phone | On a confirmed scam, **auto-starts a 5 s countdown** to a WhatsApp alert (cancellable); otherwise shows a manual SOS button |
| Selected language (EN / HI / KN / TA) | Buttons, verdicts, predictions, read-aloud and voice input switch language |
| "Could it be real?" (e.g. "your son had an accident") | Offers a direct call to the relative's own number to verify |
| User already clicked a link, shared an OTP or paid | Shows first-hour recovery steps: 1930, block card/UPI, change PIN, report |
| Input mode (tap, voice, typed, shared message) | Same engine; message mode uses message-specific wording ("do not reply or click") |

## Assumptions
- The scammer follows the common impersonation script; scams that skip steps are still flagged by tactics (urgency, secrecy, payment requests).
- A family member can do a one-minute set-up; the parent can tap large buttons even if they can't type.
- Phones don't allow a website to hear an ongoing phone call, so Quick check (tapping what was said) is the primary in-call input; the microphone is for laptops, second phones or after the call.
- The user has a data connection for Gemini; without it, the offline engine still works.
- Test conversations are text transcripts; real calls are noisier.

## How we address the evaluation areas
| Area | What we did |
|---|---|
| **Problem alignment** | Built around the brief's hook (authority, fear, secrecy, AI voices) and its persona (not tech-savvy, scared, rushed). Catches scripts, not voices, so cloned voices don't beat it. |
| **Code quality** | Small single-purpose modules (`lib/analyze`, `lib/gemini`, `lib/rules`, `public/js/*`), JSDoc on every module, one shared source of truth for stages and PII masking (used by browser and server), zero runtime dependencies. |
| **Security** | API key server-side only; PII masked in the browser **and** on the server; input validation and size caps; per-IP rate limit; `no-store` caching; security headers (CSP, nosniff, frame-deny, referrer and permissions policy); no accounts, no database, family contact kept on-device. |
| **Efficiency** | Hybrid offline-first screening cuts AI calls by more than half; response cache; 4.5 s AI deadline and quota cooldown; no build step, no framework, about 60 KB of front-end code; demo replays precomputed. |
| **Testing** | `npm test`: tests for rules, PII masking, validation, AI fallback, dataset parsing, translations and the API handler, run on every push by GitHub Actions; plus two reproducible benchmarks (`npm run eval`, `npm run eval:real`). |
| **Accessibility** | Large tap targets, high contrast, semantic HTML, ARIA live regions, keyboard support, skip link, reduced-motion support, read-aloud, four Indian languages, no typing required. |

---

## The problem
Scam calls in India no longer look like scams. Reported "digital arrest" cases rose to **1,23,672 in 2024, with ₹1,918 crore lost** ([ThePrint, MHA/I4C data](https://theprint.in/india/governance/after-465-spike-in-2024-mha-data-shows-digital-arrest-scams-are-on-a-decline-in-india/2857002)). Bengaluru alone saw **over 1,000 digital arrest cases and ₹572.68 crore lost** between early 2024 and mid-2025 ([NewsBytes](https://www.newsbytesapp.com/news/india/digital-arrest-scams-how-conmen-are-duping-people-in-crores/tldr)).

## The insight
Scam-checker apps fail at the worst moment: **a person under pressure doesn't think it's a scam**, so they never stop to check. What breaks the spell is realising **"this is a script"**. Every impersonation scam follows the same five steps:

| # | Stage | What the caller does |
|---|---|---|
| 1 | Contact | Unexpected call, SMS, WhatsApp or video call |
| 2 | Authority | "I am from CBI / your bank / FedEx / it's me, your son" |
| 3 | Fear | Arrest warrant, blocked account, seized parcel, accident, deadline |
| 4 | Secrecy | "Stay on video. Don't tell your family." |
| 5 | Payment | Transfer money, read out an OTP, share Aadhaar, install AnyDesk |

Steps 2 to 5 are exactly the brief's **hook**: official-sounding names, threats, deadlines, pressure to stay on the line and keep it secret. Because the order is fixed, the next step is predictable. ScriptBreaker tells the person what's coming, and when it happens, shows **"✓ They just said what we predicted."**

**Why scripts, not voices:** AI-cloned voices and deepfake faces keep getting more convincing, so detectors that judge *how a caller sounds* are in an arms race they will lose. The *script* can't change: to get money, the scammer still has to claim authority, create fear, isolate you and ask for payment. ScriptBreaker watches what is said, so a perfect voice clone of your son is caught as easily as a bad one.

## How people use it
1. **Family sets it up once (1 minute):** on a parent's phone, add ScriptBreaker to the home screen and save your WhatsApp number (`/setup`).
2. **During a call, on the same phone:** tap the shield icon. It opens **Quick check**: six big buttons ("Police, CBI or bank", "Don't tell anyone", "Send money"…). They tap what the caller said. No typing, no microphone, and it works while the call carries on.
3. **For a message:** long-press it → **Share → ScriptBreaker** (Android), or paste it.
4. **Live listening** (optional): for video-call scams on a laptop or a second phone, **Listen with microphone** transcribes the caller automatically.
5. The screen shows a **verdict** (green / amber / red), the **5-step tracker** and the **predicted next move**, read aloud as well. Then one tap: **Call 1930**, **Alert my family on WhatsApp** or **Report**.

**When does it get opened?** Answering a call doesn't lose anything; money is lost at the payment step, minutes or even days later (digital arrests run for hours, with repeated calls and "stay on the line" holds). The trigger isn't suspicion, it's **fear**: families teach one rule, *"if a caller scares you or asks for money or secrecy, tap the shield before you pay"*. First-contact SMS and WhatsApp messages can be shared before replying or calling back.

Why Quick check: phones don't let a website hear an ongoing phone call, and many elderly users can't type quickly under pressure. Tapping what they heard works on any phone, mid-call.

Judges: tap **Watch a demo call** on the home page to see the full flow in about 20 seconds, no microphone needed.

## Results (measured, not just demoed)
We replay each conversation **turn by turn, exactly like a live call**, and score every turn. The test set is in `data/conversations.json`: 22 hand-written Indian calls covering digital arrest, KYC, courier, fake relative, job/investment, TRAI, electricity and refund scams, plus **8 genuine calls** (a real bank fraud check, delivery, clinic, real police verification) to measure false alarms.

| Measure | Offline engine (measured) |
|---|---|
| Scam calls caught | 79% |
| Warning lead before the money/OTP demand | 2.0 turns |
| False alarms on genuine calls | 13% (flags the real bank call because it mentions "OTP") |
| Next-move predictions that came true | 73% |

The offline keyword engine is ScriptBreaker's safety net: it answers in under a millisecond when the AI is unreachable. The Gemini engine runs on top of it in the live app. It reads context, not keywords, which is what lets a genuine bank call that *warns* you about OTPs stay green. A full turn-by-turn Gemini benchmark (about 75 calls) is built in (`npm run eval`), but it exceeds the Gemini free-tier quota in one sitting, so we report the measured offline numbers here rather than claim Gemini figures we didn't run.

Reproduce: `npm run eval` writes `public/data/metrics.json`, which the live site displays.

### On a public dataset
We also ran the engine on **[BothBosu/Scammer-Conversation](https://huggingface.co/datasets/BothBosu/Scammer-Conversation)** (Hugging Face): **1,000 labelled phone conversations** (524 scams, 476 genuine), each replayed turn by turn. Reproduce with `npm run eval:real`.

| Measure | Offline engine |
|---|---|
| Accuracy | **95.1%** |
| Scams caught (recall) | **90.6%** (475 / 524) |
| Warnings that were real scams (precision) | **100%** |
| False alarms on genuine calls | **0%** (0 / 476) |

Honest notes: the first run had 79% false alarms, caused by a single keyword (the word "fine", as in "I'm fine"). We restricted it to "pay a fine" and re-ran. The dataset's genuine conversations are mostly casual chats, so they're easier to clear than a real bank call; our own India test set above includes harder genuine calls for that reason.

## Architecture
```
Browser (public/)                              Vercel function (api/analyze.js)
 ├─ Web Speech API → caller sentences            ├─ validate + cap input (lib/analyze.js)
 ├─ maskPII(): OTP/Aadhaar/card/UPI/PAN hidden    ├─ maskPII() again (defence in depth)
 ├─ POST /api/analyze {turns, previous_prediction} ├─ Gemini, structured JSON output (lib/gemini.js)
 └─ verdict · tracker · next move · actions       └─ on any failure → offline rule engine (lib/rules.js)
```
- **Google Gemini** (`gemini-2.5-flash` / `gemini-flash-latest`) with a system prompt and a strict **responseSchema**, so the UI never parses free text. Returns `{stage, stages_seen, tactics, scam_type, verdict, risk, next_stage, next_move, prediction_hit, why, advice}`.
- **Zero runtime dependencies.** Plain HTML/CSS/JS, Node's built-in `fetch`, the built-in test runner, no build step.
- **Hybrid, quota-friendly:** the offline engine screens every line instantly; Gemini is called only when there's a warning sign (or every third line as a safety check), and repeated transcripts are cached. That cuts API usage by more than half and keeps answers fast.
- **Never silent:** if Gemini is slow, rate-limited or down, the rule engine answers in under a millisecond.
- Demo replays use precomputed Gemini results, so they're instant and use no API quota.

## Security and privacy
- API key stays on the server (Vercel environment variable). The browser never sees it.
- OTPs, Aadhaar, card numbers, UPI IDs and PAN are **masked on the phone before sending**, and again on the server.
- Input is validated (max 40 turns, 600 characters each); there's a per-IP rate limit and `Cache-Control: no-store`.
- No accounts, no database, no transcripts stored. The family contact is saved only on the user's own phone.

## Accessibility
Quick check, read-aloud and voice input work in **English, हिन्दी, ಕನ್ನಡ and தமிழ்** (Gemini understands the input in any of them). When a scam is confirmed and a family contact is saved, ScriptBreaker **automatically starts a 5-second countdown and opens WhatsApp with the alert ready** (cancellable; a website can't send silently, so the final Send is one tap). An **SOS** button also sends the family a WhatsApp alert with what the caller said and the caller's number, a **"Could it be real?"** button calls the relative directly to verify, and **"Clicked a link, shared an OTP or paid?"** opens first-hour recovery steps (1930, block card/UPI, change PIN, report).

Large text (18px base), high-contrast colours, buttons at least 52px tall, ARIA live regions for verdicts, keyboard support (Esc to stop), a skip link, `prefers-reduced-motion` support, verdicts read aloud, and it can be installed to the home screen.

## Run locally
```bash
cp .env.example .env      # add GEMINI_API_KEY from aistudio.google.com
npm run dev               # http://localhost:3000 (no npm install needed)
npm test                  # unit tests
npm run eval              # benchmark → public/data/metrics.json
```

## Deploy
**Google Cloud Run** (container, zero dependencies):
```bash
gcloud run deploy scriptbreaker --source . --region asia-south1 --allow-unauthenticated --set-env-vars GEMINI_API_KEY=YOUR_KEY
```
**Vercel** (alternative): Import the repo on Vercel → Framework "Other" → Output directory `public` → add `GEMINI_API_KEY` → Deploy.

## Limitations (honest)
- The test conversations are hand-written from public scam reports, not real call recordings; real calls are noisier.
- Live listening needs Chrome's speech recognition and works best with the call on speaker; typing and message sharing work everywhere.
- English only for this hackathon (Hindi and other Indian languages are the obvious next step).
- ScriptBreaker helps you spot a scam. It isn't a police or bank service. If money was lost, call **1930** immediately.

## Roadmap
- Native Android companion: with the user's permission, read the latest call from the call log and check the number automatically (websites can't access call logs).
- AI scam-baiting agent: call back confirmed scam numbers with a voice agent to waste scammers' time and collect evidence for police (needs telephony and legal review).
- Plug the same engine into Android's call screening for automatic protection on calls from unknown numbers.
- Hindi, Kannada, Tamil and other Indian languages.
- Bank and telecom partners: share live script-stage alerts so a transfer can be paused while the "hook" is in progress.

## License
MIT
