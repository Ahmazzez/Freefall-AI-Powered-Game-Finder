// How good is a model at spotting the catch? Runs the labelled offers and saves the scores.
//   AI_MODEL=qwen3.5:4b node ai/accuracy.js result.json
import { appendFileSync, writeFileSync } from 'node:fs';
import { combine, readFinePrint } from '../extension/lib/fineprint.js';
import { grade, TEST_OFFERS } from './labelled-offers.js';
import { readMany } from './reader.js';

const model = process.env.AI_MODEL;
if (!model) { console.error('Set AI_MODEL to a model that Ollama has.'); process.exit(1); }
const rules = TEST_OFFERS.map(readFinePrint);
const { results, bad, seconds, lastError } = await readMany(TEST_OFFERS, { model });
const scores = { 'Rules only': grade(rules), 'AI only': grade(results), 'Rules and AI': grade(rules.map((r, i) => combine(r, results[i]))) };

const out = [`### ${model}`, '', '| | Fully right | Kind | Temporary | Needs |', '| --- | --- | --- | --- | --- |',
  ...Object.entries(scores).map(([k, { total, right: r }]) => `| ${k} | ${r.all} of ${total} | ${r.kind} | ${r.temporary} | ${r.needs} |`), '',
  `${(seconds / TEST_OFFERS.length).toFixed(1)} seconds per offer, ${bad} without a usable answer.${lastError ? ` Last error: ${lastError.message}` : ''}`].join('\n');
console.log(out);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out}\n`);
const slim = (w) => w.map(({ title, expected, got }) => ({ title, expected, got: { kind: got.kind, temporary: got.temporary, needs: got.needs } }));
if (process.argv[2]) {
  writeFileSync(process.argv[2], `${JSON.stringify({ tested: new Date().toISOString(), model, bad, secondsPerOffer: seconds / TEST_OFFERS.length, error: lastError?.message ?? null,
    scores: Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, { total: v.total, ...v.right }])), wrongAi: slim(scores['AI only'].wrong), wrongBoth: slim(scores['Rules and AI'].wrong) }, null, 1)}\n`);
}
