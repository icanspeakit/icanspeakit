// Connect: the teachers' builder (port of deutschacademy src/lib/verbinden/lehrkraft.js). Title,
// level, instruction, then the pairs row by row (left card, right card). Paste a list
// ("big = small", or tab-separated from Google Sheets / Excel) and the rows fill. A live
// preview runs on the real engine; "Shuffle" shuffles the right column. Share by LINK (the set
// rides in the URL fragment, works without the database), QR code, and a class CODE once saved.
// Print as an A4 sheet with the key.
//
// Everything but saving works without an account. Saving and "My sets" need a sign-in and the
// migration supabase/migrations/20261201120000_verbinden_sets.sql (written, not applied); until
// then the builder says so.
import { t, onUiText } from "virtual:icanspeak/app/lib/uiText.js";
import { currentUser } from "virtual:icanspeak/app/lib/liveQuiz/custom.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { mountBrett } from "./linien.js";
import { baueSet, GRENZEN, sauber, schluessel } from "./sets.js";
import { setZuFragment, linkFuer, codeLinkFuer } from "./teilen.js";
import { BILDER, bilderFuer, waehleBild } from "./punkte.js";
import { druckeSet, druckTexte } from "./seite.js";

const MIN = GRENZEN.paareMin;
const MAX = GRENZEN.paareMax;
const STARTZEILEN = 6;

/** Lines of a pasted list → [[left, right]]. Separators: tab, "=", ";". Lines without a
 *  separator are skipped. */
export function zeilenAusText(text) {
  const out = [];
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const m = line.includes("\t") ? line.split("\t") : line.includes("=") ? [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)] : line.includes(";") ? [line.slice(0, line.indexOf(";")), line.slice(line.indexOf(";") + 1)] : null;
    if (!m) continue;
    const l = sauber(m[0]);
    const r = sauber(m[1]);
    if (l && r) out.push([l, r]);
  }
  return out;
}

/** Warnings for a list of rows: cards that read the same on one side. */
export function pruefeZeilen(rows) {
  const seite = (i) => {
    const seen = new Map();
    const doppelt = new Set();
    rows.forEach((r, n) => {
      const k = schluessel(r[i]);
      if (!k) return;
      if (seen.has(k)) {
        doppelt.add(n);
        doppelt.add(seen.get(k));
      } else seen.set(k, n);
    });
    return doppelt;
  };
  const links = seite(0);
  const rechts = seite(1);
  // the same left card with two different right cards cannot be checked: both pairs drop out
  const mehrdeutig = new Set();
  rows.forEach((a, i) => rows.forEach((b, j) => i < j && schluessel(a[0]) && schluessel(a[0]) === schluessel(b[0]) && schluessel(a[1]) !== schluessel(b[1]) && (mehrdeutig.add(i), mehrdeutig.add(j))));
  const voll = rows.filter((r) => schluessel(r[0]) && schluessel(r[1])).length;
  return { links, rechts, mehrdeutig, voll };
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

/**
 * @param root  #vb-bau with data-seite (absolute URL of the game page), data-kurs (course code),
 *              data-lang, data-bilder ({ id: word }), data-anmelden (the sign-in page)
 * @param opts  { qr(text) → Promise<svg> } from the course page (optional)
 */
export function mountBaukasten(root, opts = {}) {
  const $ = (s) => root.querySelector(s);
  const spielUrl = new URL(root.dataset.seite || "/", location.origin).href; // the game page's path with the base, made absolute
  const kurs = root.dataset.kurs || "";
  const lang = root.dataset.lang || "";
  const bilderWoerter = JSON.parse(root.dataset.bilder || "{}");
  const bildWort = (id) => bilderWoerter[id] ?? id;
  onUiText(() => markiere());

  const rows = Array.from({ length: STARTZEILEN }, () => ["", ""]);
  let mischSeed = 1;
  let brett = null;
  let punkteBrett = null;
  let art = "paare";
  let bearbeiteId = null; // id of a saved set being edited
  const zeilenBox = $("[data-zeilen]");
  const warte = () => t("vb.bau.warte", "Fill in at least {n} complete rows.", { n: MIN });
  const fehlerText = () => t("vb.bau.fehler", "That didn't work just now. Check your internet connection and try again.");

  /* -------------------------------------------------------------- rows ---- */
  function zeichneZeilen() {
    zeilenBox.textContent = "";
    rows.forEach((r, i) => {
      const z = el("div", "vb-zeile");
      z.append(el("span", "vb-nr", String(i + 1)));
      for (const k of [0, 1]) {
        const inp = el("input");
        inp.type = "text";
        inp.maxLength = GRENZEN.karteMax;
        inp.value = r[k];
        if (lang) inp.lang = lang;
        inp.setAttribute("aria-label", t(k === 0 ? "vb.bau.links" : "vb.bau.rechts", k === 0 ? "Left card, row {n}" : "Right card, row {n}", { n: i + 1 }));
        inp.dataset.i = String(i);
        inp.dataset.k = String(k);
        inp.autocomplete = "off";
        inp.addEventListener("input", () => {
          rows[i][k] = inp.value;
          aenderung(false);
        });
        inp.addEventListener("paste", (e) => {
          const text = e.clipboardData?.getData("text") ?? "";
          if (!/[\t\n=;]/.test(text)) return;
          const liste = zeilenAusText(text);
          if (!liste.length) return;
          e.preventDefault();
          uebernimm(liste, i);
        });
        inp.addEventListener("keydown", (e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          const next = zeilenBox.querySelector(`input[data-i="${k === 0 ? i : i + 1}"][data-k="${k === 0 ? 1 : 0}"]`);
          if (next) next.focus();
          else if (rows.length < MAX && k === 1) {
            rows.push(["", ""]);
            zeichneZeilen();
            zeilenBox.querySelector(`input[data-i="${rows.length - 1}"][data-k="0"]`)?.focus();
          }
        });
        z.append(inp);
      }
      const weg = el("button", "vb-weg", "✕");
      weg.type = "button";
      weg.setAttribute("aria-label", t("vb.bau.zeileWeg", "Remove row {n}", { n: i + 1 }));
      weg.addEventListener("click", () => {
        rows.splice(i, 1);
        while (rows.length < MIN) rows.push(["", ""]);
        zeichneZeilen();
        aenderung(true);
      });
      z.append(weg);
      zeilenBox.append(z);
    });
    $("[data-mehr]").hidden = rows.length >= MAX;
    markiere();
  }

  function uebernimm(liste, ab = 0) {
    let n = ab;
    for (const [l, r] of liste) {
      if (n >= MAX) break;
      if (n >= rows.length) rows.push(["", ""]);
      rows[n++] = [l, r];
    }
    while (rows.length < MIN) rows.push(["", ""]);
    zeichneZeilen();
    aenderung(true);
  }

  function markierePunkte() {
    const folge = folgeAusText();
    const w = $("[data-warnung-punkte]");
    const teile = [];
    if (new Set(folge.map((x) => schluessel(x))).size < folge.length) teile.push(t("vb.bau.warn.folgeGleich", "Two words read the same. Each word may appear only once."));
    if (folge.length > 0 && folge.length < GRENZEN.folgeMin) teile.push(t("vb.bau.warn.folgeWenig", "At least {n} words.", { n: GRENZEN.folgeMin }));
    if (folge.length > GRENZEN.folgeMax) teile.push(t("vb.bau.warn.folgeViel", "At most {n} words.", { n: GRENZEN.folgeMax }));
    w.textContent = teile.join(" ");
    w.hidden = teile.length === 0;
    // pictures that have enough points for this many words
    const sel = $("[data-bild]");
    const vorher = sel.value;
    const passend = bilderFuer(Math.max(folge.length, 1));
    sel.textContent = "";
    sel.append(new Option(t("vb.bau.bildAuto", "Picture: automatic"), ""));
    for (const b of passend) sel.append(new Option(bildWort(b.id), b.id));
    sel.value = passend.some((b) => b.id === vorher) ? vorher : "";
  }

  function markiere() {
    if (art === "punkte") return markierePunkte();
    const p = pruefeZeilen(rows);
    zeilenBox.querySelectorAll("input").forEach((inp) => {
      const i = Number(inp.dataset.i);
      const k = Number(inp.dataset.k);
      inp.classList.toggle("is-doppelt", (k === 0 ? p.links : p.rechts).has(i) || p.mehrdeutig.has(i));
    });
    const w = $("[data-warnung]");
    const teile = [];
    if (p.mehrdeutig.size) teile.push(t("vb.bau.warn.mehrdeutig", "Two cards on the left read the same, but the right side says something different. That can't be checked: these pairs are left out."));
    else if (p.links.size) teile.push(t("vb.bau.warn.links", "Two cards on the left read the same. Make them different or delete one."));
    if (p.rechts.size && !p.mehrdeutig.size) teile.push(t("vb.bau.warn.rechts", "The same cards on the right become one card. Several lines then lead to it."));
    if (p.voll > 0 && p.voll < MIN) teile.push(t("vb.bau.warn.wenig", "At least {n} complete rows.", { n: MIN }));
    w.textContent = teile.join(" ");
    w.hidden = teile.length === 0;
    return p;
  }

  /* ----------------------------------------------------------- preview ---- */
  const kopf = () => ({
    titel: sauber($("[data-titel]").value, GRENZEN.titelMax),
    niveau: $("[data-niveau]").value,
    anweisung: sauber($("[data-anweisung]").value, GRENZEN.anweisungMax),
  });

  const folgeAusText = () => $("[data-folge]").value.split(/\r?\n/).map((w) => sauber(w)).filter(Boolean);

  function aktuellesSet() {
    if (art === "punkte") {
      const folge = folgeAusText();
      const k = kopf();
      const gleich = new Set(folge.map((w) => schluessel(w))).size < folge.length;
      if (folge.length < GRENZEN.folgeMin || folge.length > GRENZEN.folgeMax || gleich) return null;
      const gewaehlt = $("[data-bild]").value;
      const bild = BILDER.find((b) => b.id === gewaehlt && b.punkte.length >= folge.length) ?? waehleBild(folge.length, `bau-${mischSeed}`);
      return { id: "bau", art: "punkte", ...k, folge, bild: bild.id };
    }
    const paare = rows.map((r) => ({ l: sauber(r[0]), r: sauber(r[1]) })).filter((p) => p.l && p.r);
    const bau = baueSet({ id: "bau", ...kopf(), paare, seed: `bau-${mischSeed}`, linksFest: true, textMax: GRENZEN.karteMax });
    return bau.set;
  }

  let timer = 0;
  function aenderung(sofort) {
    markiere();
    clearTimeout(timer);
    timer = setTimeout(vorschau, sofort ? 0 : 250);
    $("[data-teilen-box]").hidden = true;
  }

  async function vorschau() {
    const set = aktuellesSet();
    const box = $("[data-vorschau]");
    $("[data-vorschau-leer]").hidden = !!set;
    box.hidden = !set;
    for (const b of root.querySelectorAll("[data-braucht-set]")) setWaiting(b, set ? "" : warte());
    if (!set) return;
    const sage = (s) => ($("[data-live]").textContent = s);
    if (set.art === "punkte") {
      brett?.destroy();
      brett = null;
      punkteBrett?.destroy();
      const m = await import("./punkteBrett.js");
      punkteBrett = m.mountPunkte(box, set, { t, sage, lang, bildWort, onFertig: () => {} });
      return;
    }
    punkteBrett?.destroy();
    punkteBrett = null;
    if (brett) brett.neu(set);
    else brett = mountBrett(box, set, { t, sage, lang, ohneDemo: true });
  }

  /* ----------------------------------------------------------- sharing ---- */
  const meldung = (s, warn) => {
    const m = $("[data-meldung]");
    m.textContent = s ?? "";
    m.hidden = !s;
    m.classList.toggle("is-warn", !!warn);
  };

  async function teilen(extra = {}) {
    const set = aktuellesSet();
    if (!set) return meldung(warte(), true);
    const frag = await setZuFragment(set);
    $("[data-teilen-box]").hidden = false;
    const link = $("[data-link]");
    const warn = $("[data-link-warn]");
    warn.hidden = !!frag;
    if (frag) {
      link.value = linkFuer(frag, spielUrl);
      zeigeQr(link.value);
    } else {
      link.value = "";
      $("[data-qr]").textContent = "";
      warn.textContent = t("vb.bau.zuLang", "The set is too big for a link. Save it (with an account) and share the code, or shorten the cards.");
    }
    const cb = $("[data-code-box]");
    cb.hidden = !extra.code;
    if (extra.code) {
      $("[data-code]").textContent = extra.code;
      $("[data-code-link]").value = codeLinkFuer(extra.code, spielUrl);
      zeigeQr(codeLinkFuer(extra.code, spielUrl));
    }
  }

  async function zeigeQr(text) {
    if (!opts.qr) return;
    try {
      const svg = await opts.qr(text);
      const q = $("[data-qr]");
      q.innerHTML = svg; // generated by the qrcode library from the link, no user HTML
      const s = q.querySelector("svg");
      s?.setAttribute("role", "img");
      s?.setAttribute("aria-label", t("vb.bau.qr", "QR code for the set"));
      s?.setAttribute("class", "vb-qr");
    } catch {}
  }

  async function kopieren(sel, btn) {
    const v = $(sel).value;
    try {
      await navigator.clipboard.writeText(v);
      btn.textContent = t("vb.bau.kopiert", "Copied");
    } catch {
      $(sel).select();
    }
  }

  /* ---------------------------------------------------------- database ---- */
  async function speichernKlick() {
    const set = aktuellesSet();
    if (!set) return meldung(warte(), true);
    const user = await currentUser();
    if (!user) {
      meldung(t("vb.bau.anmelden", "Sign in to save. You can use the link and the printout without an account."), true);
      const a = $("[data-anmelden]");
      a.hidden = false;
      return;
    }
    try {
      const { speichern } = await import("./daten.js");
      const r = await speichern(set, kurs, bearbeiteId, t("vb.bau.ohneTitel", "Untitled"));
      bearbeiteId = r.id;
      meldung(t("vb.bau.gespeichert", "Saved. The class opens the set with the code."));
      await teilen({ code: r.code });
      await liste();
    } catch (e) {
      if (e.code === "tabelle") meldung(t("vb.bau.nochnicht", "Saving doesn't work yet. Until then, share the set with the link, the QR code or the printout."), true);
      else if (e.code === "limit") meldung(t("vb.bau.limit", "You have saved 60 sets. Delete one to save a new one."), true);
      else meldung(fehlerText(), true);
    }
  }

  async function liste() {
    const user = await currentUser();
    const sec = $("[data-meine]");
    if (!user) return (sec.hidden = true);
    let sets;
    try {
      sets = await (await import("./daten.js")).meineSets(kurs);
    } catch {
      sec.hidden = true;
      return;
    }
    sec.hidden = false;
    const ul = $("[data-meine-liste]");
    ul.textContent = "";
    $("[data-meine-leer]").hidden = sets.length > 0;
    for (const s of sets) {
      const li = el("li");
      const info = el("span");
      info.append(el("strong", "", s.titel), document.createTextNode(` · ${s.niveau || "–"} · ${t("vb.bau.code", "Code")} ${s.code}`));
      li.append(info);
      const btn = (text, fn, cls = "") => {
        const b = el("button", `vb-btn ${cls}`, text);
        b.type = "button";
        b.addEventListener("click", fn);
        li.append(b);
        return b;
      };
      btn(t("vb.bau.oeffnen", "Edit"), () => lade(s));
      btn(t("vb.bau.duplizieren", "Duplicate"), async () => {
        try {
          const { speichern } = await import("./daten.js");
          await speichern({ ...s.set, titel: `${s.titel} (${t("vb.bau.kopie", "copy")})`.slice(0, 80) }, kurs);
          await liste();
        } catch {
          meldung(fehlerText(), true);
        }
      });
      btn(t("vb.bau.loeschen", "Delete"), () => {
        // a confirm in the page, never a browser dialog
        li.textContent = "";
        li.append(el("span", "", t("vb.bau.loeschenFrage", "Really delete “{titel}”?", { titel: s.titel })));
        btn(t("vb.bau.loeschenJa", "Yes, delete"), async () => {
          try {
            await (await import("./daten.js")).loeschen(s.id);
            if (bearbeiteId === s.id) bearbeiteId = null;
            await liste();
          } catch {
            meldung(fehlerText(), true);
          }
        }, "vb-btn--primary");
        btn(t("vb.bau.loeschenNein", "No"), liste);
      });
      ul.append(li);
    }
  }

  function lade(s) {
    if (!s.set) return;
    bearbeiteId = s.id;
    $("[data-titel]").value = s.set.titel;
    $("[data-niveau]").value = s.set.niveau || "";
    $("[data-anweisung]").value = s.set.anweisung || "";
    if (s.set.art === "punkte") {
      setzeArt("punkte");
      $("[data-folge]").value = s.set.folge.join("\n");
      aenderung(true);
      return;
    }
    setzeArt("paare");
    const text = (id) => [...s.set.links, ...s.set.rechts].find((c) => c.id === id)?.text ?? "";
    rows.length = 0;
    for (const p of s.set.paare) rows.push([text(p.l), text(p.r)]);
    while (rows.length < MIN) rows.push(["", ""]);
    zeichneZeilen();
    aenderung(true);
    $("[data-titel]").scrollIntoView({ block: "center" });
  }

  /* ------------------------------------------------------------- print ---- */
  function drucken(btn) {
    const set = aktuellesSet();
    if (!set) return meldung(warte(), true);
    druckeSet(set, btn, druckTexte(lang, bildWort));
  }

  function setzeArt(neu) {
    art = neu;
    for (const b of root.querySelectorAll("[data-art]")) b.setAttribute("aria-pressed", String(b.dataset.art === art));
    $("[data-panel-paare]").hidden = art !== "paare";
    $("[data-panel-punkte]").hidden = art !== "punkte";
    brett?.destroy();
    brett = null;
    punkteBrett?.destroy();
    punkteBrett = null;
    aenderung(true);
  }

  /* -------------------------------------------------------------- wire ---- */
  for (const b of root.querySelectorAll("[data-art]")) b.addEventListener("click", () => setzeArt(b.dataset.art));
  $("[data-folge]").addEventListener("input", () => aenderung(false));
  $("[data-bild]").addEventListener("change", () => aenderung(true));
  for (const sel of ["[data-titel]", "[data-niveau]", "[data-anweisung]"]) $(sel).addEventListener("input", () => aenderung(false));
  $("[data-mehr]").addEventListener("click", () => {
    if (rows.length < MAX) rows.push(["", ""]);
    zeichneZeilen();
    zeilenBox.querySelector(`input[data-i="${rows.length - 1}"][data-k="0"]`)?.focus();
  });
  $("[data-liste-ok]").addEventListener("click", () => {
    const liste = zeilenAusText($("[data-liste]").value);
    if (!liste.length) return meldung(t("vb.bau.listeLeer", "No rows found. Write one pair per line: left = right."), true);
    meldung("");
    uebernimm(liste, 0);
    $("[data-liste]").value = "";
  });
  $("[data-mischen]").addEventListener("click", () => {
    mischSeed++;
    aenderung(true);
  });
  $("[data-teilen]").addEventListener("click", () => teilen());
  $("[data-speichern]").addEventListener("click", speichernKlick);
  $("[data-drucken]").addEventListener("click", (e) => drucken(e.currentTarget));
  $("[data-link-kopieren]").addEventListener("click", (e) => kopieren("[data-link]", e.currentTarget));
  $("[data-code-kopieren]").addEventListener("click", (e) => kopieren("[data-code-link]", e.currentTarget));

  zeichneZeilen();
  vorschau();
  liste();
  root.dataset.bereit = "1";
}
