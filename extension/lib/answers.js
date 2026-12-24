// What the AI said about each offer. A scheduled job (see ai/) reads every new offer once and
// publishes the answers, so nobody needs a key, a download or a fast computer.
import { KINDS, NEEDS } from './fineprint.js';

export const ANSWERS_URL = 'https://raw.githubusercontent.com/Ahmazzez/Freefall-AI-Powered-Game-Finder/answers/answers.json';
export const GENRES = ['action', 'adventure', 'cozy', 'horror', 'platformer', 'puzzle', 'racing', 'role-playing', 'shooter', 'simulation', 'sports', 'strategy', 'other'];

/** A short code made from the offer's text. The job and the extension both work it out, so an
 *  answer only ever applies to the exact wording the AI read. */
export function offerCode({ text = '' }) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Only known words get through, so a bad answer can mislabel an offer but do nothing worse. */
export function checkAnswer(a) {
  if (!a || !KINDS.includes(a.kind) || typeof a.temporary !== 'boolean' || !Array.isArray(a.needs)) return null;
  return { kind: a.kind, temporary: a.temporary, needs: NEEDS.filter((n) => a.needs.includes(n)), genre: GENRES.includes(a.genre) && a.genre !== 'other' ? a.genre : null };
}

/** Goes up when answers are made in a new way, so old ones are read again. */
export const VERSION = 2;

export function checkAnswers(file) {
  const out = {};
  if (file?.version !== VERSION) return out;
  for (const [code, a] of Object.entries(file?.answers ?? {}).slice(0, 2000)) {
    const ok = /^[0-9a-z]{1,12}$/.test(code) && checkAnswer(a);
    if (ok) out[code] = ok;
  }
  return out;
}

/** Never throws: without answers, the fixed rules still do their job. */
export async function fetchAnswers({ fetchImpl = fetch } = {}) {
  try {
    const res = await fetchImpl(ANSWERS_URL, { credentials: 'omit', signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return null;
    const file = await res.json();
    return { answers: checkAnswers(file), updated: Date.parse(file.updated) || null };
  } catch { return null; }
}
