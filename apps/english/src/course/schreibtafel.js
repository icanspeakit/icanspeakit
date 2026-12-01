// @ts-check
/* This course's part of the writing board (@icanspeak/classroom/schreibtafel/*, keys documented in
 * packages/classroom/src/schreibtafel/course.js): ready tasks, self-check list, praise and the
 * learners' stand-in animal names, all in English. Plain JS, no imports beyond defineSchreibtafel. */
import { defineSchreibtafel } from "@icanspeak/classroom/schreibtafel/course.js";

const free = { frei: true, text: "", hilfen: [], einheit: null };

export default defineSchreibtafel({
  lang: "en",
  paths: { teacher: "/teachers/writing-board", phone: "/writing-board" },
  tasks: {
    A1: [
      free,
      { text: "Introduce yourself: what's your name, where are you from, what do you do?", hilfen: ["My name is", "I'm from", "I live in", "I'm a", "I'm learning"], einheit: "saetze", min: 3, max: 5 },
      { text: "Describe your family.", hilfen: ["My mother is", "My father", "I have got", "My brother's name is", "My sister"], einheit: "saetze", min: 3, max: 5 },
      { text: "What do you eat and drink in the morning?", hilfen: ["I eat", "I drink", "In the morning", "I like", "I don't like"], einheit: "saetze", min: 3, max: 4 },
      { text: "Describe your day: what do you do at 7 o'clock, at 12 o'clock, at 8 in the evening?", hilfen: ["At 7 o'clock I", "Then I", "In the evening", "get up", "go to"], einheit: "saetze", min: 3, max: 6 },
      { text: "What can you do well? What can't you do so well?", hilfen: ["I can", "I can't", "very well", "not very well"], einheit: "saetze", min: 3, max: 4 },
      { text: "Describe your room or your flat.", hilfen: ["In my room there is", "There are", "There isn't a", "big", "small"], einheit: "saetze", min: 3, max: 5 },
      { text: "What do you do at the weekend? Write three sentences.", hilfen: ["On Saturday", "On Sunday", "I play", "I visit", "I go"], einheit: "saetze", min: 3, max: 3 },
      { text: "What's your hobby? Write what you like doing.", hilfen: ["My hobby is", "I like playing", "I like listening to", "I love"], einheit: "saetze", min: 3, max: 4 },
      { text: "Write about the weather today and what you are wearing.", hilfen: ["Today it's", "It's raining", "The sun is shining", "I'm wearing", "cold", "warm"], einheit: "saetze", min: 3, max: 4 },
    ],
    A2: [
      free,
      { text: "Write three sentences with \"because\": why are you learning English?", hilfen: ["I'm learning English because", "because I want to", "because my", "I need English because"], einheit: "saetze", min: 3, max: 3 },
      { text: "What did you do last weekend? Write in the past simple.", hilfen: ["On Saturday I", "Then I went", "On Sunday", "played", "watched", "saw"], einheit: "saetze", min: 4, max: 6 },
      { text: "Where is what in your town? Use prepositions of place (next to, opposite, behind, in front of …).", hilfen: ["The café is next to the", "There is a park behind the", "The bank is opposite the", "in front of"], einheit: "saetze", min: 4, max: 6 },
      { text: "Write a short message to a friend: you can't come tomorrow. Why not?", hilfen: ["Hi", "Sorry, I can't come", "because I have to", "Maybe on", "See you soon"], einheit: "woerter", min: 25, max: 40 },
      { text: "What do you have to do, what can you do, what do you want to do? Use modal verbs.", hilfen: ["I have to", "I can", "I want to", "I mustn't", "I'd like to"], einheit: "saetze", min: 4, max: 6 },
      { text: "Compare two cities or two countries: which is bigger, more beautiful, more expensive?", hilfen: ["is bigger than", "is more beautiful than", "the most", "as … as", "not as … as"], einheit: "saetze", min: 4, max: 6 },
      { text: "What are you going to do next summer? Write about your plans.", hilfen: ["Next summer I'm going to", "First", "After that", "I'm not going to", "I hope"], einheit: "saetze", min: 4, max: 6 },
      { text: "Describe a picture you imagine: a market in town. Who is there? What are the people doing?", hilfen: ["In the picture I can see", "On the left", "On the right", "In the middle", "A woman is buying", "A man is standing"], einheit: "saetze", min: 4, max: 6 },
      { text: "Have you ever …? Write about things you have done and things you have never done.", hilfen: ["I have been to", "I have never", "I have already", "I haven't … yet"], einheit: "saetze", min: 4, max: 6 },
    ],
    B1: [
      free,
      { text: "Give your opinion: should children have a mobile phone? Give reasons.", hilfen: ["In my opinion", "I think that", "On the one hand", "On the other hand", "That's why"], einheit: "saetze", min: 5, max: 8 },
      { text: "Write about a day when something went wrong. Use the past simple and the past continuous.", hilfen: ["I was walking", "when suddenly", "Luckily", "Unfortunately", "In the end"], einheit: "saetze", min: 5, max: 8 },
      { text: "Write a formal email: you want to move your appointment at the doctor's.", hilfen: ["Dear Sir or Madam,", "I am writing to", "Could you", "Thank you in advance", "Yours faithfully"], einheit: "woerter", min: 40, max: 70 },
      { text: "Write five sentences with \"if\": what will you do if …? What would you do if …?", hilfen: ["If I have time,", "If it rains,", "If I won the lottery,", "If I were you,"], einheit: "saetze", min: 5, max: 5 },
      { text: "Write about the advantages and disadvantages of living in the city and in the country.", hilfen: ["One advantage is", "One disadvantage is", "In contrast", "What's more", "For example"], einheit: "saetze", min: 5, max: 8 },
      { text: "Give advice: a friend is stressed at work. What should they do? Use \"should\" and \"could\".", hilfen: ["You should", "You could", "If I were you, I would", "Why don't you"], einheit: "saetze", min: 4, max: 6 },
      { text: "Tell us about a trip. Where did you go, what did you see, what was special?", hilfen: ["Last year", "We went to", "What I liked most was", "At first", "In the end"], einheit: "saetze", min: 5, max: 8 },
      { text: "Write a letter of complaint: the parcel you ordered arrived damaged.", hilfen: ["Dear Sir or Madam,", "I am writing to complain", "Unfortunately", "I would be grateful if", "Yours faithfully"], einheit: "woerter", min: 50, max: 80 },
      { text: "What is important to you in life? Use relative clauses (who, which, that, where).", hilfen: ["A friend who", "A place where", "Something that", "People who"], einheit: "saetze", min: 4, max: 6 },
    ],
  },
  keys: [],
  selbst: [
    ["verb", "Does every sentence have a subject and a verb?"],
    ["s3", "He, she, it: does the verb end in -s (she works, he goes)?"],
    ["zeit", "Finished past events: did you use the past (went, played)?"],
    ["artikel", "a, an or the: is there one where English needs it?"],
    ["punkt", "Capital I, names, days and months, and every sentence ends with . ! or ?"],
  ],
  praise: [["Good!", "👍"], ["Nice sentence!", "✨"], ["Great word!", "💪"], ["Much better!", "🚀"]],
  animals: {
    order: "adj-noun",
    list: [
      ["Fox", "x", "🦊"], ["Owl", "x", "🦉"], ["Horse", "x", "🐴"], ["Hedgehog", "x", "🦔"],
      ["Cat", "x", "🐱"], ["Sheep", "x", "🐑"], ["Bear", "x", "🐻"], ["Bee", "x", "🐝"],
      ["Zebra", "x", "🦓"], ["Rabbit", "x", "🐰"], ["Duck", "x", "🦆"], ["Crocodile", "x", "🐊"],
      ["Penguin", "x", "🐧"], ["Giraffe", "x", "🦒"], ["Kangaroo", "x", "🦘"], ["Lion", "x", "🦁"],
      ["Turtle", "x", "🐢"], ["Rhino", "x", "🦏"], ["Whale", "x", "🐳"], ["Mouse", "x", "🐭"],
      ["Sloth", "x", "🦥"], ["Frog", "x", "🐸"], ["Cow", "x", "🐮"], ["Squirrel", "x", "🐿️"],
    ],
    adjectives: ["Brave", "Clever", "Happy", "Quick", "Calm", "Curious", "Friendly", "Funny", "Bright", "Strong", "Gentle", "Busy"].map((x) => ({ x })),
  },
  testClass: {
    learners: [
      ["Olena", "I ask me if you come tomorrow. When start the course? Have you time on the weekend?", true],
      ["Ahmad", "I learn English because I want work in London. I live here since two years and my work is very interesting.", true],
      ["Maria", "Yesterday I have gone to the cinema, because the film was good. After we eat pizza.", true],
      ["Kenji", "On weekend I visited my friends. We cooked together and laughed a lot", true],
      ["Fatima", "I like the autumn, because the leafs are so colourful. But I don't like the rain,", false],
    ],
    typing: "I go every day with the bike to work, because is healthy and cheap.",
  },
});
