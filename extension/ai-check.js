import { aiStatus, openReader } from './lib/ai.js';
import { combine, readFinePrint } from './lib/fineprint.js';
import { grade, TEST_OFFERS } from './lib/labelled-offers.js';

const $ = (id) => document.getElementById(id);
const line = (name, r) => `${name.padEnd(12)} all right ${r.right.all}/${r.total}   kind ${r.right.kind}   temporary ${r.right.temporary}   needs ${r.right.needs}`;

$('run').addEventListener('click', async () => {
  $('run').disabled = true;
  try {
    if (await aiStatus() === 'unavailable') { $('status').textContent = "Chrome's built-in AI isn't available on this computer."; return; }
    const reader = await openReader({ onProgress: (p) => { $('status').textContent = `Downloading the AI, ${Math.floor(p * 100)}%`; } });
    const rules = TEST_OFFERS.map(readFinePrint);
    const ai = [];
    const start = performance.now();
    for (const [i, o] of TEST_OFFERS.entries()) {
      $('status').textContent = `Reading ${i + 1} of ${TEST_OFFERS.length}`;
      ai.push(await reader.read(o).catch(() => null));
    }
    reader.close();
    const seconds = (performance.now() - start) / 1000 / TEST_OFFERS.length;
    const both = grade(rules.map((r, i) => combine(r, ai[i])));
    $('out').textContent = [line('Rules only', grade(rules)), line('AI only', grade(ai)), line('Both', both), `${seconds.toFixed(1)} seconds per offer`, '',
      'Still wrong with both:', ...both.wrong.map((w) => `- ${w.title}: expected ${JSON.stringify(w.expected)}, got ${JSON.stringify({ kind: w.got.kind, temporary: w.got.temporary, needs: w.got.needs })}`)].join('\n');
    $('status').textContent = 'Done.';
  } catch (err) { $('status').textContent = `The AI couldn't start: ${err.message}`; } finally { $('run').disabled = false; }
});
