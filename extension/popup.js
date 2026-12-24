// All text is set as text, never HTML: titles and descriptions come from other sites.
import { fetchFree } from './lib/free.js';
import { fetchSales } from './lib/sales.js';
import { arrange, gameKey, remember } from './lib/filter.js';
import { fetchAnswers, offerCode } from './lib/answers.js';
import { cleanSettings, STORES, storeName } from './lib/stores.js';

const HOUR = 3_600_000;
const $ = (id) => document.getElementById(id);
const store = chrome.storage.local;
const state = { settings: cleanSettings(), free: null, sales: null, ai: {}, seen: undefined, problem: '', salesProblem: '' };

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((k) => k != null && k !== false && k !== ''));
  return el;
}
const ago = (t) => { const h_ = Math.round((Date.now() - t) / HOUR); return h_ < 1 ? 'less than an hour ago' : h_ < 48 ? `${h_} hour${h_ === 1 ? '' : 's'} ago` : `${Math.round(h_ / 24)} days ago`; };
const usd = (n) => `$${n.toFixed(2)}`;

function until(o) {
  if (o.endsAt) {
    const hours = (o.endsAt - Date.now()) / HOUR;
    if (hours < 1) return ['Ends within the hour', true];
    if (hours < 48) return [`Ends in ${Math.round(hours)} hour${Math.round(hours) === 1 ? '' : 's'}`, hours < 30];
    return [`Until ${new Date(o.endsAt).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}`, false];
  }
  if (!o.endDay) return ['', false];
  const day = new Date(`${o.endDay}T12:00:00`);
  return [`Until ${day.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}`, day - Date.now() < 36 * HOUR];
}

function picture(o) {
  const initials = o.title.split(/\s+/).map((w) => w[0]).filter((c) => /[\p{L}\p{N}]/u.test(c ?? '')).slice(0, 2).join('');
  const box = h('span', { class: 'pic', 'aria-hidden': 'true' }, initials);
  if (o.image) {
    const img = h('img', { alt: '', referrerpolicy: 'no-referrer' });
    img.addEventListener('load', () => box.replaceChildren(img)); // initials stay if it fails
    img.src = o.image;
  }
  return box;
}

const capital = (s) => s[0].toUpperCase() + s.slice(1);
function offerCard(o) {
  const [when, soon] = until(o);
  const place = o.stores.filter((s) => state.settings.stores.includes(s)).map(storeName).join(', ');
  const what = o.beta ? 'Playtest' : o.print.kind === 'game' ? o.print.genre && capital(o.print.genre) : capital(o.print.kind);
  const isNew = state.seen && !state.seen.includes(gameKey(o)) && o.print.kind === 'game';
  return h('li', {}, h('a', { class: 'offer', href: o.url, target: '_blank', rel: 'noopener' }, picture(o),
    h('span', { class: 'info' },
      h('h3', {}, isNew && h('span', { class: 'tag' }, 'New'), o.title),
      h('p', { class: 'where' }, [place, what].filter(Boolean).join(', '), o.worth ? [' ', h('span', { class: 'was' }, usd(o.worth))] : null),
      when && h('p', { class: soon ? 'soon' : 'where' }, when),
      o.catch && h('p', { class: 'catch' }, o.catch))));
}

function dealCard(d) {
  return h('li', {}, h('a', { class: 'deal', href: d.url, target: '_blank', rel: 'noopener', 'aria-label': `${d.title}, ${d.off}% off, ${usd(d.price)} at ${storeName(d.store)}` },
    h('span', { class: 'off' }, `${d.off}%`),
    h('span', {}, h('h3', {}, d.title),
      h('p', { class: 'where' }, `${usd(d.price)} `, h('span', { class: 'was' }, usd(d.was)), ` at ${storeName(d.store)}`),
      d.reviews && h('p', { class: 'where' }, `${d.reviews}% like it on Steam`))));
}

/** Two sliders on one vertical track, from a small drop at the top to nearly free below. */
function gauge() {
  const { settings } = state;
  const make = (key, label) => h('input', { type: 'range', min: 10, max: 99, step: 1, value: settings[key], 'aria-label': label });
  const top = make('minOff', 'Smallest discount'), bottom = make('maxOff', 'Biggest discount');
  const fill = h('span', { class: 'fill' });
  const outs = [h('output'), h('output')];
  const track = h('div', { class: 'track' }, fill, top, bottom, outs);
  const paint = () => {
    const at = (v) => `calc(13px + ${(v - 10) / 89} * (100% - 26px))`;
    const [a, b] = [Number(top.value), Number(bottom.value)];
    fill.style.top = at(a);
    fill.style.bottom = `calc(100% - ${at(b)})`;
    // Keep the two numbers readable when the handles are close together.
    outs[0].textContent = `${a}%`; outs[1].textContent = `${b}%`;
    outs[0].style.top = b - a < 7 ? `calc(${at(a)} - 9px)` : at(a);
    outs[1].style.top = b - a < 7 ? `calc(${at(b)} + 9px)` : at(b);
  };
  let timer;
  const move = (e) => {
    if (Number(top.value) > Number(bottom.value)) (e.target === top ? bottom : top).value = e.target.value;
    paint();
    clearTimeout(timer);
    timer = setTimeout(() => save({ minOff: Number(top.value), maxOff: Number(bottom.value) }), 700);
  };
  top.addEventListener('input', move);
  bottom.addEventListener('input', move);
  paint();
  return h('div', { class: 'gauge' }, h('span', {}, 'Small drop'), track, h('span', {}, 'Nearly free'));
}

let gaugeEl;
function salesSection() {
  if (!state.settings.sales) return null;
  gaugeEl ??= gauge();
  const deals = state.sales;
  const body = state.salesProblem ? h('div', { class: 'note' }, h('p', {}, state.salesProblem), h('button', { type: 'button', onclick: () => loadSales(true) }, 'Try again'))
    : !deals ? h('p', { class: 'note' }, 'Looking for sales')
    : !deals.length ? h('p', { class: 'note' }, 'Nothing on sale in this range. Widen it, or turn on more stores in Settings.')
    : h('ul', { class: 'deals' }, deals.slice(0, 40).map(dealCard));
  return h('section', {}, h('h2', {}, 'On sale'), h('p', { class: 'sub' }, 'Drag the handles to set how big a discount you want. Sale links open through CheapShark, which may earn a commission.'),
    h('div', { class: 'drop' }, gaugeEl, body));
}

function draw() {
  const list = $('list');
  const focus = document.activeElement?.getAttribute?.('aria-label');
  list.setAttribute('aria-busy', String(!state.free));
  if (!state.free) {
    list.replaceChildren(state.problem
      ? h('div', { class: 'note' }, h('p', {}, state.problem), h('button', { type: 'button', onclick: () => loadFree(true) }, 'Try again'))
      : h('p', { class: 'note' }, 'Looking for free games'), ...[salesSection()].filter(Boolean));
    return;
  }
  const { games, addons, next } = arrange(state.free.offers, state.settings, state.ai);
  const read = games.filter((g) => state.ai[offerCode(g)]).length;
  const openAddons = list.querySelector('details')?.open;
  const parts = [
    h('section', {}, h('h2', {}, games.length ? `${games.length} free game${games.length === 1 ? '' : 's'} right now` : 'No free games right now'),
      !games.length && h('p', { class: 'sub' }, 'Freefall checks every four hours and puts a number on its icon when one appears.'),
      read > 0 && h('p', { class: 'sub' }, `AI read the fine print on ${read === games.length ? 'all of them' : `${read} of them`}.`),
      state.free.problems?.length > 0 && h('p', { class: 'sub' }, `${state.free.problems.join(' and ')} didn't answer, so some may be missing.`),
      h('ul', { class: 'offers' }, games.map(offerCard)),
      next.map((o) => h('p', { class: 'sub' }, `Next on ${o.stores.map(storeName).join(', ')}: ${/^mystery game/i.test(o.title) ? 'a mystery game' : o.title}, ${new Date(o.startsAt).toLocaleString('en-CA', { weekday: 'long', hour: 'numeric', minute: '2-digit' })}`))),
    addons.length > 0 && h('details', { open: openAddons }, h('summary', {}, `Free add-ons and trials (${addons.length})`), h('ul', { class: 'offers' }, addons.map(offerCard))),
    salesSection(),
  ];
  list.replaceChildren(...parts.filter(Boolean));
  if (focus) [...list.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === focus)?.focus({ preventScroll: true });
}

function drawSettings() {
  const { settings } = state;
  const box = (key, label) => h('label', {}, h('input', { type: 'checkbox', checked: settings[key], onchange: (e) => save({ [key]: e.target.checked }) }), label);
  $('settings').replaceChildren(
    h('fieldset', {}, h('legend', {}, 'Stores'), h('div', { class: 'stores' }, STORES.map((s) => h('label', {}, h('input', { type: 'checkbox', checked: settings.stores.includes(s.id),
      onchange: (e) => save({ stores: e.target.checked ? [...state.settings.stores, s.id] : state.settings.stores.filter((x) => x !== s.id) }) }), s.name)))),
    h('fieldset', {}, h('legend', {}, 'Show'), box('addons', 'Free add-ons and trials'), box('sales', 'Sales'), box('wellReviewed', 'Only sales that 70% or more like on Steam')),
    h('fieldset', {}, h('legend', {}, 'New free games'), box('badge', 'Show how many on the Freefall icon'), box('notify', 'Send me an alert')));
}

async function save(change) {
  const before = state.settings;
  state.settings = cleanSettings({ ...before, ...change });
  await store.set({ settings: state.settings });
  const now = state.settings;
  draw();
  if (now.sales && (!before.sales || ['minOff', 'maxOff', 'wellReviewed'].some((k) => before[k] !== now[k]) || String(before.stores) !== String(now.stores))) loadSales();
}

async function loadFree(force) {
  const { free } = await store.get('free');
  if (free && !force && Date.now() - free.at < HOUR) state.free = free;
  else {
    state.problem = '';
    if (force) draw();
    try {
      const [found, ai] = await Promise.all([fetchFree(), fetchAnswers()]);
      state.free = { at: Date.now(), ...found };
      if (ai) { state.ai = ai.answers; state.aiUpdated = ai.updated; }
      await store.set({ free: state.free, ai: state.ai, aiUpdated: state.aiUpdated ?? null });
    } catch (err) {
      if (free) state.free = { ...free, problems: ['The free game lists'] }; else state.problem = err.message;
    }
  }
  draw();
}

let salesRun = 0;
async function loadSales() {
  if (!state.settings.sales) return;
  const run = ++salesRun;
  const { minOff, maxOff, wellReviewed, stores } = state.settings;
  const key = JSON.stringify([minOff, maxOff, wellReviewed, [...stores].sort()]);
  const { sales } = await store.get('sales');
  state.salesProblem = '';
  if (sales?.key === key && Date.now() - sales.at < HOUR) { state.sales = sales.deals; draw(); return; }
  state.sales = null;
  draw();
  try {
    const deals = await fetchSales(state.settings);
    if (run !== salesRun) return; // the range changed while this was loading
    state.sales = deals;
    await store.set({ sales: { key, at: Date.now(), deals: deals.slice(0, 80) } });
  } catch (err) { if (run === salesRun) state.salesProblem = err.name === 'TimeoutError' || err instanceof TypeError ? "Couldn't reach the sales list. Check your connection." : err.message; }
  if (run === salesRun) draw();
}

$('settings-button').addEventListener('click', (e) => {
  const open = $('settings').hidden;
  $('settings').hidden = !open;
  e.currentTarget.setAttribute('aria-expanded', String(open));
});

const saved = await store.get(['settings', 'ai', 'aiUpdated', 'seenGames']);
state.settings = cleanSettings(saved.settings);
state.ai = saved.ai ?? {};
state.aiUpdated = saved.aiUpdated;
state.seen = saved.seenGames; // unset on the first visit, when nothing should be marked as new
drawSettings();
draw();
await Promise.all([loadFree(), loadSales()]);
drawSettings();
if (state.free) {
  // These games are now on screen, so they no longer count as new. The background script
  // sees this change and updates the number on the icon.
  const { games } = arrange(state.free.offers, state.settings, state.ai);
  await store.set({ seenGames: remember(state.seen, games) });
}
