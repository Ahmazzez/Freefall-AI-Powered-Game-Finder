// Stands in for Chrome and the game stores, so the real popup can run on an ordinary web
// page with invented games. Nothing here ships in the extension.
(() => {
  const saved = {};
  window.chrome = { storage: { local: {
    async get(keys) { return Object.fromEntries([keys].flat().filter((k) => k in saved).map((k) => [k, structuredClone(saved[k])])); },
    async set(o) { Object.assign(saved, structuredClone(o)); },
  } } };

  const day = (n) => new Date(Date.now() + n * 86_400_000).toISOString();
  const offers = [
    ['Lantern Bay', '$24.99', 'Game', 'PC, Epic Games Store', 1, 'A slow fishing adventure. Free to keep. Sign in to your Epic account and click Get.'],
    ['Copper Rails', '$14.99', 'Game', 'PC, Steam', 6, 'Train puzzles. Log in to your Steam account and add it to your library.'],
    ['Quiet Forest', '$6.99', 'Game', 'PC, Itch.io, DRM-Free', 12, 'Restore a woodland. Download it free on itch.io.'],
    ['Pebble Knight', '$9.99', 'Game', 'PC, Steam', null, 'Claim free Steam keys! 10 ARP needed. Log in to your free Alienware Arena account.'],
    ['Harbor Tycoon: Lighthouse Pack', '$5.99', 'DLC', 'PC, Steam', 9, 'New lighthouse buildings, free to keep. Base game required.'],
    ['Tank Yard Holiday Code', 'N/A', 'DLC', 'PC', 16, 'Unlock a premium heavy tank for 7 days! Log in to your free Alienware Arena account.'],
  ].map(([title, worth, type, platforms, days, description], id) => ({ id, title: `${title} Giveaway`, worth, type, platforms, description, instructions: '', status: 'Active',
    end_date: days ? `${day(days).slice(0, 10)} 23:59:00` : 'N/A', open_giveaway_url: 'https://www.gamerpower.com/', thumbnail: '' }));
  const window_ = (from, to) => [{ promotionalOffers: [{ startDate: day(from), endDate: day(to), discountSetting: { discountPercentage: 0 } }] }];
  const epic = { data: { Catalog: { searchStore: { elements: [
    { id: 'a', title: 'Lantern Bay', keyImages: [], promotions: { promotionalOffers: window_(-0.2, 0.8), upcomingPromotionalOffers: [] } },
    { id: 'b', title: 'Mystery Game', keyImages: [], promotions: { promotionalOffers: [], upcomingPromotionalOffers: window_(0.8, 1.8) } },
  ] } } } };

  const A = ['Ember', 'Frost', 'Hollow', 'Crimson', 'Paper', 'Iron', 'Velvet', 'Sunken', 'Silent', 'Neon', 'Clockwork', 'Wild'];
  const B = ['Tactics', 'Harvest', 'Gate', 'Orbit', 'Kingdom', 'Drift', 'Circuit', 'Harbor', 'Runner', 'Garden', 'Signal', 'Odyssey', 'Foundry'];
  const stores = [1, 25, 7, 15, 3, 30, 13, 2];
  const deals = Array.from({ length: 600 }, (_, i) => {
    const off = 99 - (i * 89) / 600, was = [9.99, 14.99, 19.99, 29.99, 39.99, 59.99][(i * 7) % 6];
    return { title: `${A[i % 12]} ${B[(i * 5) % 13]}${i >= 156 ? ` ${1 + Math.floor(i / 156)}` : ''}`, dealID: `demo${i}`, storeID: String(stores[(i * 3) % 8]), savings: String(off), normalPrice: String(was),
      salePrice: (was * (1 - off / 100)).toFixed(2), steamRatingPercent: String(60 + ((i * 17) % 39)), steamRatingCount: String(200 + ((i * 7919) % 30000)) };
  });
  const reply = (body) => new Response(JSON.stringify(body));
  window.fetch = async (url) => {
    await new Promise((r) => setTimeout(r, 60));
    const u = new URL(url);
    if (u.hostname.includes('epicgames')) return reply(epic);
    if (u.hostname.includes('gamerpower')) return reply(offers);
    if (u.hostname.includes('githubusercontent')) {
      const [{ offerCode }, { parseGamerPower }] = await Promise.all([import('../extension/lib/answers.js'), import('../extension/lib/free.js')]);
      const genres = { 'Lantern Bay': 'adventure', 'Copper Rails': 'puzzle', 'Quiet Forest': 'cozy', 'Pebble Knight': 'platformer' };
      return reply({ version: 2, updated: new Date(Date.now() - 2 * 3_600_000).toISOString(), answers: Object.fromEntries(parseGamerPower(offers).filter((o) => genres[o.title])
        .map((o) => [offerCode(o), { kind: 'game', temporary: false, needs: [], genre: genres[o.title] }])) });
    }
    const q = u.searchParams, wanted = q.get('storeID').split(',');
    const list = deals.filter((d) => wanted.includes(d.storeID) && Number(d.steamRatingPercent) >= Number(q.get('steamRating') ?? 0));
    if (q.get('sortBy') === 'Reviews') list.sort((a, b) => b.steamRatingPercent - a.steamRatingPercent);
    if (q.get('sortBy') === 'Deal Rating') list.sort((a, b) => b.steamRatingCount - a.steamRatingCount);
    const n = Number(q.get('pageNumber')) * 60;
    return n && n >= list.length ? new Response('Too many', { status: 400 }) : reply(list.slice(n, n + 60));
  };
  // Links in the demo go nowhere.
  addEventListener('click', (e) => { if (e.target.closest('a.offer, a.deal')) e.preventDefault(); }, true);
})();
