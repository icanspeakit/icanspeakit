// @ts-check
/* This course's part of the writing board (@icanspeak/classroom/schreibtafel/*, keys documented in
 * packages/classroom/src/schreibtafel/course.js): ready tasks, special letters, self-check list,
 * praise and the learners' stand-in animal names, in European Portuguese. Plain JS, no imports
 * beyond defineSchreibtafel. */
import { defineSchreibtafel } from "@icanspeak/classroom/schreibtafel/course.js";

const free = { frei: true, text: "", hilfen: [], einheit: null };

export default defineSchreibtafel({
  lang: "pt-PT",
  paths: { teacher: "/professores/quadro-de-escrita", phone: "/quadro" },
  tasks: {
    A1: [
      free,
      { text: "Apresenta-te: como te chamas, de onde és, o que fazes?", hilfen: ["Chamo-me", "Sou de", "Moro em", "Sou", "Estudo"], einheit: "saetze", min: 3, max: 5 },
      { text: "Descreve a tua família.", hilfen: ["A minha mãe é", "O meu pai", "Tenho", "O meu irmão chama-se", "A minha irmã"], einheit: "saetze", min: 3, max: 5 },
      { text: "O que comes e bebes ao pequeno-almoço?", hilfen: ["Como", "Bebo", "De manhã", "Gosto de", "Não gosto de"], einheit: "saetze", min: 3, max: 4 },
      { text: "Descreve o teu dia: o que fazes às sete, ao meio-dia, às oito da noite?", hilfen: ["Às sete", "Depois", "À noite", "levanto-me", "vou"], einheit: "saetze", min: 3, max: 6 },
      { text: "O que sabes fazer bem? O que não sabes fazer tão bem?", hilfen: ["Sei", "Não sei", "muito bem", "não muito bem"], einheit: "saetze", min: 3, max: 4 },
      { text: "Descreve o teu quarto ou a tua casa.", hilfen: ["No meu quarto há", "A cama é", "A mesa está", "Não há", "grande", "pequeno"], einheit: "saetze", min: 3, max: 5 },
      { text: "O que fazes ao fim de semana? Escreve três frases.", hilfen: ["Ao sábado", "Ao domingo", "Jogo", "Visito", "Vou"], einheit: "saetze", min: 3, max: 3 },
      { text: "Qual é o teu passatempo? Escreve o que gostas de fazer.", hilfen: ["O meu passatempo é", "Gosto de jogar", "Adoro", "Gosto de ouvir"], einheit: "saetze", min: 3, max: 4 },
      { text: "Escreve sobre o tempo hoje e sobre a roupa que vestes.", hilfen: ["Hoje está", "Está a chover", "Está sol", "Visto", "frio", "calor"], einheit: "saetze", min: 3, max: 4 },
    ],
    A2: [
      free,
      { text: "Escreve três frases com «porque»: porque é que aprendes português?", hilfen: ["Aprendo português porque", "porque quero", "porque o meu", "Preciso do português porque"], einheit: "saetze", min: 3, max: 3 },
      { text: "O que fizeste no fim de semana passado? Escreve no pretérito perfeito.", hilfen: ["No sábado", "Depois fui", "No domingo", "comi", "vi", "visitei"], einheit: "saetze", min: 4, max: 6 },
      { text: "Onde fica o quê na tua cidade? Usa ao lado de, em frente de, atrás de …", hilfen: ["O café fica ao lado de", "Há um parque atrás de", "O banco fica em frente de", "perto de"], einheit: "saetze", min: 4, max: 6 },
      { text: "Escreve uma mensagem curta a um amigo: amanhã não podes ir. Porquê?", hilfen: ["Olá", "Desculpa, amanhã não posso", "porque tenho de", "Talvez no", "Um abraço"], einheit: "woerter", min: 25, max: 40 },
      { text: "O que tens de fazer, podes fazer, queres fazer? Usa ter de, poder e querer.", hilfen: ["Tenho de", "Posso", "Quero", "Não posso", "Gostava de"], einheit: "saetze", min: 4, max: 6 },
      { text: "Compara duas cidades ou dois países: qual é maior, mais bonito, mais caro?", hilfen: ["é maior do que", "é menos caro do que", "o mais", "tão … como", "melhor do que"], einheit: "saetze", min: 4, max: 6 },
      { text: "O que vais fazer no próximo verão? Escreve os teus planos com ir + infinitivo.", hilfen: ["No próximo verão vou", "Primeiro", "Depois", "Não vou", "Espero"], einheit: "saetze", min: 4, max: 6 },
      { text: "Imagina um mercado na cidade. Quem está lá? O que estão as pessoas a fazer?", hilfen: ["No mercado há", "À esquerda", "À direita", "No meio", "Uma mulher está a comprar", "Um homem está a falar"], einheit: "saetze", min: 4, max: 6 },
      { text: "O que fazias quando eras criança? Escreve no pretérito imperfeito.", hilfen: ["Quando era pequeno/a", "Sempre", "Todos os dias", "brincava", "morava", "gostava de"], einheit: "saetze", min: 4, max: 6 },
    ],
    B1: [
      free,
      { text: "Dá a tua opinião: as crianças devem ter telemóvel? Justifica.", hilfen: ["Na minha opinião", "Acho que", "Por um lado", "Por outro lado", "Por isso"], einheit: "saetze", min: 5, max: 8 },
      { text: "Conta um dia em que alguma coisa correu mal. Usa o pretérito perfeito e o imperfeito.", hilfen: ["Era um dia", "De repente", "Felizmente", "Infelizmente", "No fim"], einheit: "saetze", min: 5, max: 8 },
      { text: "Escreve um e-mail formal: queres mudar a tua consulta no médico.", hilfen: ["Exmos. Senhores,", "Escrevo para", "Poderiam", "Agradeço desde já", "Com os melhores cumprimentos"], einheit: "woerter", min: 40, max: 70 },
      { text: "Escreve cinco frases com «se» e «quando»: o que fazes se …? O que farás quando …?", hilfen: ["Se tiver tempo,", "Se chover,", "Quando acabar o curso,", "Quando tiver dinheiro,"], einheit: "saetze", min: 5, max: 5 },
      { text: "Escreve sobre as vantagens e as desvantagens de viver na cidade e no campo.", hilfen: ["Uma vantagem é que", "Uma desvantagem é que", "Em contrapartida", "Além disso", "Por exemplo"], einheit: "saetze", min: 5, max: 8 },
      { text: "Dá um conselho: um amigo está stressado no trabalho. O que devia fazer?", hilfen: ["Devias", "Podias", "No teu lugar,", "Aconselho-te a"], einheit: "saetze", min: 4, max: 6 },
      { text: "Conta uma viagem ou um passeio. Aonde foste, o que viste, o que foi especial?", hilfen: ["No ano passado", "Fomos a", "O que mais gostei foi", "No início", "No fim"], einheit: "saetze", min: 5, max: 8 },
      { text: "Escreve uma reclamação: a encomenda que pediste chegou danificada.", hilfen: ["Exmos. Senhores,", "Venho por este meio", "Infelizmente", "Peço-lhes que", "Com os melhores cumprimentos"], einheit: "woerter", min: 50, max: 80 },
      { text: "O que é importante para ti na vida? Usa orações relativas (que, onde, quem).", hilfen: ["Um amigo que", "Uma cidade onde", "Uma coisa que", "Pessoas com quem"], einheit: "saetze", min: 4, max: 6 },
    ],
  },
  keys: ["á", "à", "â", "ã", "ç", "é", "ê", "í", "ó", "ô", "õ", "ú"],
  selbst: [
    ["concordancia", "Do articles, nouns and adjectives agree (a casa branca, os livros novos)?"],
    ["verbo", "Does every verb match its subject (eu tenho, eles têm)?"],
    ["serestar", "ser or estar: did you choose the right one?"],
    ["pronomes", "Pronouns after the verb where European Portuguese puts them (chamo-me, levanto-me)?"],
    ["pontuacao", "Accents and tildes in place (está, não, você), and every sentence ends with . ! or ?"],
  ],
  praise: [["Bem!", "👍"], ["Bela frase!", "✨"], ["Boa palavra!", "💪"], ["Muito melhor!", "🚀"]],
  animals: {
    order: "noun-adj",
    list: [
      ["Raposa", "f", "🦊"], ["Mocho", "m", "🦉"], ["Cavalo", "m", "🐴"], ["Ouriço", "m", "🦔"],
      ["Gata", "f", "🐱"], ["Ovelha", "f", "🐑"], ["Urso", "m", "🐻"], ["Abelha", "f", "🐝"],
      ["Zebra", "f", "🦓"], ["Coelho", "m", "🐰"], ["Pato", "m", "🦆"], ["Crocodilo", "m", "🐊"],
      ["Pinguim", "m", "🐧"], ["Girafa", "f", "🦒"], ["Canguru", "m", "🦘"], ["Leão", "m", "🦁"],
      ["Tartaruga", "f", "🐢"], ["Rinoceronte", "m", "🦏"], ["Baleia", "f", "🐳"], ["Rato", "m", "🐭"],
      ["Preguiça", "f", "🦥"], ["Rã", "f", "🐸"], ["Vaca", "f", "🐮"], ["Esquilo", "m", "🐿️"],
    ],
    adjectives: [
      { m: "corajoso", f: "corajosa" }, { m: "esperto", f: "esperta" }, { m: "alegre", f: "alegre" }, { m: "rápido", f: "rápida" },
      { m: "calmo", f: "calma" }, { m: "curioso", f: "curiosa" }, { m: "simpático", f: "simpática" }, { m: "divertido", f: "divertida" },
      { m: "atento", f: "atenta" }, { m: "forte", f: "forte" }, { m: "meigo", f: "meiga" }, { m: "trabalhador", f: "trabalhadora" },
    ],
  },
  testClass: {
    learners: [
      ["Olena", "Pergunto-me se tu vens amanhã. Quando começa o curso? Tens tempo em o fim de semana?", true],
      ["Ahmad", "Aprendo português porque quero trabalhar em Lisboa. Moro aqui desde dois anos e o meu trabalho é muito interessante.", true],
      ["Maria", "Ontem eu tenho ido ao cinema, porque o filme era boa. Depois nós comemos uma pizza.", true],
      ["Kenji", "No fim de semana visitei os meus amigos. Cozinhámos juntos e rimos muito", true],
      ["Fatima", "Gosto do outono, porque as folhas são tão bonitos. Mas não gosto o chuva,", false],
    ],
    typing: "Vou cada dia com a bicicleta para o trabalho, porque é saudável e barata.",
  },
});
