// The "needs a native speaker's review" banner (2026-11-16): the interface in the course's own
// language (fr) is a draft until a native speaker has read it (src/lib/languages.js). The banner
// is the shared engine's (@icanspeak/core/reviewBanner.js); its texts and the page list are this
// course's. Only on the pages in REVIEW_PAGES, never on the course home, just above the site
// footer; closing it hides it for this browser. applyLang() in i18n.js calls showReviewBanner()
// on every language change (features.reviewBanner in src/course/config.js).
import { createReviewBanner } from "@icanspeak/core/reviewBanner.js";
import { stripBase } from "./paths.js";

// The pages that still need a native speaker's review, as paths without the course base
// ("/grammaire/articles", not "/francais/grammaire/articles"). Empty = the note shows nowhere.
const REVIEW_PAGES = [];

export const { showReviewBanner } = createReviewBanner({
  code: "fr",
  text: 'Cette version française doit encore être relue par un locuteur natif. Une tournure bizarre, ou envie de nous aider ?',
  linkText: 'Contactez-nous :',
  closeLabel: 'Fermer',
  pages: REVIEW_PAGES,
  stripBase,
});
