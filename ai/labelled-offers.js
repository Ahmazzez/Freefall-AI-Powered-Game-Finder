// Invented offers with the right answers, written to copy the ways real listings hide a
// catch. PRACTICE_OFFERS were looked at while improving the rules and the AI's instructions.
// FINAL_OFFERS were written before the AI's current instructions were first run, and must not be
// used to improve anything: they are how we know it works on wording nobody tuned for.
const o = (title, type, text, kind, temporary, needs = []) => ({ title, type, text, answer: { kind, temporary, needs } });
export const PRACTICE_OFFERS = [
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

export const FINAL_OFFERS = [
  o('Saltwind', 'Game', 'Sail between islands and trade spices. 100% off on Steam through December 30. Once it is in your library it stays there.', 'game', false),
  o('Clocktower Heist', 'Game', 'Epic is giving this stealth game away until Thursday morning. Log in, press Get, done.', 'game', false),
  o('Mushroom Post', 'Game', 'Name your own price, including nothing at all, over on itch.io. No account needed to download.', 'game', false),
  o('Hexgrid Wars', 'Game', 'Pick up a Steam key from the GameVault site. You have to register there and confirm your email before a key is shown.', 'game', false, ['extra account']),
  o('Pinball Planet', 'Game', 'Keys unlock for 15 loyalty points. Earn them by checking in to the community site each day.', 'game', false, ['reward points']),
  o('Obsidian Legion', 'Game', 'Jump into the complete campaign this weekend at no charge. The game locks again on Monday, but your save carries over if you buy.', 'trial', true),
  o('Rooftop Runner', 'Game', 'Ten hours of play on the house. When the clock runs out you can purchase the game to carry on.', 'trial', true),
  o('Winter Village Sim', 'Game', 'The developers are celebrating their anniversary by making the game free for one day. Add it now and it is yours for good.', 'game', false),
  o('Dungeon Letters', 'Game', 'Typing meets role-playing. Get it for nothing on GOG, just subscribe to the GOG newsletter if you want to hear about more.', 'game', false),
  o('Kart Kingdom', 'Game', 'Connect your Discord account on the promo page and the bot will send you a key for the game.', 'game', false, ['extra account']),
  o('Space Farm Deluxe', 'Game', 'Was $19.99, now $0.00 on the Epic Games Store. Holiday gift number six.', 'game', false),
  o('Signal Lost', 'Game', 'A short horror story about a radio station. Free forever starting today, says the solo developer.', 'game', false),
  o('Titan Forge: Ashen Realm', 'DLC', 'A new region with six quests. It will not launch unless Titan Forge is on your account.', 'add-on', false, ['base game']),
  o('Rail Baron: Alpine Route', 'DLC', 'Forty kilometres of mountain track. Owners of Rail Baron can add it at no cost until January 6.', 'add-on', false, ['base game']),
  o('Fable Quest Prologue', 'DLC', 'This side story runs by itself, so you can play it even if you have never bought Fable Quest.', 'add-on', false),
  o('Blade Circuit Starter Weapons', 'DLC', 'Four weapons for people making their first account. If you have played before, the code will not work.', 'in-game items', false, ['new players only']),
  o('Skate Union Hoodie', 'DLC', 'Dress your skater in the winter hoodie. Sign up with PromoHub to see your code.', 'in-game items', false, ['extra account']),
  o('Empire Online Gold Rush', 'DLC', 'Doubles the gold you earn for the next week once activated.', 'in-game items', true),
  o('Warband Mounts Bundle', 'DLC', 'Two horses and a saddle for your hero. Spend 30 arena credits to unlock the code.', 'in-game items', false, ['reward points']),
  o('City Planner: Harbor Set', 'DLC', 'Adds docks, cranes and ferries. City Planner itself is sold separately.', 'add-on', false, ['base game']),
  o('Phantom Squad Welcome Crate', 'DLC', 'Reserved for recruits who have not logged in before. Holds a camo, a banner and 500 coins.', 'in-game items', false, ['new players only']),
  o('Mystic Match VIP Pass', 'DLC', 'Enjoy VIP perks for fourteen days, then your account goes back to normal.', 'in-game items', true),
  o('Deep Sea Diver: Coral Maps', 'DLC', 'Three extra maps, free to claim on Steam this month. You must have the main game to load them.', 'add-on', false, ['base game']),
  o('Galaxy Traders Soundtrack Stage', 'DLC', 'A playable music level and the full soundtrack, a thank you from the team. Nothing else is needed.', 'add-on', false),
];

/** How often an answer was exactly right, field by field. */
export function grade(answers, offers = PRACTICE_OFFERS) {
  const right = { kind: 0, temporary: 0, needs: 0, all: 0 };
  const wrong = [];
  offers.forEach((t, i) => {
    const a = answers[i] ?? {};
    const ok = {
      kind: a.kind === t.answer.kind, temporary: a.temporary === t.answer.temporary,
      needs: JSON.stringify([...(a.needs ?? ['?'])].sort()) === JSON.stringify([...t.answer.needs].sort()),
    };
    for (const k of Object.keys(ok)) right[k] += ok[k];
    if (Object.values(ok).every(Boolean)) right.all++; else wrong.push({ title: t.title, expected: t.answer, got: a });
  });
  return { total: offers.length, right, wrong };
}
