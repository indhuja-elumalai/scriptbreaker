/** Interactive script explorer on the How it works page. */
const STEPS = [
  { name: 'Contact', quote: '"Hello, is this Mrs. Lakshmi? Calling from Mumbai Cyber Crime."', predict: 'They will claim to be an official: police, CBI, bank or courier.', fact: 'An unexpected official call is the first warning sign.' },
  { name: 'Authority', quote: '"I am Inspector Verma, CBI. Your Aadhaar is linked to a case."', predict: 'Next: an accusation or emergency, with a deadline.', fact: 'Real officers send written notices. They do not call to accuse you.' },
  { name: 'Fear', quote: '"An arrest warrant is issued. Police will reach your house in two hours."', predict: 'Next: they will tell you to stay on the call and tell no one.', fact: 'There is no "digital arrest" in Indian law.' },
  { name: 'Secrecy', quote: '"Do not disconnect. Do not tell your family. This is national security."', predict: 'Next: they will ask for money, an OTP or your bank details.', fact: 'Secrecy from your family is the clearest sign of a scam.' },
  { name: 'Payment', quote: '"Transfer your savings to the RBI verification account. It is refundable."', predict: 'Hang up. Call 1930. Alert your family.', fact: 'No agency ever asks you to move money to "verify" it.' },
];
const DWELL = 5200;

const stepsEl = document.getElementById('explorer-steps');
const card = document.getElementById('explorer-card');
const quote = document.getElementById('ex-quote');
const predict = document.getElementById('ex-predict');
const fact = document.getElementById('ex-fact');
const bar = document.getElementById('ex-bar');
let current = 0;
let timer = null;
let auto = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const buttons = STEPS.map((s, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'tab');
  b.id = `ex-tab-${i}`;
  b.setAttribute('aria-controls', 'explorer-card');
  b.innerHTML = `<span class="ex-n">${i + 1}</span><span>${s.name}</span>`;
  b.addEventListener('click', () => { auto = false; show(i); });
  b.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    auto = false;
    const n = (i + d + STEPS.length) % STEPS.length;
    buttons[n].focus();
    show(n);
  });
  stepsEl.appendChild(b);
  return b;
});

function show(i) {
  current = i;
  const s = STEPS[i];
  buttons.forEach((b, k) => {
    b.setAttribute('aria-selected', String(k === i));
    b.tabIndex = k === i ? 0 : -1;
    b.classList.toggle('done', k < i);
  });
  card.setAttribute('aria-labelledby', `ex-tab-${i}`);
  card.classList.remove('swap-in');
  void card.offsetWidth;
  card.classList.add('swap-in');
  card.classList.toggle('danger', i === STEPS.length - 1);
  quote.textContent = s.quote;
  predict.textContent = s.predict;
  fact.textContent = s.fact;
  clearTimeout(timer);
  bar.style.transition = 'none';
  bar.style.width = '0%';
  if (auto) {
    requestAnimationFrame(() => {
      bar.style.transition = `width ${DWELL}ms linear`;
      bar.style.width = '100%';
    });
    timer = setTimeout(() => show((current + 1) % STEPS.length), DWELL);
  }
}

show(0);
