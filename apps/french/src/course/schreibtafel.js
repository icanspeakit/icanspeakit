// @ts-check
/* This course's part of the writing board (@icanspeak/classroom/schreibtafel/*, keys documented in
 * packages/classroom/src/schreibtafel/course.js): ready tasks, special letters, self-check list,
 * praise and the learners' stand-in animal names, in French. Plain JS, no imports beyond
 * defineSchreibtafel. */
import { defineSchreibtafel } from "@icanspeak/classroom/schreibtafel/course.js";

const free = { frei: true, text: "", hilfen: [], einheit: null };

export default defineSchreibtafel({
  lang: "fr",
  paths: { teacher: "/enseignants/tableau-d-ecriture", phone: "/tableau" },
  tasks: {
    A1: [
      free,
      { text: "Présente-toi : comment tu t'appelles, d'où tu viens, qu'est-ce que tu fais ?", hilfen: ["Je m'appelle", "Je viens de", "J'habite à", "Je suis", "J'apprends"], einheit: "saetze", min: 3, max: 5 },
      { text: "Décris ta famille.", hilfen: ["Ma mère est", "Mon père", "J'ai", "Mon frère s'appelle", "Ma sœur"], einheit: "saetze", min: 3, max: 5 },
      { text: "Qu'est-ce que tu manges et bois le matin ?", hilfen: ["Je mange", "Je bois", "Le matin", "J'aime", "Je n'aime pas"], einheit: "saetze", min: 3, max: 4 },
      { text: "Décris ta journée : qu'est-ce que tu fais à 7 heures, à midi, à 20 heures ?", hilfen: ["À 7 heures", "Ensuite", "Le soir", "je me lève", "je vais"], einheit: "saetze", min: 3, max: 6 },
      { text: "Qu'est-ce que tu sais bien faire ? Qu'est-ce que tu ne sais pas bien faire ?", hilfen: ["Je sais", "Je ne sais pas", "très bien", "pas très bien"], einheit: "saetze", min: 3, max: 4 },
      { text: "Décris ta chambre ou ton appartement.", hilfen: ["Dans ma chambre, il y a", "Le lit est", "La table", "Il n'y a pas de", "grand", "petit"], einheit: "saetze", min: 3, max: 5 },
      { text: "Qu'est-ce que tu fais le week-end ? Écris trois phrases.", hilfen: ["Le samedi", "Le dimanche", "Je joue", "Je rends visite à", "Je vais"], einheit: "saetze", min: 3, max: 3 },
      { text: "Quel est ton loisir ? Écris ce que tu aimes faire.", hilfen: ["Mon loisir, c'est", "J'aime jouer", "J'adore", "J'aime écouter"], einheit: "saetze", min: 3, max: 4 },
      { text: "Écris sur le temps qu'il fait aujourd'hui et sur ce que tu portes.", hilfen: ["Aujourd'hui, il fait", "Il pleut", "Il y a du soleil", "Je porte", "froid", "chaud"], einheit: "saetze", min: 3, max: 4 },
    ],
    A2: [
      free,
      { text: "Écris trois phrases avec « parce que » : pourquoi est-ce que tu apprends le français ?", hilfen: ["J'apprends le français parce que", "parce que je veux", "parce que mon", "J'ai besoin du français parce que"], einheit: "saetze", min: 3, max: 3 },
      { text: "Qu'est-ce que tu as fait le week-end dernier ? Écris au passé composé.", hilfen: ["Samedi, j'ai", "Ensuite, je suis allé(e)", "Dimanche", "mangé", "vu", "joué"], einheit: "saetze", min: 4, max: 6 },
      { text: "Qu'est-ce qui se trouve où dans ta ville ? Utilise à côté de, en face de, derrière, devant …", hilfen: ["Le café est à côté de", "Il y a un parc derrière", "La banque est en face de", "devant"], einheit: "saetze", min: 4, max: 6 },
      { text: "Écris un court message à un ami : tu ne peux pas venir demain. Pourquoi ?", hilfen: ["Salut", "Désolé(e), je ne peux pas venir", "parce que je dois", "Peut-être", "À bientôt"], einheit: "woerter", min: 25, max: 40 },
      { text: "Qu'est-ce que tu dois faire, peux faire, veux faire ? Utilise devoir, pouvoir et vouloir.", hilfen: ["Je dois", "Je peux", "Je veux", "Je ne peux pas", "Je voudrais"], einheit: "saetze", min: 4, max: 6 },
      { text: "Compare deux villes ou deux pays : lequel est plus grand, plus beau, plus cher ?", hilfen: ["est plus grand que", "est moins cher que", "le plus", "aussi … que", "meilleur que"], einheit: "saetze", min: 4, max: 6 },
      { text: "Qu'est-ce que tu vas faire l'été prochain ? Écris tes projets au futur proche.", hilfen: ["L'été prochain, je vais", "D'abord", "Après", "Je ne vais pas", "J'espère"], einheit: "saetze", min: 4, max: 6 },
      { text: "Imagine un marché en ville. Qui est là ? Qu'est-ce que les gens font ?", hilfen: ["Au marché, il y a", "À gauche", "À droite", "Au milieu", "Une femme achète", "Un homme parle"], einheit: "saetze", min: 4, max: 6 },
      { text: "Qu'est-ce que tu faisais quand tu étais petit(e) ? Écris à l'imparfait.", hilfen: ["Quand j'étais petit(e)", "Toujours", "Tous les jours", "je jouais", "j'habitais", "j'aimais"], einheit: "saetze", min: 4, max: 6 },
    ],
    B1: [
      free,
      { text: "Donne ton avis : est-ce que les enfants doivent avoir un portable ? Justifie.", hilfen: ["À mon avis", "Je pense que", "D'un côté", "De l'autre côté", "C'est pourquoi"], einheit: "saetze", min: 5, max: 8 },
      { text: "Raconte un jour où quelque chose s'est mal passé. Utilise le passé composé et l'imparfait.", hilfen: ["C'était un jour", "Tout à coup", "Heureusement", "Malheureusement", "Finalement"], einheit: "saetze", min: 5, max: 8 },
      { text: "Écris un e-mail formel : tu veux déplacer ton rendez-vous chez le médecin.", hilfen: ["Madame, Monsieur,", "Je vous écris pour", "Pourriez-vous", "Je vous remercie par avance", "Cordialement"], einheit: "woerter", min: 40, max: 70 },
      { text: "Écris cinq phrases avec « si » : qu'est-ce que tu fais si … ? Qu'est-ce que tu ferais si … ?", hilfen: ["Si j'ai le temps,", "S'il pleut,", "Si je gagnais au loto,", "Si j'étais toi,"], einheit: "saetze", min: 5, max: 5 },
      { text: "Écris sur les avantages et les inconvénients de la vie en ville et à la campagne.", hilfen: ["Un avantage, c'est que", "Un inconvénient, c'est que", "En revanche", "De plus", "Par exemple"], einheit: "saetze", min: 5, max: 8 },
      { text: "Donne un conseil : un ami est stressé au travail. Qu'est-ce qu'il devrait faire ?", hilfen: ["Tu devrais", "Tu pourrais", "À ta place, je", "Je te conseille de"], einheit: "saetze", min: 4, max: 6 },
      { text: "Raconte un voyage ou une excursion. Où es-tu allé(e), qu'est-ce que tu as vu, qu'est-ce qui était spécial ?", hilfen: ["L'année dernière", "Nous sommes allés à", "Ce qui m'a le plus plu, c'est", "Au début", "À la fin"], einheit: "saetze", min: 5, max: 8 },
      { text: "Écris une lettre de réclamation : le colis que tu as commandé est arrivé abîmé.", hilfen: ["Madame, Monsieur,", "Je me permets de vous écrire", "Malheureusement", "Je vous prie de", "Cordialement"], einheit: "woerter", min: 50, max: 80 },
      { text: "Qu'est-ce qui est important pour toi dans la vie ? Utilise des pronoms relatifs (qui, que, où).", hilfen: ["Un ami qui", "Une ville où", "Quelque chose que", "Des gens qui"], einheit: "saetze", min: 4, max: 6 },
    ],
  },
  keys: ["é", "è", "ê", "à", "ç", "ù", "ô", "î", "œ"],
  selbst: [
    ["accord", "Do articles, nouns and adjectives agree (une petite maison, des livres neufs)?"],
    ["verbe", "Does every verb match its subject (je suis, nous sommes, ils ont)?"],
    ["auxiliaire", "Passé composé: avoir or être, and the right agreement (elle est allée)?"],
    ["negation", "Negation in two parts: ne … pas?"],
    ["ponctuation", "Accents in place, and every sentence ends with . ! or ?"],
  ],
  praise: [["Bien !", "👍"], ["Belle phrase !", "✨"], ["Joli mot !", "💪"], ["Beaucoup mieux !", "🚀"]],
  animals: {
    order: "noun-adj",
    list: [
      ["Renard", "m", "🦊"], ["Chouette", "f", "🦉"], ["Cheval", "m", "🐴"], ["Hérisson", "m", "🦔"],
      ["Chatte", "f", "🐱"], ["Brebis", "f", "🐑"], ["Ours", "m", "🐻"], ["Abeille", "f", "🐝"],
      ["Zèbre", "m", "🦓"], ["Lapin", "m", "🐰"], ["Cane", "f", "🦆"], ["Crocodile", "m", "🐊"],
      ["Pingouin", "m", "🐧"], ["Girafe", "f", "🦒"], ["Kangourou", "m", "🦘"], ["Lion", "m", "🦁"],
      ["Tortue", "f", "🐢"], ["Rhinocéros", "m", "🦏"], ["Baleine", "f", "🐳"], ["Souris", "f", "🐭"],
      ["Paresseux", "m", "🦥"], ["Grenouille", "f", "🐸"], ["Vache", "f", "🐮"], ["Écureuil", "m", "🐿️"],
    ],
    adjectives: [
      { m: "courageux", f: "courageuse" }, { m: "malin", f: "maligne" }, { m: "joyeux", f: "joyeuse" }, { m: "rapide", f: "rapide" },
      { m: "calme", f: "calme" }, { m: "curieux", f: "curieuse" }, { m: "aimable", f: "aimable" }, { m: "drôle", f: "drôle" },
      { m: "vif", f: "vive" }, { m: "fort", f: "forte" }, { m: "doux", f: "douce" }, { m: "travailleur", f: "travailleuse" },
    ],
  },
  testClass: {
    learners: [
      ["Olena", "Je me demande si tu viens demain. Quand commence le cours ? Tu as du temps à le week-end ?", true],
      ["Ahmad", "J'apprends le français parce que je veux travailler à Paris. J'habite ici depuis deux ans et mon travail est très intéressant.", true],
      ["Maria", "Hier j'ai allé au cinéma, parce que le film était bon. Après nous mangeons une pizza.", true],
      ["Kenji", "Le week-end, j'ai rendu visite à mes amis. Nous avons cuisiné ensemble et beaucoup ri", true],
      ["Fatima", "J'aime l'automne, parce que les feuilles sont si colorés. Mais je n'aime le pluie,", false],
    ],
    typing: "Je vais chaque jour avec le vélo au travail, parce que c'est sain et pas cher.",
  },
});
