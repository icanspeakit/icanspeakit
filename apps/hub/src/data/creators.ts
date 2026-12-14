// Everything on icanspeak.it/creators that is a promise lives here or in the paid-plan concept
// (packages/core/src/plans.json: prices per country group and the creator share), so the terms are
// changed in one place (same idea as deutschacademy's src/data/partnerprogramm.json).
import PLANS from "@icanspeak/core/plans.json";
import { LEGAL } from "@icanspeak/core/legal.js";
export { SUPABASE_URL, SUPABASE_KEY } from "@icanspeak/core/account/config.js";

const net = (price: number) => price - (price * PLANS.fees.percent + PLANS.fees.fixed);
const round = (n: number) => Math.round(n * 100) / 100;

// WhatsApp is the operator's phone from the imprint (one place to change it). Note: the imprint
// renders that number obfuscated against harvesters; a wa.me link cannot, so here it is plain.
const PHONE = LEGAL.operatorPhone;
const WA_TEXT = "Hi Edgar, I'm a creator and I'd like to partner with icanspeak.it. My channel: ";

export const CREATORS = {
  contactEmail: "hello@icanspeak.it",
  whatsapp: {
    display: PHONE,
    href: `https://wa.me/${PHONE.replace(/\D/g, "")}?text=${encodeURIComponent(WA_TEXT)}`,
  },
  /** Countries where paid plans are not available (no share possible there). */
  unavailable: PLANS.unavailable.countries,
  minFollowers: 5000,
  minAge: 18,
  share: PLANS.creatorShare,
  /** What one paying learner earns a creator, per country group (examples, not a promise). */
  examples: PLANS.groups.map((g) => ({
    id: g.id,
    name: g.name,
    sample: g.countries.slice(0, 4),
    countries: g.countries,
    isDefault: Boolean((g as { default?: boolean }).default),
    month: round(net(g.prices.month) * PLANS.creatorShare.rate),
    year: round(net(g.prices.year) * PLANS.creatorShare.rate),
    over: round(net(g.prices.year) * PLANS.creatorShare.rate * (PLANS.creatorShare.months / 12)),
  })),

  /** What a creator gets today, from the first day. */
  now: [
    { icon: "🔗", title: "Your own link", text: "A personal link to the course your audience learns (English, Spanish, French, Portuguese or Italian). Everyone who comes through it is counted for you, and the course is free to use." },
    { icon: "🎬", title: "Exercises made from your content", text: "Send us a reel or a topic. We build a free exercise set around it (vocabulary, grammar, listening) that your followers can do right after watching." },
    { icon: "⭐", title: "Featured on icanspeak.it", text: "If you like, we show your profile on the course next to the topic you cover, with a link back to you." },
    { icon: "🚀", title: "New features first", text: "You see new games, exam trainers and speaking tools before anyone else and can tell us what your audience needs." },
  ],
};
