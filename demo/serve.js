// Tiny local server for the demo page: npm run demo
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const ROOT = new URL('../', import.meta.url);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css', png: 'image/png', woff2: 'font/woff2' };
const port = Number(process.env.PORT) || 4000;
createServer(async (req, res) => {
  const path = req.url.split('?')[0].replace(/\/$/, '/index.html');
  if (req.url === '/') { res.writeHead(302, { location: '/demo/' }); return res.end(); }
  // Only plain names inside these two folders, so nothing else can be requested.
  if (!/^\/(demo|extension)\/([\w-]+\/)?[\w-]+\.(html|js|css|png|woff2)$/.test(path)) { res.writeHead(404); return res.end('Not found'); }
  try {
    const file = await readFile(new URL(`.${path}`, ROOT));
    res.writeHead(200, { 'content-type': TYPES[path.split('.').at(-1)] });
    res.end(file);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Demo: http://localhost:${port}/demo/`));
