// More texts of icanspeak.it/influence/how, merged into HOW (how.ts): editing with CapCut (edit),
// the thoughts that stop people before the first video (mind) and a prototype content plan with
// short and long, funny and technical ideas per country (ideas). Same shape in all five languages.
// Item kinds in ideas.countries[].items: [kind, title, idea, why]; kind sf/st = short funny/technical,
// lf/lt = long funny/technical. Example words in the target language stay as they are.
const en = {
  edit: {
    h: "Editing is easier than it looks",
    p: "You don’t need a computer or a course. CapCut is free on the phone, and TikTok, Instagram and YouTube have their own editor inside the app. Most short videos need only four moves.",
    steps: [
      ["Cut the start and the pauses", "Tap the clip, split, delete. Your video starts with the question, not with you reaching for the phone."],
      ["Let the app write the captions", "CapCut and the apps turn your words into text on screen. Read them once and fix names and foreign words."],
      ["Put the word on screen, big", "One text box with the right word in the middle. That is the moment people take a screenshot."],
      ["Save it upright, without a logo", "Save the file on your phone and upload that same file to every app. If CapCut adds its own end clip, delete it first."],
    ],
    note: "Templates are fine for the first ten videos. Change one thing each time and you find your own style.",
  },
  mind: {
    h: "What stops people before the first video",
    p: "Many people who want to start never do. Not because of the phone or the light, but because of a few thoughts. You will probably recognise one.",
    items: [
      ["“I’m not a teacher.”", "You don’t have to be. You are one step ahead of the people watching, and you still remember what was hard."],
      ["“My accent isn’t good enough.”", "Your accent shows that you learned it yourself, and that is what learners want to see. Clear matters more than perfect."],
      ["“What will people I know think?”", "Most of them won’t see it, and those who do usually find it brave. You can also start without your face."],
      ["“Everything has been said already.”", "Not by you, with your mistakes and your country. People follow a person, not a topic."],
      ["“It has to be perfect first.”", "Good videos come from many finished ones. Give yourself one hour, then post."],
      ["“I’ll start when I have more time.”", "A short video takes an hour. Put that hour in your calendar this week, like an appointment."],
    ],
    foot: "Having one of these thoughts doesn’t mean this isn’t for you. Almost everyone who posts had them too, and posted anyway.",
  },
  ideas: {
    h: "A content plan: ideas from each country",
    p: "A first plan to copy or change. Each country has a short and a long idea, one funny and one technical. Take the country whose language you teach, or the one you live in.",
    rhythm: "A rhythm that works for many: two or three short videos a week, one long one a month. Then cut the long one into shorts.",
    short: "Short", long: "Long", funny: "Funny", tech: "Technical", why: "Why it works",
    countries: [
      { name: "United Kingdom & USA", items: [
        ["sf", "“I like your pants”", "Compliment a British friend on their pants. In the UK pants are underwear, in the US they are trousers.", "Two countries, one language, one embarrassing word: people from both sides comment."],
        ["st", "The th in think", "Say sink, then think with the tongue between your teeth. Show it close to the camera.", "A sound many learners can’t make, and you can see the trick in ten seconds."],
        ["lf", "What Brits say and what they mean", "“Not bad” means very good, “I’ll bear it in mind” means no. Play both people.", "Language plus culture: people tag friends who live in the UK."],
        ["lt", "Present perfect or past simple?", "“I have been” or “I was”: a timeline, ten real sentences, a quiz at the end.", "One of the most searched grammar questions. A clear long video is found for years."],
      ] },
      { name: "Spain", items: [
        ["sf", "“Estoy constipado”", "Tell the pharmacist you are constipado and get cold medicine: in Spanish it means you have a cold.", "A false friend with a happy ending, and everyone has been to a pharmacy abroad."],
        ["st", "Aburrido with ser or estar", "Estoy aburrido = I’m bored. Soy aburrido = I’m boring. One word, two verbs, two meanings.", "Ser and estar confuse every learner. This pair makes the rule stick."],
        ["lf", "Dinner at seven? The restaurant is empty", "A tourist’s day in Madrid: lunch at two, dinner after nine, and what to say when you’re hungry at six.", "Meal times and food words in a story that people from Spain love to correct."],
        ["lt", "Fui or iba: the two past tenses", "Tell one short story twice: once as a list of events, once as the background. Then mix them.", "A story shows the difference better than a table, and people search for it all year."],
      ] },
      { name: "France", items: [
        ["sf", "“Sans préservatifs”", "Ask for jam sans préservatifs. In French that means without condoms; preservatives are conservateurs.", "Embarrassing, harmless and true: the comments fill up with people’s own stories."],
        ["st", "The letters French doesn’t say", "Ils parlent: the -ent at the end is silent. Show the word, cross out the silent letters, say it.", "Learners read every letter. Once they see it, they hear it everywhere."],
        ["lf", "La bise: one, two, three or four?", "Travel through France and count the kisses on the cheek. It changes from region to region.", "Everyone has an opinion about their region, so the comments write the sequel."],
        ["lt", "Tu or vous?", "Who you say tu to, who gets vous, and how to ask “on peut se tutoyer ?”", "A question every learner has, with situations they will really meet."],
      ] },
      { name: "Italy", items: [
        ["sf", "“Sono caldo”", "Arrive at the beach and say sono caldo. It sounds as if you were hot in the other sense; say ho caldo.", "A tiny change with a big effect, easy to act out in one scene."],
        ["st", "Double letters: sete or sette?", "Sete is thirst, sette is seven. Pala and palla, caro and carro: hold the double sound a little longer.", "Short, easy to hear, with a pause where people try it themselves."],
        ["lf", "Coffee rules in Italy", "Cappuccino after lunch, a latte that turns out to be milk, and what un caffè really means.", "Food and habits travel well: Italians and tourists both share it."],
        ["lt", "Essere or avere in the past", "Sono andato but ho mangiato: which verbs take essere, with a simple picture of movement and change.", "A rule learners look up again and again. A calm long explanation keeps working."],
      ] },
      { name: "Portugal", items: [
        ["sf", "“Rapariga” in Lisbon and in Rio", "In Portugal rapariga simply means girl. In Brazil it is an insult. Play a Portuguese tourist in Brazil.", "Two countries, one word: both sides comment, and that shows the video to new people."],
        ["st", "Pão, mão, não: the nasal sound", "Say pa, then let the air go through your nose: pão. Show it with a hand under your nose.", "The sound learners fear most, solved in fifteen seconds."],
        ["lf", "Ordering coffee in Lisbon", "Bica, galão, meia de leite: what you ask for and what you get, as a small scene at the counter.", "Daily life with a word list hidden inside."],
        ["lt", "Why Portuguese from Portugal sounds so fast", "Unstressed vowels almost disappear: telefone, desculpe. Slow it down, then speed it up again.", "It answers a question many learners have, also those who learned Brazilian Portuguese."],
      ] },
      { name: "Brazil", items: [
        ["sf", "Puxe means pull", "Push the door that says PUXE in front of everyone. Puxe = pull, empurre = push.", "Everyone has walked into that door, and the scene is ten seconds long."],
        ["st", "Tia, dia, noite: t and d before i", "In much of Brazil ti sounds like tchi and di like dji. Show it with tia, dia, noite.", "Learners hear it every day and nobody explains it to them."],
        ["lf", "“Passa lá em casa!”", "A Brazilian says “come by my place sometime”. The foreigner turns up the next day with a cake.", "Culture you won’t find in a book, told with warmth, not mockery."],
        ["lt", "Nós or a gente, tu or você?", "How Brazilians really say “we” and “you”, with short clips of real conversations you film yourself.", "The textbook and the street differ here, and that gap is what people search for."],
      ] },
    ],
  },
};
type More = typeof en;

const es: More = {
  edit: {
    h: "Editar es más fácil de lo que parece",
    p: "No necesitas un ordenador ni un curso. CapCut es gratis en el móvil, y TikTok, Instagram y YouTube tienen su propio editor dentro de la app. La mayoría de los vídeos cortos solo necesitan cuatro pasos.",
    steps: [
      ["Corta el principio y las pausas", "Toca el clip, divide, borra. Tu vídeo empieza con la pregunta, no contigo cogiendo el móvil."],
      ["Deja que la app escriba los subtítulos", "CapCut y las apps convierten tus palabras en texto en pantalla. Léelos una vez y corrige nombres y palabras extranjeras."],
      ["Pon la palabra en pantalla, grande", "Un cuadro de texto con la palabra correcta en el centro. Es el momento en que la gente hace una captura."],
      ["Guárdalo en vertical, sin logo", "Guarda el archivo en el móvil y sube ese mismo archivo a todas las apps. Si CapCut añade su propio clip final, bórralo antes."],
    ],
    note: "Las plantillas están bien para los diez primeros vídeos. Cambia una cosa cada vez y encontrarás tu propio estilo.",
  },
  mind: {
    h: "Lo que frena a la gente antes del primer vídeo",
    p: "Mucha gente que quiere empezar nunca lo hace. No por el móvil ni por la luz, sino por unos cuantos pensamientos. Seguramente reconocerás alguno.",
    items: [
      ["«No soy profesor.»", "No hace falta. Vas un paso por delante de quien te mira, y todavía recuerdas lo que te costó."],
      ["«Mi acento no es lo bastante bueno.»", "Tu acento demuestra que lo aprendiste tú, y eso es lo que quieren ver quienes aprenden. Importa más ser claro que perfecto."],
      ["«¿Qué pensará la gente que me conoce?»", "La mayoría no lo verá, y quien lo vea suele pensar que es valiente. También puedes empezar sin enseñar la cara."],
      ["«Ya está todo dicho.»", "No por ti, con tus errores y tu país. La gente sigue a una persona, no un tema."],
      ["«Primero tiene que ser perfecto.»", "Los buenos vídeos salen de muchos vídeos terminados. Date una hora y luego publica."],
      ["«Empezaré cuando tenga más tiempo.»", "Un vídeo corto lleva una hora. Pon esa hora en tu calendario esta semana, como una cita."],
    ],
    foot: "Tener uno de estos pensamientos no significa que esto no sea para ti. Casi todos los que publican los tuvieron también, y publicaron igualmente.",
  },
  ideas: {
    h: "Un plan de contenidos: ideas de cada país",
    p: "Un primer plan para copiar o cambiar. Cada país tiene una idea corta y una larga, una divertida y una técnica. Elige el país cuyo idioma enseñas, o el país donde vives.",
    rhythm: "Un ritmo que funciona para muchos: dos o tres vídeos cortos a la semana y uno largo al mes. Después corta el largo en vídeos cortos.",
    short: "Corto", long: "Largo", funny: "Divertido", tech: "Técnico", why: "Por qué funciona",
    countries: [
      { name: "Reino Unido y EE. UU.", items: [
        ["sf", "«I like your pants»", "Dile a un amigo británico que te gustan sus pants. En el Reino Unido pants es ropa interior; en EE. UU., pantalones.", "Dos países, un idioma, una palabra vergonzosa: comenta gente de los dos lados."],
        ["st", "La th de think", "Di sink y luego think con la lengua entre los dientes. Muéstralo cerca de la cámara.", "Un sonido que mucha gente no sabe hacer, y el truco se ve en diez segundos."],
        ["lf", "Lo que dicen los británicos y lo que quieren decir", "«Not bad» significa muy bueno, «I’ll bear it in mind» significa no. Haz tú los dos papeles.", "Idioma y cultura: la gente etiqueta a amigos que viven en el Reino Unido."],
        ["lt", "¿Present perfect o past simple?", "«I have been» o «I was»: una línea del tiempo, diez frases reales y un test al final.", "Una de las dudas de gramática más buscadas. Un vídeo largo y claro se encuentra durante años."],
      ] },
      { name: "España", items: [
        ["sf", "«Estoy constipado»", "Un extranjero cree que constipado significa estreñido, y en la farmacia le dan algo para el resfriado.", "Un falso amigo con final feliz, y todo el mundo ha estado en una farmacia en el extranjero."],
        ["st", "Aburrido con ser o estar", "Estoy aburrido = I’m bored. Soy aburrido = I’m boring. Una palabra, dos verbos, dos significados.", "Ser y estar confunden a todo el que aprende. Este par hace que la regla se quede."],
        ["lf", "¿Cenar a las siete? El restaurante está vacío", "El día de un turista en Madrid: comida a las dos, cena después de las nueve, y qué decir si tienes hambre a las seis.", "Horarios y palabras de comida en una historia que a la gente de España le encanta corregir."],
        ["lt", "Fui o iba: los dos pasados", "Cuenta una historia corta dos veces: una como lista de hechos y otra como fondo. Luego mézclalas.", "Una historia muestra la diferencia mejor que una tabla, y se busca todo el año."],
      ] },
      { name: "Francia", items: [
        ["sf", "«Sans préservatifs»", "Pide mermelada sans préservatifs. En francés significa sin preservativos; los conservantes son conservateurs.", "Vergonzoso, inofensivo y verdadero: los comentarios se llenan de historias propias."],
        ["st", "Las letras que el francés no dice", "Ils parlent: la -ent final no suena. Muestra la palabra, tacha las letras mudas y dila.", "Quien aprende lee todas las letras. Cuando lo ve, lo oye en todas partes."],
        ["lf", "La bise: ¿uno, dos, tres o cuatro?", "Viaja por Francia y cuenta los besos en la mejilla. Cambia de una región a otra.", "Todo el mundo tiene una opinión sobre su región, así que los comentarios escriben la continuación."],
        ["lt", "¿Tu o vous?", "A quién se le dice tu, quién recibe vous y cómo preguntar «on peut se tutoyer ?»", "Una duda que tiene todo el que aprende, con situaciones que de verdad vivirá."],
      ] },
      { name: "Italia", items: [
        ["sf", "«Sono caldo»", "Llegas a la playa y dices sono caldo. Suena como si estuvieras caliente en el otro sentido; se dice ho caldo.", "Un cambio mínimo con un gran efecto, fácil de actuar en una escena."],
        ["st", "Letras dobles: ¿sete o sette?", "Sete es sed, sette es siete. Pala y palla, caro y carro: alarga un poco el sonido doble.", "Corto, fácil de oír y con una pausa para que la gente lo pruebe."],
        ["lf", "Las reglas del café en Italia", "Un cappuccino después de comer, un latte que resulta ser leche, y qué significa de verdad un caffè.", "La comida y las costumbres viajan bien: lo comparten italianos y turistas."],
        ["lt", "Essere o avere en el pasado", "Sono andato pero ho mangiato: qué verbos llevan essere, con una imagen sencilla de movimiento y cambio.", "Una regla que se busca una y otra vez. Una explicación larga y tranquila sigue funcionando."],
      ] },
      { name: "Portugal", items: [
        ["sf", "«Rapariga» en Lisboa y en Río", "En Portugal rapariga significa simplemente chica. En Brasil es un insulto. Haz de turista portugués en Brasil.", "Dos países, una palabra: comentan los dos lados, y eso muestra el vídeo a gente nueva."],
        ["st", "Pão, mão, não: el sonido nasal", "Di pa y luego deja salir el aire por la nariz: pão. Muéstralo con una mano bajo la nariz.", "El sonido que más miedo da, resuelto en quince segundos."],
        ["lf", "Pedir café en Lisboa", "Bica, galão, meia de leite: lo que pides y lo que te dan, en una pequeña escena en la barra.", "Vida diaria con una lista de palabras escondida dentro."],
        ["lt", "Por qué el portugués de Portugal suena tan rápido", "Las vocales átonas casi desaparecen: telefone, desculpe. Dilo despacio y luego otra vez rápido.", "Responde a una duda de mucha gente, también de quien aprendió portugués de Brasil."],
      ] },
      { name: "Brasil", items: [
        ["sf", "Puxe significa tirar", "Empuja delante de todos la puerta que dice PUXE. Puxe = tirar, empurre = empujar.", "Todo el mundo se ha chocado con esa puerta, y la escena dura diez segundos."],
        ["st", "Tia, dia, noite: t y d antes de i", "En gran parte de Brasil ti suena como chi y di como yi. Muéstralo con tia, dia, noite.", "Quien aprende lo oye cada día y nadie se lo explica."],
        ["lf", "«¡Passa lá em casa!»", "Un brasileño dice «pásate por casa algún día». El extranjero aparece al día siguiente con una tarta.", "Cultura que no está en ningún libro, contada con cariño, sin burla."],
        ["lt", "¿Nós o a gente, tu o você?", "Cómo dicen de verdad «nosotros» y «tú» en Brasil, con trozos de conversaciones reales que grabas tú.", "El libro y la calle no coinciden, y justo eso es lo que la gente busca."],
      ] },
    ],
  },
};

const fr: More = {
  edit: {
    h: "Le montage est plus simple qu’il n’y paraît",
    p: "Pas besoin d’ordinateur ni de formation. CapCut est gratuit sur le téléphone, et TikTok, Instagram et YouTube ont leur propre éditeur dans l’appli. La plupart des vidéos courtes demandent seulement quatre gestes.",
    steps: [
      ["Coupe le début et les pauses", "Touche le clip, divise, supprime. Ta vidéo commence par la question, pas par toi qui attrapes le téléphone."],
      ["Laisse l’appli écrire les sous-titres", "CapCut et les applis transforment tes mots en texte à l’écran. Relis-les une fois et corrige les noms et les mots étrangers."],
      ["Mets le mot à l’écran, en grand", "Une zone de texte avec le bon mot au milieu. C’est le moment où les gens font une capture d’écran."],
      ["Enregistre en vertical, sans logo", "Enregistre le fichier sur ton téléphone et publie ce même fichier sur chaque appli. Si CapCut ajoute son clip de fin, supprime-le avant."],
    ],
    note: "Les modèles conviennent pour les dix premières vidéos. Change une chose à chaque fois et tu trouveras ton propre style.",
  },
  mind: {
    h: "Ce qui bloque avant la première vidéo",
    p: "Beaucoup de gens qui veulent commencer ne le font jamais. Pas à cause du téléphone ou de la lumière, mais à cause de quelques pensées. Tu en reconnaîtras sans doute une.",
    items: [
      ["« Je ne suis pas prof. »", "Pas besoin. Tu as un pas d’avance sur ceux qui regardent, et tu te souviens encore de ce qui était difficile."],
      ["« Mon accent n’est pas assez bon. »", "Ton accent montre que tu as appris toi-même, et c’est ce que les apprenants veulent voir. Être clair compte plus qu’être parfait."],
      ["« Que vont penser les gens que je connais ? »", "La plupart ne la verront pas, et ceux qui la voient trouvent souvent ça courageux. Tu peux aussi commencer sans montrer ton visage."],
      ["« Tout a déjà été dit. »", "Pas par toi, avec tes erreurs et ton pays. On suit une personne, pas un sujet."],
      ["« Il faut d’abord que ce soit parfait. »", "Les bonnes vidéos viennent de beaucoup de vidéos terminées. Donne-toi une heure, puis publie."],
      ["« Je commencerai quand j’aurai plus de temps. »", "Une vidéo courte prend une heure. Mets cette heure dans ton agenda cette semaine, comme un rendez-vous."],
    ],
    foot: "Avoir une de ces pensées ne veut pas dire que ce n’est pas pour toi. Presque tous ceux qui publient les ont eues aussi, et ont publié quand même.",
  },
  ideas: {
    h: "Un plan de contenus : des idées de chaque pays",
    p: "Un premier plan à copier ou à changer. Chaque pays a une idée courte et une longue, une drôle et une technique. Prends le pays dont tu enseignes la langue, ou celui où tu vis.",
    rhythm: "Un rythme qui marche pour beaucoup : deux ou trois vidéos courtes par semaine, une longue par mois. Ensuite, découpe la longue en courtes.",
    short: "Courte", long: "Longue", funny: "Drôle", tech: "Technique", why: "Pourquoi ça marche",
    countries: [
      { name: "Royaume-Uni et États-Unis", items: [
        ["sf", "« I like your pants »", "Complimente un ami britannique sur ses pants. Au Royaume-Uni, pants veut dire slip ; aux États-Unis, pantalon.", "Deux pays, une langue, un mot gênant : des gens des deux côtés commentent."],
        ["st", "Le th de think", "Dis sink, puis think avec la langue entre les dents. Montre-le près de la caméra.", "Un son que beaucoup n’arrivent pas à faire, et le truc se voit en dix secondes."],
        ["lf", "Ce que disent les Britanniques et ce qu’ils veulent dire", "« Not bad » veut dire très bien, « I’ll bear it in mind » veut dire non. Joue les deux rôles.", "Langue et culture : les gens identifient des amis qui vivent au Royaume-Uni."],
        ["lt", "Present perfect ou past simple ?", "« I have been » ou « I was » : une ligne du temps, dix vraies phrases, un quiz à la fin.", "Une des questions de grammaire les plus cherchées. Une longue vidéo claire est trouvée pendant des années."],
      ] },
      { name: "Espagne", items: [
        ["sf", "« Estoy constipado »", "Dis au pharmacien que tu es constipado et repars avec un médicament contre le rhume : en espagnol, ça veut dire enrhumé.", "Un faux ami qui finit bien, et tout le monde est déjà allé dans une pharmacie à l’étranger."],
        ["st", "Aburrido avec ser ou estar", "Estoy aburrido = je m’ennuie. Soy aburrido = je suis ennuyeux. Un mot, deux verbes, deux sens.", "Ser et estar embrouillent tous les apprenants. Cette paire fixe la règle."],
        ["lf", "Dîner à sept heures ? Le restaurant est vide", "La journée d’un touriste à Madrid : déjeuner à deux heures, dîner après neuf heures, et quoi dire quand on a faim à six heures.", "Les horaires et les mots des repas dans une histoire que les Espagnols adorent corriger."],
        ["lt", "Fui ou iba : les deux passés", "Raconte une courte histoire deux fois : une fois comme une liste d’événements, une fois comme le décor. Puis mélange.", "Une histoire montre la différence mieux qu’un tableau, et on la cherche toute l’année."],
      ] },
      { name: "France", items: [
        ["sf", "« Sans préservatifs »", "Un anglophone demande de la confiture sans préservatifs. Il voulait dire conservateurs.", "Gênant, inoffensif et vrai : les commentaires se remplissent d’histoires vécues."],
        ["st", "Les lettres que le français ne dit pas", "Ils parlent : le -ent final ne se prononce pas. Montre le mot, barre les lettres muettes, dis-le.", "Les apprenants lisent chaque lettre. Une fois qu’ils l’ont vu, ils l’entendent partout."],
        ["lf", "La bise : une, deux, trois ou quatre ?", "Voyage à travers la France et compte les bises. Ça change d’une région à l’autre.", "Chacun a un avis sur sa région, alors les commentaires écrivent la suite."],
        ["lt", "Tu ou vous ?", "À qui on dit tu, qui a droit au vous, et comment demander « on peut se tutoyer ? »", "Une question que tous les apprenants se posent, avec des situations qu’ils vivront vraiment."],
      ] },
      { name: "Italie", items: [
        ["sf", "« Sono caldo »", "Tu arrives à la plage et tu dis sono caldo. Ça sonne comme si tu étais chaud dans l’autre sens ; on dit ho caldo.", "Un tout petit changement avec un gros effet, facile à jouer en une scène."],
        ["st", "Les lettres doubles : sete ou sette ?", "Sete, c’est la soif, sette, c’est sept. Pala et palla, caro et carro : tiens le son double un peu plus longtemps.", "Court, facile à entendre, avec une pause pour que les gens essaient eux-mêmes."],
        ["lf", "Les règles du café en Italie", "Un cappuccino après le déjeuner, un latte qui s’avère être du lait, et ce que veut vraiment dire un caffè.", "La nourriture et les habitudes voyagent bien : Italiens et touristes partagent."],
        ["lt", "Essere ou avere au passé", "Sono andato mais ho mangiato : quels verbes prennent essere, avec une image simple de mouvement et de changement.", "Une règle qu’on cherche encore et encore. Une longue explication calme continue de servir."],
      ] },
      { name: "Portugal", items: [
        ["sf", "« Rapariga » à Lisbonne et à Rio", "Au Portugal, rapariga veut simplement dire fille. Au Brésil, c’est une insulte. Joue un touriste portugais au Brésil.", "Deux pays, un mot : les deux côtés commentent, et ça montre la vidéo à de nouvelles personnes."],
        ["st", "Pão, mão, não : le son nasal", "Dis pa, puis laisse passer l’air par le nez : pão. Montre-le avec une main sous le nez.", "Le son qui fait le plus peur, réglé en quinze secondes."],
        ["lf", "Commander un café à Lisbonne", "Bica, galão, meia de leite : ce que tu demandes et ce que tu reçois, en petite scène au comptoir.", "La vie de tous les jours avec une liste de mots cachée dedans."],
        ["lt", "Pourquoi le portugais du Portugal semble si rapide", "Les voyelles non accentuées disparaissent presque : telefone, desculpe. Ralentis, puis accélère de nouveau.", "Ça répond à une question de beaucoup d’apprenants, aussi ceux qui ont appris le portugais du Brésil."],
      ] },
      { name: "Brésil", items: [
        ["sf", "Puxe veut dire tirer", "Pousse devant tout le monde la porte marquée PUXE. Puxe = tirer, empurre = pousser.", "Tout le monde s’est déjà cogné à cette porte, et la scène dure dix secondes."],
        ["st", "Tia, dia, noite : t et d devant i", "Dans une grande partie du Brésil, ti se dit tchi et di se dit dji. Montre-le avec tia, dia, noite.", "Les apprenants l’entendent tous les jours et personne ne le leur explique."],
        ["lf", "« Passa lá em casa ! »", "Un Brésilien dit « passe à la maison un de ces jours ». L’étranger arrive le lendemain avec un gâteau.", "Une culture qu’on ne trouve dans aucun livre, racontée avec chaleur, sans moquerie."],
        ["lt", "Nós ou a gente, tu ou você ?", "Comment les Brésiliens disent vraiment « nous » et « tu », avec de courts extraits de vraies conversations que tu filmes toi-même.", "Le manuel et la rue ne disent pas la même chose, et c’est justement ce que les gens cherchent."],
      ] },
    ],
  },
};

const pt: More = {
  edit: {
    h: "Editar é mais fácil do que parece",
    p: "Não precisas de computador nem de curso. O CapCut é grátis no telemóvel, e o TikTok, o Instagram e o YouTube têm o seu próprio editor dentro da app. A maioria dos vídeos curtos só precisa de quatro passos.",
    steps: [
      ["Corta o início e as pausas", "Toca no clip, divide, apaga. O teu vídeo começa com a pergunta, não contigo a pegar no telemóvel."],
      ["Deixa a app escrever as legendas", "O CapCut e as apps transformam as tuas palavras em texto no ecrã. Lê-as uma vez e corrige nomes e palavras estrangeiras."],
      ["Põe a palavra no ecrã, em grande", "Uma caixa de texto com a palavra certa ao centro. É o momento em que as pessoas fazem uma captura de ecrã."],
      ["Guarda na vertical, sem logótipo", "Guarda o ficheiro no telemóvel e envia esse mesmo ficheiro para todas as apps. Se o CapCut acrescentar o seu clip final, apaga-o antes."],
    ],
    note: "Os modelos servem para os primeiros dez vídeos. Muda uma coisa de cada vez e vais encontrar o teu próprio estilo.",
  },
  mind: {
    h: "O que trava as pessoas antes do primeiro vídeo",
    p: "Muitas pessoas que querem começar nunca começam. Não por causa do telemóvel ou da luz, mas por causa de alguns pensamentos. Provavelmente vais reconhecer um.",
    items: [
      ["«Não sou professor.»", "Não precisas de ser. Estás um passo à frente de quem vê, e ainda te lembras do que foi difícil."],
      ["«O meu sotaque não é bom o suficiente.»", "O teu sotaque mostra que aprendeste sozinho, e é isso que quem aprende quer ver. Ser claro conta mais do que ser perfeito."],
      ["«O que vão pensar as pessoas que me conhecem?»", "A maioria não vai ver, e quem vir costuma achar corajoso. Também podes começar sem mostrar a cara."],
      ["«Já está tudo dito.»", "Não por ti, com os teus erros e o teu país. As pessoas seguem uma pessoa, não um tema."],
      ["«Primeiro tem de ficar perfeito.»", "Os bons vídeos nascem de muitos vídeos acabados. Dá a ti próprio uma hora e depois publica."],
      ["«Começo quando tiver mais tempo.»", "Um vídeo curto leva uma hora. Põe essa hora na tua agenda esta semana, como uma consulta."],
    ],
    foot: "Ter um destes pensamentos não quer dizer que isto não é para ti. Quase todos os que publicam também os tiveram, e publicaram na mesma.",
  },
  ideas: {
    h: "Um plano de conteúdos: ideias de cada país",
    p: "Um primeiro plano para copiar ou mudar. Cada país tem uma ideia curta e uma longa, uma divertida e uma técnica. Escolhe o país cuja língua ensinas, ou aquele onde vives.",
    rhythm: "Um ritmo que resulta para muitos: dois ou três vídeos curtos por semana e um longo por mês. Depois corta o longo em vídeos curtos.",
    short: "Curto", long: "Longo", funny: "Divertido", tech: "Técnico", why: "Porque resulta",
    countries: [
      { name: "Reino Unido e EUA", items: [
        ["sf", "«I like your pants»", "Elogia as pants de um amigo britânico. No Reino Unido pants são cuecas; nos EUA, calças.", "Dois países, uma língua, uma palavra embaraçosa: comentam pessoas dos dois lados."],
        ["st", "O th de think", "Diz sink e depois think com a língua entre os dentes. Mostra-o perto da câmara.", "Um som que muita gente não consegue fazer, e o truque vê-se em dez segundos."],
        ["lf", "O que os britânicos dizem e o que querem dizer", "«Not bad» quer dizer muito bom, «I’ll bear it in mind» quer dizer não. Faz tu os dois papéis.", "Língua e cultura: as pessoas identificam amigos que vivem no Reino Unido."],
        ["lt", "Present perfect ou past simple?", "«I have been» ou «I was»: uma linha do tempo, dez frases reais e um teste no fim.", "Uma das dúvidas de gramática mais pesquisadas. Um vídeo longo e claro é encontrado durante anos."],
      ] },
      { name: "Espanha", items: [
        ["sf", "«Estoy constipado»", "Diz ao farmacêutico que estás constipado e sai com um remédio para a constipação: em espanhol quer dizer exatamente isso.", "Um falso amigo com final feliz, e toda a gente já esteve numa farmácia no estrangeiro."],
        ["st", "Aburrido com ser ou estar", "Estoy aburrido = estou aborrecido. Soy aburrido = sou aborrecido. Uma palavra, dois verbos, dois sentidos.", "Ser e estar confundem quem aprende. Este par fixa a regra."],
        ["lf", "Jantar às sete? O restaurante está vazio", "O dia de um turista em Madrid: almoço às duas, jantar depois das nove, e o que dizer quando tens fome às seis.", "Horários e palavras de comida numa história que os espanhóis adoram corrigir."],
        ["lt", "Fui ou iba: os dois pretéritos", "Conta uma história curta duas vezes: uma como lista de acontecimentos, outra como cenário. Depois mistura.", "Uma história mostra a diferença melhor do que uma tabela, e é pesquisada o ano todo."],
      ] },
      { name: "França", items: [
        ["sf", "«Sans préservatifs»", "Pede doce sans préservatifs. Em francês quer dizer sem preservativos; os conservantes são conservateurs.", "Embaraçoso, inofensivo e verdadeiro: os comentários enchem-se de histórias pessoais."],
        ["st", "As letras que o francês não diz", "Ils parlent: o -ent final não se pronuncia. Mostra a palavra, risca as letras mudas e diz.", "Quem aprende lê todas as letras. Depois de ver, ouve isto em todo o lado."],
        ["lf", "La bise: um, dois, três ou quatro?", "Viaja pela França e conta os beijinhos na cara. Muda de região para região.", "Toda a gente tem opinião sobre a sua região, por isso os comentários escrevem a continuação."],
        ["lt", "Tu ou vous?", "A quem se diz tu, quem recebe vous e como perguntar «on peut se tutoyer ?»", "Uma dúvida que toda a gente tem, com situações que vão mesmo viver."],
      ] },
      { name: "Itália", items: [
        ["sf", "«Sono caldo»", "Chegas à praia e dizes sono caldo. Soa como se estivesses quente no outro sentido; diz-se ho caldo.", "Uma mudança mínima com um grande efeito, fácil de representar numa cena."],
        ["st", "Letras duplas: sete ou sette?", "Sete é sede, sette é sete. Pala e palla, caro e carro: segura o som duplo um pouco mais.", "Curto, fácil de ouvir e com uma pausa para as pessoas experimentarem."],
        ["lf", "As regras do café em Itália", "Um cappuccino depois do almoço, um latte que afinal é leite, e o que quer dizer mesmo un caffè.", "Comida e hábitos viajam bem: italianos e turistas partilham."],
        ["lt", "Essere ou avere no passado", "Sono andato mas ho mangiato: que verbos levam essere, com uma imagem simples de movimento e mudança.", "Uma regra que se pesquisa uma e outra vez. Uma explicação longa e calma continua a funcionar."],
      ] },
      { name: "Portugal", items: [
        ["sf", "«Rapariga» em Lisboa e no Rio", "Em Portugal rapariga quer simplesmente dizer menina. No Brasil é um insulto. Faz de turista português no Brasil.", "Dois países, uma palavra: comentam os dois lados, e isso mostra o vídeo a pessoas novas."],
        ["st", "Pão, mão, não: o som nasal", "Diz pa e depois deixa o ar sair pelo nariz: pão. Mostra com uma mão debaixo do nariz.", "O som que mais assusta quem aprende, resolvido em quinze segundos."],
        ["lf", "Pedir café em Lisboa", "Bica, galão, meia de leite: o que pedes e o que recebes, numa pequena cena ao balcão.", "O dia a dia com uma lista de palavras escondida lá dentro."],
        ["lt", "Porque é que o português de Portugal soa tão rápido", "As vogais átonas quase desaparecem: telefone, desculpe. Diz devagar e depois outra vez depressa.", "Responde a uma dúvida de muita gente, também de quem aprendeu português do Brasil."],
      ] },
      { name: "Brasil", items: [
        ["sf", "Puxe quer dizer puxar", "Empurra à frente de toda a gente a porta que diz PUXE. Um estrangeiro esperava que puxe fosse push.", "Toda a gente já bateu nessa porta, e a cena dura dez segundos."],
        ["st", "Tia, dia, noite: t e d antes de i", "Em grande parte do Brasil ti soa a tchi e di a dji. Mostra com tia, dia, noite.", "Quem aprende ouve isto todos os dias e ninguém lhe explica."],
        ["lf", "«Passa lá em casa!»", "Um brasileiro diz «passa lá em casa um dia destes». O estrangeiro aparece no dia seguinte com um bolo.", "Cultura que não está em nenhum livro, contada com carinho e sem troça."],
        ["lt", "Nós ou a gente, tu ou você?", "Como os brasileiros dizem mesmo «nós» e «tu», com pequenos excertos de conversas reais que filmas tu.", "O livro e a rua não coincidem, e é precisamente isso que as pessoas procuram."],
      ] },
    ],
  },
};

const it: More = {
  edit: {
    h: "Montare è più facile di quanto sembri",
    p: "Non ti servono un computer o un corso. CapCut è gratis sul telefono, e TikTok, Instagram e YouTube hanno un loro editor dentro l’app. Alla maggior parte dei video brevi bastano quattro mosse.",
    steps: [
      ["Taglia l’inizio e le pause", "Tocca la clip, dividi, elimina. Il tuo video comincia con la domanda, non con te che prendi il telefono."],
      ["Lascia che l’app scriva i sottotitoli", "CapCut e le app trasformano le tue parole in testo sullo schermo. Rileggili una volta e correggi nomi e parole straniere."],
      ["Metti la parola sullo schermo, grande", "Una casella di testo con la parola giusta al centro. È il momento in cui la gente fa uno screenshot."],
      ["Salva in verticale, senza logo", "Salva il file sul telefono e carica lo stesso file su ogni app. Se CapCut aggiunge la sua clip finale, eliminala prima."],
    ],
    note: "I modelli vanno bene per i primi dieci video. Cambia una cosa ogni volta e troverai il tuo stile.",
  },
  mind: {
    h: "Cosa blocca le persone prima del primo video",
    p: "Molte persone che vogliono iniziare non lo fanno mai. Non per il telefono o la luce, ma per alcuni pensieri. Probabilmente ne riconoscerai uno.",
    items: [
      ["«Non sono un insegnante.»", "Non serve. Sei un passo avanti rispetto a chi guarda, e ti ricordi ancora cosa era difficile."],
      ["«Il mio accento non è abbastanza buono.»", "Il tuo accento mostra che l’hai imparata tu, ed è questo che chi impara vuole vedere. Conta più essere chiari che perfetti."],
      ["«Cosa penserà chi mi conosce?»", "Quasi nessuno lo vedrà, e chi lo vede di solito lo trova coraggioso. Puoi anche iniziare senza mostrare la faccia."],
      ["«È già stato detto tutto.»", "Non da te, con i tuoi errori e il tuo paese. Le persone seguono una persona, non un argomento."],
      ["«Prima deve essere perfetto.»", "I buoni video nascono da tanti video finiti. Datti un’ora, poi pubblica."],
      ["«Comincio quando avrò più tempo.»", "Un video breve richiede un’ora. Metti quell’ora in agenda questa settimana, come un appuntamento."],
    ],
    foot: "Avere uno di questi pensieri non significa che non fa per te. Quasi tutti quelli che pubblicano li hanno avuti, e hanno pubblicato lo stesso.",
  },
  ideas: {
    h: "Un piano dei contenuti: idee da ogni paese",
    p: "Un primo piano da copiare o cambiare. Ogni paese ha un’idea breve e una lunga, una divertente e una tecnica. Scegli il paese di cui insegni la lingua, o quello in cui vivi.",
    rhythm: "Un ritmo che funziona per molti: due o tre video brevi a settimana e uno lungo al mese. Poi taglia quello lungo in video brevi.",
    short: "Breve", long: "Lungo", funny: "Divertente", tech: "Tecnico", why: "Perché funziona",
    countries: [
      { name: "Regno Unito e USA", items: [
        ["sf", "«I like your pants»", "Fai un complimento a un amico britannico per i suoi pants. Nel Regno Unito pants sono le mutande, negli USA i pantaloni.", "Due paesi, una lingua, una parola imbarazzante: commentano persone da entrambe le parti."],
        ["st", "La th di think", "Di’ sink, poi think con la lingua tra i denti. Mostralo vicino alla fotocamera.", "Un suono che molti non riescono a fare, e il trucco si vede in dieci secondi."],
        ["lf", "Cosa dicono i britannici e cosa intendono", "«Not bad» vuol dire molto bene, «I’ll bear it in mind» vuol dire no. Interpreta tu entrambe le persone.", "Lingua e cultura: la gente tagga amici che vivono nel Regno Unito."],
        ["lt", "Present perfect o past simple?", "«I have been» o «I was»: una linea del tempo, dieci frasi vere e un quiz alla fine.", "Una delle domande di grammatica più cercate. Un video lungo e chiaro viene trovato per anni."],
      ] },
      { name: "Spagna", items: [
        ["sf", "«Estoy constipado»", "Di’ al farmacista che sei constipado ed esci con una medicina per il raffreddore: in spagnolo vuol dire raffreddato.", "Un falso amico con il lieto fine, e tutti sono stati in una farmacia all’estero."],
        ["st", "Aburrido con ser o estar", "Estoy aburrido = mi annoio. Soy aburrido = sono noioso. Una parola, due verbi, due significati.", "Ser ed estar confondono chiunque impari. Questa coppia fissa la regola."],
        ["lf", "Cena alle sette? Il ristorante è vuoto", "La giornata di un turista a Madrid: pranzo alle due, cena dopo le nove, e cosa dire quando hai fame alle sei.", "Orari e parole dei pasti in una storia che gli spagnoli amano correggere."],
        ["lt", "Fui o iba: i due passati", "Racconta una breve storia due volte: una come elenco di fatti, una come sfondo. Poi mescolale.", "Una storia mostra la differenza meglio di una tabella, e la si cerca tutto l’anno."],
      ] },
      { name: "Francia", items: [
        ["sf", "«Sans préservatifs»", "Chiedi marmellata sans préservatifs. In francese vuol dire senza preservativi; i conservanti sono conservateurs.", "Imbarazzante, innocuo e vero: i commenti si riempiono di storie personali."],
        ["st", "Le lettere che il francese non pronuncia", "Ils parlent: la -ent finale è muta. Mostra la parola, cancella le lettere mute e dilla.", "Chi impara legge ogni lettera. Una volta visto, lo sente ovunque."],
        ["lf", "La bise: uno, due, tre o quattro?", "Viaggia per la Francia e conta i baci sulla guancia. Cambia da regione a regione.", "Ognuno ha un’opinione sulla sua regione, così i commenti scrivono il seguito."],
        ["lt", "Tu o vous?", "A chi si dice tu, a chi spetta il vous e come chiedere «on peut se tutoyer ?»", "Una domanda che ha chiunque impari, con situazioni che vivrà davvero."],
      ] },
      { name: "Italia", items: [
        ["sf", "«Sono caldo»", "Uno straniero arriva in spiaggia e dice sono caldo. Suona come se fosse caldo nell’altro senso; si dice ho caldo.", "Un cambio minimo con un grande effetto, facile da recitare in una scena."],
        ["st", "Doppie: sete o sette?", "Sete e sette, pala e palla, caro e carro: tieni il suono doppio un po’ più a lungo.", "Breve, facile da sentire e con una pausa in cui la gente prova da sola."],
        ["lf", "Le regole del caffè in Italia", "Un cappuccino dopo pranzo, un latte che si rivela solo latte, e cosa vuol dire davvero un caffè.", "Cibo e abitudini viaggiano bene: lo condividono italiani e turisti."],
        ["lt", "Essere o avere al passato", "Sono andato ma ho mangiato: quali verbi vogliono essere, con un’immagine semplice di movimento e cambiamento.", "Una regola che si cerca di continuo. Una spiegazione lunga e calma continua a funzionare."],
      ] },
      { name: "Portogallo", items: [
        ["sf", "«Rapariga» a Lisbona e a Rio", "In Portogallo rapariga vuol dire semplicemente ragazza. In Brasile è un insulto. Interpreta un turista portoghese in Brasile.", "Due paesi, una parola: commentano entrambe le parti, e questo mostra il video a persone nuove."],
        ["st", "Pão, mão, não: il suono nasale", "Di’ pa, poi lascia uscire l’aria dal naso: pão. Mostralo con una mano sotto il naso.", "Il suono che spaventa di più, risolto in quindici secondi."],
        ["lf", "Ordinare un caffè a Lisbona", "Bica, galão, meia de leite: cosa chiedi e cosa ricevi, in una piccola scena al bancone.", "Vita quotidiana con una lista di parole nascosta dentro."],
        ["lt", "Perché il portoghese del Portogallo sembra così veloce", "Le vocali non accentate quasi spariscono: telefone, desculpe. Rallenta, poi accelera di nuovo.", "Risponde a una domanda di molti, anche di chi ha imparato il portoghese del Brasile."],
      ] },
      { name: "Brasile", items: [
        ["sf", "Puxe vuol dire tirare", "Spingi davanti a tutti la porta con scritto PUXE. Puxe = tira, empurre = spingi.", "Tutti hanno sbattuto contro quella porta, e la scena dura dieci secondi."],
        ["st", "Tia, dia, noite: t e d prima di i", "In gran parte del Brasile ti suona come ci e di come gi. Mostralo con tia, dia, noite.", "Chi impara lo sente ogni giorno e nessuno glielo spiega."],
        ["lf", "«Passa lá em casa!»", "Un brasiliano dice «passa a trovarmi un giorno». Lo straniero si presenta il giorno dopo con una torta.", "Cultura che non si trova nei libri, raccontata con affetto, senza prendere in giro."],
        ["lt", "Nós o a gente, tu o você?", "Come dicono davvero «noi» e «tu» i brasiliani, con brevi spezzoni di conversazioni vere che filmi tu.", "Il libro e la strada non coincidono, ed è proprio questo che la gente cerca."],
      ] },
    ],
  },
};

export const MORE = { en, es, fr, pt, it };
