// Reads an offer's description and works out the catch: is it a whole game, do you keep it,
// and what do you need first? These rules always run. An AI reads the same
// text once for everyone (see answers.js) and can add to what they find.
export const KINDS = ['game', 'add-on', 'in-game items', 'trial'];
export const NEEDS = ['base game', 'reward points', 'extra account', 'new players only'];

export const STORE_ACCOUNT = /^(?:epic(?: games)?(?: store)?|steam|gog(?:\.com)?|itch\.?io|indiegala|ubisoft(?: connect)?|existing|own|free|new|store|game|your)$/i;

export function readFinePrint({ title = '', type = '', text = '' }) {
  const all = `${title}\n${text}`;
  const needs = new Set();

  const noBase = /base game (?:is |are )?not (?:required|needed)|(?:no|without the) base game/i.test(all);
  if (!noBase && /base game[^.\n]{0,60}(?:required|needed)|(?:requires?|need|own|install)[^.\n]{0,60}base game/i.test(all)) needs.add('base game');
  if (/\bARP\b|\b(?:reward|loyalty) points\b|\b\d+ points (?:are )?(?:required|needed)/i.test(all)) needs.add('reward points');
  if (/\bnew (?:players|accounts|users)(?: \w+)? only\b|\bonly (?:for|available to) new (?:players|accounts|users)\b/i.test(all)) needs.add('new players only');
  for (const [, who] of all.matchAll(/(?:log ?in(?:to)?|sign (?:in|up)|register|create|connect)\b[^.\n]{0,40}?\b(?:your|a|an)\s+(?:free )?([\w.]+(?: [\w.]+){0,3}?) account/gi)) {
    if (!STORE_ACCOUNT.test(who.trim())) needs.add('extra account');
  }

  const temporary = /free weekend|\b(?:free )?trial\b|play (?:it )?(?:for )?free until|\bfor (?:\d+|one|two|three|seven) days\b[!.]?(?! only)/i.test(all)
    && !/keep (?:it|them|him|her)? ?forever|free to keep/i.test(all);
  let kind = /^(?:dlc|loot)/i.test(type) ? 'add-on' : 'game';
  if (kind === 'add-on' && /\b(?:outfit|skin|cosmetic|syandana|camo|hat|cape|currency|coins|credits|bloodpoints|premium account|bonus code|gift pack|in-game items?|boost)\b/i.test(all)) kind = 'in-game items';
  if (kind === 'game' && /free weekend|\btrial\b|play (?:it )?(?:for )?free until/i.test(all)) kind = 'trial';

  return { kind, temporary, needs: NEEDS.filter((n) => needs.has(n)), genre: null };
}

/** Combine with what the AI said. It can add a catch but never remove one the rules found. */
export function combine(rules, ai) {
  if (!ai) return rules;
  return {
    // The feed already says whether something is an add-on, so the AI can only narrow it down.
    kind: rules.kind === 'game' && ai.kind === 'trial' ? 'trial' : rules.kind === 'add-on' && ai.kind === 'in-game items' ? 'in-game items' : rules.kind,
    temporary: rules.temporary || ai.temporary,
    needs: NEEDS.filter((n) => rules.needs.includes(n) || ai.needs.includes(n)),
    genre: ai.genre,
  };
}

/** The catch in a few words, or null when there isn't one. */
export function catchLine({ kind, temporary, needs }) {
  const parts = [];
  if (temporary || kind === 'trial') parts.push('You only get it for a limited time');
  if (needs.includes('base game')) parts.push('You need the base game');
  if (needs.includes('reward points')) parts.push('Costs reward points you earn on their site');
  else if (needs.includes('extra account')) parts.push('Needs an account on another site');
  if (needs.includes('new players only')) parts.push('New players only');
  return parts.length ? `${parts.join('. ')}.` : null;
}
