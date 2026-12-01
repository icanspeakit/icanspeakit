// The search's course bits outside the index (src/course/searchData.js holds that).
// Read by the overlay (@icanspeak/learn/components/SiteSearch.astro, in the browser) and by
// scripts/build-suche-seiten.mjs (@icanspeak/learn/sucheSeiten.mjs).

// The little words of a longer verb form a search is not matched by: none here.
export const verbFormStopwords = null;

// The sitemap pages build-suche-seiten leaves out besides the entry pages: print versions,
// worksheets, single quotes, the word-stories review pages and the legal pages.
export const sucheSeitenSkip = [
  /^\/vocabulary\/print\//,
  /^\/teachers\/worksheets\//,
  /\/(drucken|print)$/,
  /^\/knowledge\/quotes\/(?!$)/,
  /^\/knowledge\/word-stories\/(review|weekly)$/,
  /^\/(legal-notice|privacy|widerruf|terms|konto-loeschen)$/,
];
