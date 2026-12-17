#!/usr/bin/env node
// The Brazilian Portuguese site (icanspeak.it/portugues-brasil/) is apps/portuguese built a
// second time with ICANSPEAK_VARIETY=pt-BR. This folder holds no course code, only the build
// call and the Worker config, so both sites always ship the same code (README.md).
//
//   node build.mjs           prebuild steps + astro build → ../portuguese/dist-brasil, then checks
//   node build.mjs --check   only the checks on ../portuguese/dist-brasil
//   node build.mjs --cf      copy dist-brasil to cf-dist/portugues-brasil/ for the Worker
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = join(HERE, '..', 'portuguese');
const DIST = join(APP, 'dist-brasil');
const BASE = 'portugues-brasil';
const PATH_KEY = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
const env = {
  ...process.env,
  ICANSPEAK_VARIETY: 'pt-BR',
  [PATH_KEY]: [join(APP, 'node_modules', '.bin'), process.env[PATH_KEY]].join(delimiter),
};

function run(cmd) {
  console.log(`\n› ${cmd}`);
  const r = spawnSync(cmd, { cwd: APP, env, shell: true, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const checks = () => {
  run('node scripts/check-paid-leak.mjs dist-brasil');
  run('node scripts/check-lehrwerk-leak.mjs dist-brasil');
  run('node scripts/check-base.mjs dist-brasil');
};

const arg = process.argv[2];
if (arg === '--check') {
  checks();
} else if (arg === '--cf') {
  if (!existsSync(DIST)) { console.error('build first: ../portuguese/dist-brasil does not exist'); process.exit(1); }
  const out = join(HERE, 'cf-dist');
  rmSync(out, { recursive: true, force: true });
  const target = join(out, BASE);
  mkdirSync(target, { recursive: true });
  cpSync(DIST, target, { recursive: true });
  // Workers static assets read _headers and _redirects only at the root of the assets folder.
  for (const name of ['_headers', '_redirects']) {
    if (existsSync(join(target, name))) renameSync(join(target, name), join(out, name));
  }
  let n = 0;
  const count = (d) => { for (const e of readdirSync(d)) { const p = join(d, e); statSync(p).isDirectory() ? count(p) : n++; } };
  count(out);
  console.log(`cf-dist: ${n} files (Workers free plan limit: 20,000)`);
} else {
  // The European build's prebuild steps (package.json `prebuild`), against this output folder.
  rmSync(join(DIST, '.prerender'), { recursive: true, force: true });
  run('node scripts/check-content.mjs');
  run('node scripts/build-paid-manifest.mjs');
  run('astro build');
  checks();
}
