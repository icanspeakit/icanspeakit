// The story of Super-Blubb in Montbruno (the town game's action parts, @icanspeak/games/lindenau/action.js):
// per area a prologue before Bruno, a title + line before each level, and the boss's end. Course
// content: `de` is the line in the course language (the key name is kept from the German original),
// `en` its English meaning. Moved unchanged from src/lib/lindenau/action.js (extract-games-story).
export const STORY = {
  morgen: {
    villain: "schmuddel",
    prologue: {
      title: "Super-Blubb et le comte Crasse",
      lines: [
        { de: "Montbruno est une petite ville très propre.", en: "Montbruno is a small, very clean town." },
        { de: "Mais le comte Crasse déteste les villes propres. Et il envoie ses monstres de boue !", en: "But Count Grime hates clean towns. And he sends his mud monsters!" },
        { de: "Heureusement, tu es là. Tu viens d'arriver et tu as un secret : tu es Super-Blubb !", en: "Luckily, you're here. You've just arrived and you have a secret: you are Super-Blubb!" },
        { de: "Ta baguette magique fait des bulles de savon. Elles ne font pas mal. Elles nettoient, c'est tout.", en: "Your magic wand makes soap bubbles. They don't hurt. They only clean." },
      ],
    },
    levels: [
      { title: "Arrivée à Montbruno", de: "Tu arrives à Montbruno en train. Mais la rue est pleine de boue ! Cours jusqu'à la place et nettoie les monstres.", en: "You arrive in Montbruno by train. But the street is full of mud! Run to the square and clean the monsters." },
      { title: "Alerte à la boue dans la rue !", de: "Les monstres de boue courent dans la rue. Saute par-dessus les flaques et nettoie-les !", en: "The mud monsters are running down the street. Jump over the puddles and clean them!" },
      { title: "Alerte à la boue dans le parc !", de: "Maintenant, il y a aussi des nuages de poussière. Saute et lance-leur des bulles !", en: "Now dust clouds are flying around too. Jump and throw bubbles at them!" },
      { title: "Le comte Crasse !", de: "Voilà le comte Crasse ! Il lance de la boue. Montre-lui comme c'est bien d'être propre !", en: "There's Count Grime! He throws mud. Show him how nice it is to be clean!" },
    ],
    end: [
      { de: "« Oh… je suis tout propre ! Ça fait du bien ! »", en: "“Oh… I'm all clean! That feels good!”" },
      { de: "Le comte Crasse rit. À partir d'aujourd'hui, il aide à nettoyer.", en: "Count Grime laughs. From today on, he helps with the cleaning." },
    ],
  },
  nachmittag: {
    villain: "staubig",
    prologue: {
      title: "Le baron Poussière arrive",
      lines: [
        { de: "L'après-midi, le soleil brille sur Montbruno.", en: "In the afternoon, the sun shines over Montbruno." },
        { de: "Mais qu'est-ce que c'est ? Un gros nuage gris ! C'est le baron Poussière, le frère du comte Crasse.", en: "But what's that? A big grey cloud! It's Baron Dust, Count Grime's brother." },
        { de: "Il souffle de la poussière dans toutes les rues. Super-Blubb, la ville a encore besoin de toi !", en: "He blows dust down every street. Super-Blubb, the town needs you again!" },
      ],
    },
    levels: [
      { title: "De la poussière sur Montbruno", de: "Le baron Poussière souffle de la poussière sur la ville. Cours jusqu'à la fontaine et enlève la poussière avec tes bulles !", en: "Baron Dust is blowing dust over the town. Run to the fountain and get rid of the dust with your bubbles!" },
      { title: "Alerte à la poussière dans le métro !", de: "La poussière est arrivée dans le métro. Il y a des nuages de poussière et des monstres de boue partout. Nettoie-les avec tes bulles de savon !", en: "The dust has reached the metro. There are dust clouds and mud monsters everywhere. Clean them with your soap bubbles!" },
      { title: "Alerte à la poussière sur les toits !", de: "La poussière vole très haut. Saute sur les caisses et lance des bulles vers le haut !", en: "The dust is flying very high. Jump onto the crates and throw bubbles upwards!" },
      { title: "Le baron Poussière !", de: "Le baron Poussière vole au-dessus de la place et lance des boules de poussière. Saute et touche-le avec tes bulles de savon !", en: "Baron Dust is flying over the square, throwing balls of dust. Jump and hit him with your soap bubbles!" },
    ],
    end: [
      { de: "« Atchoum ! » Le baron Poussière éternue, et maintenant il est blanc et propre.", en: "“Atchoo!” Baron Dust sneezes, and now he's white and clean." },
      { de: "« Merci, Super-Blubb ! Je vais apporter de la tarte pour tout le monde. »", en: "“Thank you, Super-Blubb! I'll bring tart for everyone.”" },
    ],
  },
};
