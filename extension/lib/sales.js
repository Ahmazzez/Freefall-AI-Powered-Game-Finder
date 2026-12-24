// Finds sales inside the person's discount range, using CheapShark's public API.
//
// CheapShark asks apps to call it when a person is looking, not on a timer, and to send
// people to stores through its own links. So this only runs from the popup, results are
// kept for an hour, and every link below goes through cheapshark.com/redirect.
import { STORES, storeFromCheapshark } from './stores.js';
import { safeUrl, titleKey } from './free.js';

const API = 'https://www.cheapshark.com/api/1.0/deals';
const PAGE = 60;
const LAST_PAGE = 50;

export function parseDeals(list) {
  if (!Array.isArray(list)) return [];
  return list.flatMap((d) => {
    const off = Number(d?.savings), price = Number(d?.salePrice), was = Number(d?.normalPrice);
    if (!d?.title || !/^[\w%.~-]+$/.test(d.dealID ?? '') || !(off >= 0 && off <= 100) || !(was > 0) || !(price >= 0)) return [];
    return [{
      id: `cs-${d.dealID}`, title: d.title, store: storeFromCheapshark(d.storeID), off: Math.floor(off + 1e-6), price, was,
      reviews: Number(d.steamRatingPercent) || null, reviewCount: Number(d.steamRatingCount) || 0,
      url: `https://www.cheapshark.com/redirect?dealID=${d.dealID}`,
      image: safeUrl(d.thumb, ['steamstatic.com', 'epicgames.com', 'cheapshark.com', 'gog.com', 'gog-statics.com', 'akamaihd.net']),
    }];
  });
}

/** Best known and best liked first: a 95% score from 20,000 people beats 100% from 12. */
export function score(d) {
  if (!d.reviews) return 0;
  return (d.reviews / 100) * Math.log10(10 + d.reviewCount);
}

export async function fetchSales(settings, { fetchImpl = fetch } = {}) {
  const ids = STORES.filter((s) => settings.stores.includes(s.id)).flatMap((s) => s.cheapshark);
  if (!ids.length) return [];

  const page = async (n, sortBy) => {
    const q = new URLSearchParams({ onSale: '1', pageSize: PAGE, pageNumber: n, sortBy, storeID: ids.join(',') });
    if (settings.wellReviewed) q.set('steamRating', '70');
    const res = await fetchImpl(`${API}?${q}`, { credentials: 'omit', signal: AbortSignal.timeout(20_000) });
    if (res.status === 429) throw new Error('The sales list is busy. Try again in a few minutes.');
    // Asking past the end gives an error message instead of an empty list.
    if (!res.ok) { if (n > 0 && res.status < 500) return []; throw new Error("Couldn't load sales. Try again in a few minutes."); }
    return parseDeals(await res.json().catch(() => []));
  };

  const inRange = (d) => d.off >= settings.minOff && d.off <= settings.maxOff && d.price > 0;
  const found = new Map();
  const keep = (list) => { for (const d of list) if (inRange(d)) found.set(d.id, d); };

  // Sorted by discount, there can be hundreds of games above the range. Jump to where the
  // range starts by halving, which takes about six requests instead of dozens.
  let lo = 0, hi = LAST_PAGE;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const list = await page(mid, 'Savings');
    keep(list);
    if (list.length && list.at(-1).off > settings.maxOff) lo = mid + 1; else hi = mid;
  }
  keep(await page(lo, 'Savings'));
  // The start of the range is all near the top discount. Popular games fill in the rest.
  for (const n of [0, 1]) keep(await page(n, 'Reviews'));
  keep(await page(0, 'Deal Rating'));

  // One entry per game: the cheapest store.
  const best = new Map();
  for (const d of found.values()) {
    const key = titleKey(d.title);
    if (!best.has(key) || d.price < best.get(key).price) best.set(key, d);
  }
  return [...best.values()].sort((a, b) => score(b) - score(a) || b.off - a.off);
}
