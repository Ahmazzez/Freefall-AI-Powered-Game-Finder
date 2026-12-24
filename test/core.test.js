import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchFree, merge, parseEpic, parseGamerPower, safeUrl, titleKey } from '../extension/lib/free.js';
import { fetchSales, parseDeals } from '../extension/lib/sales.js';
import { cleanSettings, DEFAULTS } from '../extension/lib/stores.js';

const NOW = Date.parse('2026-12-24T18:00:00Z');
const gp = (o) => ({ id: 1, title: 'Moss Garden (Epic Games) Giveaway', worth: '$9.99', thumbnail: 'https://www.gamerpower.com/x.jpg', description: 'Free to keep.', instructions: 'Sign in to your Epic account.',
  open_giveaway_url: 'https://www.gamerpower.com/open/moss', type: 'Game', platforms: 'PC, Epic Games Store', end_date: '2026-12-31 23:59:00', status: 'Active', ...o });
const epicGame = (o, from = '2026-12-24T16:00:00Z', to = '2026-12-25T16:00:00Z', pct = 0) => ({ id: 'a', title: 'Moss Garden', productSlug: 'moss-garden', keyImages: [], price: { totalPrice: { originalPrice: 0, currencyCode: 'CAD' } },
  promotions: { promotionalOffers: [{ promotionalOffers: [{ startDate: from, endDate: to, discountSetting: { discountPercentage: pct } }] }], upcomingPromotionalOffers: [] }, ...o });
const wrap = (...elements) => ({ data: { Catalog: { searchStore: { elements } } } });

test('GamerPower: title, stores, worth and stale listings', () => {
  const [o] = parseGamerPower([gp()], NOW);
  assert.equal(o.title, 'Moss Garden');
  assert.deepEqual(o.stores, ['epic']);
  assert.equal(o.worth, 9.99);
  assert.equal(parseGamerPower([gp({ end_date: '2026-05-15 23:59:00' })], NOW).length, 0);
  assert.equal(parseGamerPower([gp({ end_date: 'N/A', worth: 'N/A' })], NOW)[0].endDay, null);
  assert.deepEqual(parseGamerPower([gp({ platforms: 'Epic Games Store, Android, iOS' })], NOW)[0].stores, ['mobile']);
  assert.deepEqual(parseGamerPower([gp({ platforms: 'PC, DRM-Free', description: 'Free on IndieGala!' })], NOW)[0].stores, ['indiegala']);
});

test('titles lose store names but keep real words', () => {
  assert.equal(titleKey('Moss Garden (Steam) Key Giveaway'), titleKey('Moss Garden'));
  assert.equal(titleKey('Riverbike 6 Welcome Pack Steam Key Giveaway'), 'riverbike6welcomepack');
  assert.notEqual(titleKey('Steam Engine Simulator'), titleKey('Engine Simulator'));
});

test('Epic: current, upcoming, ordinary sales and missing pages', () => {
  const [now] = parseEpic(wrap(epicGame()), NOW);
  assert.equal(now.startsAt, null);
  assert.equal(now.url, 'https://store.epicgames.com/p/moss-garden');
  const [later] = parseEpic(wrap(epicGame({ title: 'Mystery Game', productSlug: '[]' }, '2026-12-25T16:00:00Z', '2026-12-26T16:00:00Z')), NOW);
  assert.ok(later.startsAt > NOW);
  assert.equal(later.url, 'https://store.epicgames.com/free-games');
  assert.equal(parseEpic(wrap(epicGame({}, undefined, undefined, 50)), NOW).length, 0);
  assert.equal(parseEpic(wrap(epicGame({ promotions: null })), NOW).length, 0);
});

test('the same game from both feeds becomes one offer', () => {
  const out = merge(parseEpic(wrap(epicGame()), NOW), parseGamerPower([gp()], NOW));
  assert.equal(out.length, 1);
  assert.equal(out[0].worth, 9.99);
  assert.ok(out[0].endsAt);
  const two = merge(parseEpic(wrap(epicGame()), NOW), parseGamerPower([gp({ platforms: 'PC, Steam' })], NOW));
  assert.equal(two.length, 2, 'different stores stay separate');
});

test('one source failing still works; both failing explains itself', async () => {
  const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
  const half = await fetchFree({ now: NOW, fetchImpl: async (u) => (u.includes('epic') ? reply(null, 503) : reply([gp()])) });
  assert.equal(half.offers.length, 1);
  assert.deepEqual(half.problems, ['Epic Games']);
  await assert.rejects(fetchFree({ fetchImpl: async () => { throw new Error('offline'); } }), /Check your connection/);
});

test('only expected https links are allowed', () => {
  assert.equal(safeUrl('javascript:alert(1)', ['gamerpower.com']), null);
  assert.equal(safeUrl('https://gamerpower.com.evil.example/', ['gamerpower.com']), null);
  assert.equal(safeUrl('http://www.gamerpower.com/', ['gamerpower.com']), null);
  assert.equal(parseGamerPower([gp({ open_giveaway_url: 'https://evil.example' })], NOW).length, 0);
  assert.equal(parseDeals([{ title: 'x', dealID: '"><script>', savings: '80', salePrice: '1', normalPrice: '5' }]).length, 0);
});

/** A pretend CheapShark with 3,000 games, from 100% off down. */
function fakeStore(size = 3000) {
  const all = Array.from({ length: size }, (_, i) => {
    const off = 100 - (i * 90) / size;
    return { title: `Game ${i}`, dealID: `d${i}`, storeID: '1', savings: String(off), normalPrice: '20.00', salePrice: String(20 * (1 - off / 100)), steamRatingPercent: String(70 + (i % 30)), steamRatingCount: '500' };
  });
  let calls = 0;
  const fetchImpl = async (u) => {
    calls++;
    const q = new URL(u).searchParams;
    const n = Number(q.get('pageNumber')), sorted = q.get('sortBy') === 'Savings' ? all : [...all].sort((a, b) => b.steamRatingPercent - a.steamRatingPercent);
    if (n * 60 >= size) return { ok: false, status: 400, json: async () => { throw new Error('text'); } };
    return { ok: true, status: 200, json: async () => sorted.slice(n * 60, n * 60 + 60) };
  };
  return { fetchImpl, calls: () => calls };
}

test('sales: every result is inside the range, with few requests', async () => {
  for (const [minOff, maxOff] of [[80, 90], [90, 99], [50, 60], [10, 20], [75, 75]]) {
    for (const size of [3000, 700, 40]) {
      const store = fakeStore(size);
      const out = await fetchSales({ ...DEFAULTS, minOff, maxOff }, store);
      assert.ok(out.every((d) => d.off >= minOff && d.off <= maxOff), `${minOff}-${maxOff}`);
      if (size === 3000) assert.ok(out.length >= 20, `${minOff}-${maxOff} found ${out.length}`);
      assert.ok(store.calls() <= 11, `${store.calls()} requests`);
    }
  }
});

test('sales: busy server is reported, and the cheapest store wins', async () => {
  await assert.rejects(fetchSales(DEFAULTS, { fetchImpl: async () => ({ ok: false, status: 429 }) }), /few minutes/);
  const d = (dealID, storeID, salePrice) => ({ title: 'Same Game', dealID, storeID, savings: '80', salePrice, normalPrice: '20', steamRatingPercent: '90', steamRatingCount: '100' });
  const out = await fetchSales(DEFAULTS, { fetchImpl: async () => ({ ok: true, status: 200, json: async () => [d('a', '1', '4.00'), d('b', '7', '3.50')] }) });
  assert.equal(out.length, 1);
  assert.equal(out[0].store, 'gog');
});

test('settings are repaired if damaged', () => {
  assert.deepEqual(cleanSettings(undefined), DEFAULTS);
  const s = cleanSettings({ minOff: 95, maxOff: 60, stores: ['steam', 'nope'], sales: 'yes' });
  assert.deepEqual([s.minOff, s.maxOff, s.stores, s.sales], [60, 95, ['steam'], true]);
});
