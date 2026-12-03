// This course's slug tables: every URL that is derived from a data id (docs/shared-engine/PLAN.md §2).
//
// A grammar topic sits at the top level (/por-para), because every topic name is unique and is
// what a learner would type. Everything with generic ids (listening, reading, culture, speaking,
// writing, the ~500 vocabulary sets) keeps one level of section, so "/a1-supermarket" can never
// collide with a topic added later.
//
// Ids, data file names and localStorage keys stayed German (content-plan §1.3, §6), because code
// and saved progress key on them. Only the URL is the course's: section paths are Italian since
// the 2026-11-15 target-language URL pass (docs/slug-map.md); item, topic and unit slugs inside
// a section are still English. The English section paths 301 via src/data/legacy-redirects.json.
//
// Plain data with no imports: src/lib/routes.js applies the helper factory of the shared engine
// (@icanspeak/core/routes.js, createRoutes) to it and exports the helpers (topicPath, itemPath,
// sheetPath, workPath, examPath …) under their old names. The table shape is documented there
// (RouteTables). Unknown keys and slugs pass through every helper unchanged.

export default {
  // The pages the engine links to by role, without the base path (SectionPaths in core/routes.js).
  sections: {
    exercises: "/esercizi", exams: "/esami", progress: "/progressi", grammar: "/grammatica",
    vocabulary: "/vocabolario", knowledge: "/conoscenze", skills: "/competenze", games: "/giochi",
    account: "/account", placementTest: "/test-di-livello", mistakes: "/i-miei-errori", stepByStep: "/passo-passo",
    join: "/partecipa", quizPlay: "/gioco", lesson: "/lezione", survey: "/sondaggio",
    liveJoin: "/dal-vivo", teachers: "/insegnanti", quizHost: "/insegnanti/quiz", teacherLesson: "/insegnanti/lezione",
    timetable: "/insegnanti/orario", privacy: "/privacy", terms: "/condizioni", legal: "/note-legali",
  },
  // Pages that are hubs or overviews — places you pass through, not places you resume.
  notResumable: ["/", "/esercizi", "/esami", "/progressi", "/grammatica", "/conoscenze", "/insegnanti", "/gioco",
    "/note-legali", "/privacy", "/condizioni", "/test-di-livello", "/account",
    "/ascolto", "/lettura", "/scrittura", "/parlato", "/cultura", "/vocabolario", "/competenze"],
  // Grammar topics live at the top level (/<slug>): key (the workspace's `slug ?? id`, what
  // progress, lehrplan and verwandt use) → slug. topicPath(key) is the one way from a key to its URL.
  topics: {
    // A1
    nomen: "noun-gender", artikel: "articles", personalpronomen: "subject-pronouns",
    praesens: "present-regular", konjugation: "present-irregular",
    "praeteritum-sein-haben": "essere-avere", "verb-position-2": "essere-stare-basics",
    "berufe-mit-in": "ce-ci-sono", "w-fragen": "question-words", "ja-nein-fragen": "yes-no-questions",
    plural: "plurals", "adjektive-nach-sein": "adjective-agreement", possessivartikel: "possessives",
    "welcher-dieser": "demonstratives", gern: "piacere", "temporale-praepositionen": "time-and-days",
    aduso: "e-ma-o-perche", zahlen: "numbers", wortarten: "parts-of-speech",
    // A2
    perfekt: "passato-prossimo-avere", "zusammengesetzte-verben": "passato-prossimo-essere", "n-deklination": "imperfect",
    "trennbare-verben": "near-future", komposita: "stare-gerund",
    "reflexive-verben": "reflexive-verbs", akkusativ: "object-pronouns",
    dativ: "indirect-object-pronouns", modalverben: "modal-verbs",
    "komparativ-superlativ": "comparatives", "lokale-praepositionen": "prepositions-of-place",
    wechselpraepositionen: "articulated-prepositions", indefinitpronomen: "indefinites", satzstellung: "quantity-partitive",
    negation: "negation", "nebensaetze-weil-dass": "perche-siccome",
    "konjunktiv2-hoeflich": "polite-requests", positionsadverbien: "frequency-adverbs",
    "adjektivdeklination-a2": "adverbs-mente", "artikel-oder-nicht": "article-or-not",
    ordinalzahlen: "ordinals-dates",
    // B1
    zustandspassiv: "passato-vs-imperfetto", "praeteritum-plusquamperfekt": "trapassato-prossimo",
    "passiv-b1": "ci-ne", futur: "future-simple", "funktionen-von-werden": "condizionale",
    imperativ: "imperative", "infinitiv-mit-zu": "congiuntivo-presente",
    "verben-als-nomen": "congiuntivo-wishes", "infinitiv-ohne-zu": "infinitive-or-congiuntivo",
    finalsaetze: "per-affinche", "temporale-nebensaetze": "time-clauses",
    konditionalsaetze: "se-real", "als-oder-wenn": "combined-pronouns",
    "temporale-praepositionen-b1": "da-per-fa", relativpronomen: "relative-clauses",
    "indirekte-fragen": "indirect-questions", lassen: "fare-causative",
    "konnektoren-grund-gegengrund": "linkers", genitiv: "verbal-periphrases",
    adjektivdeklination: "adjective-position", "partizip-als-adjektiv": "participles",
    "verben-praepositionen": "verbs-prepositions", "da-wo-woerter": "stressed-pronouns",
    "nutzen-benutzen": "sapere-conoscere", positionsverben: "verbs-like-piacere",
    "wortbildung-nomen": "word-formation", "adjektive-als-nomen": "adjective-as-noun",
    // B2
    konjunktiv2: "congiuntivo-imperfetto", modalsaetze: "periodo-ipotetico", passiv: "passive-and-si",
    "relativsaetze-was-wo": "relative-clauses-advanced", "zumal-wohingegen": "reported-speech",
    "zweiteilige-konnektoren": "congiuntivo-opinion", konsekutivsaetze: "concession-consequence",
    negationswoerter: "probability", irgend: "gerundio-constructions", fokuspartikeln: "verbs-of-change",
    modalpartikeln: "discourse-markers", "adjektive-mit-praepositionen": "adjectives-prepositions",
    "nomen-verb-verbindungen": "collocations",
    // C1
    "konjunktiv-1": "sequence-of-tenses", "es-korrelat": "cleft-and-emphasis",
    passiversatz: "conditions-without-se", "futur-2": "non-finite-clauses",
    "irreale-vergleiche": "come-se-unreal", "subjektive-modalverben": "passato-remoto",
    "nominale-praepositionen": "formal-connectors", nominalisierung: "nominalisation",
    partizipialattribute: "formal-relatives", textkohaerenz: "cohesion", verbpraefixe: "prefixes",
  },
  // The reference tables under /grammatica/<ref> (src/data/nachschlagen/<file>.json): file name → slug.
  refBase: "/grammatica",
  refs: {
    "starke-schwache-verben": "verbi-irregolari",
    "trennbare-verben": "elenco-verbi-riflessivi",
    "verben-mit-praepositionen": "verbi-con-preposizioni",
  },
  // Teachers' worksheets and tandem sheets per topic (/insegnanti/schede/grammatica/<slug>,
  // /insegnanti/schede/tandem/<slug>): keyed like the topic, plus these reference sheets.
  sheetBase: "/insegnanti/schede",
  grammarSheets: "grammatica",
  sheets: { verbtabellen: "verb-tables", "typische-fehler": "common-mistakes" },
  refSheetPrefix: "reference-",
  // Item pages under a section: section path → item id (the key in the data, in progress and in
  // class-task refs h:<id>, l:<id>, k:<id> …) → slug.
  items: {
    "/ascolto": {
      "a1-ansage-bahnhof": "a1-station-announcement", "a1-anruf-arzt": "a1-health-centre-voicemail",
      "a1-supermarkt": "a1-supermarket", "a1-verabredung": "a1-arranging-to-meet",
      "a2-amt-termin": "a2-town-hall-appointment", "a2-wohnungsbesichtigung": "a2-flat-viewing",
      "a2-radio-wetter-verkehr": "a2-radio-weather-traffic", "a2-paketdienst": "a2-parcel-voicemails",
      "b1-krankmeldung": "b1-calling-in-sick", "b1-elterngespraech": "b1-tutor-meeting",
      "b1-radio-muelltrennung": "b1-radio-recycling", "b1-durchsage-ersatzverkehr": "b1-replacement-buses",
      "b2-diskussion-homeoffice": "b2-working-from-home-meeting", "b2-interview-anerkennung": "b2-degree-recognition-interview",
      "b2-beschwerde-versicherung": "b2-insurance-complaint", "b2-vortrag-ehrenamt": "b2-volunteering-talk",
    },
    "/lettura": {
      "a1-schilder-im-haus": "a1-notices-in-flats", "a1-nachricht-einladung": "a1-text-invitation",
      "a2-wohnungsanzeigen": "a2-flat-adverts", "a2-email-kurs-absage": "a2-language-school-email",
      "b1-digitales-buero": "b1-paperless-office", "b1-anzeigen": "b1-matching-notices",
      "b1-zeitungsartikel": "b1-local-news-article", "b1-forumsbeitraege": "b1-forum-posts",
      "b2-artikel-homeoffice": "b2-teleworking-article", "b2-kommentare-innenstadt": "b2-car-free-town-centre",
    },
    "/scrittura": {
      "a1-formular-anmeldung": "a1-sports-centre-form", "a1-nachricht-absage": "a1-cant-come",
      "a2-email-nachbarn": "a2-email-to-neighbour", "a2-formular-arztpraxis": "a2-health-centre-form",
      "a2-email-school": "a2-email-to-school",
      "b1-email-landlord": "b1-email-to-landlady", "b1-email-employer": "b1-time-off-email",
      "b1-formular-vhs": "b1-completing-a-form", "b1-brief-david": "b1-reply-to-javier",
      "b1-fehlerjagd": "b1-error-hunt", "b2-beschwerde-reiseveranstalter": "b2-holiday-complaint",
    },
    "/parlato": {
      "a1-sich-vorstellen": "a1-introducing-yourself", "a1-bild-bahnhof": "a1-picture-station",
      "a1-bild-kueche": "a1-picture-kitchen", "a1-bild-supermarkt": "a1-picture-supermarket",
      "a1-bild-spielplatz": "a1-picture-park", "a2-bild-gartenarbeit": "a2-picture-outdoor-work",
      "a2-bild-bus": "a2-picture-tram", "a2-bild-nachbarschaftsfest": "a2-picture-garden-meal",
      "a2-bild-wartezimmer": "a2-picture-doctors", "b1-bild-rolltreppe": "b1-picture-park",
      "b1-bild-bewerbungsgespraech": "b1-picture-job-interview", "b1-bild-werkstatt": "b1-picture-workshop",
      "b1-bild-buergeramt": "b1-picture-front-desk", "b2-vortrag-ehrenamt": "b2-talk-volunteering",
      "b2-diskussion-ehrenamt-schule": "b2-discussion-volunteering-school", "b2-planen-abschiedsfeier": "b2-planning-leaving-party",
      "b2-bild-wochenmarkt": "b2-picture-market", "b2-bild-videokonferenz": "b2-picture-video-call",
      "b2-bild-baustelle-innenstadt": "b2-picture-building-work", "b2-bild-wertstoffhof": "b2-picture-recycling-centre",
    },
    "/parlato/serie": {
      "a1-zuhause": "a1-at-home", "a2-unterwegs": "a2-out-and-about", "b1-arbeit": "b1-work", "b2-gesellschaft": "b2-society",
    },
    "/cultura": {
      "duzen-siezen": "tu-or-lei", pfand: "greetings", sonntagsruhe: "daily-rhythm", trinkgeld: "the-bar-and-paying",
      bundeslaender: "regions-of-italy", feiertage: "public-holidays", comida: "food-and-meals", fiestas: "festivals",
      muelltrennung: "recycling", termine: "appointments",
      anmeldung: "residenza", krankenversicherung: "public-health", mieten: "renting", schulsystem: "school-system",
      "arbeit-finden": "finding-a-job", "lenguas-cooficiales": "languages-and-dialects-of-italy", "mundo-hispano": "italian-in-the-world",
      ausbildung: "training-and-university", kuendigung: "leaving-a-job",
      "oeffentlich-rechtlicher-rundfunk": "rai-and-public-media", vereine: "associations-and-volunteering",
      "tradiciones-america": "italian-in-switzerland-and-san-marino",
      foederalismus: "state-and-regions", sozialversicherung: "inps-and-codice-fiscale", wahlen: "elections",
      "historia-compartida": "italian-emigration",
      erinnerungskultur: "the-republic", grundgesetz: "constitution", mitbestimmung: "unions-and-ccnl",
    },
    "/cultura/dietro-le-quinte": {
      "hallo-sagen": "saying-hello", "naehe-abstand": "queues-and-personal-space", "hoefliche-notluegen": "please-and-thank-you",
      puenktlichkeit: "time-and-timing", "zusammen-oder-getrennt": "paying-the-bill", "leute-kennenlernen": "small-talk-and-the-aperitivo",
      "freunde-finden": "making-friends", "arbeit-finden": "how-hiring-works", "deutschland-und-das-auto": "cars-and-getting-around",
      gleichberechtigung: "women-and-men-at-work", "erstes-date": "dating", direktheit: "directness",
      vertrauen: "humour-and-banter",
    },
    "/vocabolario/espressioni": {
      zustimmen: "agreeing", widersprechen: "disagreeing", zweifeln: "doubt", troesten: "comforting",
      meinung: "opinions", nachfragen: "checking-understanding", bitten: "asking-for-help", entschuldigen: "apologising",
      danken: "thanking", vorschlagen: "suggestions", gratulieren: "congratulating", begruessen: "greetings",
      bildbeschreibung: "describing-pictures", "wo-ist-der-ball": "wheres-the-ball",
    },
    // English for work: the sectors; their word groups are WORK_GROUP_SLUGS (one table for
    // all sectors, because the group ids repeat: taetigkeiten, ablaeufe, kunden-team …).
    "/italiano-per-il-lavoro": {
      "bau-handwerk": "construction", buero: "office", einzelhandel: "shops", "elektro-technik": "agriculture",
      gastronomie: "hospitality", hotel: "hotels", kita: "cleaning-domestic-work", kraftfahrer: "driving",
      "lager-logistik": "warehouse", pflege: "care-work",
    },
  },
  // The work vocabulary: its section in `items` (the sectors), the word groups (one table for all
  // sectors, because the group ids repeat: taetigkeiten, ablaeufe, kunden-team …), and the
  // driving-test vocabulary, the one sector with its own page.
  work: {
    section: "/italiano-per-il-lavoro",
    special: { sector: "patente", base: "/vocabolario-patente" },
    groups: {
      "baustelle-werkzeug": "site-and-tools", taetigkeiten: "tasks", ablaeufe: "workflow", sicherheit: "safety",
      "kunden-team": "customers-and-team", "buero-geraete": "office-and-equipment", datenschutz: "data-protection",
      "kasse-laden": "till-and-shop-floor", "bauteile-geraete": "tools-and-machines", "kueche-geraete": "kitchen-and-equipment",
      "hygiene-sicherheit": "hygiene-and-safety", "gaeste-team": "guests-and-team", "rezeption-zimmer": "reception-and-rooms",
      "sicherheit-hygiene": "safety-and-cleaning", "kita-material": "products-and-tools", tagesablauf: "working-day",
      "sicherheit-gesundheit": "safety-and-health", "eltern-team": "family-and-team", fahrzeug: "vehicle",
      "sicherheit-regeln": "safety-and-rules", "lager-geraete": "warehouse-and-equipment", team: "team",
      "pflege-kurz": "people-and-places",
    },
  },
  // The business-language units (the id is the file name, the URL the course's slug).
  business: {
    base: "/italiano-commerciale", words: "parole",
    slugs: {
      correos: "emails",
      llamadas: "phone-calls",
      curriculum: "cv-and-cover-letter",
      entrevista: "job-interviews",
      reuniones: "meetings",
      negociacion: "negotiating",
    },
  },
  // The exam families: registry ids (localStorage keys, set.exam) stayed; their pages moved.
  exams: {
    goethe: "/cils", telc: "/celi", dtz: "/cittadinanza/prova-b1", testdaf: "/plida",
    "leben-in-deutschland": "/cultura-civica", "start-deutsch-1": "/cils/a1",
  },
};
