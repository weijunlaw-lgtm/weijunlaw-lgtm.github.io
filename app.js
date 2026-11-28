/* weijunlaw-lgtm.github.io — theme toggle, MapLibre hero, QuantRunner backtest demo, scroll reveals. */
'use strict';

const TILES_DARK = 'https://tiles.openfreemap.org/styles/dark';
const TILES_LIGHT = 'https://tiles.openfreemap.org/styles/positron';

const PINS = [
  { lngLat: [101.1432, 4.3396], org: 'UTAR Kampar', place: 'Perak', when: 'Degree', text: 'Financial Mathematics — math, probability & modeling.', zoom: 13 },
  { lngLat: [101.7189, 3.1422], org: 'Kuala Lumpur', place: 'TRX Financial District', when: 'Focus', text: 'Quantitative Finance, trading & backtesting.', zoom: 13.5 },
  { lngLat: [101.7943, 3.0398], org: 'Open Source', place: 'Sungai Long', when: '2026–', text: 'Shipping code and learning in public on GitHub.', zoom: 13.5 },
];

const BOUNDS = PINS.reduce((b, p) => b.extend(p.lngLat), new (function () {
  this.sw = [Infinity, Infinity]; this.ne = [-Infinity, -Infinity];
  this.extend = ([lng, lat]) => {
    this.sw = [Math.min(this.sw[0], lng), Math.min(this.sw[1], lat)];
    this.ne = [Math.max(this.ne[0], lng), Math.max(this.ne[1], lat)];
    return this;
  };
})());

const RUNS = [
  { title: 'Mean Reversion v1', area: 'Daily Bars', spec: 'Sharpe 1.42 · Win 56%', price: '+18.4% CAGR', tag: 'In-sample' },
  { title: 'Mean Reversion v1', area: 'Walk-Forward', spec: 'Sharpe 1.18 · MaxDD -9.2%', price: '+13.7% CAGR', tag: 'Out-of-sample' },
];

const SCRIPT = [
  ['bot', 'QuantRunner ready. Which hypothesis are we testing today?'],
  ['user', 'Test a 20-day mean reversion strategy with 1% risk per trade'],
  ['bot', 'Got it — running simulation with 5 bps transaction cost & slippage. Checking out-of-sample stability next.'],
  ['user', 'Show me in-sample vs walk-forward results'],
  ['bot', 'Here is the comparison:', RUNS, 'Drawdown stayed under 10% out-of-sample, though slippage trimmed returns. Want to inspect the parameter sensitivity?'],
  ['user', 'Yes, run sensitivity check'],
  ['bot', 'Queued — testing lookback windows 10–30 days to verify no overfitting.'],
];

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);

document.documentElement.classList.add('js');

/* ---------- theme ---------- */

let map = null;
let showPin = () => {};
const themeBtn = $('theme');

function applyTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  if (themeBtn) {
    themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
    themeBtn.setAttribute('aria-label', theme === 'dark' ? 'Dark theme' : 'Light theme');
  }
  try { persist ? localStorage.setItem('theme', theme) : localStorage.removeItem('theme'); } catch (e) {}
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.content = theme === 'dark' ? '#0b0b0c' : '#f6f6f7';
  });
  if (map) map.setStyle(theme === 'dark' ? TILES_DARK : TILES_LIGHT);
}

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => applyTheme(e.matches ? 'dark' : 'light', false));

if (themeBtn) {
  themeBtn.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));
  themeBtn.addEventListener('click', () => {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  });
}

/* ---------- map hero ---------- */

const HANDLERS = ['scrollZoom', 'boxZoom', 'dragRotate', 'dragPan', 'keyboard', 'doubleClickZoom', 'touchZoomRotate'];
const LEG_MS = 5500;
const DWELL_MS = 6500;

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) { return false; }
}

function initMap() {
  const hero = document.querySelector('.hero');
  const explore = $('explore');
  const panel = $('hero-panel');
  const mapEl = $('map');
  if (typeof maplibregl === 'undefined' || !hasWebGL() || !hero || !explore || !panel || !mapEl) return;

  const POPUP_H = 160;
  const pad = () => {
    const m = mapEl.getBoundingClientRect();
    const H = mapEl.clientHeight;
    const overlap = m.bottom - panel.getBoundingClientRect().top;
    const bottom = Math.max(50, Math.min(overlap + 50, H * 0.55));
    const barClear = (document.querySelector('.bar')?.getBoundingClientRect().bottom || 0) - m.top + 8;
    const top = Math.max(72, 2 * (barClear + POPUP_H) - H + bottom);
    return { top, left: 24, right: 24, bottom };
  };

  map = new maplibregl.Map({
    container: 'map',
    style: document.documentElement.dataset.theme === 'dark' ? TILES_DARK : TILES_LIGHT,
    bounds: [BOUNDS.sw, BOUNDS.ne],
    attributionControl: { compact: true },
  });
  HANDLERS.forEach((h) => map[h].disable());
  map.getCanvas().tabIndex = -1;
  map.setPadding(pad());
  map.fitBounds([BOUNDS.sw, BOUNDS.ne], { duration: 0 });

  const popups = [];
  const pins = [];
  PINS.forEach(({ lngLat, org, place, when, text }) => {
    const el = document.createElement('button');
    el.className = 'pin';
    el.type = 'button';
    const popup = new maplibregl.Popup({ offset: 12, closeOnClick: false, focusAfterOpen: false })
      .setLngLat(lngLat)
      .setHTML(`<b>${org}</b>${text}<small>${place} · ${when}</small>`);
    popups.push(popup);
    pins.push(el);
    el.addEventListener('click', () => {
      const open = popup.isOpen();
      popups.forEach((p) => p.remove());
      if (!open) popup.addTo(map);
    });
    new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map);
    el.setAttribute('aria-label', `${org}, ${place}, ${when}`);
  });

  let arrival = 0;
  function goTo(i, duration, focusPin) {
    const id = ++arrival;
    map.stop();
    popups.forEach((p) => p.remove());
    map.once('moveend', () => {
      if (arrival !== id) return;
      popups.forEach((p) => p.remove());
      popups[i].addTo(map);
      if (focusPin) pins[i].focus({ preventScroll: true });
    });
    map.easeTo({ center: PINS[i].lngLat, zoom: PINS[i].zoom, duration, essential: true });
  }

  let touring = !reducedMotion;
  let leg = -1;
  let dwell = 0;
  let pinned = -1;
  function tour() {
    if (!touring) return;
    pinned = -1;
    leg = (leg + 1) % (PINS.length + 1);
    if (leg === PINS.length) {
      arrival++;
      map.stop();
      popups.forEach((p) => p.remove());
      map.fitBounds([BOUNDS.sw, BOUNDS.ne], { duration: LEG_MS, essential: true });
    } else {
      goTo(leg, LEG_MS, false);
    }
    dwell = setTimeout(tour, LEG_MS + DWELL_MS);
  }
  function stopTour() {
    touring = false;
    arrival++;
    clearTimeout(dwell);
  }

  showPin = (i) => {
    stopTour();
    pinned = i;
    goTo(i, reducedMotion ? 0 : 1200, true);
  };

  map.on('resize', () => {
    arrival++;
    map.setPadding(pad());
    if (hero.classList.contains('is-exploring')) return;
    if (touring) { if (leg >= 0) { clearTimeout(dwell); leg -= 1; tour(); } }
    else if (pinned >= 0 && popups[pinned].isOpen()) goTo(pinned, 0, false);
    else map.fitBounds([BOUNDS.sw, BOUNDS.ne], { duration: 0 });
  });

  function setExploring(on) {
    hero.classList.toggle('is-exploring', on);
    HANDLERS.forEach((h) => map[h][on ? 'enable' : 'disable']());
    map.getCanvas().tabIndex = on ? 0 : -1;
    explore.textContent = on ? 'Exit map' : 'Explore map';
    if (on) {
      stopTour();
      map.stop();
      map.getCanvas().focus();
    } else {
      touring = !reducedMotion;
      explore.focus();
      tour();
    }
  }
  explore.addEventListener('click', () => setExploring(!hero.classList.contains('is-exploring')));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && hero.classList.contains('is-exploring')) setExploring(false);
  });

  map.once('style.load', () => {
    hero.classList.add('is-live');
    explore.hidden = false;
    map.setPadding(pad());
    map.fitBounds([BOUNDS.sw, BOUNDS.ne], { duration: 0 });
    tour();
  });

  if (matchMedia('(max-width: 44rem)').matches) {
    map.once('load', () => {
      const attrib = mapEl.querySelector('.maplibregl-ctrl-attrib');
      if (attrib) { attrib.classList.remove('maplibregl-compact-show'); attrib.removeAttribute('open'); }
    });
  }
  map.on('error', (e) => console.warn('map', e && e.error));
}

try { initMap(); } catch (e) { console.warn('map unavailable', e); }

document.querySelectorAll('[data-pin]').forEach((a) => {
  if (!map) { a.remove(); return; }
  a.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelector('.hero').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    showPin(+a.dataset.pin);
  });
});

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
