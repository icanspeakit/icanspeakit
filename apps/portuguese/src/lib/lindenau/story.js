// The story of Super-Blubb in Vila Bruno (the town game's action parts, @icanspeak/games/lindenau/action.js):
// per area a prologue before Bruno, a title + line before each level, and the boss's end. Course
// content: `de` is the line in the course language (the key name is kept from the German original),
// `en` its English meaning. Moved unchanged from src/lib/lindenau/action.js (extract-games-story).
export const STORY = {
  morgen: {
    villain: "schmuddel",
    prologue: {
      title: "Super-Blubb e o Conde Lamaçal",
      lines: [
        { de: "Vila Bruno é uma vila pequena e muito limpa.", en: "Vila Bruno is a small, very clean town." },
        { de: "Mas o Conde Lamaçal odeia vilas limpas. E manda os seus monstros de lama!", en: "But Count Mudbath hates clean towns. And he sends his mud monsters!" },
        { de: "Por sorte, estás aqui. Acabaste de chegar e tens um segredo: és Super-Blubb!", en: "Luckily, you're here. You've just arrived and you have a secret: you are Super-Blubb!" },
        { de: "A tua varinha mágica faz bolas de sabão. Não fazem mal a ninguém. Só limpam.", en: "Your magic wand makes soap bubbles. They don't hurt anyone. They only clean." },
      ],
    },
    levels: [
      { title: "Chegada a Vila Bruno", de: "Chegas a Vila Bruno de comboio. Mas a rua está cheia de lama! Corre até à praça e limpa os monstros.", en: "You arrive in Vila Bruno by train. But the street is full of mud! Run to the square and clean the monsters." },
      { title: "Alerta de lama na rua!", de: "Os monstros de lama correm pela rua. Salta as poças e limpa-os!", en: "The mud monsters are running down the street. Jump over the puddles and clean them!" },
      { title: "Alerta de lama no parque!", de: "Agora também voam nuvens de pó. Salta e atira-lhes bolas de sabão!", en: "Now dust clouds are flying around too. Jump and throw bubbles at them!" },
      { title: "O Conde Lamaçal!", de: "Ali está o Conde Lamaçal! Ele atira lama. Mostra-lhe como é bom estar limpo!", en: "There's Count Mudbath! He throws mud. Show him how nice it is to be clean!" },
    ],
    end: [
      { de: "«Oh… estou limpo! Que bom!»", en: "“Oh… I'm clean! That feels good!”" },
      { de: "O Conde Lamaçal ri-se. A partir de hoje, ajuda a limpar.", en: "Count Mudbath laughs. From today on, he helps with the cleaning." },
    ],
  },
  nachmittag: {
    villain: "staubig",
    prologue: {
      title: "Chega o Barão Poeira",
      lines: [
        { de: "À tarde, o sol brilha sobre Vila Bruno.", en: "In the afternoon, the sun shines over Vila Bruno." },
        { de: "Mas o que é aquilo? Uma grande nuvem cinzenta! É o Barão Poeira, o irmão do Conde Lamaçal.", en: "But what's that? A big grey cloud! It's Baron Dust, Count Mudbath's brother." },
        { de: "Ele sopra pó por todas as ruas. Super-Blubb, a vila precisa de ti outra vez!", en: "He blows dust down every street. Super-Blubb, the town needs you again!" },
      ],
    },
    levels: [
      { title: "Pó sobre Vila Bruno", de: "O Barão Poeira sopra pó sobre a vila. Corre até à fonte e tira o pó com as tuas bolas de sabão!", en: "Baron Dust is blowing dust over the town. Run to the fountain and get rid of the dust with your bubbles!" },
      { title: "Alerta de pó no metro!", de: "O pó chegou ao metro. Há nuvens de pó e monstros de lama por todo o lado. Limpa-os com as tuas bolas de sabão!", en: "The dust has reached the metro. There are dust clouds and mud monsters everywhere. Clean them with your soap bubbles!" },
      { title: "Alerta de pó nos telhados!", de: "O pó voa muito alto. Salta para as caixas e atira bolas de sabão para cima!", en: "The dust is flying very high. Jump onto the boxes and throw bubbles upwards!" },
      { title: "O Barão Poeira!", de: "O Barão Poeira voa sobre a praça e atira bolas de pó. Salta e acerta-lhe com as tuas bolas de sabão!", en: "Baron Dust is flying over the square, throwing balls of dust. Jump and hit him with your soap bubbles!" },
    ],
    end: [
      { de: "«Atchim!» O Barão Poeira espirra, e agora está branco e limpo.", en: "“Atchoo!” Baron Dust sneezes, and now he's white and clean." },
      { de: "«Obrigado, Super-Blubb! Vou trazer bolo para todos.»", en: "“Thank you, Super-Blubb! I'll bring cake for everyone.”" },
    ],
  },
};
