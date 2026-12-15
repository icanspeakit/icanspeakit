// node scripts/short-links.mjs sync | check   (see scripts/lib/short-links.mjs)
import { syncRedirects, checkLinks, loadLinks } from "./lib/short-links.mjs";

const cmd = process.argv[2];
if (cmd === "sync") {
  syncRedirects();
  console.log(`short links: ${loadLinks().aliases.length} alias redirects written to apps/hub/public/_redirects`);
} else if (cmd === "check") {
  const errors = checkLinks();
  for (const e of errors) console.error("short links: " + e);
  console.log(`short links: ${loadLinks().aliases.length} aliases, ${errors.length} problem(s)`);
  process.exit(errors.length ? 1 : 0);
} else {
  console.error("usage: node scripts/short-links.mjs sync|check");
  process.exit(2);
}
