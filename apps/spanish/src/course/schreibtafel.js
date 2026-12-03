// @ts-check
/* This course's part of the writing board (@icanspeak/classroom/schreibtafel/*, keys documented in
 * packages/classroom/src/schreibtafel/course.js): ready tasks, special letters, self-check list,
 * praise and the learners' stand-in animal names, in Spanish. Plain JS, no imports beyond
 * defineSchreibtafel. */
import { defineSchreibtafel } from "@icanspeak/classroom/schreibtafel/course.js";

const free = { frei: true, text: "", hilfen: [], einheit: null };

export default defineSchreibtafel({
  lang: "es",
  paths: { teacher: "/profesores/pizarra-de-escritura", phone: "/pizarra" },
  tasks: {
    A1: [
      free,
      { text: "Preséntate: ¿cómo te llamas, de dónde eres, a qué te dedicas?", hilfen: ["Me llamo", "Soy de", "Vivo en", "Soy", "Estudio"], einheit: "saetze", min: 3, max: 5 },
      { text: "Describe a tu familia.", hilfen: ["Mi madre es", "Mi padre", "Tengo", "Mi hermano se llama", "Mi hermana"], einheit: "saetze", min: 3, max: 5 },
      { text: "¿Qué comes y qué bebes por la mañana?", hilfen: ["Como", "Bebo", "Por la mañana", "Me gusta", "No me gusta"], einheit: "saetze", min: 3, max: 4 },
      { text: "Describe tu día: ¿qué haces a las siete, a las doce, a las ocho de la tarde?", hilfen: ["A las siete", "Luego", "Por la tarde", "me levanto", "voy a"], einheit: "saetze", min: 3, max: 6 },
      { text: "¿Qué sabes hacer bien? ¿Qué no sabes hacer tan bien?", hilfen: ["Sé", "No sé", "muy bien", "no muy bien"], einheit: "saetze", min: 3, max: 4 },
      { text: "Describe tu habitación o tu piso.", hilfen: ["En mi habitación hay", "La cama está", "La mesa es", "No hay", "grande", "pequeño"], einheit: "saetze", min: 3, max: 5 },
      { text: "¿Qué haces el fin de semana? Escribe tres frases.", hilfen: ["El sábado", "El domingo", "Juego", "Visito a", "Voy a"], einheit: "saetze", min: 3, max: 3 },
      { text: "¿Cuál es tu afición? Escribe qué te gusta hacer.", hilfen: ["Mi afición es", "Me gusta jugar", "Me encanta", "Me gusta escuchar"], einheit: "saetze", min: 3, max: 4 },
      { text: "Escribe sobre el tiempo de hoy y sobre la ropa que llevas.", hilfen: ["Hoy hace", "Llueve", "Hace sol", "Llevo", "frío", "calor"], einheit: "saetze", min: 3, max: 4 },
    ],
    A2: [
      free,
      { text: "Escribe tres frases con «porque»: ¿por qué estudias español?", hilfen: ["Estudio español porque", "porque quiero", "porque mi", "Necesito el español porque"], einheit: "saetze", min: 3, max: 3 },
      { text: "¿Qué hiciste el fin de semana pasado? Escribe en pretérito indefinido.", hilfen: ["El sábado", "Después fui", "El domingo", "comí", "vi", "visité"], einheit: "saetze", min: 4, max: 6 },
      { text: "¿Dónde está cada cosa en tu ciudad? Usa al lado de, enfrente de, detrás de, delante de …", hilfen: ["El café está al lado de", "Hay un parque detrás de", "El banco está enfrente de", "delante de"], einheit: "saetze", min: 4, max: 6 },
      { text: "Escribe un mensaje corto a un amigo: mañana no puedes ir. ¿Por qué?", hilfen: ["Hola", "Lo siento, mañana no puedo", "porque tengo que", "¿Quedamos el", "Un abrazo"], einheit: "woerter", min: 25, max: 40 },
      { text: "¿Qué tienes que hacer, qué puedes hacer, qué quieres hacer? Usa tener que, poder y querer.", hilfen: ["Tengo que", "Puedo", "Quiero", "No puedo", "Me gustaría"], einheit: "saetze", min: 4, max: 6 },
      { text: "Compara dos ciudades o dos países: ¿cuál es más grande, más bonito, más caro?", hilfen: ["es más grande que", "es menos caro que", "el más", "tan … como", "mejor que"], einheit: "saetze", min: 4, max: 6 },
      { text: "¿Qué vas a hacer el próximo verano? Escribe tus planes con ir a + infinitivo.", hilfen: ["El próximo verano voy a", "Primero", "Después", "No voy a", "Espero"], einheit: "saetze", min: 4, max: 6 },
      { text: "Imagina un mercado en el centro de la ciudad. ¿Quién está allí? ¿Qué está haciendo la gente?", hilfen: ["En el mercado hay", "A la izquierda", "A la derecha", "En el centro", "Una mujer está comprando", "Un hombre está hablando"], einheit: "saetze", min: 4, max: 6 },
      { text: "¿Qué hacías de niño o de niña? Escribe en pretérito imperfecto.", hilfen: ["Cuando era pequeño/a", "Siempre", "Todos los días", "jugaba", "vivía", "me gustaba"], einheit: "saetze", min: 4, max: 6 },
    ],
    B1: [
      free,
      { text: "Da tu opinión: ¿deben tener móvil los niños? Explica por qué.", hilfen: ["En mi opinión", "Creo que", "Por un lado", "Por otro lado", "Por eso"], einheit: "saetze", min: 5, max: 8 },
      { text: "Cuenta un día en que algo salió mal. Usa el indefinido y el imperfecto.", hilfen: ["Era un día", "De repente", "Por suerte", "Por desgracia", "Al final"], einheit: "saetze", min: 5, max: 8 },
      { text: "Escribe un correo formal: quieres cambiar tu cita con el médico.", hilfen: ["Estimados señores:", "Les escribo para", "¿Podrían", "Muchas gracias de antemano", "Atentamente"], einheit: "woerter", min: 40, max: 70 },
      { text: "Escribe cinco frases con «si» y «cuando»: ¿qué haces si …? ¿Qué harás cuando …?", hilfen: ["Si tengo tiempo,", "Si llueve,", "Cuando termine el curso,", "Cuando tenga dinero,"], einheit: "saetze", min: 5, max: 5 },
      { text: "Escribe sobre las ventajas y los inconvenientes de vivir en la ciudad y en el campo.", hilfen: ["Una ventaja es que", "Un inconveniente es que", "En cambio", "Además", "Por ejemplo"], einheit: "saetze", min: 5, max: 8 },
      { text: "Da un consejo: un amigo está estresado en el trabajo. ¿Qué debería hacer?", hilfen: ["Deberías", "Podrías", "Yo en tu lugar", "Te recomiendo que"], einheit: "saetze", min: 4, max: 6 },
      { text: "Cuenta un viaje o una excursión. ¿Adónde fuiste, qué viste, qué fue especial?", hilfen: ["El año pasado", "Fuimos a", "Lo que más me gustó fue", "Al principio", "Al final"], einheit: "saetze", min: 5, max: 8 },
      { text: "Escribe una reclamación: el paquete que pediste llegó roto.", hilfen: ["Estimados señores:", "Me pongo en contacto con ustedes", "Por desgracia", "Les ruego que", "Atentamente"], einheit: "woerter", min: 50, max: 80 },
      { text: "¿Qué es importante para ti en la vida? Usa oraciones de relativo (que, donde, quien).", hilfen: ["Un amigo que", "Una ciudad donde", "Algo que", "Personas con quienes"], einheit: "saetze", min: 4, max: 6 },
    ],
  },
  keys: ["á", "é", "í", "ó", "ú", "ñ", "¿", "¡"],
  selbst: [
    ["concordancia", "Do articles, nouns and adjectives agree (la casa blanca, los libros nuevos)?"],
    ["verbo", "Does every verb match its subject (yo tengo, ellos tienen)?"],
    ["serestar", "ser or estar: did you choose the right one?"],
    ["acentos", "Accents: está, también, and qué, cómo, dónde in questions?"],
    ["signos", "Do questions and exclamations open with ¿ and ¡, and does every sentence end with . ! or ?"],
  ],
  praise: [["¡Bien!", "👍"], ["¡Qué buena frase!", "✨"], ["¡Buena palabra!", "💪"], ["¡Mucho mejor!", "🚀"]],
  animals: {
    order: "noun-adj",
    list: [
      ["Zorro", "m", "🦊"], ["Búho", "m", "🦉"], ["Caballo", "m", "🐴"], ["Erizo", "m", "🦔"],
      ["Gata", "f", "🐱"], ["Oveja", "f", "🐑"], ["Oso", "m", "🐻"], ["Abeja", "f", "🐝"],
      ["Cebra", "f", "🦓"], ["Conejo", "m", "🐰"], ["Pato", "m", "🦆"], ["Cocodrilo", "m", "🐊"],
      ["Pingüino", "m", "🐧"], ["Jirafa", "f", "🦒"], ["Canguro", "m", "🦘"], ["León", "m", "🦁"],
      ["Tortuga", "f", "🐢"], ["Rinoceronte", "m", "🦏"], ["Ballena", "f", "🐳"], ["Ratón", "m", "🐭"],
      ["Perezoso", "m", "🦥"], ["Rana", "f", "🐸"], ["Vaca", "f", "🐮"], ["Ardilla", "f", "🐿️"],
    ],
    adjectives: [
      { m: "valiente", f: "valiente" }, { m: "listo", f: "lista" }, { m: "alegre", f: "alegre" }, { m: "rápido", f: "rápida" },
      { m: "tranquilo", f: "tranquila" }, { m: "curioso", f: "curiosa" }, { m: "amable", f: "amable" }, { m: "divertido", f: "divertida" },
      { m: "despierto", f: "despierta" }, { m: "fuerte", f: "fuerte" }, { m: "dulce", f: "dulce" }, { m: "trabajador", f: "trabajadora" },
    ],
  },
  testClass: {
    learners: [
      ["Olena", "Me pregunto si tú vienes mañana. ¿Cuando empieza el curso? Tienes tiempo en el fin de semana?", true],
      ["Ahmad", "Estudio español porque quiero trabajar en Madrid. Vivo aquí desde dos años y mi trabajo es muy interesante.", true],
      ["Maria", "Ayer yo he ido al cine, porque la película era bueno. Después nosotros comemos pizza.", true],
      ["Kenji", "El fin de semana visité a mis amigos. Cocinamos juntos y nos reímos mucho", true],
      ["Fatima", "Me gusta el otoño, porque las hojas son tan bonitos. Pero no me gusto la lluvia,", false],
    ],
    typing: "Voy cada día con la bicicleta al trabajo, porque es sano y barata.",
  },
});
