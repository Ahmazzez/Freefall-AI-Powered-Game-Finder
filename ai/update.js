// The scheduled job: find offers the AI hasn't read, read them, and write answers.json.
//   node ai/update.js <old answers file> <new answers file>
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fetchFree } from '../extension/lib/free.js';
import { checkAnswers, offerCode } from '../extension/lib/answers.js';
import { readMany } from './reader.js';

const MOST_PER_RUN = 150; // a ceiling on cost if a feed ever goes wrong
const SHORTEST = 40; // less text than this has no fine print to read

export async function update({ old, offers, problems, apiKey, model, fetchImpl }) {
  const readable = new Map(offers.filter((o) => o.text.length >= SHORTEST).map((o) => [offerCode(o), o]));
  // Forget offers that are over, unless their feed was down and they only look gone.
  const answers = Object.fromEntries(Object.entries(old).filter(([code]) => readable.has(code) || problems.includes('GamerPower')));
  const waiting = [...readable].filter(([code]) => !answers[code]).slice(0, MOST_PER_RUN);
  let run = { good: 0, bad: 0, tokens: 0, lastError: null };
  if (apiKey && waiting.length) {
    run = await readMany(waiting.map(([, o]) => o), { apiKey, model, fetchImpl });
    run.results.forEach((a, i) => { if (a) answers[waiting[i][0]] = a; });
  }
  return { answers, offers: readable.size, waiting: waiting.length, ...run };
}

if (process.argv[1]?.endsWith('update.js')) {
  const [, , before, after] = process.argv;
  const say = (s) => { console.log(s); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${s}\n\n`); };
  let old = {};
  try { old = checkAnswers(JSON.parse(readFileSync(before, 'utf8'))); } catch { /* first run */ }

  let found;
  try { found = await fetchFree(); } catch (err) {
    say(`::warning::${err.message}`); // keep the last answers and try again next time
    process.exit(0);
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const model = process.env.AI_MODEL || 'claude-haiku-5-5';
  const r = await update({ old, ...found, apiKey, model });
  if (found.problems.length) say(`::warning::No reply from ${found.problems.join(' and ')}`);
  if (!apiKey) say('No ANTHROPIC_API_KEY secret yet, so nothing was sent to the AI.');
  if (r.lastError) say(`::warning::${r.lastError.message}`);
  say(`${r.offers} offers, ${r.waiting} new, ${r.good} read, ${r.bad} failed, ${r.tokens} tokens used.`);
  // Only the labels are published, not the listings themselves, which belong to GamerPower.
  writeFileSync(after, `${JSON.stringify({ updated: new Date().toISOString(), model: apiKey ? model : null, answers: r.answers }, null, 1)}\n`);
}
