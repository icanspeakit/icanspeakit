// Mounts the teacher's view of a breakout-room game from Breakout.astro's data (#bo-data).
// The course page calls mountBreakout(root, { qr }) with its qrcode library.
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { mountLehrkraft } from "./lehrkraft.js";
import { dominoLehrkraft, erklaerenLehrkraft } from "./lehrkraftSpiele.js";

export function mountBreakout(root, { qr }) {
  const data = JSON.parse(document.getElementById("bo-data")?.textContent || "{}");
  const domino = data.spiel === "domino";
  const lk = domino ? dominoLehrkraft() : erklaerenLehrkraft({ beispiel: data.beispiel ?? [] });
  const zurueck = {
    href: data.zurueck ?? "",
    get text() { return domino ? t("bo.dom.k.back", "Other way to play: domino to print") : t("bo.erk.k.back", "Other way to play: cards to print"); },
  };
  mountLehrkraft(root, lk, { qr, handy: data.handy || "", zurueck });
}
