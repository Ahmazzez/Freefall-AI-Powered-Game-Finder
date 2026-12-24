// Finds free offers. Two sources:
//   GamerPower: a documented public feed covering every store. Its terms ask for a link back.
//   Epic: the list behind Epic's own free games page, for exact end times and what's next.
// If one source is down, the other still works.
import { readFinePrint } from './fineprint.js';

const GAMERPOWER = 'https://www.gamerpower.com/api/giveaways';
const EPIC = 'https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US';

/** Only ever open ordinary web links on the sites we expect. */
export function safeUrl(url, hosts) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`)) ? u.href : null;
  } catch { return null; }
}

const tidyTitle = (t) => String(t).replace(/\s*\((?:epic games(?: store)?|steam|gog|itch\.?io|indiegala|mobile|pc)\)/gi, '')
  .replace(/\s+(?:steam |epic )?(?:dlc )?(?:key )?giveaway$/i, '').replace(/\s+\(?(?:steam|dlc)\)?$/i, '').trim();

export const titleKey = (t) => tidyTitle(t).toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');

function gamerpowerStores(g) {
  const p = String(g.platforms ?? '');
  const out = [];
  if (/steam/i.test(p)) out.push('steam');
  if (/epic/i.test(p)) out.push('epic');
  if (/\bgog\b/i.test(p)) out.push('gog');
  if (/itch/i.test(p)) out.push('itch');
  if (/indiegala/i.test(`${g.title} ${g.description}`)) out.push('indiegala');
  const onPc = /\bPC\b/.test(p) || (out.length && !/android|ios|playstation|xbox|switch/i.test(p));
  if (!onPc) return ['mobile'];
  return out.length ? out : ['other'];
}

export function parseGamerPower(list, now = Date.now()) {
  if (!Array.isArray(list)) return [];
  return list.flatMap((g) => {
    if (!g?.title || (g.status && g.status !== 'Active')) return [];
    const url = safeUrl(g.open_giveaway_url, ['gamerpower.com']);
    if (!url) return [];
    // The feed gives a date and clock time without a time zone, so treat it as a day.
    const day = /^\d{4}-\d{2}-\d{2}/.exec(g.end_date ?? '')?.[0] ?? null;
    if (day && Date.parse(`${day}T23:59:59Z`) + 43_200_000 < now) return []; // stale listing
    const worth = Number(/^\$(\d+(?:\.\d+)?)$/.exec(g.worth ?? '')?.[1]) || null;
    const text = `${g.description ?? ''}\n${g.instructions ?? ''}`.slice(0, 2500);
    const title = tidyTitle(g.title);
    return [{
      id: `gp-${Number(g.id)}`, title, stores: gamerpowerStores(g), url, worth, endDay: day, endsAt: null, startsAt: null,
      image: safeUrl(g.thumbnail, ['gamerpower.com']), text, type: String(g.type ?? ''), beta: /early access|beta/i.test(g.type ?? ''),
      print: readFinePrint({ title, type: g.type, text }),
    }];
  });
}

export function parseEpic(data, now = Date.now()) {
  const games = data?.data?.Catalog?.searchStore?.elements;
  if (!Array.isArray(games)) return [];
  return games.flatMap((g) => {
    const windows = ['promotionalOffers', 'upcomingPromotionalOffers']
      .flatMap((k) => g.promotions?.[k] ?? []).flatMap((x) => x.promotionalOffers ?? [])
      // Epic lists ordinary sales here too. A percentage of 0 means "pay 0%", which is free.
      .filter((o) => o.discountSetting?.discountPercentage === 0)
      .map((o) => ({ from: Date.parse(o.startDate), to: Date.parse(o.endDate) }))
      .filter((o) => o.from < o.to && o.to > now)
      .sort((a, b) => a.from - b.from);
    if (!g.title || !windows.length) return [];
    const [{ from, to }] = windows;
    const slug = [g.catalogNs?.mappings?.[0]?.pageSlug, g.offerMappings?.[0]?.pageSlug, g.productSlug]
      .find((s) => /^[\w-]+(?:\/home)?$/.test(s ?? ''))?.replace(/\/home$/, '');
    const cents = g.price?.totalPrice?.originalPrice;
    const image = (g.keyImages ?? []).find((i) => /wide/i.test(i.type))?.url;
    return [{
      id: `epic-${g.id}`, title: g.title, stores: ['epic'], worth: g.price?.totalPrice?.currencyCode === 'USD' && cents ? cents / 100 : null,
      url: slug && from <= now ? `https://store.epicgames.com/p/${slug}` : 'https://store.epicgames.com/free-games',
      endDay: null, endsAt: to, startsAt: from > now ? from : null, image: safeUrl(image, ['epicgames.com']),
      text: g.description ?? '', type: 'Game', beta: false, print: readFinePrint({ title: g.title, type: 'Game', text: '' }),
    }];
  });
}

/** The same game often appears in both feeds. Keep one, with the best details from each. */
export function merge(...lists) {
  const byKey = new Map();
  for (const o of lists.flat()) {
    const key = `${titleKey(o.title)}|${o.startsAt ? 'later' : 'now'}`;
    const same = byKey.get(key);
    if (!same || !same.stores.some((s) => o.stores.includes(s))) {
      byKey.set(same ? `${key}|${o.stores[0]}` : key, o);
      continue;
    }
    byKey.set(key, {
      ...same, stores: [...new Set([...same.stores, ...o.stores])], worth: same.worth ?? o.worth, endsAt: same.endsAt ?? o.endsAt,
      endDay: same.endDay ?? o.endDay, image: same.image ?? o.image,
      text: same.text.length >= o.text.length ? same.text : o.text, print: same.text.length >= o.text.length ? same.print : o.print,
    });
  }
  return [...byKey.values()];
}

async function getJson(url, fetchImpl) {
  const res = await fetchImpl(url, { credentials: 'omit', signal: AbortSignal.timeout(20_000) });
  if (res.status === 201) return []; // GamerPower's way of saying "nothing right now"
  if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  return res.json();
}

export async function fetchFree({ fetchImpl = fetch, now = Date.now() } = {}) {
  const [epic, gp] = await Promise.allSettled([
    getJson(EPIC, fetchImpl).then((d) => parseEpic(d, now)),
    getJson(GAMERPOWER, fetchImpl).then((d) => parseGamerPower(d, now)),
  ]);
  const problems = [];
  if (epic.status === 'rejected') problems.push('Epic Games');
  if (gp.status === 'rejected') problems.push('GamerPower');
  if (problems.length === 2) throw new Error("Couldn't reach the free game lists. Check your connection and try again.");
  return { offers: merge(epic.value ?? [], gp.value ?? []), problems };
}
