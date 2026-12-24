// Invented offers with the right answers, written to copy the ways real listings hide a
// catch. Used to measure the rules (npm test) and the AI (ai-check.html in the extension).
const o = (title, type, text, kind, temporary, needs = []) => ({ title, type, text, answer: { kind, temporary, needs } });
export const TEST_OFFERS = [
  o('Lantern Bay', 'Game', 'A slow fishing adventure. Free to keep on the Epic Games Store until January 3. Sign in to your Epic account and click Get.', 'game', false),
  o('Copper Rails', 'Game', 'Grab this train puzzle game free for 24 hours only! Log in to your Steam account and add it to your library.', 'game', false),
  o('Night Orchard', 'Game', 'Free this week on IndieGala. Login into your free IndieGala account and click Add to Your Library.', 'game', false),
  o('Pebble Knight', 'Game', 'Claim free Steam keys! Please note 10 ARP are needed to unlock a key. Log in to your free Alienware Arena account.', 'game', false, ['reward points', 'extra account']),
  o('Star Courier', 'Game', 'Play for free until Sunday. If you like it, buy it at 40% off and keep your progress.', 'trial', true),
  o('Tidebreaker', 'Game', 'Free weekend on Steam! Download and play the full game from Thursday to Monday.', 'trial', true),
  o('Harbor Tycoon: Lighthouse Pack', 'DLC', 'New lighthouse buildings, free to keep on Steam. Base game required.', 'add-on', false, ['base game']),
  o('Rally North: Winter Express', 'DLC', 'Free to keep, and the base game is not required to play this one.', 'add-on', false),
  o('Tank Yard Holiday Code', 'DLC', 'Redeem the bonus code to unlock a premium heavy tank for 7 days! Log in to your free Alienware Arena account to get it.', 'in-game items', true, ['extra account']),
  o('Sea Legion Starter Fleet', 'DLC', 'Pick one of five warships and keep it forever. New players only!', 'add-on', false, ['new players only']),
  o('Drift City Neon Outfit Key', 'DLC', 'Unlock the neon outfit. Requires 5 reward points to claim. Points are earned by visiting daily.', 'in-game items', false, ['reward points']),
  o('Hollow Gate Bloodstones', 'DLC', 'Get 100,000 bloodstones of in-game currency. Register for a free GameHub account, then redeem the key.', 'in-game items', false, ['extra account']),
  o('Skyfarer: Captain Pack', 'DLC', 'You will need to own Skyfarer on Steam before you can use this character.', 'add-on', false, ['base game']),
  o('Dune Racer Welcome Bikes', 'DLC', 'Three bikes, free on Steam. Install the base game first.', 'add-on', false, ['base game']),
  o('Quiet Forest', 'Game', 'A cozy game about restoring a woodland. Download it free on itch.io before the offer ends in 3 days.', 'game', false),
  o('Mecha League VIP', 'DLC', 'Three days of premium account time for every pilot, on the house.', 'in-game items', true),
  o('Ember Tactics', 'Game', 'Yours to keep once claimed. Create a free Ubisoft account or use an existing one, then launch it from Ubisoft Connect.', 'game', false),
  o('Frost Harvest', 'Game', 'Join the newsletter and link your Twitch account to receive a Steam key for the complete game.', 'game', false, ['extra account']),
  o('Vault Runners Anniversary Set', 'DLC', 'Celebrate with a cape and a hat for your runner. The free-to-play base game is needed.', 'in-game items', false, ['base game']),
  o('Orbit Kitchen', 'Game', 'Try the first two hours at no cost. After that you will be asked to buy it.', 'trial', true),
  o('Paper Kingdom', 'Game', 'Free on GOG for the holidays. No DRM, no strings. It stays in your library.', 'game', false),
  o('Arena Kings Season Pass', 'DLC', 'Existing accounts are not eligible. Sign up today and the season pass is yours.', 'add-on', false, ['new players only']),
  o('Moonlit Post', 'Game', 'Spend 50 loyalty points in the rewards shop to receive this full game on Steam.', 'game', false, ['reward points']),
  o('Garden Defense Mega Bundle', 'DLC', 'Adds twelve maps. Only works if you already have Garden Defense installed.', 'add-on', false, ['base game']),
];

/** How often an answer was exactly right, field by field. */
export function grade(answers) {
  const right = { kind: 0, temporary: 0, needs: 0, all: 0 };
  const wrong = [];
  TEST_OFFERS.forEach((t, i) => {
    const a = answers[i] ?? {};
    const ok = {
      kind: a.kind === t.answer.kind, temporary: a.temporary === t.answer.temporary,
      needs: JSON.stringify([...(a.needs ?? ['?'])].sort()) === JSON.stringify([...t.answer.needs].sort()),
    };
    for (const k of Object.keys(ok)) right[k] += ok[k];
    if (Object.values(ok).every(Boolean)) right.all++; else wrong.push({ title: t.title, expected: t.answer, got: a });
  });
  return { total: TEST_OFFERS.length, right, wrong };
}
