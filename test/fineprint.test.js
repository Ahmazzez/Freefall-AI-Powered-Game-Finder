import test from 'node:test';
import assert from 'node:assert/strict';
import { catchLine, combine, readFinePrint } from '../extension/lib/fineprint.js';
import { grade, TEST_OFFERS } from '../ai/labelled-offers.js';
import { checkAnswer, checkAnswers, fetchAnswers, offerCode } from '../extension/lib/answers.js';
import { chooseAi, KeyError, readMany, readOffer } from '../ai/reader.js';
import { update } from '../ai/update.js';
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

const good = { kind: 'game', temporary: false, needs: [], genre: 'cozy' };
const reply = (answer, status = 200, why = 'no') => {
  const text = typeof answer === 'string' ? answer : JSON.stringify(answer);
  return { ok: status < 400, status, text: async () => why, json: async () => ({
    candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text }] } }], usageMetadata: { totalTokenCount: 110 },
    content: [{ type: 'text', text }], usage: { input_tokens: 100, output_tokens: 10 },
  }) };
};
const gemini = chooseAi({ GEMINI_API_KEY: 'secret-key', ANTHROPIC_API_KEY: 'other' });
const wait = async () => {};
const longText = (s) => `${s} `.repeat(10);

test('only known words are accepted from the AI or the published file', () => {
  for (const bad of [null, {}, 'game', { kind: 'free money', temporary: false, needs: [] }, { kind: 'game', temporary: 'no', needs: [] }]) assert.equal(checkAnswer(bad), null);
  assert.deepEqual(checkAnswer({ kind: 'game', temporary: false, needs: ['base game', 'your password'], genre: 'x' }), { kind: 'game', temporary: false, needs: ['base game'], genre: null });
  assert.deepEqual(Object.keys(checkAnswers({ answers: { abc: good, '<img>': good, def: { kind: 'x' } } })), ['abc']);
});

test('an answer only applies to the exact wording that was read', () => {
  assert.equal(offerCode({ text: 'Free to keep' }), offerCode({ text: 'Free to keep' }));
  assert.notEqual(offerCode({ text: 'Free to keep' }), offerCode({ text: 'Free to keep.' }));
  assert.match(offerCode({ text: 'é漢' }), /^[0-9a-z]{1,12}$/);
});

test('missing answers never break the extension', async () => {
  assert.equal(await fetchAnswers({ fetchImpl: async () => ({ ok: false, status: 404 }) }), null);
  assert.equal(await fetchAnswers({ fetchImpl: async () => { throw new Error('offline'); } }), null);
});

test('the free AI is the default, and the key only goes in a header', async () => {
  assert.equal(gemini.model, 'gemini-3.5-flash-lite');
  assert.equal(chooseAi({ ANTHROPIC_API_KEY: 'k' }).model, 'claude-haiku-5-5');
  assert.equal(chooseAi({ GEMINI_API_KEY: '' }), null);
  for (const ai of [gemini, chooseAi({ ANTHROPIC_API_KEY: 'secret-key' })]) {
    const r = await readOffer({ title: 'A', type: 'Game', text: 'x' }, ai, { fetchImpl: async (url, o) => {
      assert.ok(!url.includes('secret-key') && !o.body.includes('secret-key') && Object.values(o.headers).includes('secret-key'));
      return reply(good);
    } });
    assert.deepEqual([r.answer, r.tokens], [good, 110]);
  }
});

test('reading: waits when busy, stops on a bad key or a used-up limit, survives nonsense', async () => {
  let calls = 0;
  const busy = await readOffer({ text: 'x' }, gemini, { wait, fetchImpl: async () => (++calls < 3 ? reply('', 503) : reply(good)) });
  assert.deepEqual([busy.answer, calls], [good, 3]);
  await assert.rejects(readMany([{ text: 'x' }], gemini, { wait, fetchImpl: async () => reply('', 400, 'API key not valid. Please pass a valid API key.') }), KeyError);
  assert.equal((await readOffer({ text: 'x' }, gemini, { fetchImpl: async () => reply('Sure!') })).answer, null);
  const offers = Array(100).fill({ text: 'x' });
  let tries = 0;
  await readMany(offers, gemini, { wait, fetchImpl: async () => { tries++; return reply('', 400); } });
  assert.equal(tries, 5);
  let sent = 0;
  const part = await readMany(offers, gemini, { wait, fetchImpl: async () => (++sent <= 20 ? reply(good) : reply('', 429)) });
  assert.deepEqual([part.good, sent], [20, 23], 'keeps what it read before the limit');
  const gaps = [];
  await readMany(offers.slice(0, 3), gemini, { wait: async (ms) => gaps.push(ms), fetchImpl: async () => reply(good) });
  assert.deepEqual(gaps, [6500, 6500]);
});

test('the job reads each offer once, forgets finished ones and keeps them if a feed is down', async () => {
  const offers = ['one', 'two'].map((t) => ({ title: t, type: 'Game', text: longText(t) }));
  let calls = 0;
  const fetchImpl = async () => { calls++; return reply(good); };
  const setup = { ai: gemini, wait };
  const first = await update({ ...setup, old: { gone: good }, offers, problems: [], fetchImpl });
  assert.deepEqual([calls, Object.keys(first.answers).length, first.answers.gone], [2, 2, undefined]);
  await update({ ...setup, old: first.answers, offers, problems: [], fetchImpl });
  assert.equal(calls, 2, 'nothing new, nothing sent');
  assert.ok((await update({ ...setup, old: { gone: good }, offers: [], problems: ['GamerPower'], fetchImpl })).answers.gone);
  const noKey = await update({ old: {}, offers, problems: [], fetchImpl });
  assert.deepEqual([noKey.answers, calls], [{}, 2]);
});

test('the list: stores, sections, expired offers and order', () => {
  const now = Date.parse('2026-12-24T18:00:00Z');
  const offer = (id, o) => ({ id, title: id, stores: ['steam'], endsAt: null, endDay: null, startsAt: null, worth: 5, beta: false, print: { kind: 'game', temporary: false, needs: [], genre: null }, ...o });
  const all = [
    offer('catch', { print: { kind: 'game', temporary: false, needs: ['reward points'], genre: null }, endDay: '2026-12-25' }),
    offer('later', { text: 'later text' }), offer('soon', { endsAt: now + 1000 }), offer('over', { endsAt: now - 1 }), offer('phone', { stores: ['mobile'] }),
    offer('next', { startsAt: now + 1000, endsAt: now + 9000 }), offer('dlc', { print: { kind: 'add-on', temporary: false, needs: [], genre: null } }),
  ];
  const r = arrange(all, DEFAULTS, {}, now);
  assert.deepEqual(r.games.map((g) => g.id), ['soon', 'later', 'catch']);
  assert.deepEqual([r.addons.length, r.next.length], [1, 1]);
  assert.equal(arrange(all, { ...DEFAULTS, addons: false }, {}, now).addons.length, 0);
  assert.equal(arrange(all, DEFAULTS, { [offerCode({ text: 'later text' })]: { kind: 'trial', temporary: true, needs: [], genre: null } }, now).games.length, 2);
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
