// @ts-check
/* This course's part of the writing board (@icanspeak/classroom/schreibtafel/*, keys documented in
 * packages/classroom/src/schreibtafel/course.js): ready tasks, special letters, self-check list,
 * praise and the learners' stand-in animal names, in Italian. Plain JS, no imports beyond
 * defineSchreibtafel. */
import { defineSchreibtafel } from "@icanspeak/classroom/schreibtafel/course.js";

const free = { frei: true, text: "", hilfen: [], einheit: null };

export default defineSchreibtafel({
  lang: "it",
  paths: { teacher: "/insegnanti/lavagna-di-scrittura", phone: "/lavagna" },
  tasks: {
    A1: [
      free,
      { text: "Presentati: come ti chiami, di dove sei, che cosa fai?", hilfen: ["Mi chiamo", "Sono di", "Abito a", "Sono", "Studio"], einheit: "saetze", min: 3, max: 5 },
      { text: "Descrivi la tua famiglia.", hilfen: ["Mia madre è", "Mio padre", "Ho", "Mio fratello si chiama", "Mia sorella"], einheit: "saetze", min: 3, max: 5 },
      { text: "Che cosa mangi e bevi la mattina?", hilfen: ["Mangio", "Bevo", "La mattina", "Mi piace", "Non mi piace"], einheit: "saetze", min: 3, max: 4 },
      { text: "Descrivi la tua giornata: che cosa fai alle sette, a mezzogiorno, alle otto di sera?", hilfen: ["Alle sette", "Poi", "La sera", "mi alzo", "vado"], einheit: "saetze", min: 3, max: 6 },
      { text: "Che cosa sai fare bene? Che cosa non sai fare così bene?", hilfen: ["So", "Non so", "molto bene", "non molto bene"], einheit: "saetze", min: 3, max: 4 },
      { text: "Descrivi la tua camera o il tuo appartamento.", hilfen: ["Nella mia camera c'è", "Ci sono", "Il letto è", "Non c'è", "grande", "piccolo"], einheit: "saetze", min: 3, max: 5 },
      { text: "Che cosa fai nel fine settimana? Scrivi tre frasi.", hilfen: ["Il sabato", "La domenica", "Gioco", "Vado a trovare", "Vado"], einheit: "saetze", min: 3, max: 3 },
      { text: "Qual è il tuo hobby? Scrivi che cosa ti piace fare.", hilfen: ["Il mio hobby è", "Mi piace giocare", "Adoro", "Mi piace ascoltare"], einheit: "saetze", min: 3, max: 4 },
      { text: "Scrivi che tempo fa oggi e che cosa indossi.", hilfen: ["Oggi fa", "Piove", "C'è il sole", "Indosso", "freddo", "caldo"], einheit: "saetze", min: 3, max: 4 },
    ],
    A2: [
      free,
      { text: "Scrivi tre frasi con «perché»: perché studi l'italiano?", hilfen: ["Studio l'italiano perché", "perché voglio", "perché mio", "Ho bisogno dell'italiano perché"], einheit: "saetze", min: 3, max: 3 },
      { text: "Che cosa hai fatto lo scorso fine settimana? Scrivi al passato prossimo.", hilfen: ["Sabato ho", "Poi sono andato/a", "Domenica", "mangiato", "visto", "giocato"], einheit: "saetze", min: 4, max: 6 },
      { text: "Che cosa c'è e dove, nella tua città? Usa accanto a, di fronte a, dietro, davanti a …", hilfen: ["Il bar è accanto a", "C'è un parco dietro", "La banca è di fronte a", "davanti a"], einheit: "saetze", min: 4, max: 6 },
      { text: "Scrivi un breve messaggio a un amico: domani non puoi venire. Perché?", hilfen: ["Ciao", "Mi dispiace, domani non posso", "perché devo", "Magari", "A presto"], einheit: "woerter", min: 25, max: 40 },
      { text: "Che cosa devi fare, puoi fare, vuoi fare? Usa dovere, potere e volere.", hilfen: ["Devo", "Posso", "Voglio", "Non posso", "Vorrei"], einheit: "saetze", min: 4, max: 6 },
      { text: "Confronta due città o due paesi: quale è più grande, più bello, più caro?", hilfen: ["è più grande di", "è meno caro di", "il più", "così … come", "migliore di"], einheit: "saetze", min: 4, max: 6 },
      { text: "Che cosa farai la prossima estate? Scrivi i tuoi progetti al futuro.", hilfen: ["La prossima estate", "Prima", "Dopo", "Non andrò", "Spero di"], einheit: "saetze", min: 4, max: 6 },
      { text: "Immagina un mercato in città. Chi c'è? Che cosa stanno facendo le persone?", hilfen: ["Al mercato c'è", "A sinistra", "A destra", "Al centro", "Una donna sta comprando", "Un uomo sta parlando"], einheit: "saetze", min: 4, max: 6 },
      { text: "Che cosa facevi da bambino o da bambina? Scrivi all'imperfetto.", hilfen: ["Quando ero piccolo/a", "Sempre", "Ogni giorno", "giocavo", "abitavo", "mi piaceva"], einheit: "saetze", min: 4, max: 6 },
    ],
    B1: [
      free,
      { text: "Dai la tua opinione: i bambini devono avere un cellulare? Spiega perché.", hilfen: ["Secondo me", "Penso che", "Da una parte", "Dall'altra parte", "Per questo"], einheit: "saetze", min: 5, max: 8 },
      { text: "Racconta un giorno in cui qualcosa è andato storto. Usa il passato prossimo e l'imperfetto.", hilfen: ["Era una giornata", "All'improvviso", "Per fortuna", "Purtroppo", "Alla fine"], einheit: "saetze", min: 5, max: 8 },
      { text: "Scrivi un'e-mail formale: vuoi spostare il tuo appuntamento dal medico.", hilfen: ["Gentili Signori,", "Vi scrivo per", "Potreste", "Vi ringrazio in anticipo", "Cordiali saluti"], einheit: "woerter", min: 40, max: 70 },
      { text: "Scrivi cinque frasi con «se»: che cosa fai se …? Che cosa faresti se …?", hilfen: ["Se ho tempo,", "Se piove,", "Se vincessi alla lotteria,", "Se fossi in te,"], einheit: "saetze", min: 5, max: 5 },
      { text: "Scrivi i vantaggi e gli svantaggi della vita in città e in campagna.", hilfen: ["Un vantaggio è che", "Uno svantaggio è che", "Invece", "Inoltre", "Per esempio"], einheit: "saetze", min: 5, max: 8 },
      { text: "Dai un consiglio: un amico è stressato al lavoro. Che cosa dovrebbe fare?", hilfen: ["Dovresti", "Potresti", "Se fossi in te,", "Ti consiglio di"], einheit: "saetze", min: 4, max: 6 },
      { text: "Racconta un viaggio o una gita. Dove sei andato/a, che cosa hai visto, che cosa è stato speciale?", hilfen: ["L'anno scorso", "Siamo andati a", "Quello che mi è piaciuto di più", "All'inizio", "Alla fine"], einheit: "saetze", min: 5, max: 8 },
      { text: "Scrivi un reclamo: il pacco che hai ordinato è arrivato danneggiato.", hilfen: ["Gentili Signori,", "Vi scrivo per segnalare", "Purtroppo", "Vi prego di", "Cordiali saluti"], einheit: "woerter", min: 50, max: 80 },
      { text: "Che cosa è importante per te nella vita? Usa i pronomi relativi (che, cui, dove).", hilfen: ["Un amico che", "Una città dove", "Qualcosa che", "Persone con cui"], einheit: "saetze", min: 4, max: 6 },
    ],
  },
  keys: ["à", "è", "é", "ì", "ò", "ù"],
  selbst: [
    ["accordo", "Do articles, nouns and adjectives agree (la casa bianca, i libri nuovi)?"],
    ["verbo", "Does every verb match its subject (io sono, loro hanno)?"],
    ["ausiliare", "Passato prossimo: avere or essere, and the right ending (lei è andata)?"],
    ["preposizioni", "Prepositions with the article where needed (nel, al, dalla)?"],
    ["punteggiatura", "Accents in place (è, perché, città), and every sentence ends with . ! or ?"],
  ],
  praise: [["Bene!", "👍"], ["Bella frase!", "✨"], ["Bella parola!", "💪"], ["Molto meglio!", "🚀"]],
  animals: {
    order: "noun-adj",
    list: [
      ["Volpe", "f", "🦊"], ["Gufo", "m", "🦉"], ["Cavallo", "m", "🐴"], ["Riccio", "m", "🦔"],
      ["Gatta", "f", "🐱"], ["Pecora", "f", "🐑"], ["Orso", "m", "🐻"], ["Ape", "f", "🐝"],
      ["Zebra", "f", "🦓"], ["Coniglio", "m", "🐰"], ["Anatra", "f", "🦆"], ["Coccodrillo", "m", "🐊"],
      ["Pinguino", "m", "🐧"], ["Giraffa", "f", "🦒"], ["Canguro", "m", "🦘"], ["Leone", "m", "🦁"],
      ["Tartaruga", "f", "🐢"], ["Rinoceronte", "m", "🦏"], ["Balena", "f", "🐳"], ["Topo", "m", "🐭"],
      ["Bradipo", "m", "🦥"], ["Rana", "f", "🐸"], ["Mucca", "f", "🐮"], ["Scoiattolo", "m", "🐿️"],
    ],
    adjectives: [
      { m: "coraggioso", f: "coraggiosa" }, { m: "furbo", f: "furba" }, { m: "allegro", f: "allegra" }, { m: "veloce", f: "veloce" },
      { m: "tranquillo", f: "tranquilla" }, { m: "curioso", f: "curiosa" }, { m: "gentile", f: "gentile" }, { m: "simpatico", f: "simpatica" },
      { m: "sveglio", f: "sveglia" }, { m: "forte", f: "forte" }, { m: "dolce", f: "dolce" }, { m: "instancabile", f: "instancabile" },
    ],
  },
  testClass: {
    learners: [
      ["Olena", "Mi chiedo se tu vieni domani. Quando comincia il corso? Hai tempo in fine settimana?", true],
      ["Ahmad", "Studio l'italiano perché voglio lavorare a Roma. Abito qui da due anni e il mio lavoro è molto interessante.", true],
      ["Maria", "Ieri ho andato al cinema, perché il film era buona. Dopo noi mangiamo una pizza.", true],
      ["Kenji", "Nel fine settimana ho visitato i miei amici. Abbiamo cucinato insieme e riso molto", true],
      ["Fatima", "Mi piace l'autunno, perché le foglie sono così colorati. Ma non mi piace il pioggia,", false],
    ],
    typing: "Vado ogni giorno con la bicicletta al lavoro, perché è sano e economico.",
  },
});
