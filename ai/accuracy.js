// How good is a model at spotting the catch? Runs the labelled offers and saves the scores.
//   AI_MODEL=qwen3.5:4b node ai/accuracy.js result.json
import { appendFileSync, writeFileSync } from 'node:fs';
import { combine, readFinePrint } from '../extension/lib/fineprint.js';
import { FINAL_OFFERS, grade, PRACTICE_OFFERS } from './labelled-offers.js';
import { readMany } from './reader.js';

const model = process.env.AI_MODEL;
if (!model) { console.error('Set AI_MODEL to a model that Ollama has.'); process.exit(1); }
const summary = [];
async function measure(offers) {
  const rules = offers.map(readFinePrint);
  const { results, bad, seconds, lastError } = await readMany(offers, { model });
  const score = (list) => grade(list, offers);
  const s = { 'Rules only': score(rules), 'AI only': score(results), 'Rules and AI': score(rules.map((r, i) => combine(r, results[i]))) };
  const slim = ({ wrong }) => wrong.map(({ title, expected, got }) => ({ title, expected, got: { kind: got.kind, temporary: got.temporary, needs: got.needs } }));
  // A made-up catch is worse than a missed one: it puts people off a good offer.
  const invented = (list) => list.filter((a, i) => a && ((a.temporary && !offers[i].answer.temporary) || a.needs.some((n) => !offers[i].answer.needs.includes(n)))).length;
  return { bad, secondsPerOffer: seconds / offers.length, error: lastError?.message ?? null,
    scores: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { total: v.total, ...v.right }])),
    invented: { 'Rules only': invented(rules), 'Rules and AI': invented(rules.map((r, i) => combine(r, results[i]))) },
    wrongBoth: slim(s['Rules and AI']) };
}
const out = { tested: new Date().toISOString(), model, practice: await measure(PRACTICE_OFFERS), final: await measure(FINAL_OFFERS) };
for (const set of ['practice', 'final']) {
  summary.push(`### ${model}, ${set} offers`, '', '| | Fully right | Invented a catch |', '| --- | --- | --- |',
    ...Object.entries(out[set].scores).map(([k, r]) => `| ${k} | ${r.all} of ${r.total} | ${out[set].invented[k] ?? ''} |`), '', `${out[set].secondsPerOffer.toFixed(1)} seconds per offer`, '');
}
console.log(summary.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary.join('\n')}\n`);
if (process.argv[2]) writeFileSync(process.argv[2], `${JSON.stringify(out, null, 1)}\n`);
