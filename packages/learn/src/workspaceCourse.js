// The course's part of the grammar workspace family (src/course/workspace.js in each app), with
// the engine's defaults filled in. Browser and Astro code only (Vite: virtual module).
//
// @typedef {object} WorkspaceCourse
// @property {string} textLang   lang of the course-language sentences and words (practiceWorkspace:
//                               the prompt, the done table's word); default brand.pillLang
// @property {string} pickLang   lang of the learner's wrong pick and the focus card's plural;
//                               default textLang
// @property {string} pluralArticle      the done table's plural article
// @property {string} focusPluralPrefix  what goes before the plural on the focus card (default "")
// @property {{ lang: string, quote: (html: string) => string }} alsoRight
//                               grammarWorkspace "Also correct: …" under a fill-in item: the line's
//                               lang ("" = none) and how one (escaped) answer is quoted
// @property {string} signIn     where practiceWorkspace's "Sign in and save" leads (default
//                               sections.account)
// @property {{ key: string, text: string, titleKey?: string, title?: string }} print
//                               GrammarActions: the worksheet button's i18n key, fallback text and
//                               tooltip (key + fallback)
// @property {{ label: string, icon: string, href: string, meta: string }[]} exams
//                               TopicRail: the exams pane
import ws from "virtual:icanspeak/app/course/workspace.js";
import course from "virtual:icanspeak/course";
import { SECTION_PATHS } from "virtual:icanspeak/app/lib/routes.js";

const textLang = ws.textLang ?? course.brand.pillLang;

/** @type {WorkspaceCourse} */
export const WS = Object.freeze({
  textLang,
  pickLang: ws.pickLang ?? textLang,
  pluralArticle: ws.pluralArticle ?? "",
  focusPluralPrefix: ws.focusPluralPrefix ?? "",
  alsoRight: ws.alsoRight ?? { lang: textLang, quote: (html) => `„${html}“` },
  signIn: ws.signIn ?? SECTION_PATHS.account,
  print: ws.print ?? { key: "ga.worksheet", text: "Printable worksheet", titleKey: "ga.worksheet.title" },
  exams: ws.exams ?? [],
});
export default WS;
