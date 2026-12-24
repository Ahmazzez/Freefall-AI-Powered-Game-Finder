// Setting up the AI takes minutes, and a popup is closed the moment you click elsewhere. So
// the download, the first read of every offer and the accuracy test all happen in this tab.
import { aiStatus, openReader, readAll } from './lib/ai.js';
import { arrange } from './lib/filter.js';
import { combine, readFinePrint } from './lib/fineprint.js';
import { cleanSettings } from './lib/stores.js';
import { grade, TEST_OFFERS } from './lib/labelled-offers.js';

const $ = (id) => document.getElementById(id);
const QUIET = 45_000; // no news for this long means it's worth offering help
let reader;

function say(title, status = '') { $('title').textContent = title; $('status').textContent = status; }
const minutes = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

async function setUp() {
  $('start').hidden = true;
  $('help').hidden = true;
  $('bar').hidden = false;
  $('bar').removeAttribute('value');
  const began = Date.now();
  let moved = began, part = 0;
  const tick = setInterval(() => {
    const time = `${minutes(Date.now() - began)} so far. Keep this tab open.`;
    if (part >= 1) say('Unpacking the AI', `The download is done. Unpacking can take several minutes and shows no progress. ${time}`);
    else if (part > 0) say(`Downloading the AI, ${Math.floor(part * 100)}%`, `It's several GB, so this depends on your connection. ${time}`);
    else say('Waiting for Chrome to start the download', time);
    if (part < 1 && Date.now() - moved > QUIET) $('help').hidden = false;
  }, 1000);
  try {
    reader = await openReader({ onProgress: (p) => {
      if (p > part) { part = p; moved = Date.now(); $('help').hidden = true; }
      if (p > 0 && p < 1) $('bar').value = p; else $('bar').removeAttribute('value');
    } });
  } catch (err) {
    say("The AI didn't start", `Chrome said: ${err.message}`);
    $('help-title').textContent = 'Things to try';
    $('help').hidden = false;
    $('start').textContent = 'Try again';
    $('start').hidden = false;
    $('bar').hidden = true;
    return;
  } finally { clearInterval(tick); }
  $('help').hidden = true;
  await readOffers();
}

async function readOffers() {
  const saved = await chrome.storage.local.get(['free', 'settings']);
  const { games, addons } = arrange(saved.free?.offers ?? [], cleanSettings(saved.settings));
  $('bar').hidden = false;
  const r = await readAll(reader, [...games, ...addons], chrome.storage.local, (i, n) => {
    say('The AI is reading the fine print', `${i + 1} of ${n}. You can already use Freefall.`);
    $('bar').value = i / n;
  });
  $('bar').hidden = true;
  if (r.total && !r.done) say("The AI is installed but isn't answering", 'Restart Chrome and open this page again.');
  else say('The AI is ready', r.total ? `It read ${r.done} offers. New ones are read when you open Freefall.` : 'Every offer has been read. New ones are read when you open Freefall.');
  $('test').disabled = false;
}

const row = (name, r) => `${name.padEnd(12)}${r.right.all} of ${r.total} fully right   (kind ${r.right.kind}, temporary ${r.right.temporary}, needs ${r.right.needs})`;
async function test() {
  $('test').disabled = true;
  $('out').textContent = '';
  const rules = TEST_OFFERS.map(readFinePrint);
  const ai = [];
  let silent = 0;
  const start = performance.now();
  for (const [i, o] of TEST_OFFERS.entries()) {
    $('test-status').textContent = `Reading ${i + 1} of ${TEST_OFFERS.length}`;
    const answer = await reader.read(o).catch(() => null);
    if (!answer) silent++;
    ai.push(answer);
  }
  const seconds = (performance.now() - start) / 1000 / TEST_OFFERS.length;
  const both = grade(rules.map((r, i) => combine(r, ai[i])));
  const show = (a) => `${a.kind}, ${a.temporary ? 'temporary' : 'kept'}, needs ${a.needs?.join(' + ') || 'nothing'}`;
  $('out').textContent = [row('Rules only', grade(rules)), row('AI only', grade(ai)), row('Both', both), '',
    `${seconds.toFixed(1)} seconds per offer, ${silent} with no usable answer`, '',
    both.wrong.length ? 'Still wrong with both:' : '', ...both.wrong.map((w) => `${w.title}\n  right answer: ${show(w.expected)}\n  got: ${show(w.got)}`)].join('\n');
  $('test-status').textContent = 'Done.';
  $('test').disabled = false;
}

$('start').addEventListener('click', setUp);
$('test').addEventListener('click', test);
for (const b of document.querySelectorAll('[data-open]')) b.addEventListener('click', () => chrome.tabs.create({ url: b.dataset.open }));

const status = await aiStatus();
if (status === 'ready') {
  try { reader = await openReader(); await readOffers(); } catch (err) { say("The AI didn't start", `Chrome said: ${err.message}`); $('help').hidden = false; }
} else if (status === 'unavailable') {
  say("Chrome's AI isn't available here", 'It needs a desktop computer with 22 GB of free disk space, and either a graphics card with more than 4 GB of memory or 16 GB of RAM. Freefall works without it.');
  $('help-title').textContent = 'If your computer meets those';
  $('help').hidden = false;
} else {
  say(status === 'downloading' ? 'Chrome has started downloading the AI' : 'One download to go', "It's several GB, happens once, and then runs on this computer for free. Chrome only allows it after a click.");
  $('start').textContent = status === 'downloading' ? 'Show progress' : 'Download the AI';
  $('start').hidden = false;
}
