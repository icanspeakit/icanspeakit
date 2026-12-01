// The story of Super-Blubb in Villabruno (the town game's action parts, @icanspeak/games/lindenau/action.js):
// per area a prologue before Bruno, a title + line before each level, and the boss's end. Course
// content: `de` is the line in the course language (the key name is kept from the German original),
// `en` its English meaning. Moved unchanged from src/lib/lindenau/action.js (extract-games-story).
export const STORY = {
  morgen: {
    villain: "schmuddel",
    prologue: {
      title: "Super-Blubb y el conde Mugre",
      lines: [
        { de: "Villabruno es una ciudad pequeña y muy limpia.", en: "Villabruno is a small, very clean town." },
        { de: "Pero el conde Mugre odia las ciudades limpias. ¡Y manda a sus monstruos de barro!", en: "But Count Grime hates clean towns. And he sends his mud monsters!" },
        { de: "Por suerte, estás aquí. Acabas de llegar y tienes un secreto: ¡eres Super-Blubb!", en: "Luckily, you're here. You've just arrived and you have a secret: you are Super-Blubb!" },
        { de: "Tu varita mágica hace pompas de jabón. No hacen daño. Solo limpian.", en: "Your magic wand makes soap bubbles. They don't hurt. They only clean." },
      ],
    },
    levels: [
      { title: "Llegada a Villabruno", de: "Llegas a Villabruno en tren. ¡Pero la calle está llena de barro! Corre a la plaza y limpia a los monstruos.", en: "You arrive in Villabruno by train. But the street is full of mud! Run to the square and clean the monsters." },
      { title: "¡Alerta de barro en la calle!", de: "Los monstruos de barro corren por la calle. ¡Salta los charcos y límpialos!", en: "The mud monsters are running down the street. Jump over the puddles and clean them!" },
      { title: "¡Alerta de barro en el parque!", de: "Ahora también vuelan nubes de polvo. ¡Salta y lánzales pompas!", en: "Now dust clouds are flying around too. Jump and throw bubbles at them!" },
      { title: "¡El conde Mugre!", de: "¡Ahí está el conde Mugre! Tira barro. ¡Enséñale lo bonito que es estar limpio!", en: "There's Count Grime! He throws mud. Show him how nice it is to be clean!" },
    ],
    end: [
      { de: "«¡Oh… estoy limpio! ¡Qué gusto!»", en: "“Oh… I'm clean! That feels good!”" },
      { de: "El conde Mugre se ríe. Desde hoy, ayuda a limpiar.", en: "Count Grime laughs. From today on, he helps with the cleaning." },
    ],
  },
  nachmittag: {
    villain: "staubig",
    prologue: {
      title: "Llega el barón Polvo",
      lines: [
        { de: "Por la tarde, el sol brilla sobre Villabruno.", en: "In the afternoon, the sun shines over Villabruno." },
        { de: "Pero ¿qué es eso? ¡Una gran nube gris! Es el barón Polvo, el hermano del conde Mugre.", en: "But what's that? A big grey cloud! It's Baron Dust, Count Grime's brother." },
        { de: "Sopla polvo por todas las calles. ¡Super-Blubb, la ciudad te necesita otra vez!", en: "He blows dust down every street. Super-Blubb, the town needs you again!" },
      ],
    },
    levels: [
      { title: "Polvo sobre Villabruno", de: "El barón Polvo sopla polvo sobre la ciudad. ¡Corre a la fuente y quita el polvo con tus pompas!", en: "Baron Dust is blowing dust over the town. Run to the fountain and get rid of the dust with your bubbles!" },
      { title: "¡Alerta de polvo en el metro!", de: "El polvo ha llegado al metro. Hay nubes de polvo y monstruos de barro por todas partes. ¡Límpialos con tus pompas de jabón!", en: "The dust has reached the metro. There are dust clouds and mud monsters everywhere. Clean them with your soap bubbles!" },
      { title: "¡Alerta de polvo en los tejados!", de: "El polvo vuela muy alto. ¡Salta a las cajas y lanza pompas hacia arriba!", en: "The dust is flying very high. Jump onto the boxes and throw bubbles upwards!" },
      { title: "¡El barón Polvo!", de: "El barón Polvo vuela sobre la plaza y tira bolas de polvo. ¡Salta y dale con tus pompas de jabón!", en: "Baron Dust is flying over the square, throwing balls of dust. Jump and hit him with your soap bubbles!" },
    ],
    end: [
      { de: "«¡Achís!» El barón Polvo estornuda, y ahora está blanco y limpio.", en: "“Atchoo!” Baron Dust sneezes, and now he's white and clean." },
      { de: "«¡Gracias, Super-Blubb! Voy a traer tarta para todos.»", en: "“Thank you, Super-Blubb! I'll bring cake for everyone.”" },
    ],
  },
};
