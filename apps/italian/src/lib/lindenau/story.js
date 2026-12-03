// The story of Super-Blubb in Casalbruno (the town game's action parts, @icanspeak/games/lindenau/action.js):
// per area a prologue before Bruno, a title + line before each level, and the boss's end. Course
// content: `de` is the line in the course language (the key name is kept from the German original),
// `en` its English meaning. Moved unchanged from src/lib/lindenau/action.js (extract-games-story).
export const STORY = {
  morgen: {
    villain: "schmuddel",
    prologue: {
      title: "Super-Blubb e il conte Sporcone",
      lines: [
        { de: "Casalbruno è una città piccola e molto pulita.", en: "Casalbruno is a small, very clean town." },
        { de: "Ma il conte Sporcone odia le città pulite. E manda i suoi mostri di fango!", en: "But Count Grime hates clean towns. And he sends his mud monsters!" },
        { de: "Per fortuna, tu sei qui. Sei qui da poco e hai un segreto: sei Super-Blubb!", en: "Luckily, you're here. You've just arrived and you have a secret: you are Super-Blubb!" },
        { de: "La tua bacchetta magica fa bolle di sapone. Non fanno male. Puliscono e basta.", en: "Your magic wand makes soap bubbles. They don't hurt. They only clean." },
      ],
    },
    levels: [
      { title: "Arrivo a Casalbruno", de: "Arrivi a Casalbruno in treno. Ma la strada è piena di fango! Corri in piazza e pulisci i mostri.", en: "You arrive in Casalbruno by train. But the street is full of mud! Run to the square and clean the monsters." },
      { title: "Allarme fango in strada!", de: "I mostri di fango corrono per la strada. Salta le pozzanghere e puliscili!", en: "The mud monsters are running down the street. Jump over the puddles and clean them!" },
      { title: "Allarme fango nel parco!", de: "Ora volano anche nuvole di polvere. Salta e lancia loro delle bolle!", en: "Now dust clouds are flying around too. Jump and throw bubbles at them!" },
      { title: "Il conte Sporcone!", de: "Ecco il conte Sporcone! Lancia fango. Fagli vedere che bello è essere puliti!", en: "There's Count Grime! He throws mud. Show him how nice it is to be clean!" },
    ],
    end: [
      { de: "«Oh… sono pulito! Che bello!»", en: "“Oh… I'm clean! That feels good!”" },
      { de: "Il conte Sporcone ride. Da oggi aiuta a pulire.", en: "Count Grime laughs. From today on, he helps with the cleaning." },
    ],
  },
  nachmittag: {
    villain: "staubig",
    prologue: {
      title: "Arriva il barone Polvere",
      lines: [
        { de: "Nel pomeriggio il sole splende su Casalbruno.", en: "In the afternoon, the sun shines over Casalbruno." },
        { de: "Ma cos'è quello? Una grande nuvola grigia! È il barone Polvere, il fratello del conte Sporcone.", en: "But what's that? A big grey cloud! It's Baron Dust, Count Grime's brother." },
        { de: "Soffia polvere in tutte le strade. Super-Blubb, la città ha di nuovo bisogno di te!", en: "He blows dust down every street. Super-Blubb, the town needs you again!" },
      ],
    },
    levels: [
      { title: "Polvere su Casalbruno", de: "Il barone Polvere soffia polvere sulla città. Corri alla fontana e togli la polvere con le tue bolle!", en: "Baron Dust is blowing dust over the town. Run to the fountain and get rid of the dust with your bubbles!" },
      { title: "Allarme polvere in metropolitana!", de: "La polvere è arrivata nella metropolitana. Ci sono nuvole di polvere e mostri di fango dappertutto. Puliscili con le tue bolle di sapone!", en: "The dust has reached the metro. There are dust clouds and mud monsters everywhere. Clean them with your soap bubbles!" },
      { title: "Allarme polvere sui tetti!", de: "La polvere vola molto in alto. Salta sulle casse e lancia le bolle verso l'alto!", en: "The dust is flying very high. Jump onto the boxes and throw bubbles upwards!" },
      { title: "Il barone Polvere!", de: "Il barone Polvere vola sopra la piazza e lancia palle di polvere. Salta e colpiscilo con le tue bolle di sapone!", en: "Baron Dust is flying over the square, throwing balls of dust. Jump and hit him with your soap bubbles!" },
    ],
    end: [
      { de: "«Etciù!» Il barone Polvere starnutisce, e ora è bianco e pulito.", en: "“Atchoo!” Baron Dust sneezes, and now he's white and clean." },
      { de: "«Grazie, Super-Blubb! Porto la torta per tutti.»", en: "“Thank you, Super-Blubb! I'll bring cake for everyone.”" },
    ],
  },
};
