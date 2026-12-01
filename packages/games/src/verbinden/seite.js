// Connect: the student page (port of deutschacademy src/lib/verbinden/seite.js). The packs are
// PACKS (packs.js) (shared, English labels with vb.pack.* keys); the cards come from the generators
// in sets.js, the pools are built at build time by the course page (quellen.js) and handed over
// in <script id="vb-pools" type="application/json">, the board is linien.js.
//
// One round: instruction, cards, lines. "Check" works as soon as one line is drawn: the drawn
// lines are marked, the open cards light up; a check with no wrong line does not count as a
// try. Before the first line it says so (setWaiting). Right lines turn green and stay, wrong ones
// turn red with the reason under the board and can be redrawn; after a second check "Show the
// answer" draws the missing lines in a neutral colour. A session is 5 rounds.
// Deep links: ?pack= ?niveau= ?thema= ?set= (a teacher's code) and #d= (a set in the link).
import { t, onUiText } from "virtual:icanspeak/app/lib/uiText.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { recordResult } from "virtual:icanspeak/app/lib/fehler.js";
import { recordAttempt, recordSession } from "virtual:icanspeak/app/lib/progress.js";
import { printWithHint } from "virtual:icanspeak/app/lib/printHint.js";
import { mountBrett } from "./linien.js";
import { mountThemenWahl } from "./themenWahl.js";
import { druckBogenHtml } from "./druck.js";
import { rundePunkte } from "./punkte.js";
import { mountLive } from "./live.js";
import { checkPaare, GENERATOREN, rundenSeed, karteVon, schluessel } from "./sets.js";
import { PACKS, RUNDEN } from "./packs.js";

export { PACKS, RUNDEN };

const TEXTE = {
  pruefen: ["vb.pruefen", "Check"],
  nochmalPruefen: ["vb.pruefen.nochmal", "Check again"],
  loesung: ["vb.loesung", "Show the answer"],
  nochmal: ["vb.nochmal", "Again"],
  weiter: ["vb.weiter", "Next round"],
  ende: ["vb.ende", "See the result"],
  drucken: ["vb.drucken", "Print as a worksheet"],
};
const tx = (k, vars) => t(TEXTE[k][0], TEXTE[k][1], vars);
/** The line under a pack whose example is UI text, not course words (vb.pack.<id>.kurz). */
const KURZ_EN = { grammatik: "Exercises from the grammar topics", "punkte-saetze": "The words in the right order" };

const pickLevel = (pack, wunsch) => (pack.niveaus.includes(wunsch) ? wunsch : pack.niveaus[0]);

/** The UI texts of the A4 sheet (druck.js), translated. */
export function druckTexte(lang, bildWort) {
  return {
    lang,
    bildWort,
    eyebrow: `icanspeak · ${t("vb.title", "Connect")}`,
    name: t("vb.druck.name", "Name:"),
    datum: t("vb.druck.datum", "Date:"),
    hinweis: t("vb.druck.hinweis", "Draw a line from each card on the left to the card on the right that fits."),
    hinweisMehrfach: t("vb.druck.hinweisMehrfach", "Draw a line from each card on the left to the card on the right that fits. Several lines can lead to one card on the right."),
    loesungen: t("vb.druck.loesungen", "Answers"),
    titel: t("vb.title", "Connect"),
    punkteTitel: t("vb.art.punkte", "Connect the dots"),
    hinweisPunkte: t("vb.druck.hinweisPunkte", "Connect the words in the right order. A picture appears."),
  };
}

/** Prints `set` on #ab-root (the course's arbeitsblatt stylesheet shows only that on paper). */
export function druckeSet(set, knopf, texte) {
  const sheet = document.getElementById("ab-root");
  if (!sheet || !set) return;
  sheet.innerHTML = druckBogenHtml(set, { texte }); // every text escaped in druck.js
  sheet.hidden = false;
  const weg = () => {
    sheet.hidden = true;
    sheet.textContent = "";
    removeEventListener("afterprint", weg);
  };
  addEventListener("afterprint", weg);
  printWithHint(knopf);
}

/**
 * @param root  the page's #vb element: data-packs (PACKS with niveaus, filtered by the page),
 *   data-themen, data-kurs ({ code, lang, folgen, bilder, beispiele }), data-seite
 *   (this page's path with the base), data-alle-bild
 * @param opts  { qr(text) → Promise<svg> } from the course page (optional)
 */
export async function mountVerbinden(root, opts = {}) {
  const $ = (s) => root.querySelector(s);
  const packs = JSON.parse(root.dataset.packs || "[]");
  const themenListe = JSON.parse(root.dataset.themen || "[]");
  const pools = JSON.parse(document.getElementById("vb-pools")?.textContent || "{}");
  const kurs = JSON.parse(root.dataset.kurs || "{}");
  // data-seite is the page's path with the base; links and QR codes need it absolute
  const seite = new URL(root.dataset.seite || location.pathname, location.origin).href;
  const pfad = new URL(seite).pathname;
  const lang = kurs.lang || "";
  const bildWort = (id) => kurs.bilder?.[id] ?? "";
  let rerender = () => {};
  onUiText(() => rerender());

  const steuer = $("[data-steuer]");
  const rundeBox = $("[data-runde]");
  const meldung = $("[data-meldung]");
  const live = $("[data-live]");
  const sage = (s) => {
    live.textContent = "";
    requestAnimationFrame(() => (live.textContent = s));
  };

  const params = new URLSearchParams(location.search);
  const state = {
    pack: packs.find((p) => p.id === params.get("pack")) ?? packs[0],
    niveau: params.get("niveau") ?? "",
    thema: params.get("thema") ?? "",
    basis: params.get("seed") || Math.random().toString(36).slice(2, 8),
    runde: 0,
    benutzt: new Set(),
    ergebnisse: [],
    ausgeliehen: null, // a teacher's set (link or code)
  };
  if (!state.pack) return;
  if (state.thema) {
    const th = themenListe.find((x) => x.id === state.thema);
    const gp = packs.find((p) => p.id === "grammatik");
    if (th && gp) {
      state.pack = gp;
      state.niveau = state.niveau || th.niveau;
    } else state.thema = "";
  }
  state.niveau = pickLevel(state.pack, state.niveau);

  let brett = null;
  let wahl = null;
  let punkte = null;
  let rundeState = null;

  /* ----------------------------------------------------------- controls ---- */
  const label = (p) => t(`vb.pack.${p.id}`, p.label);
  const kurz = (p) => kurs.beispiele?.[p.id] ?? "";
  const packTexte = (p) => ({ titel: t(`vb.pack.${p.id}.titel`, p.titel ?? p.label), anweisung: p.anweisung ? t(`vb.pack.${p.id}.anweisung`, p.anweisung) : t("vb.pack.gegenteile.anweisung", "What is the opposite?") });

  function zeichneSteuer() {
    // A1–B2 plus "All"; the buttons are built once. A level the pack does not have says so.
    const niv = steuer.querySelector("[data-niveaus]");
    const STUFEN = [...new Set(packs.filter((p) => p.art === "paare").flatMap((p) => p.niveaus))].sort().concat("alle");
    if (niv.dataset.stufen !== STUFEN.join()) {
      niv.dataset.stufen = STUFEN.join();
      niv.textContent = "";
      for (const n of STUFEN) {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.stufe = n;
        b.textContent = n === "alle" ? t("vb.niveau.alle", "All") : n;
        b.addEventListener("click", () => {
          if (b.getAttribute("aria-disabled") === "true" || n === "alle") return;
          state.niveau = n;
          if (state.thema && themenListe.find((x) => x.id === state.thema)?.niveau !== n) state.thema = "";
          neueSitzung();
        });
        niv.append(b);
      }
    }
    const eineStufe = state.pack.niveaus.length < 2;
    for (const b of niv.children) {
      const n = b.dataset.stufe;
      b.setAttribute("aria-pressed", String(eineStufe ? n === "alle" : n === state.niveau));
      const why = n === "alle"
        ? (eineStufe ? null : t("vb.niveau.alleNein", "This exercise comes in several levels. Choose one."))
        : eineStufe || !state.pack.niveaus.includes(n)
          ? t("vb.niveau.nur", "“{pack}” is only available for {stufen}.", { pack: label(state.pack), stufen: state.pack.niveaus.join(", ") })
          : null;
      setWaiting(b, why);
    }
    niv.hidden = false;
    // Connect the dots: a back link at the top while in it, its own card under the round otherwise.
    const zurueck = steuer.querySelector("[data-zurueck]");
    zurueck.hidden = state.pack.art !== "punkte";
    zurueck.textContent = "← " + t("vb.zurueck", "Back to drawing lines");
    zurueck.onclick = () => wechsleArt("paare");
    const lead = root.querySelector(".vb-lead");
    if (lead) {
      const k = state.pack.art === "punkte" ? "vb.lead.punkte" : "vb.lead";
      lead.dataset.i18n = k;
      lead.textContent = state.pack.art === "punkte"
        ? t(k, "Tap the words in the right order. The line grows with every dot, and at the end a picture appears.")
        : t(k, "Draw a line from a card to the card that goes with it. Or tap the two cards one after the other. Then check what is right.");
    }
    zeichneAndere();
    const pk = steuer.querySelector("[data-packs]");
    const neueListe = pk.dataset.art !== state.pack.art;
    pk.dataset.art = state.pack.art;
    pk.textContent = "";
    if (neueListe && root.dataset.bereit) einblenden(pk, "vb-packs--neu");
    for (const p of packs.filter((x) => x.art === state.pack.art)) {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = `vb-pack vb-pack--${p.skill || "grammatik"}`;
      b.setAttribute("aria-pressed", String(p.id === state.pack.id));
      if (p.bildUrl) {
        const img = document.createElement("img");
        img.className = "vb-pack-bild";
        img.src = p.bildUrl;
        img.alt = "";
        img.width = 36;
        img.height = 36;
        b.append(img);
      }
      const s = document.createElement("strong");
      s.textContent = label(p);
      const sm = document.createElement("small");
      const bsp = kurz(p);
      if (bsp) {
        sm.textContent = bsp;
        if (lang) sm.lang = lang;
      } else sm.textContent = t(`vb.pack.${p.id}.kurz`, KURZ_EN[p.id] ?? "");
      const txt = document.createElement("span");
      txt.className = "vb-pack-txt";
      txt.append(s, sm);
      b.append(txt);
      b.addEventListener("click", () => {
        state.pack = p;
        state.niveau = pickLevel(p, state.niveau);
        state.thema = "";
        neueSitzung();
      });
      li.append(b);
      pk.append(li);
    }
    const th = steuer.querySelector("[data-thema]");
    th.hidden = state.pack.quelle !== "grammatik";
    if (!th.hidden) {
      wahl ??= mountThemenWahl(th.querySelector("[data-pick]"), { t });
      wahl.setze({
        themen: themenListe.filter((x) => x.niveau === state.niveau),
        niveau: state.niveau,
        aktuell: state.thema,
        alleBild: root.dataset.alleBild || "",
        onWahl: (v) => {
          state.thema = v;
          neueSitzung();
        },
      });
    }
  }

  function wechsleArt(art) {
    if (state.pack.art === art) return;
    const p = packs.find((x) => x.art === art);
    if (!p) return;
    state.pack = p;
    state.niveau = pickLevel(state.pack, state.niveau);
    state.thema = "";
    neueSitzung({ nachOben: true });
  }

  /** The card for the other exercise, under the round. Not for a teacher's set. */
  function zeichneAndere() {
    const box = $("[data-andere]");
    box.hidden = state.pack.art === "punkte" || !!state.ausgeliehen || !packs.some((p) => p.art === "punkte");
    if (box.hidden) return;
    box.textContent = "";
    // a small dot-to-dot star, half drawn: the exercise in one picture (static markup)
    const pts = [[24, 4], [30, 18], [44, 19], [33, 28], [37, 42], [24, 34], [11, 42], [15, 28], [4, 19], [18, 18]];
    const line = pts.slice(0, 6).map((q) => q.join(",")).join(" ");
    const dots = pts.map(([x, y], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + (i < 6 ? 2.6 : 2.2) + '"' + (i < 6 ? ' class="an"' : "") + "/>").join("");
    box.insertAdjacentHTML("afterbegin", '<svg class="vb-andere-bild" viewBox="0 0 48 46" aria-hidden="true"><polyline points="' + line + '" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>' + dots + "</svg>");
    const text = document.createElement("div");
    const h = document.createElement("h2");
    h.textContent = t("vb.andere.titel", "Something different: connect the dots");
    const p = document.createElement("p");
    p.textContent = t("vb.andere.text", "Numbers, the alphabet, days, months: tap the words in the right order until a picture appears.");
    text.append(h, p);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "vb-btn";
    b.textContent = t("vb.andere.los", "Try it");
    b.addEventListener("click", () => wechsleArt("punkte"));
    box.append(text, b);
  }

  /** Restart a CSS entrance animation on `el` (class `cls`), unless motion is reduced. */
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function einblenden(el, cls) {
    if (!el || still()) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    window.setTimeout(() => el.classList.remove(cls), 900);
  }

  /** Bring the round into view gently, and only when its top is not already on screen. */
  function zurRunde(box) {
    const top = box.getBoundingClientRect().top;
    if (top >= 64 && top <= innerHeight * 0.55) return;
    box.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" });
  }

  function url() {
    const q = new URLSearchParams();
    q.set("pack", state.pack.id);
    q.set("niveau", state.niveau);
    if (state.thema) q.set("thema", state.thema);
    history.replaceState(null, "", `${location.pathname}?${q}`);
  }

  /* ------------------------------------------------------------ session ---- */
  async function neueSitzung({ nachOben = false } = {}) {
    state.ausgeliehen = null;
    state.basis = Math.random().toString(36).slice(2, 8);
    state.runde = 0;
    state.benutzt = new Set();
    state.ergebnisse = [];
    url();
    zeichneSteuer();
    await starteRunde();
    if (nachOben) scrollTo({ top: 0, behavior: still() ? "auto" : "smooth" });
  }

  async function starteRunde() {
    meldung.hidden = true;
    let set = state.ausgeliehen;
    let extra = {};
    if (!set) {
      const seed = rundenSeed(state.basis, state.runde);
      if (state.pack.art === "punkte") {
        const r = rundePunkte(state.pack, { folgen: kurs.folgen ?? [], saetzePool: pools.saetze ?? [] }, { seed, niveau: state.niveau, ausser: state.benutzt, texte: packTexte(state.pack) });
        if (!r.set) return state.runde > 0 ? sitzungsEnde() : zeigeMeldung(t("vb.fehler.keine", "There is no round for this choice yet."));
        if (state.pack.quelle === "folge") r.set = { ...r.set, ...packTexte(state.pack) };
        r.benutzt.forEach((k) => state.benutzt.add(k));
        return zeigeRunde(r.set, {});
      }
      const gen = GENERATOREN[state.pack.quelle];
      const r = gen(pools[state.pack.quelle] ?? [], {
        seed,
        niveau: state.niveau,
        ...(state.thema ? { thema: state.thema } : {}),
        ausser: state.benutzt,
        texte: packTexte(state.pack),
      });
      if (!r.set) return state.runde > 0 ? sitzungsEnde() : zeigeMeldung(t("vb.fehler.keine", "There is no round for this choice yet."));
      r.benutzt.forEach((k) => state.benutzt.add(k));
      set = r.set;
      extra = { themaName: r.themaName, thema: r.thema };
    }
    await zeigeRunde(set, extra);
  }

  function zeigeMeldung(text) {
    meldung.textContent = text;
    meldung.hidden = false;
    rundeBox.hidden = true;
  }

  /* -------------------------------------------------------------- round ---- */
  async function zeigeRunde(set, extra) {
    rundeBox.hidden = false;
    if (root.dataset.bereit) einblenden(rundeBox, "vb-runde--neu");
    if (set.art === "punkte") return zeigePunkte(set);
    $("[data-punkte]").hidden = true;
    punkte?.destroy?.();
    punkte = null;
    rundeState = { set, extra, phase: "zeichnen", pruefungen: 0, erst: null, aufgezeichnet: new Set(), nochmalZaehlt: true };
    const host = $("[data-brett]");
    if (brett) brett.neu(set);
    else brett = mountBrett(host, set, { t, sage, lang, onChange: aenderung });
    $("[data-titel]").textContent = set.titel;
    $("[data-anweisung]").textContent = anweisungText(set);
    zaehler(state.ausgeliehen ? 1 : RUNDEN);
    $("[data-warum]").textContent = "";
    $("[data-ergebnis]").hidden = true;
    $("[data-schritt]").textContent = t("vb.schritt.start", "Draw a line from a card to the card that goes with it. Or tap two cards one after the other.");
    host.hidden = false;
    leiste();
    brett.redraw();
    rerender = () => {
      $("[data-anweisung]").textContent = anweisungText(rundeState.set);
      leiste();
    };
  }

  /** "Round 2 of 5" as dots: done ones filled, the current one wide. The words stay for screen readers. */
  function zaehler(gesamt) {
    const el = $("[data-zaehler]");
    if (state.ausgeliehen) {
      el.textContent = "";
      return;
    }
    const text = t("vb.runde.zaehler", "Round {n} of {gesamt}", { n: state.runde + 1, gesamt });
    el.innerHTML = `<span class="vb-dots" aria-hidden="true">${Array.from({ length: gesamt }, (_, i) => `<i class="${i < state.runde ? "is-fertig" : i === state.runde ? "is-jetzt" : ""}"></i>`).join("")}</span><span class="vb-zaehler-txt"></span>`;
    el.querySelector(".vb-zaehler-txt").textContent = text;
  }

  const anweisungText = (set) => set.anweisung || t("vb.anweisung.standard", "Connect what goes together.");

  function aenderung() {
    if (!rundeState || rundeState.phase === "fertig") return;
    brett.loescheOffenMarken();
    leiste();
  }

  /** The buttons of the round, by phase. */
  function leiste() {
    const bar = $("[data-leiste]");
    bar.textContent = "";
    const btn = (text, cls, fn, wait) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `vb-btn ${cls}`;
      b.textContent = text;
      if (wait) setWaiting(b, wait.why, wait.mark);
      b.addEventListener("click", (e) => {
        if (b.getAttribute("aria-disabled") === "true") {
          if (wait) brett?.markiereOffen(wait.offen);
          e.preventDefault();
          return;
        }
        fn();
      });
      bar.append(b);
      return b;
    };
    const rs = rundeState;
    if (!rs || rs.set.art === "punkte") return;
    if (rs.phase === "zeichnen" || rs.phase === "korrektur") {
      const erg = checkPaare(rs.set, brett.linien());
      const wait = erg.linien.length ? null : { why: wartetText(erg), mark: ".vb-karte.is-offen", offen: erg.offen };
      rs.offenJetzt = wait ? erg.offen : null;
      btn(rs.phase === "zeichnen" ? tx("pruefen") : tx("nochmalPruefen"), "vb-btn--primary", pruefe, wait);
    } else if (rs.phase === "loesung") {
      btn(tx("loesung"), "vb-btn--primary", zeigeLoesung);
    } else if (rs.phase === "fertig") {
      btn(tx("nochmal"), "", nochmal);
      if (!state.ausgeliehen) btn(state.runde + 1 >= RUNDEN ? tx("ende") : tx("weiter"), "vb-btn--primary", weiter);
    }
    const druck = btn(tx("drucken"), "", () => drucke(druck));
  }

  /** The round as an A4 sheet with the key on page two. The same seed, so sheet and screen match. */
  const drucke = (knopf) => druckeSet(rundeState?.set, knopf, druckTexte(lang, bildWort));

  function wartetText(erg) {
    const n = erg.offen.links.length;
    if (n === 0) return t("vb.warte.rechts", "Every card needs at least one line.");
    if (n === rundeState?.set.links.length) return t("vb.warte.erste", "Draw a line first.");
    return n === 1 ? t("vb.warte.eine", "Connect the last card first.") : t("vb.warte.mehr", "Connect all the cards first. {n} still open.", { n });
  }

  function pruefe() {
    const rs = rundeState;
    const erg = checkPaare(rs.set, brett.linien());
    // Only right lines so far, some cards still open: a look, not a try.
    const teil = !erg.vollstaendig && erg.falsch === 0;
    if (!teil) rs.pruefungen++;
    brett.markiere(erg);
    if (!teil) liveApi.melde({ runde: state.runde, richtig: erg.richtig, gesamt: rs.set.paare.length, fertig: !!erg.alleRichtig, versuche: rs.pruefungen });
    if (!erg.vollstaendig) brett.markiereOffen(erg.offen);
    zeigeGruende(erg);
    // tracking: every pair on the first check; later only the pairs that got fixed
    const set = rs.set;
    const ersteMal = !teil && rs.pruefungen === 1;
    for (const x of erg.linien) {
      const gemerkt = rs.aufgezeichnet.has(x.l);
      // A line checked right in an earlier look is counted once, as right first time.
      if (!gemerkt && (ersteMal || x.ok)) zaehle(set, x, (ersteMal || (teil && rs.pruefungen === 0)) && rs.nochmalZaehlt);
      if (x.ok || ersteMal) rs.aufgezeichnet.add(x.l);
    }
    if (ersteMal) rs.erst = erg.richtig;
    if (teil) {
      sage(t("vb.live.teil", "{r} lines are right. {n} still open.", { r: erg.richtig, n: erg.offen.links.length }));
    } else if (erg.alleRichtig) {
      rs.phase = "fertig";
      rs.richtigEnde = erg.richtig;
      rs.geloest = false;
      zeigeErgebnis();
      sage(t("vb.live.alleRichtig", "All lines are right."));
    } else if (rs.pruefungen >= 2 && erg.vollstaendig) {
      rs.phase = "loesung";
      sage(t("vb.live.falsch2", "Not everything is right yet."));
    } else {
      rs.phase = "korrektur";
      sage(t("vb.live.falsch1", "{n} lines are wrong. Draw them again.", { n: erg.falsch }));
    }
    $("[data-schritt]").textContent = teil
      ? t("vb.schritt.teil", "The green lines are right. Now connect the other cards.")
      : rs.phase === "korrektur"
        ? t("vb.schritt.korrektur", "The red lines are wrong. Draw them again or tap ✕ and try once more.")
        : "";
    leiste();
  }

  function zaehle(set, x, zaehlt) {
    const l = karteVon(set, x.l);
    const r = karteVon(set, x.r);
    const soll = karteVon(set, set.paare.find((p) => p.l === x.l).r);
    const pack = state.pack;
    if (state.ausgeliehen) return;
    recordResult(
      {
        source: "verbinden",
        itemId: `${pack.id}:${schluessel(l.text).slice(0, 60)}`,
        prompt: l.text,
        expected: soll.text,
        given: r.text,
        level: set.niveau || state.niveau,
        topic: pack.quelle === "grammatik" ? rundeState.extra.themaName || label(pack) : label(pack),
        href: `${pfad}?${new URLSearchParams({ pack: pack.id, niveau: state.niveau, ...(rundeState.extra.thema ? { thema: rundeState.extra.thema } : {}) })}`,
      },
      x.ok,
    );
    if (zaehlt) recordAttempt({ skill: pack.skill ?? "grammatik", correct: x.ok, id: `verbinden:${pack.id}:${x.l}`, topic: rundeState.extra.thema || undefined, item: `${set.id}:${x.l}` });
  }

  function zeigeGruende(erg) {
    const ul = $("[data-warum]");
    ul.textContent = "";
    for (const x of erg.linien.filter((y) => !y.ok)) {
      const li = document.createElement("li");
      const s = document.createElement("strong");
      const l = karteVon(rundeState.set, x.l);
      const r = karteVon(rundeState.set, rundeState.set.paare.find((p) => p.l === x.l).r);
      s.textContent = t("vb.warum.kopf", "{a} goes with {b}.", { a: l.text.replace(/<\/?u>/g, ""), b: r.text.replace(/<\/?u>/g, "") });
      li.append(s);
      if (x.warum) {
        const p = document.createElement("span");
        p.textContent = x.warum.replace(/<\/?u>/g, "");
        li.append(p);
      }
      ul.append(li);
    }
  }

  function zeigeLoesung() {
    const rs = rundeState;
    const erg = checkPaare(rs.set, brett.linien());
    brett.zeigeLoesung(erg.fehlend);
    rs.phase = "fertig";
    rs.richtigEnde = erg.richtig;
    rs.geloest = true;
    zeigeErgebnis();
    leiste();
  }

  function zeigeErgebnis() {
    const rs = rundeState;
    const gesamt = rs.set.paare.length;
    const box = $("[data-ergebnis]");
    box.textContent = "";
    const h = document.createElement("h3");
    const p = document.createElement("p");
    if (rs.erst === gesamt) {
      h.textContent = t("vb.ergebnis.perfekt", "All right the first time!");
      p.textContent = t("vb.ergebnis.perfekt.text", "{n} of {gesamt} pairs right straight away.", { n: rs.erst, gesamt });
    } else {
      h.textContent = rs.geloest ? t("vb.ergebnis.geloest", "Done, with the answer.") : t("vb.ergebnis.korrigiert", "Done, after correcting.");
      p.textContent = t("vb.ergebnis.text", "First time: {erst} of {gesamt} right. In the end: {ende} of {gesamt}.", { erst: rs.erst, gesamt, ende: rs.richtigEnde });
    }
    box.append(h, p);
    box.hidden = false;
    $("[data-schritt]").textContent = "";
    if (rs.nochmalZaehlt && !state.ausgeliehen) state.ergebnisse.push({ erst: rs.erst, gesamt });
    rs.nochmalZaehlt = false;
  }

  function nochmal() {
    const rs = rundeState;
    rs.phase = "zeichnen";
    rs.pruefungen = 0;
    rs.aufgezeichnet = new Set();
    brett.neu(rs.set);
    $("[data-warum]").textContent = "";
    $("[data-ergebnis]").hidden = true;
    $("[data-schritt]").textContent = t("vb.schritt.start", "Draw a line from a card to the card that goes with it. Or tap two cards one after the other.");
    leiste();
    brett.fokus();
  }

  async function weiter() {
    state.runde++;
    if (state.runde >= RUNDEN) return sitzungsEnde();
    await starteRunde();
    zurRunde($("[data-runde]"));
  }

  function sitzungsEnde() {
    recordSession(state.pack.skill ?? "grammatik");
    rundeBox.hidden = true;
    const box = $("[data-sitzung]");
    box.textContent = "";
    const richtig = state.ergebnisse.reduce((n, r) => n + r.erst, 0);
    const alle = state.ergebnisse.reduce((n, r) => n + r.gesamt, 0);
    const h = document.createElement("h2");
    h.textContent = t("vb.sitzung.titel", "Well done!");
    const p = document.createElement("p");
    p.textContent = t("vb.sitzung.text", "{n} of {gesamt} right the first time, in {runden} rounds.", { n: richtig, gesamt: alle, runden: state.ergebnisse.length });
    const ul = document.createElement("ul");
    state.ergebnisse.forEach((r, i) => {
      const li = document.createElement("li");
      li.textContent = t("vb.sitzung.runde", "Round {n}: {erst} of {gesamt}", { n: i + 1, erst: r.erst, gesamt: r.gesamt });
      ul.append(li);
    });
    const bar = document.createElement("div");
    bar.className = "vb-leiste";
    const neu = document.createElement("button");
    neu.type = "button";
    neu.className = "vb-btn vb-btn--primary";
    neu.textContent = t("vb.sitzung.neu", "New rounds");
    neu.addEventListener("click", () => {
      box.hidden = true;
      neueSitzung();
    });
    bar.append(neu);
    box.append(h, p, ul, bar);
    box.hidden = false;
    einblenden(box, "vb-runde--neu");
    zurRunde(box);
  }

  /* ------------------------------------------------------------- punkte ---- */
  async function zeigePunkte(set) {
    rundeState = { set, extra: {}, phase: "punkte" };
    const host = $("[data-punkte]");
    $("[data-brett]").hidden = true;
    host.hidden = false;
    $("[data-titel]").textContent = set.titel;
    $("[data-anweisung]").textContent = anweisungText(set);
    zaehler(state.ausgeliehen ? 1 : RUNDEN);
    $("[data-warum]").textContent = "";
    $("[data-ergebnis]").hidden = true;
    const schritt = $("[data-schritt]");
    schritt.textContent = t("vb.punkte.start", "Tap the words one after the other, in the right order. Start now.");
    const bar = $("[data-leiste]");
    bar.textContent = "";
    rerender = () => {};
    punkte?.destroy?.();
    const { mountPunkte } = await import("./punkteBrett.js");
    const mk = (text, cls, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `vb-btn ${cls}`;
      b.textContent = text;
      b.addEventListener("click", fn);
      bar.append(b);
      return b;
    };
    punkte = mountPunkte(host, set, {
      t,
      sage,
      lang,
      bildWort,
      schritt,
      onFertig: (res) => {
        const box = $("[data-ergebnis]");
        box.textContent = "";
        const h = document.createElement("h3");
        h.textContent = res.wort ? t("vb.punkte.geschafft", "Done: {wort}", { wort: res.wort }) : t("vb.sitzung.titel", "Well done!");
        const p = document.createElement("p");
        p.textContent = res.fehler ? t("vb.punkte.fehler", "{n} wrong tries.", { n: res.fehler }) : t("vb.punkte.ohneFehler", "Not a single mistake!");
        box.append(h, p);
        box.hidden = false;
        if (!state.ausgeliehen) {
          state.ergebnisse.push({ erst: res.richtigErst, gesamt: set.folge.length });
          recordAttempt({ skill: state.pack.skill ?? "wortschatz", correct: res.fehler === 0, id: `verbinden:${state.pack.id}:${set.id}`, item: set.id });
          liveApi.melde({ runde: state.runde, richtig: res.richtigErst, gesamt: set.folge.length, fertig: true, versuche: 1 });
        }
        bar.textContent = "";
        mk(tx("nochmal"), "", () => zeigePunkte(set));
        if (!state.ausgeliehen) mk(state.runde + 1 >= RUNDEN ? tx("ende") : tx("weiter"), "vb-btn--primary", weiter);
        const d = mk(tx("drucken"), "", () => drucke(d));
      },
    });
    const d0 = mk(tx("drucken"), "", () => drucke(d0));
  }

  /* --------------------------------------------------------------- start ---- */
  // Live with the class: the teacher's board, or (with ?live=PIN) this phone reporting its rounds.
  const liveApi = mountLive(root, { params: () => ({ pack: state.pack.id, niveau: state.niveau, thema: state.thema, seed: state.basis }), runden: RUNDEN, t, seite, qr: opts.qr });
  zeichneSteuer();
  // The quiet print link in the round header (the bar below has its own after a round).
  $("[data-druck]")?.addEventListener("click", (e) => drucke(e.currentTarget));
  // notReady.js catches the tap on a waiting "Check" and fires this: light the cards that are still open
  $("[data-leiste]").addEventListener("da:notready", () => rundeState?.offenJetzt && brett?.markiereOffen(rundeState.offenJetzt));
  const geteilt = await ladeGeteilt(params, kurs.code);
  if (geteilt?.set) {
    state.ausgeliehen = geteilt.set;
    steuer.hidden = true;
    zeichneAndere();
    await zeigeRunde(geteilt.set, {});
    root.dataset.geteilt = "1";
  } else if (geteilt?.fehler) {
    steuer.hidden = true;
    zeigeMeldung(geteilt.fehler);
  } else {
    url();
    await starteRunde();
  }
  root.dataset.bereit = "1";
}

/** A teacher's set from the link (#d=…) or from a class code (?set=CODE). Both go through
 *  leseSet() (teilen.js), so the page never shows anything the builder could not have made. */
async function ladeGeteilt(params, kurs) {
  const frag = location.hash.match(/^#d=(.+)$/);
  const code = params.get("set");
  if (!frag && !code) return null;
  const FEHLER = {
    code: t("vb.fehler.code", "This code doesn't exist. Check the six characters."),
    db: t("vb.fehler.db", "The code can't be opened right now. Ask your teacher for the link."),
    browser: t("vb.fehler.browser", "Your browser can't open this link. Ask your teacher for a code."),
  };
  const sonst = t("vb.fehler.set", "This set couldn't be opened. Ask your teacher for a new link.");
  try {
    const m = await import("./teilen.js");
    const r = frag ? await m.setAusFragment(frag[1]) : await m.setAusCode(code, kurs);
    if (r.set) return r;
    return { fehler: FEHLER[r.fehler] ?? sonst };
  } catch {
    return { fehler: sonst };
  }
}
