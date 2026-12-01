// The breadcrumb of the teacher pages (components/LkPfad.astro; port of deutschacademy 7d96b25e):
// For teachers › column (In class, Materials, Courses & classes) › (tool ›) page.
// Built from the course's teacher menu (navLehrkraefte in the app's catalog.js), so the trail
// follows the menu when an item moves to another column. Teacher pages only: learner pages keep
// their one back link.

const pfadVon = (href) => String(href).split(/[?#]/)[0].replace(/\/$/, "") || "/";

/**
 * nav: the course's navLehrkraefte. path: the page's own site path (without the base).
 * Options:
 *   basis   the menu item this page belongs under (e.g. the quiz for quiz/create), its own crumb
 *   gruppe  the column id, for a page that is not in the menu
 *   titel / titelKey  the last crumb; default: the menu item's title
 *   extra   crumbs between the tool and the page: [{ href, name, key }]
 * Returns [{ href?, name, key? }], the last one without href (the page itself).
 */
export function lkPfad(nav, path, { basis, gruppe, titel, titelKey, extra = [] } = {}) {
  const hier = pfadVon(path);
  const finde = (p) => nav.items.find((it) => pfadVon(it.href) === p);
  const item = finde(hier);
  const basisItem = basis ? finde(pfadVon(basis)) : null;
  const gid = gruppe ?? basisItem?.group ?? item?.group;
  const g = nav.groups.find((x) => x.id === gid);
  const teile = [{ href: nav.href, name: nav.name, key: nav.nameKey }];
  if (g?.primary) teile.push({ href: g.primary.href, name: g.name, key: g.nameKey });
  if (basisItem) teile.push({ href: pfadVon(basisItem.href), name: basisItem.title, key: basisItem.titleKey });
  teile.push(...extra);
  teile.push({ name: titel ?? item?.title ?? "", key: titel ? titelKey : item?.titleKey });
  return teile;
}
