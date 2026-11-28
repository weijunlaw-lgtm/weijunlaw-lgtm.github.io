/* Theme toggle, QuantRunner scripted demo, scroll reveals */
'use strict';

const RUNS = [
  { title: 'Mean Reversion v1', area: 'Daily Bars', spec: 'Sharpe 1.42 · Win 56%', price: '+18.4% CAGR', tag: 'In-sample' },
  { title: 'Mean Reversion v1', area: 'Walk-Forward', spec: 'Sharpe 1.18 · MaxDD -9.2%', price: '+13.7% CAGR', tag: 'Out-of-sample' },
];

const SCRIPT = [
  ['bot', 'QuantRunner ready. Which hypothesis are we testing today?'],
  ['user', 'Test a 20-day mean reversion strategy with 1% risk per trade'],
  ['bot', 'Got it — running simulation with 5 bps transaction cost & slippage. Checking out-of-sample stability next.'],
  ['user', 'Show me in-sample vs walk-forward results'],
  ['bot', 'Here is the comparison:', RUNS, 'Drawdown stayed under 10% out-of-sample, though slippage trimmed returns. Want to inspect parameter sensitivity?'],
  ['user', 'Yes, run sensitivity check'],
  ['bot', 'Queued — testing lookback windows 10–30 days to verify no overfitting.'],
];

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);

document.documentElement.classList.add('js');

/* ---------- theme ---------- */

const themeBtn = $('theme');

function applyTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  if (themeBtn) {
    themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
    themeBtn.setAttribute('aria-label', theme === 'dark' ? 'Dark theme' : 'Light theme');
  }
  try { persist ? localStorage.setItem('theme', theme) : localStorage.removeItem('theme'); } catch (e) {}
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.content = theme === 'dark' ? '#080a0f' : '#efede8';
  });
}

if (themeBtn) {
  themeBtn.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));
  themeBtn.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

/* ---------- QuantRunner demo ---------- */

const thread = $('thread');
const replay = $('replay');
let run = 0;

function card({ title, area, spec, price, tag }) {
  const el = document.createElement('div');
  el.className = 'listing';
  el.innerHTML = `<b>${title}</b><span>${area} · ${spec}</span><span class="listing__price">${price}<em>${tag}</em></span><small>Sample simulation</small>`;
  return el;
}

function bubble(i) {
  const [who, ...parts] = SCRIPT[i];
  const li = document.createElement('div');
  li.className = `msg msg--${who}`;
  const sr = document.createElement('span');
  sr.className = 'sr';
  sr.textContent = who === 'bot' ? 'QuantRunner: ' : 'You: ';
  li.append(sr);
  parts.forEach((part) => {
    if (typeof part === 'string') {
      const p = document.createElement('p');
      p.textContent = part;
      li.append(p);
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'listings';
      wrap.append(...part.map(card));
      li.append(wrap);
    }
  });
  return li;
}

function chip(i) {
  const li = document.createElement('div');
  li.className = 'chips';
  li.setAttribute('aria-hidden', 'true');
  const span = document.createElement('span');
  span.className = 'chip';
  span.textContent = SCRIPT[i][1];
  li.append(span);
  return li;
}

function typing() {
  const li = document.createElement('div');
  li.className = 'msg typing';
  li.setAttribute('aria-hidden', 'true');
  li.append(...[0, 1, 2].map(() => document.createElement('i')));
  return li;
}

function scrollThread() {
  thread.scrollTo({ top: thread.scrollHeight, behavior: reducedMotion ? 'auto' : 'smooth' });
}

function play() {
  const id = ++run;
  thread.replaceChildren();
  replay.hidden = true;

  if (reducedMotion) {
    SCRIPT.forEach((_, i) => thread.append(bubble(i)));
    scrollThread();
    return;
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  (async () => {
    for (let i = 0; i < SCRIPT.length; i++) {
      const isBot = SCRIPT[i][0] === 'bot';
      if (isBot) {
        const dots = typing();
        thread.append(dots);
        scrollThread();
        await wait(950);
        if (id !== run) return;
        dots.remove();
      } else {
        await wait(550);
        if (id !== run) return;
        const c = chip(i);
        thread.append(c);
        scrollThread();
        await wait(250);
        c.firstChild.classList.add('is-on');
        await wait(380);
        if (id !== run) return;
        c.remove();
      }
      thread.append(bubble(i));
      scrollThread();
    }
    await wait(400);
    if (id === run) replay.hidden = false;
  })();
}

const chat = $('chat');
if (thread && replay && chat) {
  replay.addEventListener('click', () => { thread.setAttribute('aria-live', 'polite'); play(); });
  const chatObserver = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      chatObserver.disconnect();
      play();
    }
  }, { threshold: 0.4 });
  chatObserver.observe(chat);
}

/* ---------- scroll reveals ---------- */

const reveals = document.querySelectorAll('.reveal');
if (reducedMotion) {
  reveals.forEach((el) => el.classList.add('is-in'));
} else {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });
  reveals.forEach((el) => io.observe(el));
}
