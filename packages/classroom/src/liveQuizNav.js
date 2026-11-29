// The „Live-Quiz“ row in the phone drawer (NavDrawer.astro; the header button went 2026-10-28):
// on every page, for teachers only. It ships `hidden` with [data-lq-nav]; this unhides it once
// the account says teacher — the same lazy check as LiveQuizLink.astro, so a signed-out learner
// downloads nothing extra.
//
// Where it leads: the page's own quiz if it has one (a chapter page's LiveQuizLink goes to the
// builder with that chapter, a Lernset's DeckActions to the quiz with the set chosen), otherwise
// the quiz start. A new tab on a laptop: the quiz goes on the projector, this page stays open.
// Not on the quiz pages themselves.
import { withBase, currentPath } from "virtual:icanspeak/app/lib/paths.js";
import { SECTION_PATHS } from "virtual:icanspeak/app/lib/routes.js";
import liveQuiz from "virtual:icanspeak/app/course/liveQuiz.js";

const QUIZ_HOST = SECTION_PATHS.quizHost;
// English linked the quiz without the base path (legacy.noBaseLinks); French hides the button on
// the English paths (legacy.navQuizPaths). See packages/classroom/src/liveQuiz/course.js.
const linkOf = liveQuiz.legacy.noBaseLinks ? (p) => p : withBase;
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const quizPaths = liveQuiz.legacy.navQuizPaths ?? [QUIZ_HOST, SECTION_PATHS.quizPlay];
const ON_QUIZ = new RegExp(`^(${quizPaths.map(escRe).join("|")})(\\/|$)`);

function contextHref() {
  const a = document.querySelector(`[data-lq-link] a[href], a.da-btn[href^="${linkOf(QUIZ_HOST)}"]`);
  return a?.getAttribute("href") || linkOf(QUIZ_HOST);
}

function show(buttons) {
  const href = contextHref();
  buttons.forEach((b) => {
    b.href = href;
    // New tab only on a laptop (projector); on a phone it would look like a link that led nowhere.
    if (matchMedia("(min-width: 821px)").matches) {
      b.target = "_blank";
      b.rel = "noopener";
    }
    b.hidden = false;
  });
}

const buttons = document.querySelectorAll("[data-lq-nav]");
if (buttons.length && !ON_QUIZ.test(currentPath()) && /(^|;\s*)sb-[^=]*-auth-token[^=]*=/.test(document.cookie)) {
  import("./liveQuiz/custom.js")
    .then(async ({ currentUser, isTeacher }) => {
      if (!isTeacher(await currentUser())) return;
      show(buttons);
      // a deck swapped in place (deckSwap.js) brings its own quiz link
      addEventListener("da:deck-swap", () => show(buttons));
    })
    // a failed check just leaves the button hidden
    .catch(() => {});
}
