// The scheduled job: find offers the AI hasn't read, read them, and write the answers file.
//   node ai/update.js <old answers file> <new answers file>
// Without AI_MODEL set, it only tidies the file and reports how many offers are waiting.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fetchFree } from '../extension/lib/free.js';
import { checkAnswers, offerCode, VERSION } from '../extension/lib/answers.js';
import { readMany } from './reader.js';

const SHORTEST = 40; // less text than this has no fine print to read
const MINUTES = 40;

export async function update({ old, offers, problems, model, ...options }) {
  const readable = new Map(offers.filter((o) => o.text.length >= SHORTEST).map((o) => [offerCode(o), o]));
  // Forget offers that are over, unless their feed was down and they only look gone.
  const answers = Object.fromEntries(Object.entries(old).filter(([code]) => readable.has(code) || problems.includes('GamerPower')));
  // Whole games first, since those are what people see first.
  const waiting = [...readable].filter(([code]) => !answers[code]).sort(([, a], [, b]) => (b.type === 'Game') - (a.type === 'Game'));
  let run = { good: 0, bad: 0, seconds: 0, lastError: null };
  if (model && waiting.length) {
    run = await readMany(waiting.map(([, o]) => o), { model, ...options }, { minutes: MINUTES });
    run.results.forEach((a, i) => { if (a) answers[waiting[i][0]] = a; });
  }
  return { answers, offers: readable.size, waiting: waiting.length, ...run };
}

if (process.argv[1]?.endsWith('update.js')) {
  const [, , before, after] = process.argv;
  const { AI_MODEL: model, GITHUB_OUTPUT, GITHUB_STEP_SUMMARY } = process.env;
  const say = (s) => { console.log(s); if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `${s}\n\n`); };
  let file = {};
  try { file = JSON.parse(readFileSync(before, 'utf8')); } catch { /* first run */ }

  let found;
  try { found = await fetchFree(); } catch (err) {
    say(`::warning::${err.message}`); // keep the last answers and try again next time
    process.exit(0);
  }
  const r = await update({ old: checkAnswers(file), ...found, model });
  if (found.problems.length) say(`::warning::No reply from ${found.problems.join(' and ')}`);
  if (r.lastError) say(`::warning::${r.lastError.message}`);
  say(model ? `${r.offers} offers, ${r.waiting} new, ${r.good} read, ${r.bad} failed, ${Math.round(r.seconds)} seconds.` : `${r.offers} offers, ${r.waiting} waiting to be read.`);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `waiting=${r.waiting}\n`);
  // Only the labels are published, not the listings themselves, which belong to GamerPower.
  writeFileSync(after, `${JSON.stringify({ version: VERSION, updated: new Date().toISOString(), model: model ?? file.model ?? null, offers: r.offers, answers: r.answers }, null, 1)}\n`);
}
