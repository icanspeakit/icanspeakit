#!/usr/bin/env node
// Serves both Portuguese builds on one port, as they live on icanspeak.it:
//   http://localhost:4400/portugues/          ← apps/portuguese/dist         (pnpm --dir apps/portuguese build)
//   http://localhost:4400/portugues-brasil/   ← apps/portuguese/dist-brasil  (pnpm --dir apps/portuguese-brasil build)
// so the PT | BR switch in the header can be tried locally. (Astro runs one preview server per
// project, so `astro preview` cannot show both.)   node preview-both.mjs [port]
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..', 'portuguese');
const SITES = [
  ['/portugues-brasil', join(APP, 'dist-brasil')],
  ['/portugues', join(APP, 'dist')],
];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
const port = Number(process.argv[2] ?? 4400);

createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url === '/') { res.writeHead(302, { Location: '/portugues/' }); return res.end(); }
  const site = SITES.find(([base]) => url === base || url.startsWith(base + '/'));
  if (!site) { res.writeHead(404); return res.end('not found'); }
  const [base, dir] = site;
  if (url === base) { res.writeHead(301, { Location: base + '/' }); return res.end(); }
  let file = normalize(join(dir, url.slice(base.length)));
  if (!file.startsWith(dir)) { res.writeHead(403); return res.end(); }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  else if (!existsSync(file) && existsSync(file + '.html')) file += '.html';
  let status = 200;
  if (!existsSync(file)) { status = 404; file = join(dir, '404.html'); }
  if (!existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(status, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
}).listen(port, () => {
  console.log(`Portugal: http://localhost:${port}/portugues/\nBrasil:   http://localhost:${port}/portugues-brasil/`);
});
