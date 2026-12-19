// The business units (src/data/business-portuguese/<id>.json) as the Brazilian site shows them.
// Their models, notes and tips describe office life in Portugal, so whole fields are replaced here
// instead of single words. Used by brazil-variety.mjs (pt-BR build only).
//
//   phrases             keyed by the phrase as the ptBR notes leave it: the new { pt, en? }
//   models, exercises   by position, merged over the original item (ids and other fields stay)
//   everything else     replaces the field
//
// scripts/check-brazil-texts.mjs checks the keys, the counts and that every answer is an option.

export const BUSINESS = {
  calls: {
    intro: "On the phone you can't point, smile or read lips, so a few fixed phrases do most of the work: saying who you are, asking for someone, leaving a message, asking people to repeat or spell, and ending the call. This unit gives you those phrases as they are used in Brazil, two model calls and practice. A company answers with its name and the speaker's name; you answer with who you are, where you are calling from and why.",
    phrases: {
      "Romeiro & Filhos, bom dia. Fala a Inês. Em que posso ajudar?": { pt: "Romeiro & Filhos, bom dia. Aqui é a Inês. Em que posso ajudar?" },
      "Ligava por causa da fatura que recebemos ontem.": { pt: "Estou ligando sobre a fatura que recebemos ontem.", en: "I'm calling about the invoice we received yesterday." },
      "Queria falar com o Sr. Eng. Romeiro, por favor.": { pt: "Eu gostaria de falar com o senhor Romeiro, por favor.", en: "I'd like to speak to Mr Romeiro, please." },
      "A Marta está? É da parte do Nuno.": { pt: "A Marta está? Aqui é o Nuno." },
      "Da parte de quem?": { pt: "Quem gostaria de falar?" },
      "Neste momento está em reunião. Quer deixar recado?": { pt: "No momento ele está em reunião. Quer deixar recado?" },
      "Acho que se enganou no número.": { pt: "Acho que você ligou para o número errado." },
      "Então lhe envio o orçamento ainda hoje.": { pt: "Então eu envio o orçamento ainda hoje." },
      "Muito obrigado pela ligação. Bom dia.": { pt: "Muito obrigado pela ligação. Tenha um bom dia." },
    },
    models: [
      {
        text: "— Romeiro & Filhos, bom dia. Aqui é a Inês. Em que posso ajudar?\n— Bom dia. Aqui é o Adil Benali, da Transportes do Sul. Eu gostaria de falar com o senhor Romeiro, por favor.\n— Um momento, por favor. Não desligue.\n— Obrigado.\n— Senhor Benali? Desculpe, mas o senhor Romeiro está em reunião. Quer deixar recado?\n— Sim, por favor. Estou ligando por causa da entrega de quinta-feira. Temos que passar para sexta de manhã.\n— Certo. Desculpe, pode soletrar o sobrenome?\n— Claro. B de bola, E, N de navio, A, L de lua, I.\n— Obrigada. E um telefone para contato?\n— Sim, é onze, nove, um, dois, três, quatro, cinco, meia, sete, oito.\n— Perfeito. Eu dou o recado assim que ele sair da reunião.\n— Muito obrigado. Bom dia.\n— Bom dia, obrigada.",
        notes: [
          "Portuguese marks each new speaker with a dash (—), not quotation marks.",
          "Aqui é o Adil (this is Adil) is how people give their name on the phone in Brazil. Eu gostaria de falar com… or Eu queria falar com… makes the request polite.",
          "Assim que (as soon as) takes the future subjunctive when the action is still to come: assim que ele sair.",
          "Estou ligando (I'm calling): Brazil uses estar + gerund for what is happening now.",
          "Spelling aloud: people name a word or a name for the letters that sound alike, as in B de bola. Mobile numbers have a two-digit area code (o DDD) and nine digits starting with 9. On the phone, 6 is usually said meia, short for meia dúzia (half a dozen), because seis and três sound alike.",
        ],
      },
      {
        text: "— Alô?\n— Oi, Marta, é o Nuno. Você está ocupada?\n— Não, pode falar.\n— Olha, você tem o contato do fornecedor de Curitiba?\n— Desculpa, a ligação está falhando. Estou no metrô. O que você disse?\n— Se você tem o contato do fornecedor de Curitiba.\n— Ah, tenho. Te mando por WhatsApp, pode ser?\n— Pode. Beleza, obrigado. Até mais.\n— Até mais, tchau.",
        notes: [
          "Pode falar (go ahead, literally: you can speak) is how you invite someone to talk, colleague or client.",
          "Se você tem…? is how you repeat a question the other person didn't hear: Se você tem o contato… A statement repeats with que: Que amanhã eu não venho.",
          "Beleza (literally: beauty) means OK, great, between people who know each other. With a client, say certo or combinado.",
          "Te mando (I'll send you): in spoken Brazilian Portuguese the pronoun goes before the verb, even at the start of a sentence. In formal writing: Envio para você.",
        ],
      },
    ],
    tips: [
      "Prepare your first sentence before you dial: who you are, where you are from and why you are calling. Aqui é o/a…, da… Estou ligando por causa de… Everything after that is easier.",
      "Tell people early that Portuguese isn't your first language: Desculpe, ainda estou aprendendo português, pode falar um pouco mais devagar? Most people then slow down.",
      "Have a pen ready. Numbers, names and dates are what you most need to get right, so read them back: É 91234-5678, certo?",
      "Many companies in Brazil answer with a recorded menu: digite 1, digite 2 (press 1, press 2). A tecla (the key) and o ramal (the extension) are the words to listen for. A lot of business also runs on WhatsApp, so a company may ask you to write instead.",
    ],
    exercises: [
      { prompt: "Romeiro & Filhos, bom dia. ___ é a Inês.", options: ["Aqui", "Ali", "Lá"], answer: "Aqui", explain: "Aqui é a Inês (this is Inês) is how people in Brazil give their name on the phone." },
      { prompt: "Estou ligando por ___ da entrega de quinta-feira." },
      { prompt: "___ de falar com o senhor Romeiro, por favor.", options: ["Gostaria", "Gosto", "Gostei"], answer: "Gostaria", explain: "Gostaria de (I would like to) makes a request polite. Quero falar com… sounds demanding on the phone." },
      { explain: "A formal command uses the subjunctive form: não desligue. It is also the form Brazilians use with você." },
      {},
      { prompt: "Eu ligo de novo mais ___.", explain: "Mais tarde is later today." },
      { prompt: "Pode ___ o sobrenome, por favor?", explain: "Soletrar is to spell aloud. O sobrenome is the surname in Brazil; o apelido is a nickname." },
      { prompt: "Eu dou o recado assim que ele ___ da reunião." },
      { context: "Ending a quick call with a colleague.", prompt: "___, obrigado. Até mais.", options: ["Tá bom", "Atenciosamente", "Prezado"], answer: "Tá bom", explain: "Tá bom (OK, short for está bom) is the everyday way to agree. Atenciosamente and Prezado belong in letters and emails." },
      { prompt: "Acho que você ligou para o número ___.", options: ["errado", "mau", "falso"], answer: "errado", explain: "O número errado is the wrong number. Falso is false or fake." },
    ],
  },

  cv: {
    intro: "Applying for a job in Brazil usually means a CV (o currículo) and a short email or cover letter (a carta de apresentação). One or two clear pages are enough, and many vacancies are handled through LinkedIn or the company's own site. This unit gives you the headings a Brazilian CV uses, the phrases for a cover letter, a model letter and a model CV section, and practice. Conventions vary by sector and employer, so treat the tips as orientation, not rules.",
    introEasy: "Are you looking for a job in Brazil? Learn how to write your CV and a short letter.",
    phrases: {
      "Competências linguísticas": { pt: "Idiomas" },
      "Foi com grande interesse que li o vosso anúncio.": { pt: "Li com grande interesse o anúncio da vaga." },
      "Gostaria de apresentar a minha candidatura espontânea.": { pt: "Gostaria de enviar o meu currículo para futuras oportunidades.", en: "I would like to send you my CV for future openings." },
      "Considero que o meu perfil se adequa às funções descritas.": { pt: "Acredito que o meu perfil se encaixa na vaga.", en: "I believe my profile suits the position." },
      "Junto envio o meu currículo.": { pt: "Segue em anexo o meu currículo.", en: "Please find my CV attached." },
      "Agradeço desde já a atenção dispensada.": { pt: "Agradeço desde já a atenção." },
    },
    models: [
      {
        text: "Assunto: Candidatura à vaga de recepcionista (ref. HL-24)\n\nPrezados Senhores,\n\nVenho me candidatar à vaga de recepcionista anunciada no site da empresa, com a referência HL-24.\n\nSou formada em Turismo e tenho três anos de experiência como recepcionista em um hotel em Casablanca, onde era responsável pelo check-in, pelas reservas e pelo atendimento a clientes em francês, inglês e árabe. Moro em São Paulo desde o ano passado, tenho autorização de residência válida e estou fazendo um curso de português (nível B1).\n\nAcredito que o meu perfil se encaixa na vaga, principalmente pela experiência com clientes internacionais.\n\nSegue em anexo o meu currículo. Fico à disposição para uma entrevista, presencial ou por videochamada.\n\nAgradeço desde já a atenção.\n\nAtenciosamente,\n\nSalma Idrissi\nTel.: (11) 91234-5678",
        notes: [
          "Put the job title and any reference number in the subject line: recruiters often handle several openings at once.",
          "Candidatar-se a uma vaga: the verb is reflexive and takes a, so me candidatar à vaga (a + a = à). Brazil puts the pronoun before the infinitive.",
          "Era responsável pelo… uses the imperfect for what you used to do in a job; a single event would be in the pretérito perfeito: Em 2023, fui promovida.",
          "Keep it short: four short paragraphs is plenty. Say why you, why this job, and that you are available.",
        ],
      },
      {
        text: "EXPERIÊNCIA PROFISSIONAL\n\n2021–2024  Recepcionista, Hotel Atlas, Casablanca (Marrocos)\n• Check-in e check-out de cerca de 80 hóspedes por dia\n• Gestão de reservas e de reclamações\n• Atendimento em francês, inglês e árabe\n\nFORMAÇÃO ACADÊMICA\n\n2017–2020  Graduação em Turismo, Universidade Hassan II, Casablanca\n\nIDIOMAS\n\nÁrabe: língua materna · Francês: C1 · Inglês: B2 · Português: B1 (em andamento, A2 concluído)",
        notes: [
          "Start with the most recent job and work backwards. Under each job, list tasks with nouns (gestão de reservas, atendimento) rather than full sentences.",
          "A graduação is a first university degree in Brazil: um bacharelado, uma licenciatura (the degree for teachers) or um curso de tecnólogo. A pós-graduação comes after it. Write the foreign degree in your own words; you don't need to claim a Brazilian equivalent.",
          "Give your Portuguese level honestly. Many Brazilian CVs say básico, intermediário, avançado or fluente; the CEFR levels are understood too. The official exam of Brazil is Celpe-Bras, worth naming if you have it.",
          "Brazil also writes check-in and check-out as English loanwords. Hóspedes are hotel guests; convidados are guests at a party.",
        ],
      },
    ],
    tips: [
      "A photo is not required on a Brazilian CV, and many recruiters prefer none. Add one only if the vacancy asks for it, and then a plain, professional photo.",
      "Leave out your CPF, RG or CRNM and passport number: they belong in the contract, not the CV. A phone number with the area code (DDD), an email address and your city are enough.",
      "If your degree is from outside Brazil, you can apply with it as it is. Some regulated professions (health, law, engineering) need a Brazilian public university to recognise it first (a revalidação do diploma): ask the professional council for your job.",
      "Send the CV as a PDF and give the file your name: CV_Salma_Idrissi.pdf. A file called curriculo_final2.docx says little about you.",
    ],
    exercises: [
      { prompt: "Venho ___ candidatar à vaga de recepcionista.", explain: "Candidatar-se is reflexive: eu me candidato, so after venho the form is me candidatar." },
      { prompt: "Eu me candidatei ___ vaga anunciada no site." },
      {},
      { context: "Your first university degree.", prompt: "Sou formado em Administração. Tenho ___ completa.", options: ["graduação", "licença", "carteira"], answer: "graduação", explain: "A graduação is a first university degree. A licença is a permit or a leave (licença-maternidade)." },
      { prompt: "No meu último emprego, eu ___ responsável pelas reservas." },
      { prompt: "___ em anexo o meu currículo.", options: ["Segue", "Sigo", "Seguido"], answer: "Segue", explain: "Segue em anexo… (attached follows) is the fixed line for an attachment: o currículo segue em anexo." },
      { context: "Brazilian spelling.", explain: "Brazil writes and says the p: recepcionista, recepção. Portugal writes rececionista." },
      { prompt: "Acredito que o meu perfil se ___ na vaga.", options: ["encaixa", "encaixa-se", "encaixar"], answer: "encaixa", explain: "Encaixar-se em is to fit. After que, the pronoun goes before the verb: que o meu perfil se encaixa." },
      { prompt: "Li com grande ___ o anúncio da vaga.", explain: "Com grande interesse (with great interest) is a classic opening for a letter. Interessante is interesting, interessado is interested." },
    ],
  },

  emails: {
    intro: "A work email in Brazil follows a clear frame: a greeting with a comma, the reason you are writing, what you need, a closing line, a sign-off and your name. The tone is usually friendlier and shorter than in Portugal: Prezado and Atenciosamente are the formal choice, and Olá with the first name is common even with clients. Você is the normal form of address; o senhor and a senhora show extra respect, for example to public offices or older people.",
    phrases: {
      "Prezada Sra. Teresa Matos,": { pt: "Prezada Sra. Teresa Matos,", en: "Dear Ms Teresa Matos," },
      "Venho por este meio informar que a entrega foi adiada.": { pt: "Informo que a entrega foi adiada." },
      "Venho por este meio solicitar uma cópia do contrato.": { pt: "Gostaria de solicitar uma cópia do contrato." },
      "Na sequência do seu email de ontem, confirmo a reunião de quinta-feira.": { pt: "Em resposta ao seu e-mail de ontem, confirmo a reunião de quinta-feira.", en: "In reply to your email of yesterday, I can confirm Thursday's meeting." },
      "Conforme combinado por telefone, te envio os horários da próxima semana.": { pt: "Conforme combinado por telefone, envio os horários da próxima semana." },
      "Envio em anexo o orçamento pedido.": { pt: "Envio em anexo o orçamento solicitado." },
      "Mando o documento em PDF para vocês.": { pt: "Estou mandando o documento em PDF para vocês." },
      "Agradeceria se me confirmasse a data.": { pt: "Agradeceria se você pudesse confirmar a data." },
      "Solicito que me seja enviada a declaração.": { pt: "Solicito o envio da declaração." },
      "Peço desculpa pela demora na resposta.": { pt: "Desculpe a demora na resposta." },
      "Lamentamos o incômodo causado.": { pt: "Pedimos desculpas pelo transtorno." },
      "Desculpa, não tinha visto o seu email.": { pt: "Desculpa, eu não tinha visto o seu e-mail." },
    },
    models: [
      {
        text: "Assunto: Orçamento para a reforma do escritório\n\nPrezada Sra. Teresa Matos,\n\nEm resposta ao seu pedido de 12 de maio, envio em anexo o orçamento para a reforma do escritório, com os valores detalhados por item.\n\nO preço inclui os materiais, a mão de obra e os impostos. Podemos começar a obra no dia 3 de junho, desde que a senhora confirme a aprovação até 20 de maio.\n\nFico à disposição para qualquer esclarecimento e no aguardo da sua resposta.\n\nAtenciosamente,\n\nLuís Romeiro\nRomeiro & Filhos Ltda.\nTel.: (11) 91234-5678",
        notes: [
          "Portuguese puts a comma after the greeting, as English does, and the next line starts with a capital letter.",
          "Prezada Sra. Teresa Matos is the safe formal greeting in Brazil. Doutor and doutora are mostly used for doctors and lawyers, not for every graduate as in Portugal.",
          "The email stays with a senhora all the way through: o seu pedido, desde que a senhora confirme. To a client you know well, você does the same job.",
          "Desde que (as long as) takes the subjunctive: desde que a senhora confirme.",
          "A reforma is the renovation of a building; in Portugal it means retirement, and the renovation is a remodelação. Months take a small letter: 12 de maio. Ltda. is a limited company.",
        ],
      },
      {
        text: "Assunto: Reunião de quinta passa para as 12h\n\nOi, Marta,\n\nA reunião de quinta-feira vai passar das 10h para as 12h, porque o cliente não consegue vir mais cedo. Tudo bem para você?\n\nEstou encaminhando o e-mail dele e mandando a pauta em anexo. Se faltar alguma coisa, me avisa que eu acrescento.\n\nObrigado e um abraço,\n\nAdil",
        notes: [
          "Same frame, lighter tone: Oi and me avisa instead of Prezada and me avise, but still a subject line, a greeting and a sign-off.",
          "Tudo bem para você? or Pode ser? is the everyday way to check a time in Brazil.",
          "Estou encaminhando, (estou) mandando: estar + gerund is typical for what you are doing with this email.",
          "Me avisa (let me know): in an informal message the pronoun goes before the verb, even at the start. In a formal email: Por favor, avise-me or Por favor, me avise.",
        ],
      },
    ],
    tips: [
      "Don't translate «Dear» as «Querido» with a client: querido is for family and friends. «Prezado/Prezada» is the safe formal choice, and «Caro/Cara» is polite and a little warmer.",
      "Titles matter less in writing than in Portugal. Use Dr. or Dra. for doctors and lawyers, and Sr. or Sra. with the name for everyone else. First names come quickly, also in business.",
      "«Você» is normal and polite in a Brazilian work email. Use «o senhor» or «a senhora» for extra respect, for example to a public office, a judge or a much older client, and don't mix the two in one email.",
      "Public offices expect the most formal frame: Prezados Senhores, Venho por meio deste solicitar…, Atenciosamente, and your full name and CPF under the signature when the request is about you.",
    ],
    exercises: [
      { prompt: "___ Sra. Teresa Vidal,", explain: "Prezada is the formal greeting to a woman you don't know. Querida is for family and friends." },
      { prompt: "Prezado Senhor___" },
      { prompt: "Em ___ ao seu e-mail de ontem, confirmo a reunião.", options: ["resposta", "retorno de", "respeito"], answer: "resposta", explain: "Em resposta a… (in reply to…) is the standard way to refer to someone's email." },
      {},
      { prompt: "Agradeceria se você ___ confirmar a data.", options: ["pudesse", "pode", "poder"], answer: "pudesse", explain: "Agradeceria se… (I would be grateful if…) takes the imperfect subjunctive: se você pudesse." },
      { prompt: "Peço desculpas ___ demora na resposta.", explain: "Pedir desculpas por alguma coisa: por + a = pela." },
      { context: "A polite request to a client.", options: ["me enviar", "enviar-mo", "enviar-me-ei"], answer: "me enviar", explain: "Poderia me enviar…? is the normal Brazilian order: the pronoun goes before the infinitive." },
      { context: "The end of a formal letter.", prompt: "___,", options: ["Atenciosamente", "Um beijo", "Falou"], answer: "Atenciosamente", explain: "Atenciosamente is the standard formal sign-off in Brazil. Um beijo is for friends and family, and falou is slang for bye or OK." },
      { prompt: "Qual é o ___ do e-mail?" },
      { prompt: "Pedimos desculpas pelo ___.", options: ["transtorno", "perdão", "queixa"], answer: "transtorno", explain: "O transtorno is the inconvenience. O perdão is forgiveness, a queixa is a complaint." },
    ],
  },

  interviews: {
    title: "Job interviews in Brazil",
    intro: "A job interview in Brazil usually starts with friendly small talk, then moves to your experience, your reasons for applying and, near the end, practical points: the type of contract, the hours, when you can start and the pay. Interviewers normally say você, and you can say você too, or o senhor and a senhora to someone much older or in a very formal company. This unit gives you the questions you are likely to hear, phrases to answer them, a model interview and practice.",
    phrases: {
      "Onde se vê daqui a cinco anos?": { pt: "Onde você se vê daqui a cinco anos?" },
      "Quais são as suas expectativas salariais?": { pt: "Qual é a sua pretensão salarial?" },
      "Tem alguma pergunta para nós?": { pt: "Você tem alguma pergunta para nós?" },
      "Trabalhei quatro anos como cozinheiro num restaurante em Goa.": { pt: "Trabalhei quatro anos como cozinheiro em um restaurante em Goa." },
      "Um exemplo concreto: consegui reduzir os atrasos nas entregas para metade.": { pt: "Um exemplo concreto: consegui reduzir os atrasos nas entregas pela metade." },
      "Que tipo de contrato está previsto?": { pt: "Qual é o tipo de contrato: CLT ou PJ?", en: "What type of contract is it: employee (CLT) or contractor (PJ)?" },
      "Há possibilidade de home office alguns dias por semana?": { pt: "Tem possibilidade de home office alguns dias por semana?" },
      "Procuro um salário à volta de 1600 euros brutos por mês.": { pt: "Minha pretensão é de cerca de quatro mil reais brutos por mês.", en: "I'm looking for around 4,000 reais gross a month." },
      "Estou aberto a negociar, conforme as condições.": { pt: "Estou aberto a negociar, dependendo dos benefícios.", en: "I'm open to negotiating, depending on the benefits." },
    },
    models: [
      {
        text: "— Bom dia, Kumar. Pode sentar, por favor. Foi fácil chegar aqui?\n— Bom dia. Foi, sim, vim de metrô.\n— Ótimo. Então, me fale um pouco sobre você.\n— Sou indiano e moro em São Paulo há dois anos. Trabalhei cinco anos em um armazém em Bangalore, os últimos dois como líder de equipe. Aqui no Brasil tenho trabalhado como auxiliar de logística, por uma empresa de trabalho temporário.\n— E por que você se candidatou a esta vaga?\n— Porque gostaria de voltar a liderar uma equipe e porque a empresa trabalha com exportação, que é a área que mais me interessa.\n— Muito bem. E como você se sente trabalhando em português?\n— O meu português ainda não é perfeito, mas no dia a dia eu resolvo tudo. Estou fazendo um curso de nível B2 à noite.\n— Você tem alguma pergunta para nós?\n— Tenho: a vaga é CLT? E qual seria o horário?\n— É CLT, sim, com um contrato de experiência de até noventa dias no começo. O horário é por turnos, das 7h às 15h ou das 15h às 23h.\n— Entendi. Obrigado pela explicação.",
        notes: [
          "The interviewer says você and uses the first name. That is normal in Brazil and not disrespectful.",
          "Moro em São Paulo há dois anos: há + time with the present tense for something that is still true. In speech you also hear faz dois anos que moro aqui. Trabalhei cinco anos: a finished period takes the pretérito perfeito.",
          "Tenho trabalhado (perfeito composto) means I have been working, repeatedly or until now. It is not the same as the English present perfect: I have worked once is trabalhei.",
          "CLT is the labour law: uma vaga CLT is a job as an employee, with a signed carteira de trabalho, paid holidays and a 13th salary. PJ (pessoa jurídica) means you invoice as a company.",
          "O contrato de experiência is the trial contract, at most 90 days. After that the contract normally becomes permanent (por prazo indeterminado).",
        ],
      },
    ],
    tips: [
      "Prepare three short stories from your work: a problem you solved, something you improved, and a time you worked with a difficult person. Tell each in under a minute: situation, what you did, result.",
      "In Brazil salaries are usually talked about as a gross monthly amount (bruto). Employees also get a 13th salary and holiday pay with one third extra, and many companies add vale-refeição, vale-transporte and a health plan. Ask what the offer includes. (General orientation, not legal advice.)",
      "Don't apologise for your Portuguese at every answer. Say once that you are still learning, then show what you can do. An honest level with a plan to improve impresses more than perfect grammar.",
      "Dress a little more formally than the job itself. Arrive five to ten minutes early, greet with a handshake and a smile, and expect a few minutes of small talk: it is part of the interview.",
    ],
    exercises: [
      { context: "The interviewer opens the conversation.", prompt: "Me ___ um pouco sobre você.", options: ["fale", "falo", "falar"], answer: "fale", explain: "Me fale (tell me) is the command with você. In everyday speech you also hear me fala." },
      { prompt: "Moro em São Paulo ___ dois anos.", explain: "Há + a length of time with the present: moro aqui há dois anos. Desde needs a starting point: desde 2023." },
      { prompt: "___ cinco anos em um armazém em Bangalore." },
      { prompt: "Aqui no Brasil tenho ___ como auxiliar de logística." },
      { options: ["equipe", "grupos de", "equipagem"], answer: "equipe", explain: "Trabalhar em equipe is to work in a team. Portugal writes equipa." },
      { prompt: "Qual é a sua ___ salarial?", options: ["pretensão", "esperança", "intenção"], answer: "pretensão", explain: "A pretensão salarial is the fixed phrase for the salary you are asking for." },
      { prompt: "Minha pretensão é de quatro mil reais ___ por mês.", explain: "Bruto is gross, before deductions; líquido is net, what reaches your account." },
      { prompt: "___ de voltar a liderar uma equipe.", options: ["Gostaria", "Gosto", "Gostei"], answer: "Gostaria", explain: "The conditional gostaria is the polite form for a wish in Brazil." },
      { context: "The first weeks in a new job.", prompt: "No começo, o contrato é de ___, até noventa dias.", options: ["experiência", "tentativa", "prova"], answer: "experiência", explain: "O contrato de experiência is the trial contract. Uma prova is a test or an exam." },
      { prompt: "Você tem alguma pergunta ___ nós?" },
    ],
  },

  meetings: {
    intro: "Meetings in Brazil often start a few minutes late and with some small talk, then go through a pauta (the agenda). Open disagreement is softened: people say Entendo, mas… or Não sei se concordo totalmente rather than a plain no. This unit gives you the phrases to open a meeting, give your opinion, agree and disagree politely, interrupt, sum up and agree on next steps, with a model meeting and practice.",
    phrases: {
      "Bom dia a todos. Vamos começar? Já estamos todos.": { pt: "Bom dia, pessoal. Vamos começar? Já está todo mundo aqui." },
      "Quem fica com a ata?": { pt: "Quem vai fazer a ata?" },
      "Na minha opinião, devíamos adiar o lançamento.": { pt: "Na minha opinião, deveríamos adiar o lançamento." },
      "Tem toda a razão.": { pt: "Você tem toda a razão." },
      "Não será arriscado mudar de fornecedor agora?": { pt: "Não seria arriscado mudar de fornecedor agora?" },
      "Então, ficamos assim: a Rita trata do orçamento e o Tiago fala com o cliente.": { pt: "Então, ficamos assim: a Rita cuida do orçamento e o Tiago fala com o cliente." },
      "Podemos marcar outra reunião para a semana?": { pt: "Podemos marcar outra reunião para a semana que vem?" },
    },
    models: [
      {
        text: "Rita: Bom dia, pessoal. Já está todo mundo aqui, vamos começar? O objetivo é fazer uma atualização do novo site. Temos três pontos na pauta. Tiago, você faz a ata?\nTiago: Faço, sim.\nRita: Ótimo. Primeiro ponto: o prazo. O cliente quer o site pronto no dia 15 de fevereiro.\nPriya: Eu acho que o prazo está muito curto. Ainda não temos os textos do cliente.\nTiago: Concordo. Na minha opinião, deveríamos pedir mais duas semanas.\nRita: Entendo, mas não sei se o cliente aceita. Não seria melhor lançar uma primeira versão no dia 15 e o resto em março?\nPriya: Desculpa interromper, Rita: uma primeira versão sem textos não faz sentido.\nRita: Você tem razão. Então proponho o seguinte: eu falo hoje com o cliente e peço os textos até sexta-feira. Se não chegarem, pedimos mais tempo.\nTiago: Por mim, tudo bem.\nRita: Então ficamos assim. Os outros dois pontos ficam para quinta. Obrigada, pessoal.",
        notes: [
          "Colleagues use você (você faz, você tem razão), and so do most people with a director. Pessoal (everyone, folks) is a friendly way to address the group.",
          "Disagreement is softened: Entendo, mas… / Não sei se… / Não seria melhor…? The question form makes a proposal sound open.",
          "Deveríamos (we should) is the conditional of dever. In speech many people say a gente devia.",
          "Se não chegarem: a condition about the future takes the future subjunctive (chegarem), not the present.",
          "Ficamos assim (so that's agreed) closes a discussion. People often add a name and a task: a Rita cuida de…",
        ],
      },
    ],
    tips: [
      "Prepare one sentence for each point on the pauta before the meeting. It is much easier to speak when you already have your first words.",
      "To get the floor without being rude, start with Se me permitem… or Só uma coisa… and keep your point short.",
      "A plain «Não» in a meeting can sound harsh in Brazil. Soften it: Não sei se…, Talvez fosse melhor…, Será que…?",
      "After the meeting, send a short email: Conforme a reunião de hoje, seguem os pontos combinados… It shows you understood, and it fixes who does what.",
    ],
    exercises: [
      {},
      { prompt: "Você tem toda a ___.", context: "You agree with a colleague." },
      { explain: "Entender is to understand: Entendo o seu ponto de vista (I see your point). Realizar means to carry out, not to realise." },
      { prompt: "Eu acho que o prazo está ___ curto.", options: ["muito", "muitos", "tanto"], answer: "muito", explain: "Muito before an adjective means very or too and doesn't change: muito curto, muito curta. Curto demais also says too short." },
      {},
      { explain: "The conditional deveríamos (we should) makes the suggestion polite." },
      {},
      { explain: "Ficamos assim (so that's settled) closes a discussion." },
      { prompt: "Podemos marcar outra reunião para a semana que ___?", options: ["vem", "vai", "vier"], answer: "vem", explain: "A semana que vem (the week that comes) is next week. A próxima semana also works." },
      { prompt: "Concordo ___, mas temos que ver os custos.", options: ["com você", "com si", "de você"], answer: "com você", explain: "Concordar com alguém: com você. Portugal also says consigo here." },
    ],
  },

  negotiation: {
    intro: "At C1 you present results, defend a price and reach an agreement in Portuguese. This unit covers how figures are written and said in Brazil (decimal comma, R$ before the number), the vocabulary of results (faturamento, margem bruta, em relação ao mesmo período do ano anterior), and the conditional structures negotiation lives on: caso + subjunctive, desde que, se + future subjunctive.",
    phrases: {
      "Como podem ver no gráfico, as vendas subiram 12,5 %.": { pt: "Como vocês podem ver no gráfico, as vendas subiram 12,5%." },
      "O faturamento cresceu 8 % em relação ao mesmo período do ano anterior.": { pt: "O faturamento cresceu 8% em relação ao mesmo período do ano anterior." },
      "Ficamos aquém da meta em cerca de 40 mil euros.": { pt: "Ficamos cerca de 40 mil reais abaixo da meta.", en: "We fell short of the target by around 40,000 reais." },
      "Estaríamos dispostos a baixar o preço em 5 %, desde que o pedido seja anual.": { pt: "Estaríamos dispostos a baixar o preço em 5%, desde que o pedido seja anual." },
      "Se pedirem mais de 500 unidades, damos um desconto de 7 % para vocês.": { pt: "Se vocês pedirem mais de 500 unidades, damos um desconto de 7%." },
      "Caso aceitem estas condições, vamos enviar o contrato amanhã.": { pt: "Caso vocês aceitem estas condições, enviaremos o contrato amanhã." },
      "Que margem de manobra têm no preço?": { pt: "Qual é a margem de negociação no preço?" },
      "O que é que seria preciso para fecharmos hoje?": { pt: "O que seria preciso para a gente fechar hoje?" },
      "Esse valor já inclui IVA e transporte?": { pt: "Esse valor já inclui impostos e frete?", en: "Does that figure already include taxes and freight?" },
      "Lamento, mas nessas condições não nos é possível avançar.": { pt: "Infelizmente, nessas condições não conseguimos avançar." },
      "Compreendo a sua posição, mas o preço já está muito ajustado.": { pt: "Entendo a sua posição, mas o preço já está no limite." },
      "Teríamos de rever o prazo de entrega.": { pt: "Teríamos que rever o prazo de entrega." },
      "Podemos aceitar, contanto que o pagamento seja feito a 30 dias.": { pt: "Podemos aceitar, contanto que o pagamento seja feito em 30 dias." },
      "Vamos pensar e lhe damos uma resposta até sexta-feira.": { pt: "Vamos pensar e damos uma resposta até sexta-feira." },
    },
    models: [
      {
        text: "Bom dia a todos. Gostaria de apresentar os resultados do terceiro trimestre.\n\nComo vocês podem ver no primeiro gráfico, o faturamento atingiu R$ 2,4 milhões, o que representa um crescimento de 8% em relação ao mesmo período do ano anterior. O mercado argentino foi o que mais contribuiu: as vendas subiram 15%.\n\nNo entanto, a margem bruta caiu um pouco, de 34% para 31,5%, principalmente por causa do aumento do preço das matérias-primas. Por isso, ficamos cerca de 40 mil reais abaixo da meta.\n\nPara o último trimestre, propomos duas medidas: renegociar os contratos com os fornecedores e investir mais no mercado argentino. Se essas medidas derem certo, devemos fechar o ano acima da meta.\n\nFico à disposição para as perguntas de vocês.",
        notes: [
          "Brazil writes a decimal comma and no space before the per cent sign: 31,5%. Large numbers use a point between thousands (2.400.000), and R$ goes before the number: R$ 2,4 milhões.",
          "Read 31,5% as trinta e um vírgula cinco por cento, and R$ 2,4 milhões as dois vírgula quatro milhões de reais.",
          "Ficamos is both present (we stay) and past (we stayed) in Brazilian spelling. Portugal writes the past with an accent: ficámos.",
          "Em relação ao mesmo período do ano anterior (compared with the same period last year) is the standard phrase in Brazilian business news and reports.",
          "Se essas medidas derem certo: a condition about the future takes the future subjunctive. Dar certo is to work out.",
        ],
      },
      {
        text: "— Recebemos a proposta de vocês, mas o preço por unidade está acima do que a gente tinha previsto. Qual é a margem de negociação?\n— Entendo. O preço já está no limite, mas estaríamos dispostos a baixar 5%, desde que o pedido seja de pelo menos 2.000 unidades.\n— Duas mil é demais para nós neste momento. E se chegássemos a um meio-termo: 1.500 unidades, com um desconto de 4%?\n— Podemos aceitar, contanto que o pagamento seja feito em 30 dias.\n— Em 30 dias é complicado. Normalmente pagamos em 60.\n— Nesse caso, teríamos que manter o desconto em 3%.\n— Tudo bem. 1.500 unidades, 3% de desconto, pagamento em 45 dias?\n— Fechado. Envio a proposta revisada ainda hoje.",
        notes: [
          "Desde que, contanto que and caso all take the subjunctive: desde que o pedido seja, contanto que o pagamento seja feito, caso vocês aceitem.",
          "E se chegássemos…? (what if we…?) uses the imperfect subjunctive to make a soft proposal.",
          "A proposta de vocês: Brazil says de vocês for your (plural). Vossa proposta is the form in Portugal.",
          "A gente (we, literally: the people) is everyday Brazilian Portuguese, also at work, and takes the verb like ele: a gente tinha previsto. In writing, use nós.",
          "Pagamento em 30 dias means payment within 30 days of the invoice. Fechado! (it's a deal) is a short, friendly way to accept.",
        ],
      },
    ],
    tips: [
      "Say figures slowly and round them when you speak: cerca de 40 mil reais is easier to follow than 39.874 reais. Put the exact figures on the slide.",
      "Make every concession conditional: desde que…, contanto que…, caso… You give something only when you get something.",
      "Brazilian negotiations often take more than one meeting, and the personal contact counts. Vamos pensar e damos uma resposta is a normal answer, not a no.",
      "In legal or very formal texts you may see mesoclisis (enviar-lhe-emos, far-se-á). Nobody says it in Brazil, and most companies avoid it in writing, but you should recognise it.",
    ],
    exercises: [
      { context: "How Brazil writes twelve and a half per cent.", prompt: "As vendas subiram ___%.", explain: "Portuguese uses a decimal comma: 12,5%, read doze vírgula cinco por cento." },
      { prompt: "Estaríamos dispostos a baixar o preço, desde que o pedido ___ anual." },
      { prompt: "Caso vocês ___ estas condições, enviaremos o contrato amanhã.", explain: "Caso takes the present subjunctive: caso vocês aceitem. Se would take the future subjunctive: se vocês aceitarem." },
      { prompt: "Se vocês ___ mais de 500 unidades, damos um desconto.", options: ["pedirem", "peçam", "pedem"], answer: "pedirem", explain: "Se about a future possibility takes the future subjunctive: se vocês pedirem." },
      {},
      { prompt: "Qual é a margem de ___ no preço?", options: ["negociação", "negócio", "negociante"], answer: "negociação", explain: "A margem de negociação is the room for negotiation. O negócio is the deal or the business, o negociante the trader." },
      { prompt: "Os resultados ficaram ___ das expectativas.", options: ["abaixo", "baixo", "embaixo"], answer: "abaixo", explain: "Ficar abaixo de is to fall short of a figure or a target. Embaixo de is for place: embaixo da mesa. More formal: aquém das expectativas." },
      { prompt: "O preço já está no ___; não podemos baixar mais.", options: ["limite", "fim", "extremo de"], answer: "limite", explain: "O preço está no limite: it can't go any lower." },
      { context: "You agree to the terms.", prompt: "1.500 unidades, 3% de desconto? ___!", options: ["Fechado", "Fechando", "Fecha"], answer: "Fechado", explain: "Fechado! (literally: closed) means it's a deal." },
    ],
  },
};
