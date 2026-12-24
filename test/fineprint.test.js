import test from 'node:test';
import assert from 'node:assert/strict';
import { catchLine, combine, readFinePrint } from '../extension/lib/fineprint.js';
import { grade, TEST_OFFERS } from '../extension/lib/labelled-offers.js';
import { aiStatus, checkAnswer, openReader, readAll } from '../extension/lib/ai.js';
import { arrange, remember, unseen } from '../extension/lib/filter.js';
import { DEFAULTS } from '../extension/lib/stores.js';

test('rules alone: measured on the labelled offers', (t) => {
  const r = grade(TEST_OFFERS.map(readFinePrint));
  t.diagnostic(`rules: ${r.right.all}/${r.total} fully right, kind ${r.right.kind}, temporary ${r.right.temporary}, needs ${r.right.needs}`);
  for (const w of r.wrong) t.diagnostic(`missed: ${w.title} ${JSON.stringify(w.got)}`);
  assert.ok(r.right.all >= 14);
  // A clean offer must never be given a catch.
  TEST_OFFERS.forEach((o) => { if (!o.answer.needs.length && !o.answer.temporary) assert.equal(catchLine(readFinePrint(o)), null, o.title); });
});

test('the AI can add a catch but not remove one, or turn an add-on into a game', () => {
  const rules = { kind: 'add-on', temporary: false, needs: ['base game'], genre: null };
  const c = combine(rules, { kind: 'game', temporary: true, needs: ['extra account'], genre: 'racing' });
  assert.deepEqual(c, { kind: 'add-on', temporary: true, needs: ['base game', 'extra account'], genre: 'racing' });
  assert.equal(combine(rules, null), rules);
});

test('bad AI answers are thrown away', () => {
  for (const bad of ['', 'Sure! Here you go', '{}', '{"kind":"free money","temporary":false,"needs":[]}', 'null']) assert.equal(checkAnswer(bad), null);
  assert.deepEqual(checkAnswer('{"kind":"game","temporary":false,"needs":["base game","your password"],"genre":"x"}'), { kind: 'game', temporary: false, needs: ['base game'], genre: null });
});

test('AI status and one clean session per offer', async () => {
  assert.equal(await aiStatus(undefined), 'unavailable');
  assert.equal(await aiStatus({ availability: async () => 'downloadable' }), 'download');
  assert.equal(await aiStatus({ availability: async () => 'downloading' }), 'downloading');
  assert.equal(await aiStatus({ availability: async () => { throw new Error('x'); } }), 'unavailable');
  let open = 0, options;
  const session = { prompt: async (_, o) => { options = o; return '{"kind":"game","temporary":false,"needs":[],"genre":"cozy"}'; }, destroy: () => { open--; } };
  const reader = await openReader({ model: { create: async () => ({ clone: async () => { open++; return session; }, destroy() {} }) } });
  assert.equal((await reader.read({ title: 'A', type: 'Game', text: 'b' })).genre, 'cozy');
  assert.equal(open, 0);
  assert.ok(options.responseConstraint);
});

test('the list: stores, sections, expired offers and order', () => {
  const now = Date.parse('2026-12-24T18:00:00Z');
  const offer = (id, o) => ({ id, title: id, stores: ['steam'], endsAt: null, endDay: null, startsAt: null, worth: 5, beta: false, print: { kind: 'game', temporary: false, needs: [], genre: null }, ...o });
  const all = [
    offer('catch', { print: { kind: 'game', temporary: false, needs: ['reward points'], genre: null }, endDay: '2026-12-25' }),
    offer('later'), offer('soon', { endsAt: now + 1000 }), offer('over', { endsAt: now - 1 }), offer('phone', { stores: ['mobile'] }),
    offer('next', { startsAt: now + 1000, endsAt: now + 9000 }), offer('dlc', { print: { kind: 'add-on', temporary: false, needs: [], genre: null } }),
  ];
  const r = arrange(all, DEFAULTS, {}, now);
  assert.deepEqual(r.games.map((g) => g.id), ['soon', 'later', 'catch']);
  assert.deepEqual([r.addons.length, r.next.length], [1, 1]);
  assert.equal(arrange(all, { ...DEFAULTS, addons: false }, {}, now).addons.length, 0);
  assert.equal(arrange(all, DEFAULTS, { later: { kind: 'trial', temporary: true, needs: [], genre: null } }, now).games.length, 2);
});

test('the demo runs the same popup page as the extension', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = async (f) => (await readFile(new URL(`../${f}`, import.meta.url), 'utf8')).match(/<body>[\s\S]*<\/body>/)[0];
  assert.equal(await read('demo/popup.html'), await read('extension/popup.html'));
});

test('new games count once, whichever feed names them', () => {
  const games = [{ title: 'Moss Garden' }, { title: 'Copper Rails' }];
  assert.equal(unseen(games, undefined).length, 2);
  const seen = remember(undefined, games);
  assert.equal(unseen([{ title: 'Moss Garden (Epic Games) Giveaway' }, { title: 'Quiet Forest' }], seen).length, 1);
  assert.equal(remember(Array.from({ length: 700 }, (_, i) => `g${i}`), games).length, 600);
});

test('reading saves as it goes, skips finished offers and gives up if nothing works', async () => {
  const saved = { ai: { a: { kind: 'game' } } };
  const storage = { get: async () => structuredClone(saved), set: async (o) => Object.assign(saved, o) };
  const offers = ['a', 'b', 'c'].map((id) => ({ id, text: 'x' }));
  const r = await readAll({ read: async (o) => { if (o.id === 'c') throw new Error('x'); return { kind: 'trial' }; } }, offers, storage);
  assert.deepEqual(r, { done: 1, failed: 1, total: 2 });
  assert.deepEqual(Object.keys(saved.ai), ['a', 'b']);
  let tries = 0;
  await readAll({ read: async () => { tries++; return null; } }, Array.from({ length: 50 }, (_, i) => ({ id: `z${i}`, text: 'x' })), storage);
  assert.equal(tries, 5);
});
