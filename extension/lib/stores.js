// The stores a person can switch on or off. `cheapshark` lists that service's store numbers.
export const STORES = [
  { id: 'steam', name: 'Steam', cheapshark: [1] },
  { id: 'epic', name: 'Epic Games', cheapshark: [25] },
  { id: 'gog', name: 'GOG', cheapshark: [7] },
  { id: 'itch', name: 'itch.io', cheapshark: [] },
  { id: 'indiegala', name: 'IndieGala', cheapshark: [30] },
  { id: 'fanatical', name: 'Fanatical', cheapshark: [15] },
  { id: 'gmg', name: 'Green Man Gaming', cheapshark: [3] },
  { id: 'ubisoft', name: 'Ubisoft', cheapshark: [13] },
  { id: 'other', name: 'Other PC stores', cheapshark: [2, 21, 23, 27, 32, 35] },
  { id: 'mobile', name: 'Phone and console', cheapshark: [] },
];
export const storeName = (id) => STORES.find((s) => s.id === id)?.name ?? 'Other';
export const storeFromCheapshark = (n) => STORES.find((s) => s.cheapshark.includes(Number(n)))?.id ?? 'other';

export const DEFAULTS = {
  stores: STORES.filter((s) => s.id !== 'mobile').map((s) => s.id),
  sales: true,
  minOff: 75,
  maxOff: 95,
  wellReviewed: true,
  addons: true,
  badge: true,
  notify: true,
};

/** Settings come back from storage, so check them before use. */
export function cleanSettings(saved = {}) {
  const s = { ...DEFAULTS };
  for (const k of ['sales', 'wellReviewed', 'addons', 'badge', 'notify']) if (typeof saved?.[k] === 'boolean') s[k] = saved[k];
  if (Array.isArray(saved?.stores)) s.stores = STORES.map((x) => x.id).filter((id) => saved.stores.includes(id));
  const pct = (v, d) => (Number.isFinite(v) ? Math.min(99, Math.max(10, Math.round(v))) : d);
  const [a, b] = [pct(saved?.minOff, s.minOff), pct(saved?.maxOff, s.maxOff)];
  s.minOff = Math.min(a, b);
  s.maxOff = Math.max(a, b);
  return s;
}
