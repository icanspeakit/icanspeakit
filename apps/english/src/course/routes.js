// This course's slug tables: every URL that is derived from a data id (docs/shared-engine/PLAN.md §2).
//
// Grammar topics sit at the top level because every one of their names is unique and is what a
// learner would type. Everything with generic ids (listening, reading, culture, speaking, writing,
// the ~500 vocabulary sets) keeps one level of section, so "/a1-supermarket" can never collide with a
// topic added later. Data ids, file names under src/data and localStorage keys stayed German; only
// the URL is English (content-plan §3, §6). The way from the old German URLs to these (redirects,
// saved "where I was" paths) stays in src/lib/routes.js.
//
// Plain data with no imports: src/lib/routes.js applies the helper factory of the shared engine
// (@icanspeak/core/routes.js, createRoutes) to it and exports the helpers (topicPath, itemPath,
// sheetPath, workPath, examPath …) under their old names. The table shape is documented there
// (RouteTables). Unknown keys and slugs pass through every helper unchanged.

export default {
  // The pages the engine links to by role, without the base path (SectionPaths in core/routes.js).
  sections: {
    exercises: "/exercises", exams: "/exams", progress: "/progress", grammar: "/grammar",
    vocabulary: "/vocabulary", knowledge: "/knowledge", skills: "/skills", games: "/games",
    account: "/account", placementTest: "/placement-test", mistakes: "/my-mistakes", stepByStep: "/step-by-step",
    join: "/join", quizPlay: "/game", lesson: "/lesson", survey: "/survey",
    liveJoin: "/live", teachers: "/teachers", quizHost: "/teachers/quiz", teacherLesson: "/teachers/lesson",
    timetable: "/teachers/timetable", privacy: "/privacy", terms: "/terms", legal: "/legal-notice",
  },
  // Pages that are hubs or overviews — places you pass through, not places you resume.
  notResumable: ["/", "/exercises", "/exams", "/progress", "/grammar", "/knowledge", "/teachers", "/game",
    "/anmelden", "/passwort-neu", "/legal-notice", "/privacy", "/terms", "/placement-test", "/account",
    "/listening", "/reading", "/writing", "/speaking", "/culture", "/vocabulary", "/skills"],
  // Grammar topics live at the top level (/<slug>): key (the workspace's `slug ?? id`, what
  // progress, lehrplan and verwandt use) → slug. topicPath(key) is the one way from a key to its URL.
  topics: {
    // A1
    nomen: "nouns", artikel: "articles", personalpronomen: "pronouns-and-be", akkusativ: "object-pronouns",
    praesens: "present-simple", "verb-position-2": "word-order", "w-fragen": "wh-questions",
    "ja-nein-fragen": "yes-no-questions", plural: "plurals", possessivartikel: "possessives",
    imperativ: "imperatives", "temporale-praepositionen": "prepositions-of-time", aduso: "and-but-or-so",
    "adjektive-nach-sein": "adjectives", "berufe-mit-in": "there-is-there-are", gern: "like-doing",
    "praeteritum-sein-haben": "was-were", wortarten: "parts-of-speech", zahlen: "numbers",
    // A2
    konjugation: "present-continuous", perfekt: "past-simple", "welcher-dieser": "this-that",
    modalverben: "modal-verbs", "komparativ-superlativ": "comparatives-superlatives",
    "lokale-praepositionen": "prepositions-of-place", wechselpraepositionen: "prepositions-of-movement",
    dativ: "two-objects", indefinitpronomen: "some-any", satzstellung: "much-many", negation: "negatives",
    "nebensaetze-weil-dass": "because-so-that", "konjunktiv2-hoeflich": "polite-requests",
    positionsadverbien: "adverbs-of-frequency", "adjektivdeklination-a2": "adverbs-of-manner",
    "artikel-oder-nicht": "the-or-no-article", "reflexive-verben": "reflexive-pronouns",
    "trennbare-verben": "phrasal-verbs", komposita: "compound-nouns", ordinalzahlen: "ordinal-numbers-dates",
    // B1
    futur: "future-forms", "zusammengesetzte-verben": "present-perfect", zustandspassiv: "present-perfect-continuous",
    "praeteritum-plusquamperfekt": "narrative-tenses", "n-deklination": "used-to", konditionalsaetze: "conditionals",
    "passiv-b1": "passive-basics", relativpronomen: "relative-clauses", "funktionen-von-werden": "reported-speech",
    "indirekte-fragen": "indirect-questions", "infinitiv-mit-zu": "verb-ing-or-to", "verben-als-nomen": "gerunds",
    "infinitiv-ohne-zu": "make-let-help", lassen: "have-something-done", finalsaetze: "purpose",
    "temporale-nebensaetze": "time-clauses", "als-oder-wenn": "when-or-if",
    "temporale-praepositionen-b1": "for-since-ago", "konnektoren-grund-gegengrund": "contrast-linkers",
    genitiv: "s-or-of", adjektivdeklination: "adjective-order", "partizip-als-adjektiv": "ed-ing-adjectives",
    "verben-praepositionen": "verbs-prepositions", "da-wo-woerter": "prepositions-at-the-end",
    "nutzen-benutzen": "make-or-do", positionsverben: "confusing-verbs", "wortbildung-nomen": "noun-suffixes",
    "adjektive-als-nomen": "the-adjective-one",
    // B2
    konjunktiv2: "third-conditional-wish", passiv: "passive", "relativsaetze-was-wo": "non-defining-relatives",
    modalsaetze: "modals-of-deduction", konsekutivsaetze: "so-such-too-enough",
    "zweiteilige-konnektoren": "paired-conjunctions", "zumal-wohingegen": "formal-linkers",
    negationswoerter: "negative-words", irgend: "ever-words", fokuspartikeln: "focus-adverbs",
    modalpartikeln: "discourse-markers", "adjektive-mit-praepositionen": "adjectives-prepositions",
    "nomen-verb-verbindungen": "collocations",
    // C1
    "konjunktiv-1": "distancing", "es-korrelat": "cleft-sentences", passiversatz: "inversion",
    "futur-2": "future-perfect", "irreale-vergleiche": "unreal-past", "subjektive-modalverben": "modal-perfects",
    "nominale-praepositionen": "formal-prepositions", nominalisierung: "nominalisation",
    partizipialattribute: "participle-clauses", textkohaerenz: "cohesion", verbpraefixe: "verb-prefixes",
  },
  // The reference tables under /grammar/<ref> (src/data/nachschlagen/<file>.json): file name → slug.
  refBase: "/grammar",
  refs: {
    "starke-schwache-verben": "irregular-verbs",
    "trennbare-verben": "phrasal-verbs-list",
    "verben-mit-praepositionen": "verbs-with-prepositions",
  },
  // Teachers' worksheets and tandem sheets per topic (/teachers/worksheets/grammar/<slug>,
  // /teachers/worksheets/tandem/<slug>): keyed like the topic, plus these reference sheets.
  sheetBase: "/teachers/worksheets",
  grammarSheets: "grammar",
  sheets: { verbtabellen: "verb-tables", "typische-fehler": "common-mistakes" },
  refSheetPrefix: "reference-",
  // Item pages under a section: section path → item id (the key in the data, in progress and in
  // class-task refs h:<id>, l:<id>, k:<id> …) → slug.
  items: {
    "/listening": {
      "a1-ansage-bahnhof": "a1-station-announcement", "a1-anruf-arzt": "a1-doctors-voicemail",
      "a1-supermarkt": "a1-supermarket", "a1-verabredung": "a1-arranging-to-meet",
      "a2-amt-termin": "a2-council-appointment", "a2-wohnungsbesichtigung": "a2-flat-viewing",
      "a2-radio-wetter-verkehr": "a2-radio-weather-traffic", "a2-paketdienst": "a2-parcel-voicemails",
      "b1-krankmeldung": "b1-calling-in-sick", "b1-elterngespraech": "b1-parents-evening",
      "b1-radio-muelltrennung": "b1-radio-recycling", "b1-durchsage-ersatzverkehr": "b1-replacement-buses",
      "b2-diskussion-homeoffice": "b2-working-from-home-meeting", "b2-interview-anerkennung": "b2-qualifications-interview",
      "b2-beschwerde-versicherung": "b2-insurance-complaint", "b2-vortrag-ehrenamt": "b2-volunteering-talk",
    },
    "/reading": {
      "a1-schilder-im-haus": "a1-notices-in-flats", "a1-nachricht-einladung": "a1-text-invitation",
      "a2-wohnungsanzeigen": "a2-flat-adverts", "a2-email-kurs-absage": "a2-language-school-email",
      "b1-digitales-buero": "b1-paperless-office", "b1-anzeigen": "b1-matching-adverts",
      "b1-zeitungsartikel": "b1-newspaper-article", "b1-forumsbeitraege": "b1-forum-posts",
      "b2-artikel-homeoffice": "b2-working-from-home-article", "b2-kommentare-innenstadt": "b2-car-free-town-centre",
    },
    "/writing": {
      "a1-formular-anmeldung": "a1-leisure-centre-form", "a1-nachricht-absage": "a1-cant-come",
      "a2-email-nachbarn": "a2-email-to-neighbour", "a2-formular-arztpraxis": "a2-gp-appointment-form",
      "b1-formular-vhs": "b1-completing-a-form", "b1-brief-david": "b1-reply-to-david",
      "b1-fehlerjagd": "b1-error-hunt", "b2-beschwerde-reiseveranstalter": "b2-holiday-complaint",
    },
    "/speaking": {
      "a1-sich-vorstellen": "a1-introducing-yourself", "a1-bild-bahnhof": "a1-picture-station",
      "a1-bild-kueche": "a1-picture-kitchen", "a1-bild-supermarkt": "a1-picture-supermarket",
      "a1-bild-spielplatz": "a1-picture-park", "a2-bild-gartenarbeit": "a2-picture-outdoor-work",
      "a2-bild-bus": "a2-picture-bus", "a2-bild-nachbarschaftsfest": "a2-picture-garden-meal",
      "a2-bild-wartezimmer": "a2-picture-doctors", "b1-bild-rolltreppe": "b1-picture-park",
      "b1-bild-bewerbungsgespraech": "b1-picture-job-interview", "b1-bild-werkstatt": "b1-picture-workshop",
      "b1-bild-buergeramt": "b1-picture-front-desk", "b2-vortrag-ehrenamt": "b2-talk-volunteering",
      "b2-diskussion-ehrenamt-schule": "b2-discussion-volunteering-school", "b2-planen-abschiedsfeier": "b2-planning-leaving-party",
      "b2-bild-wochenmarkt": "b2-picture-market", "b2-bild-videokonferenz": "b2-picture-video-call",
      "b2-bild-baustelle-innenstadt": "b2-picture-building-work", "b2-bild-wertstoffhof": "b2-picture-recycling-centre",
    },
    "/speaking/set": {
      "a1-zuhause": "a1-at-home", "a2-unterwegs": "a2-out-and-about", "b1-arbeit": "b1-work", "b2-gesellschaft": "b2-society",
    },
    "/culture": {
      "duzen-siezen": "names-and-titles", pfand: "queuing", sonntagsruhe: "sunday-trading", trinkgeld: "tipping",
      bundeslaender: "four-nations", feiertage: "bank-holidays", muelltrennung: "recycling", termine: "appointments",
      anmeldung: "first-steps", krankenversicherung: "nhs", mieten: "renting", schulsystem: "school-system",
      "arbeit-finden": "finding-a-job", ausbildung: "apprenticeships-and-university", kuendigung: "resigning-and-notice",
      "oeffentlich-rechtlicher-rundfunk": "bbc-and-tv-licence", vereine: "clubs-and-volunteering",
      foederalismus: "devolution", sozialversicherung: "national-insurance", wahlen: "general-elections",
      erinnerungskultur: "remembrance", grundgesetz: "constitution", mitbestimmung: "trade-unions",
    },
    "/culture/insider": {
      "hallo-sagen": "saying-hello", "naehe-abstand": "personal-space", "hoefliche-notluegen": "sorry-please-thank-you",
      puenktlichkeit: "being-on-time", "zusammen-oder-getrennt": "paying-the-bill", "leute-kennenlernen": "small-talk",
      "freunde-finden": "making-friends", "arbeit-finden": "how-hiring-works", "deutschland-und-das-auto": "cars-and-driving",
      gleichberechtigung: "women-and-men-at-work", "erstes-date": "dating", direktheit: "understatement",
      vertrauen: "banter-and-humour",
    },
    "/vocabulary/phrases": {
      zustimmen: "agreeing", widersprechen: "disagreeing", zweifeln: "doubt", troesten: "comforting",
      meinung: "opinions", nachfragen: "checking-understanding", bitten: "asking-for-help", entschuldigen: "apologising",
      danken: "thanking", vorschlagen: "suggestions", gratulieren: "congratulating", begruessen: "greetings",
      bildbeschreibung: "describing-pictures", "wo-ist-der-ball": "wheres-the-ball",
    },
    // English for work: the sectors; their word groups are WORK_GROUP_SLUGS (one table for
    // all sectors, because the group ids repeat: taetigkeiten, ablaeufe, kunden-team …).
    "/english-for-work": {
      "bau-handwerk": "construction", buero: "office", einzelhandel: "retail", "elektro-technik": "electrical-and-plumbing",
      gastronomie: "restaurants", hotel: "hotels", kita: "childcare", kraftfahrer: "driving",
      "lager-logistik": "warehouse", pflege: "care-work",
    },
  },
  // The work vocabulary: its section in `items` (the sectors), the word groups (one table for all
  // sectors, because the group ids repeat: taetigkeiten, ablaeufe, kunden-team …).
  work: {
    section: "/english-for-work",
    groups: {
      "baustelle-werkzeug": "site-and-tools", taetigkeiten: "tasks", ablaeufe: "workflow", sicherheit: "safety",
      "kunden-team": "customers-and-team", "buero-geraete": "office-and-equipment", datenschutz: "data-protection",
      "kasse-laden": "till-and-shop-floor", "bauteile-geraete": "parts-and-equipment", "kueche-geraete": "kitchen-and-equipment",
      "hygiene-sicherheit": "hygiene-and-safety", "gaeste-team": "guests-and-team", "rezeption-zimmer": "reception-and-rooms",
      "sicherheit-hygiene": "safety-and-cleaning", "kita-material": "nursery-and-materials", tagesablauf: "nursery-day",
      "sicherheit-gesundheit": "safety-and-health", "eltern-team": "parents-and-team", fahrzeug: "vehicle",
      "sicherheit-regeln": "safety-and-rules", "lager-geraete": "warehouse-and-equipment", team: "team",
      "pflege-kurz": "first-words",
    },
  },
  // The business-language units (the id is the file name, the URL the course's slug).
  business: null,
  // The exam families: registry ids (localStorage keys, set.exam) stayed; their pages moved.
  exams: {
    goethe: "/cambridge", telc: "/trinity", dtz: "/trinity/ise-1", testdaf: "/ielts",
    "leben-in-deutschland": "/life-in-the-uk", "start-deutsch-1": "/a1-test",
  },
};
