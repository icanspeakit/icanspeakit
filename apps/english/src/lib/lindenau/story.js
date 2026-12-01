// The story of Super-Blubb in Brambleford (the town game's action parts, @icanspeak/games/lindenau/action.js):
// per area a prologue before Bruno, a title + line before each level, and the boss's end. Course
// content: `de` is the line in the course language (the key name is kept from the German original),
// `en` its English meaning. Moved unchanged from src/lib/lindenau/action.js (extract-games-story).
export const STORY = {
  morgen: {
    villain: "schmuddel",
    prologue: {
      title: "Super-Blubb and Count Grubby",
      lines: [
        { de: "Brambleford is a nice, clean town.", en: "Brambleford is a lovely, tidy town." },
        { de: "But Count Grubby hates clean towns. He sends his mud monsters!", en: "But Count Grubby does not like clean towns. He sends his mud monsters!" },
        { de: "Luckily, you are here. You are new in town, and you have a secret: you are Super-Blubb!", en: "It is good that you are here. You are new in town, and you have a secret: you are Super-Blubb!" },
        { de: "Your magic wand makes soap bubbles. They don't hurt. They just clean.", en: "Your magic wand makes soap bubbles. The bubbles do not hurt anyone. They only make things clean." },
      ],
    },
    levels: [
      { title: "Arriving in Brambleford", de: "You arrive in Brambleford by train. But the road is full of mud! Run to the market square and clean the monsters.", en: "You come to Brambleford on a train. The road is very muddy! Run to the market square and wash the monsters clean." },
      { title: "Mud alert in the street!", de: "Mud monsters are running down the street. Jump over the puddles and clean the monsters!", en: "Mud monsters run along the street. Jump over the puddles and wash the monsters clean!" },
      { title: "Mud alert in the park!", de: "Now dust clouds are flying about too. Jump up and bubble them away!", en: "Now dust clouds fly in the air too. Jump up high and blow bubbles at them!" },
      { title: "Count Grubby!", de: "There he is: Count Grubby! He throws mud. Show him how nice clean is!", en: "Here he is: Count Grubby! He throws mud at you. Show him that clean is nice!" },
    ],
    end: [
      { de: "“Oh ... I'm all clean! That feels good.”", en: "He says: “Oh, now I am clean! I like it.”" },
      { de: "Count Grubby laughs. From today, he helps with the cleaning.", en: "Count Grubby laughs. From now on, he helps to clean the town." },
    ],
  },
  nachmittag: {
    villain: "staubig",
    prologue: {
      title: "Here comes Baron Dusty",
      lines: [
        { de: "In the afternoon, the sun shines over Brambleford.", en: "It is afternoon. The sun is out over Brambleford." },
        { de: "But what is that? A big grey cloud! It's Baron Dusty, Count Grubby's brother.", en: "What is that? A big grey cloud! It is Baron Dusty. He is Count Grubby's brother." },
        { de: "He blows dust down every street. Super-Blubb, the town needs you again!", en: "He blows dust into all the streets. Super-Blubb, the town needs you again!" },
      ],
    },
    levels: [
      { title: "Dust over Brambleford", de: "Baron Dusty is blowing dust over the town. Run to the fountain and bubble the dust away!", en: "Baron Dusty blows dust over the town. Run to the fountain and wash the dust away with bubbles!" },
      { title: "Dust alert on the Tube!", de: "The dust has blown into the Tube. There are dust clouds and mud monsters everywhere. Clean them with your soap bubbles!", en: "The dust is now in the underground trains. Dust clouds and mud monsters are everywhere. Clean them with your soap bubbles!" },
      { title: "Dust alert on the rooftops!", de: "The dust is flying high. Jump on the boxes and bubble upwards!", en: "The dust is high up in the air. Jump on the boxes and blow bubbles up!" },
      { title: "Baron Dusty!", de: "Baron Dusty is flying over the square, throwing dust balls. Jump up and hit him with soap bubbles!", en: "Baron Dusty flies over the square. He throws balls of dust. Jump up and hit him with soap bubbles!" },
    ],
    end: [
      { de: "“Atchoo!” Baron Dusty sneezes, and now he is white and clean.", en: "Baron Dusty sneezes loudly. Now he is white and clean." },
      { de: "“Thank you, Super-Blubb! I'll bring cake for everyone.”", en: "He says: “Thank you, Super-Blubb! I will bring cake for everybody.”" },
    ],
  },
};
