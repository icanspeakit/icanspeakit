// The partner and group worksheets (the app's src/data/partneruebungen/*.json), loaded and checked
// at build time. A sheet that fails validateSheet() stops the build with its messages: a
// broken sheet printed for a class is worse than no sheet.
//
// Shared engine: the glob is root-relative, so Vite resolves it against the building app's
// root (each course reads its own sheets). The validator stays in the app
// (src/lib/partneruebungen/schema.js, also used by its Node scripts) and is passed in by the
// app's stub, src/lib/partneruebungen/index.js:
//
//   export const { allSheets, publicSheets, sheetById, groupTwin, pairTwin } =
//     createSheets({ publicSpec, validateSheet });
//
//   allSheets()     every sheet, drafts included (their pages render with noindex)
//   publicSheets()  only those Edgar has checked (quelle.geprueft) — lists, PDFs, Mappe
//   sheetById(id)   one sheet, or null
//   groupTwin(id)   the ga-… sheet for a pa-… sheet (same slug), or null
//   pairTwin(id)    the pa-… sheet for a ga-… sheet, or null
//   sheetsForTopic(key)  the sheets that practise a grammar topic (its key in `grammatikThemen`);
//                   checked ones only, drafts too on the dev server

const files = import.meta.glob("/src/data/partneruebungen/*.json", { eager: true, import: "default" });

/**
 * @param {{ publicSpec: (spec: any) => any, validateSheet: (spec: any) => string[] }} schema
 */
export function createSheets({ publicSpec, validateSheet }) {
  let cache = null;
  function load() {
    if (cache) return cache;
    const problems = [];
    const sheets = [];
    for (const [file, spec] of Object.entries(files)) {
      const name = file.split("/").pop().replace(/\.json$/, "");
      const errs = validateSheet(spec);
      if (spec.id !== name) errs.push(`id: „${spec.id}“ passt nicht zum Dateinamen ${name}.json`);
      if (errs.length) problems.push(`${name}.json\n    ${errs.join("\n    ")}`);
      else sheets.push(publicSpec(spec));
    }
    if (problems.length) throw new Error(`Partnerübungen ungültig:\n  ${problems.join("\n  ")}`);
    sheets.sort((a, b) => a.niveau.localeCompare(b.niveau) || a.titel.localeCompare(b.titel, "de"));
    cache = sheets;
    return cache;
  }

  const allSheets = () => load();
  const publicSheets = () => load().filter((s) => s.quelle.geprueft);
  const sheetById = (id) => load().find((s) => s.id === id) ?? null;
  const groupTwin = (id) => (id.startsWith("pa-") ? sheetById(`ga-${id.slice(3)}`) : null);
  const pairTwin = (id) => (id.startsWith("ga-") ? sheetById(`pa-${id.slice(3)}`) : null);
  const sheetsForTopic = (key) => (import.meta.env.DEV ? allSheets() : publicSheets()).filter((s) => s.grammatikThemen?.includes(key));
  return { allSheets, publicSheets, sheetById, groupTwin, pairTwin, sheetsForTopic };
}
