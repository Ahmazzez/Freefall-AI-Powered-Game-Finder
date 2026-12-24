import test from 'node:test';
import assert from 'node:assert/strict';
import { catchLine, combine, readFinePrint } from '../extension/lib/fineprint.js';
import { FINAL_OFFERS, grade, PRACTICE_OFFERS as TEST_OFFERS } from '../ai/labelled-offers.js';
import { checkAnswer, checkAnswers, fetchAnswers, offerCode } from '../extension/lib/answers.js';
import { readMany, readOffer, verify } from '../ai/reader.js';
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
const reply = (answer, status = 200) => ({ ok: status < 400, status, text: async () => 'no',
  json: async () => ({ message: { content: typeof answer === 'string' ? answer : JSON.stringify(answer) } }) });
const model = 'small-model';
const noCatch = { other_game_quote: '', points_quote: '', account_site: '', account_quote: '', new_players_quote: '', stops_working_quote: '', only_items: false, genre: 'cozy' };
const longText = (s) => `${s} `.repeat(10);

test('only known words are accepted from the AI or the published file', () => {
  for (const bad of [null, {}, 'game', { kind: 'free money', temporary: false, needs: [] }, { kind: 'game', temporary: 'no', needs: [] }]) assert.equal(checkAnswer(bad), null);
  assert.deepEqual(checkAnswer({ kind: 'game', temporary: false, needs: ['base game', 'your password'], genre: 'x' }), { kind: 'game', temporary: false, needs: ['base game'], genre: null });
  assert.deepEqual(Object.keys(checkAnswers({ version: 2, answers: { abc: good, '<img>': good, def: { kind: 'x' } } })), ['abc']);
});

test('an answer only applies to the exact wording that was read', () => {
  assert.equal(offerCode({ text: 'Free to keep' }), offerCode({ text: 'Free to keep' }));
  assert.notEqual(offerCode({ text: 'Free to keep' }), offerCode({ text: 'Free to keep.' }));
  assert.match(offerCode({ text: 'é漢' }), /^[0-9a-z]{1,12}$/);
});

test('missing answers never break the extension', async () => {
  assert.deepEqual(await fetchAnswers({ fetchImpl: async () => ({ ok: true, json: async () => ({ version: 2, updated: 'x', answers: { abc: good } }) }) }), { answers: { abc: good }, updated: null });
  assert.equal(await fetchAnswers({ fetchImpl: async () => ({ ok: false, status: 404 }) }), null);
  assert.equal(await fetchAnswers({ fetchImpl: async () => { throw new Error('offline'); } }), null);
});

test('reading: one offer per request, survives nonsense, gives up when broken, stops on time', async () => {
  const one = await readOffer({ title: 'A', type: 'Game', text: 'x' }, { model, fetchImpl: async (_, o) => {
    const body = JSON.parse(o.body);
    assert.deepEqual(JSON.parse(body.messages.at(-1).content), { title: 'A', listed_as: 'Game', text: 'x' });
    assert.ok(body.format);
    return reply(noCatch);
  } });
  assert.deepEqual(one, good);
  assert.equal(await readOffer({ text: 'x' }, { model, fetchImpl: async () => reply('Sure!') }), null);
  const offers = Array(100).fill({ text: 'x' });
  let tries = 0;
  const broken = await readMany(offers, { model, fetchImpl: async () => { tries++; return reply('', 500); } });
  assert.equal(tries, 5);
  assert.match(broken.lastError.message, /500/);
  let clock = 0;
  const timed = await readMany(offers, { model, fetchImpl: async () => { clock += 60_000; return reply(noCatch); } }, { minutes: 10, now: () => clock });
  assert.equal(timed.good, 11);
});

test('the job reads each offer once, forgets finished ones and keeps them if a feed is down', async () => {
  const offers = ['one', 'two'].map((t) => ({ title: t, type: 'Game', text: longText(t) }));
  let calls = 0;
  const fetchImpl = async () => { calls++; return reply(noCatch); };
  const setup = { model };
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

test('a catch needs proof: the quote must be in the listing and fit the claim', () => {
  const offer = { title: 'Copper Rails', type: 'Game', text: 'Free for 24 hours only! Claim it before Friday. Log in to your Steam account.' };
  const needs = (raw, o = offer) => verify({ ...noCatch, ...raw }, o);
  assert.deepEqual(needs({ other_game_quote: 'You must own Rail Baron' }).needs, [], 'invented quote');
  assert.equal(needs({ stops_working_quote: 'Claim it before Friday' }).temporary, false, 'a deadline is not an expiry');
  assert.deepEqual(needs({ account_site: 'Steam', account_quote: 'Log in to your Steam account' }).needs, [], 'the store itself');
  const dlc = { title: 'X', type: 'DLC', text: 'The base game is not required. Link your Twitch account, then enjoy 3 days of premium access.' };
  const r = needs({ other_game_quote: 'The base game is not required', account_site: 'Twitch', account_quote: 'link your twitch account', stops_working_quote: '3 days of premium access', only_items: true }, dlc);
  assert.deepEqual(r, { kind: 'in-game items', temporary: true, needs: ['extra account'], genre: 'cozy' });
  assert.equal(verify(null, offer), null);
});

test('rules alone on the final offers', (t) => {
  const r = grade(FINAL_OFFERS.map(readFinePrint), FINAL_OFFERS);
  t.diagnostic(`rules on final offers: ${r.right.all}/${r.total}`);
  assert.equal(FINAL_OFFERS.length, 24);
  assert.equal(new Set([...FINAL_OFFERS, ...TEST_OFFERS].map((o) => o.title)).size, 48);
});
