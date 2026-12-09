// Node resolve hook: `virtual:icanspeak/app/<path>` -> apps/spanish/src/<path>.
// The shared engine (packages/learn) reads the app's files through Vite virtual modules; a plain
// `node scripts/…` run has no Vite, so generators that import the engine register this first.
const SRC = new URL("../../src/", import.meta.url);
const PREFIX = "virtual:icanspeak/app/";

export async function resolve(specifier, context, next) {
  if (specifier.startsWith(PREFIX)) {
    return next(new URL(specifier.slice(PREFIX.length), SRC).href, context);
  }
  return next(specifier, context);
}
