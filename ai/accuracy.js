// How good is the AI at spotting the catch? Runs the labelled offers and prints a table.
//   ANTHROPIC_API_KEY=... node ai/accuracy.js [output.json]
import { appendFileSync, writeFileSync } from 'node:fs';
import { combine, readFinePrint } from '../extension/lib/fineprint.js';
import { grade, TEST_OFFERS } from './labelled-offers.js';
import { readMany } from './reader.js';

const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) { console.log('No ANTHROPIC_API_KEY, so the AI was not tested.'); process.exit(0); }
const model = process.env.AI_MODEL || 'claude-haiku-5-5';
const rules = TEST_OFFERS.map(readFinePrint);
const { results, bad, tokens, lastError } = await readMany(TEST_OFFERS, { apiKey, model });
const scores = { 'Rules only': grade(rules), 'AI only': grade(results), 'Rules and AI': grade(rules.map((r, i) => combine(r, results[i]))) };

const out = [`### Accuracy of ${model}`, '', '| | Fully right | Kind | Temporary | Needs |', '| --- | --- | --- | --- | --- |',
  ...Object.entries(scores).map(([k, { total, right: r }]) => `| ${k} | ${r.all} of ${total} | ${r.kind} | ${r.temporary} | ${r.needs} |`), '',
  `${bad} without a usable answer, ${tokens} tokens used.${lastError ? ` Last error: ${lastError.message}` : ''}`, '',
  ...scores['Rules and AI'].wrong.map((w) => `- **${w.title}**: expected ${JSON.stringify(w.expected)}, got ${JSON.stringify(w.got)}`)].join('\n');
console.log(out);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${out}\n`);
if (process.argv[2]) {
  writeFileSync(process.argv[2], `${JSON.stringify({ tested: new Date().toISOString(), model, bad, scores: Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, { total: v.total, ...v.right }])), wrong: scores['Rules and AI'].wrong }, null, 1)}\n`);
}
