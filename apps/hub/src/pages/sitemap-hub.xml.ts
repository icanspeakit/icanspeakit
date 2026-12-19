// The hub's own pages: the home page, /about, /influence (the creator page, indexable since 2026-12-06) and its
// subpages /how (video guide) and /review (reviewers wanted).
// Not listed: the 404, /creators (unlisted), /go and /me (creator tools, noindex).
import type { APIRoute } from 'astro';

export const GET: APIRoute = () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://icanspeak.it/</loc></url>
  <url><loc>https://icanspeak.it/about/</loc></url>
  <url><loc>https://icanspeak.it/influence/</loc></url>
  <url><loc>https://icanspeak.it/influence/how/</loc></url>
  <url><loc>https://icanspeak.it/influence/review/</loc></url>
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
