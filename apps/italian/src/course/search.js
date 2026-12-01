// The search's course bits outside the index (src/course/searchData.js holds that).
// Read by the overlay (@icanspeak/learn/components/SiteSearch.astro, in the browser) and by
// scripts/build-suche-seiten.mjs (@icanspeak/learn/sucheSeiten.mjs).

// The little words of a longer verb form a search is not matched by ("me" would find every
// reflexive verb). The list came with the Spanish copy and was kept as it was.
export const verbFormStopwords = /^(no|me|te|se|nos|os|he|has|ha|hemos|habeis|han)$/;

// The teacher section's pages: the search lists them apart, as teacher tools.
export const searchToolPaths = /^\/insegnanti\//;

// Joining words of the course language the search skips between two others, besides the
// engine's English and German ones.
export const searchFillers = ["e", "o"];

// The sitemap pages build-suche-seiten leaves out besides the entry pages: print versions,
// worksheets, single quotes, the word-stories review pages and the legal pages.
export const sucheSeitenSkip = [
  /^\/vocabolario\/stampa\//,
  /^\/insegnanti\/schede\//,
  /\/(drucken|print)$/,
  /^\/conoscenze\/citazioni\/(?!$)/,
  /^\/conoscenze\/storie-di-parole\/(review|weekly)$/,
  /^\/(note-legali|privacy|widerruf|condizioni|konto-loeschen)$/,
];
