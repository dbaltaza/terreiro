// What the city says, in Portuguese: pieces of speech by intent, for lines.js to choose from.
// A core starts in lower case, because an opening may come before it, and ends its sentence, because a close may follow.
// {cansado|cansada} agrees with whoever speaks. {who} may be a man or a woman, so nothing near it agrees.
// {place} and {work} come with their article ("o cais", "a Baixa"), and nothing folds them: no "em {place}", no "de {place}".
const f = (tags, ...ts) => ts.map((t) => ({ t, ...tags }));
const blunt = { voice: "blunt" };
const devout = { voice: "devout" };
const talky = { voice: "talkative" };
const moan = { voice: "complaining" };
const low = { mood: "low" };
const high = { mood: "high" };
const OLD = { to: 1850 }; // the world of the first rebuilders and their children
const WITNESS = { to: 1815 }; // someone who saw it with their own eyes could still be walking about
const COUNT = { to: 1769 }; // made Marquis that year
const MARQUIS = { from: 1769, to: 1850 };
const LATE = { from: 1850, to: 1910 };
const MID = { from: 1910, to: 1960 };
const NOW = { from: 1960 };

const MORNING = [5, 12]; // hours, from and to
const DAYLIGHT = [6, 20];
const AWAKE = [6, 22];
const COLD = [10, 11, 0, 1, 2]; // months, 0 being January
const WARM = [5, 6, 7, 8];

const d = {};

d.greet = [
  ...f({}, "olha quem aparece!", "então, como vai isso?", "ainda por cá?", "há que tempos!", "como estão os teus?", "ora viva!", "até que enfim uma cara conhecida.", "olha, estava agora mesmo a pensar em ti.", "vai-se andando, ou quê?", "que bons ventos te trazem?", "então, que há de novo?", "e a família, está boa?", "quase não te conhecia.", "tu por aqui?", "dá cá um abraço."),
  ...f(OLD, "às ordens de vossemecê."),
  ...f(devout, "Deus te dê saúde.", "a paz do Senhor.", "louvado seja Nosso Senhor Jesus Cristo.", "Deus nos dê bons dias, a ti e aos teus.", "mais um dia que Deus nos dá."),
  ...f(talky, "és mesmo quem eu queria! Tens um minuto?", "espera, espera, tenho tanto para te contar.", "andei à tua procura pela Baixa toda.", "até que enfim, alguém com quem falar!", "nem imaginas quem acabei de ver."),
  ...f(moan, "cá estamos, os dois, ainda vivos.", "tens a cara tão cansada como eu.", "cá vamos andando, que remédio.", "nem me perguntes como estou.", "ah, és tu. Julguei que era o senhorio."),
  ...f(blunt, "ah. És tu.", "tudo bem?", "ainda aqui?", "pois cá estás.", "tens a cara chupada, ou é de mim?"),
  ...f({ role: "porter" }, "cuidado com as costas, ó… ah, és tu."),
  ...f({ role: "builder" }, "cuidado com a tábua! Ah, viva."),
  ...f({ role: "guard" }, "circula… ah, és tu."),
  ...f({ role: "shipwright" }, "afasta-te da enxó, que ela morde. Viva."),
  ...f({ kind: "friar" }, "a paz seja convosco."),
  ...f({ kind: "nun" }, "Deus te abençoe, criatura."),
  ...f({ kind: "sailor" }),
  ...f({ kind: "galego", to: 1900 }, "água fresca, se quiser, que hoje está boa."),
  ...f({ kind: "fisherman" }, "sentes o cheiro? É peixe do bom."),
  ...f({ kind: "elder" }, "conheci bem o teu pai, sabias?"),
  ...f({ kind: "beggar" }, "Deus lhe dê saúde, Deus lhe dê saúde."),
  ...f({ kind: "maid" }, "não posso parar, que a senhora está à espera."),
  ...f({ kind: "gentleman" }, "muito bons olhos o vejam."),
  ...f({ kind: "lady" }, "que prazer. E os seus, como estão?"),
  ...f({ kind: "varina" }, "ó freguesa, ó freguês… ah, és tu!"),
  ...f(low, "ai, és tu.", "não pares, que hoje não sou boa companhia."),
  ...f(high, "anda cá, que estás com boa cara!"),
];

d.weather = [
  ...f({ h: MORNING }, "o nevoeiro está a levantar do rio."),
  ...f({ h: DAYLIGHT }, "bom dia para os barcos."),
  ...f({ h: MORNING }, "manhãs de nevoeiro, tardes de soalheiro."),
  ...f({ h: DAYLIGHT }, "céu limpo, para variar."),
  ...f({ h: DAYLIGHT }, "o rio hoje está cor de chumbo."),
  ...f({}, "vento norte: vêm aí navios.", "céu pedrento, ou chuva ou vento.", "de Espanha, nem bom vento nem bom casamento.", "este céu não se decide.", "esta humidade entra-nos nos ossos.", "o meu joelho diz que muda até domingo.", "as gaivotas vieram todas para terra. Não gosto.", "quando Lisboa está bonita, não há outra assim.", "cheira a sal até à Rua Augusta.", "com este tempo a roupa não seca."),
  ...f({ ...devout, h: DAYLIGHT }, "céu limpo, graças a Deus."),
  ...f({ ...devout, h: DAYLIGHT }, "São Pedro está hoje de bom humor."),
  ...f(devout, "Deus manda o tempo, e nós aguentamos.", "queira Deus que dure até à festa.", "quando Deus quer, com todos os ventos chove."),
  ...f(talky, "o joelho do barbeiro e o meu nunca estão de acordo.", "bem disse eu ao padeiro: este vento traz alguma coisa.", "em Sintra dizem que está pior. Dizem sempre.", "a minha mãe cheirava a chuva dois dias antes, Deus a tenha.", "estava assim mesmo no dia em que batizaram o meu afilhado."),
  ...f(moan, "ou faz calor ou faz frio, nunca é meio-termo.", "há de chover quando eu estender a roupa, vais ver.", "este vento atravessa uma pessoa.", "este pó! Nesta terra não se pode respirar.", "e chamam a isto bom clima."),
  ...f({ ...blunt, h: DAYLIGHT }, "agora está limpo. Não dura."),
  ...f({ ...blunt, season: COLD }, "faz frio à beira-rio."),
  ...f(blunt, "levanta-se vento.", "vai chover.", "com isto não entra navio."),
  ...f({ kind: "sailor" }, "o Tejo está manso hoje.", "não gosto daquele céu para oeste."),
  ...f({ kind: "fisherman" }, "lá fora, na barra, o mar está grosso.", "com isto não sai barco, muito menos o meu."),
  ...f({ role: "builder" }, "com esta humidade a cal não pega.", "com vento destes, amarra-se o andaime."),
  ...f({ role: "shipwright" }),
  ...f({ kind: "elder" }),
  ...f({ kind: "maid", h: [6, 18] }, "dois dias para secar um lençol, e ela quere-o para hoje."),
  ...f({ kind: "maid" }),
  ...f({ role: "guard" }),
  ...f(LATE, "o fumo dos vapores fica todo em cima do rio.", "com este nevoeiro, os vapores não param de apitar."),
  ...f({ ...LATE, ...blunt }, "fuligem e nevoeiro. É o rio agora."),
  ...f({ ...LATE, ...devout }, "o nevoeiro é de Deus, o fumo é que é dos vapores."),
  ...f({ ...LATE, ...talky }, "dizem que no Observatório há uma máquina que adivinha o tempo."),
  ...f({ ...LATE, ...moan }, "agora a fuligem cai-me na roupa lavada."),
  ...f(MID, "os elétricos andam de luz acesa com este tempo."),
  ...f({ ...MID, ...blunt }, "vem aí chuva, e o elétrico há de vir tarde."),
  ...f({ ...MID, ...devout }, "bom dia, graças a Deus, com elétricos ou sem eles."),
  ...f({ ...MID, ...moan }, "na semana passada fiquei à chuva, e o elétrico passou cheio."),
  ...f({ from: 1925, to: 1960, ...talky, h: DAYLIGHT }, "na telefonia prometeram sol. Vai lá dizer-lhes."),
  ...f({ ...NOW, season: WARM }, "os verões estão mais compridos do que eram."),
  ...f(NOW, "no boletim do tempo disseram outra coisa."),
  ...f({ from: 1966 }, "com este nevoeiro nem se vê a ponte."),
  ...f({ ...NOW, ...blunt }, "a televisão disse chuva. Outra vez enganada."),
  ...f({ ...NOW, ...devout }, "já ninguém olha para o céu, Deus nos perdoe."),
  ...f({ ...NOW, ...talky }, "dizem que são os satélites que dão a volta ao tempo."),
  ...f({ from: 2005, ...talky }, "o meu neto tem o tempo no telemóvel. Molha-se na mesma."),
  ...f({ ...NOW, ...moan, season: COLD }, "já não há inverno, nem verão que se aguente."),
];

d.hunger = [
  ...f({ h: AWAKE }, "os meus filhos cearam pão e água."),
  ...f({}, "o pão está pela hora da morte.", "se não chega um navio, que Deus nos valha.", "comia o burro e a carroça.", "desde ontem que não meto nada à boca.", "o cheiro daquele forno é uma crueldade.", "sopa outra vez, e mais rala que a de ontem.", "já nem me lembro do gosto da sardinha.", "meio pão, e era para a casa toda.", "de barriga vazia não se trabalha.", "dava os sapatos por um prato de feijão.", "a fila era maior do que o pão.", "a minha barriga faz mais barulho do que as obras.", "quando foi a última vez que comeste à farta?", "nada na panela, nada na bolsa."),
  ...f(devout, "o pão nosso de cada dia nos dai hoje, e digo-o a sério.", "os frades deram-me sopa, Deus lhes pague.", "jejuamos que chegue, sem ser preciso a Quaresma.", "Nosso Senhor deu de comer a cinco mil. A nós bastava-nos pouco.", "ofereço a Deus. A barriga é que não concorda."),
  ...f(talky, "o rapaz da vizinha comeu uma cebola crua e deu graças.", "o meu primo diz que há pão em Belém. Nunca há.", "tinhas de ver a mesa no casamento do meu afilhado!", "sonhei com um presunto inteiro, já te conto.", "bem disse eu à padeira: este pão encolheu."),
  ...f(moan, "a farinha boa fica para quem não precisa.", "o pão cada vez mais pequeno e o preço cada vez maior.", "nem uma côdea, e ninguém quer saber.", "meio dia na fila para voltar de mãos a abanar.", "e depois perguntam porque andamos magros."),
  ...f(blunt, "tenho fome.", "pão, nem vê-lo.", "tens alguma coisa que se coma?", "barriga vazia, má cara."),
  ...f({ role: "porter" }, "carrego trigo o dia todo e vou com fome para casa.", "isto de levar sacos de farinha sem farinha na barriga…"),
  ...f({ role: "builder" }),
  ...f({ kind: "beggar" }, "uma côdea, pelo amor de Deus?", "arranja-me um bocadinho?"),
  ...f({ kind: "friar" }, "a panela do convento acaba antes da fila."),
  ...f({ kind: "nun" }, "os pobres são muitos e o pão é pouco."),
  ...f({ kind: "fisherman" }),
  ...f({ kind: "elder" }),
  ...f({ kind: "maid" }, "comem lá em cima, e a mim fica-me o cheiro."),
  ...f({ kind: "sailor" }, "biscoito de bordo, com gorgulho e tudo. Até tenho saudades."),
];

d.fear = [
  ...f({ h: [5, 16] }, "os cães voltaram a uivar antes de amanhecer."),
  ...f({}, "ainda me tremem as mãos.", "não consigo dormir com medo de que volte.", "cada carroça que passa, julgo que é a terra.", "sentiste? A praça toda mexeu.", "hoje não ponho os pés no cais.", "não tiro os olhos das paredes.", "agora durmo de sapatos calçados.", "não gosto da cara do rio.", "as chávenas chocalharam na prateleira. Eu vi.", "mais um assim e vem tudo abaixo.", "já não entro numa sala sem ver por onde se foge.", "longe das cornijas, é o que eu digo.", "ainda acordo a pensar que a cama mexeu.", "uma pessoa nunca mais se fia no chão."),
  ...f(WITNESS, "se vier como em cinquenta e cinco, o rio leva-nos a todos.", "eu estava cá em cinquenta e cinco. O rio subiu acima das casas.", "o meu irmão morreu na Patriarcal quando o teto caiu.", "dizem que a terra tremeu o tempo de um Credo."),
  ...f({ ...WITNESS, ...blunt }, "vi cinquenta e cinco. Não quero ver outro."),
  ...f({ from: 1790, to: 1890 }, "a minha avó nunca mais dormiu debaixo de telha."),
  ...f(devout, "já rezei o terço duas vezes, e vou rezar outra.", "a ira de Deus ainda não passou, tenho medo.", "São Francisco de Borja, segurai a terra.", "fui-me confessar, não vá o diabo tecê-las.", "Senhor, outra vez não, com os meus filhos tão pequenos."),
  ...f(talky, "a padeira diz que o poço ficou turvo. É sinal.", "a minha tia sentiu na cama, e a rua toda ficou a saber.", "dizem que há uma racha ao pé do Carmo que cabe um braço.", "um homem no mercado ouviu a um marinheiro: vem aí pior.", "bem disse eu ao sapateiro: sai desse último andar."),
  ...f({ ...moan, h: AWAKE }, "há anos que não durmo uma noite inteira."),
  ...f(moan, "a nós ninguém nos diz nada até as paredes caírem.", "e constroem outra vez em cima da mesma areia, claro.", "quando não é a fome, é o chão.", "e quem me havia de vir desenterrar, diz-me lá?"),
  ...f(blunt, "não gosto disto.", "há de voltar.", "fico cá fora.", "afasta-te dessa parede.", "tenho medo, pronto."),
  ...f({ role: "builder", to: 1900 }, "fui eu que fiz essa gaiola, e não durmo descansado debaixo dela."),
  ...f({ kind: "sailor" }),
  ...f({ kind: "fisherman" }, "nesse dia o mar recuou. Se recua, foge-se."),
  ...f({ kind: "nun" }, "rezamos pela cidade a todas as horas."),
  ...f({ kind: "friar" }),
  ...f({ kind: "elder", to: 1830 }, "já vi três reis e dois terramotos."),
  ...f({ kind: "elder" }, "os novos riem-se. Não estavam cá."),
  ...f({ role: "guard" }, "de homem nenhum tenho medo. Do chão é outra conversa."),
];

d.anger = [
  ...f({}, "estou fart{o|a} destas filas.", "fazem-nos esperar como cães naquela banca.", "alguém lhes devia dizer como se vive.", "digo-lhes na cara, se for preciso.", "um dia destes atiro com tudo ao rio.", "já me calei tempo de mais.", "e quem é que julgam que paga isto tudo?", "é a última vez que me fazem de parv{o|a}.", "passam-nos à frente como se não existíssemos.", "não me fales, que não estou para isso.", "ferve-me o sangue, ouve o que te digo.", "experimenta ter paciência nesta cidade.", "eu estava primeiro, e toda a gente viu.", "o que não aguento é a mentira.", "apetece-me partir a cara a alguém."),
  ...f(COUNT, "alguém devia dizer ao Conde como vivemos."),
  ...f(MARQUIS, "alguém devia dizer ao Marquês como vivemos."),
  ...f(devout, "Deus me perdoe, mas dava-lhe um estalo.", "confesso-me no sábado, mas aquilo é um patife.", "Deus vê quem passa à frente, espero que esteja a tomar nota.", "paciência, diz o frade. Ele não faz fila.", "é pecado, esta raiva. Eu sei. Mas não passa."),
  ...f(talky, "e sabes o que ela me disse? Diante de toda a gente!", "disse-lhe: experimenta! E ele ficou que nem um pimento.", "o meu primo diz para deixar andar. O meu primo é tolo.", "eu conto-te tudo, desde o princípio, e tu julgas.", "e o pior ainda nem te disse, espera até ouvires."),
  ...f(moan, "quem parte e reparte fica com a melhor parte.", "ninguém nos ouve, à gente como nós.", "sobem o preço e ainda querem que agradeçamos.", "trabalho como um burro, e para quê?", "para eles nunca há fila, pois não?"),
  ...f(blunt, "parto-lhe a cara.", "basta.", "alguém vai pagar.", "sai-me da frente.", "são todos uns ladrões."),
  ...f({ role: "porter" }, "descontam-me a saca rasgada, e foram eles que a rasgaram."),
  ...f({ role: "builder" }, "devem-me três semanas, e fui eu que lhes fiz a parede."),
  ...f({ role: "guard" }),
  ...f({ kind: "galego", to: 1900 }, "o chafariz secou, e olham para mim como se a tivesse bebido."),
  ...f({ kind: "galego" }, "carrego para esta cidade há uma vida, e ainda sou o galego."),
  ...f({ kind: "maid" }, "conta-me as colheres quando entro. Sempre."),
  ...f({ kind: "beggar" }, "desviam-se de mim como de uma poça."),
  ...f({ kind: "varina" }, "aquela apalpou seis peixes e não levou nenhum."),
  ...f({ kind: "gentleman" }),
];

d.tired = [
  ...f({ h: [9, 22] }, "carrego pedra desde o nascer do sol."),
  ...f({ h: [16, 23] }, "adormeço antes de a sopa aquecer."),
  ...f({}, "tenho as costas desfeitas.", "dormia em pé, como os cavalos.", "já não sinto os pés.", "ainda não me sentei desde que me levantei.", "mais um dia destes e podem enterrar-me.", "os meus joelhos são mais velhos do que eu.", "estou tão cansad{o|a} que nem me zango.", "as escadas ficam maiores todos os anos.", "só mais uma hora. Só mais uma.", "dava um dia de jorna por uma cadeira.", "tenho os braços de pau.", "estou mort{o|a}, e isto ainda não acabou.", "se me sento, já não me levanto."),
  ...f(devout, "Deus descansou ao sétimo dia. Eu ainda estou à espera.", "ofereço os meus pés pelas almas do Purgatório.", "Deus dá o fardo e as costas, assim dizem.", "adormeci na missa, Deus me perdoe.", "São José é que sabia o que era um dia de trabalho."),
  ...f(talky, "dizia eu à vizinha de baixo: já nem sinto as pernas.", "nem acreditas no dia que tive, olha que eu conto-te.", "primeiro as escadas, depois a água, depois a prima do senhorio…", "a minha mãe diz que pareço ter mais dez anos. Palavras dela!", "a minha avó trabalhou até aos oitenta, e dizia-mo todos os dias."),
  ...f(moan, "ninguém pergunta se uma pessoa está cansada.", "quem trabalha é que não enriquece.", "punham-nos a trabalhar ao domingo, se os frades deixassem.", "doem-me sítios que eu nem sabia que tinha.", "e amanhã, a mesma coisa.", "o cansaço não se paga. Só se paga a carga."),
  ...f({ ...blunt, h: [15, 23] }, "por hoje chega."),
  ...f({ ...blunt, h: [17, 6] }, "cama."),
  ...f(blunt, "estou cansad{o|a}.", "as costas já foram.", "preciso de me sentar."),
  ...f({ role: "porter" }, "hoje os sacos pesam todos."),
  ...f({ role: "builder" }, "cal nos olhos, pedra no ombro."),
  ...f({ role: "shipwright" }, "todo o dia de enxó, e já não abro as mãos."),
  ...f({ role: "guard" }, "doze horas de pé, e não aconteceu nada."),
  ...f({ kind: "maid" }, "dois lanços de escada com esta bilha!"),
  ...f({ kind: "elder" }, "na minha idade, o trabalho que quero é a sombra."),
  ...f({ kind: "varina" }, "canastra à cabeça do cais até Alfama. Experimenta."),
  ...f({ kind: "galego", to: 1900 }, "quarenta idas ao chafariz, e o barril não fica mais leve."),
  ...f({ kind: "fisherman", h: [9, 22] }, "toda a noite no mar, e todo o dia a vender."),
  ...f({ kind: "fisherman" }),
  ...f({ kind: "friar", h: [5, 14] }, "matinas à meia-noite. O corpo protesta."),
  ...f({ kind: "friar" }),
  ...f({ kind: "nun" }, "os doentes não dormem, nós também não."),
  ...f({ kind: "beggar" }),
  ...f(low, "é um cansaço que o sono não cura."),
  ...f(high, "cansad{o|a}, mas do bom cansaço."),
];

d.work = [
  ...f({}, "há sempre mais trabalho do que braços.", "dia de trabalho, dia de pão.", "vai devagar, mas vai.", "ou se faz bem, ou faz-se duas vezes.", "querem tudo pronto até domingo. Como sempre.", "é trabalho honrado, e mais não digo.", "já fiz pior e ganhei menos.", "isto tem um jeito, sabes?", "aprendi com o meu pai, Deus o tenha.", "ninguém agradece, mas faz-se.", "quem tem as ferramentas? Alguém as levou.", "quem tem ofício tem benefício.", "hei de andar nisto até me levarem.", "se o tempo aguentar, acabamos.", "ao menos há trabalho. Pensa assim."),
  ...f(COUNT, "o Conde quere-o direito, direito há de ficar."),
  ...f(MARQUIS, "o Marquês quere-o direito, direito há de ficar."),
  ...f(devout, "se Deus quiser, acabamos para a festa.", "rezo antes de começar. Mal não faz.", "o trabalho também é oração, diz o frade. Podia experimentar.", "com a ajuda de Deus, isto fica de pé cem anos.", "Deus ajuda quem madruga."),
  ...f(talky, "tinhas de ver como fazem no Porto, diz o almocreve.", "a mulher do mestre disse-me, e ela sabe: vem aí mais trabalho.", "há ali um que canta todo o dia. Uma pessoa habitua-se.", "vou-te contar como aprendi isto, tem graça.", "o rapaz novo? Nem me fales do rapaz novo."),
  ...f(moan, "o trabalho é cada vez mais e a jorna é a mesma.", "ficam a ver e depois dizem que está torto.", "nesta terra mais ninguém faz nada de jeito.", "Deus dá nozes a quem não tem dentes.", "boas jornas? Já ouvi falar."),
  ...f(blunt, "trabalho é trabalho.", "dá para comer.", "não falo disso. Faço.", "está quase.", "aguenta."),
  ...f({ role: "porter" }, "mais dois navios e compro um burro.", "levanta-se com as pernas, ou não se levanta por muito tempo."),
  ...f({ role: "builder" }, "mais um andar até domingo."),
  ...f({ role: "builder", to: 1900 }, "cuidado com a gaiola, a madeira ainda está verde.", "esta gaiola fica de pé quando as paredes caírem."),
  ...f({ role: "shipwright" }, "o casco não quer saber do teu humor. Quer-se certo."),
  ...f({ role: "shipwright", to: 1880 }, "bom carvalho, este. Vai durar.", "cuidado com a enxó, que morde.", "ouves os maços a calafetar? É uma nau a nascer."),
  ...f({ kind: "friar" }, "reza pela cidade, alma de Deus.", "tenho três para enterrar e um para batizar."),
  ...f({ kind: "nun" }, "a enfermaria voltou a encher."),
  ...f({ kind: "nun", to: 1850 }, "os pobres são muitos desde o terramoto."),
  ...f({ role: "guard", h: MORNING }, "manhã sossegada, graças a Deus."),
  ...f({ role: "guard" }, "circulem, não há nada para ver."),
  ...f({ kind: "sailor" }, "já vi mais portos do que tu viste ruas."),
  ...f({ kind: "sailor", to: 1880 }, "daqui a um mês largamos para o Brasil.", "seis semanas até à Baía, se o vento ajudar."),
  ...f({ kind: "galego", to: 1900 }, "a água do chafariz está mais doce hoje.", "dois vinténs o barril, nem mais um real.", "vim da Galiza com um barril e estas duas pernas."),
  ...f({ kind: "fisherman", h: AWAKE }, "remendar redes de manhã, vender peixe à tarde."),
  ...f({ kind: "fisherman" }, "a sardinha anda boa ao largo de Cascais."),
  ...f({ kind: "varina" }, "sardinha fresquinha, ainda salta!", "já subi com esta canastra todas as colinas de Lisboa."),
  ...f({ kind: "elder", to: 1830 }, "no meu tempo o Paço era ali mesmo."),
  ...f({ kind: "elder" }, "estás a pegar nisso tudo mal. Dá cá."),
  ...f({ kind: "beggar" }, "uma esmolinha, pelo amor de Deus?", "esta esquina é minha, pergunta a quem quiseres."),
  ...f({ kind: "maid", h: [5, 12] }, "a senhora quer a água antes do meio-dia."),
  ...f({ kind: "maid" }, "há sempre mais uma coisa, e é sempre comigo."),
  ...f({ kind: "gentleman" }, "os meus navios andam no mar, e o meu dinheiro com eles."),
  ...f({ kind: "gentleman", to: 1850 }, "negócio é negócio, seja quem for que esteja no trono.", "dizem que as casas novas aguentam qualquer tremor."),
  ...f({ kind: "lady", to: 1850 }, "já viu as arcadas novas?"),
  ...f({ kind: "lady" }, "desde que começaram as obras é só pó."),
  ...f(LATE, "há uma oficina nova no Arsenal, só ferro e vapor."),
  ...f({ ...LATE, ...blunt }, "o vapor levou metade do trabalho.", "a máquina não se cansa. Eu canso."),
  ...f({ ...LATE, ...devout }, "Deus fez a mão antes da máquina."),
  ...f({ ...LATE, ...talky }, "o meu rapaz foi para o Arsenal, para as caldeiras. Ouvi-lo!"),
  ...f({ ...LATE, ...moan }, "doze horas à caldeira, e chamam-lhe progresso."),
  ...f({ ...LATE, role: "porter" }, "agora há carris no cais, e eu saio mais caro do que um vagão."),
  ...f({ ...LATE, role: "builder" }, "agora são vigas de ferro. Aguentam o mundo."),
  ...f(MID, "agora há sindicato, e já não era sem tempo."),
  ...f({ ...MID, ...blunt }, "semana curta. Paga curta."),
  ...f({ ...MID, ...devout }, "ainda me benzo antes de entrar no turno."),
  ...f({ ...MID, ...talky }, "o irmão do meu encarregado foi para França. Ai, as cartas dele!"),
  ...f({ ...MID, ...moan }, "agora há um relógio de ponto para nos marcar."),
  ...f({ ...MID, role: "porter" }, "agora há gruas no cais, e metade de nós foi para a rua."),
  ...f({ ...MID, role: "builder" }, "betão. Sobe depressa e não diz nada."),
  ...f(NOW, "agora a Baixa é só escritórios."),
  ...f({ ...NOW, ...blunt, season: [0, 1, 2, 3, 4, 5] }, "o contrato acaba em junho. Depois se vê."),
  ...f({ ...NOW, ...devout }, "acendo uma vela pelo emprego, e o meu filho ri-se."),
  ...f({ ...NOW, ...talky }, "a minha filha está em Paris, num escritório. Imagina!"),
  ...f({ ...NOW, ...moan }, "uma vida inteira de trabalho, e a reforma não dá para o pão."),
  ...f({ from: 1975, role: "porter" }, "agora é tudo contentores. Já ninguém carrega nada."),
  ...f({ from: 1990, role: "builder" }, "é tudo para turistas. Querem-no antigo, e para ontem."),
  ...f(low, "nem sei porque me dou ao trabalho.", "eu antes tinha brio nisto."),
  ...f(high, "está a correr bem, digo-o eu, está a correr bem.", "trabalho bem feito! Não há nada melhor."),
];

d.proud = [
  ...f({}, "viste-a ir à água?", "nenhuma cidade faz naus como a nossa.", "Lisboa vai ficar mais bonita do que era, vais ver.", "olha-me para aquela praça. Repara bem.", "os estrangeiros param a olhar para estas ruas.", "fomos nós que fizemos aquilo. Gente como tu e eu.", "os meus netos ainda hão de passar ali debaixo.", "não há outra igual, nem em Paris, nem em Londres."),
  ...f(devout, "Deus tem sido bom para esta cidade, digam o que disserem.", "Deus deitou-a abaixo, e deixou-nos erguê-la."),
  ...f(talky, "veio um homem do Algarve e ficou de boca aberta.", "digo a toda a gente que me ouve: vão ver a praça.", "um francês perguntou-me o caminho e tirou o chapéu à obra."),
  ...f(moan, "bonitas ruas, não digo que não. Pena o preço do pão.", "é bonito, sim, e ninguém nos vai agradecer."),
  ...f(blunt, "está de pé. Chega-me.", "bom trabalho, aquele.", "fomos nós."),
  ...f({ role: "builder" }, "aquela fiada assentei-a eu. Vai lá ver se mexe."),
  ...f({ role: "shipwright" }, "desceu a carreira que nem um pato para a água."),
  ...f({ role: "porter" }, "metade do que está naquele prédio subiu às minhas costas."),
  ...f({ kind: "sailor" }, "vista da água, não há cidade mais bonita."),
  ...f({ kind: "elder" }, "vi isto tudo em ruínas. E olha agora."),
  ...f({ kind: "gentleman" }, "não há rua mais direita na Europa."),
  ...f({ kind: "lady" }, "já se pode ir do Rossio ao rio sem vergonha."),
  ...f({ kind: "friar" }),
];

d.dear = [
  ...f({}, "{res} àquele preço! É um roubo.", "já ouviste o que pedem por {res}?", "{res} sempre a subir, cada vez que pergunto.", "já ninguém que eu conheça compra {res}.", "perguntei quanto custava {res} e virei costas.", "{res}? Pergunta à minha bolsa, que ela ri-se.", "voltaram a subir {res}, olha que sim.", "qualquer dia {res} é só para bispos."),
  ...f(devout, "pedem tanto por {res}, Deus lhes perdoe.", "rezo por quem vende {res}, que se arrependa."),
  ...f(talky, "a minha vizinha deu uma fortuna por {res}, ela que te conte.", "disse ao homem: por {res}? Tenho cara de Patriarca?"),
  ...f(moan, "{res} outra vez a subir, e a jorna na mesma.", "quem pediu para subir {res}? A mim ninguém perguntou."),
  ...f(blunt, "{res} a este preço, não.", "passo sem {res}."),
  ...f({ kind: "gentleman" }, "{res} está a subir, e vai subir mais. Compre já."),
  ...f({ kind: "lady" }, "já disse à criada: este mês, menos {res}."),
  ...f({ kind: "maid" }, "manda-me comprar {res}, e a culpa do preço é minha."),
  ...f({ kind: "beggar" }, "{res}? Só de ouvir falar."),
  ...f({ role: "porter" }, "carrego {res} o dia todo, e nem um bocado posso comprar."),
];

d.edict = [
  ...f({}, "há ordem nova no quadro.", "já leste o que puseram agora?", "mudaram outra vez as regras.", "mais um papel, mais uma taxa, vais ver.", "dizem que a ordem nova mexe com todos.", "é tudo palavras finas, não percebo patavina.", "ainda não percebi uma, já vem outra.", "e a nós, em que é que isto toca? É o que eu pergunto."),
  ...f({ to: 1850 }, "ouviste o pregoeiro? Com os sinos, perdi metade.", "o pregoeiro lê aquilo, e fica tudo na mesma."),
  ...f({ from: 1850, to: 1925 }, "vem no jornal. Lês-me isso, que eu não sei?"),
  ...f({ from: 1925, to: 1957 }, "deu na telefonia, entre as músicas."),
  ...f({ from: 1957 }, "deu na televisão, com um senhor muito sério."),
  ...f({ from: 2005 }, "a minha neta mostrou-me no telemóvel. Já é velho."),
  ...f(devout, "esperemos que tenham perguntado a Deus primeiro.", "a César o que é de César, mas não diz quanto."),
  ...f(talky, "espera, ainda não sabes? Deixa-me contar o que mandaram.", "o meu cunhado conhece um escrivão, e diz que vem aí mais."),
  ...f(moan, "diga o que disser, sai-nos do bolso.", "casa roubada, trancas à porta."),
  ...f(blunt, "mais uma ordem. E então?", "ordens. Vamos ver quem obedece."),
  ...f({ kind: "gentleman" }),
  ...f({ role: "guard" }, "mandam-me fazer cumprir. Ninguém me disse o que diz."),
];

// The speaker's view of the governor shows in the mood asked for: high approves, low objects, the rest could go either way.
d.governor = [
  ...f({}, "os do Paço sabem o que querem, isso é verdade.", "dizem que no Paço ninguém dorme.", "não queria o lugar dele, por mais que me pagassem.", "governam de trás de uma secretária, e daqui é longe.", "uma mão dá, a outra tira, e chamam-lhe governo.", "nunca se vê. Só se vê o que manda.", "toda a gente tem opinião sobre o Paço. A mim ninguém pergunta.", "governar a cidade da janela é fácil."),
  ...f({ ...COUNT, h: AWAKE }, "o Conde trabalha a noite inteira, dizem. Deus nos acuda."),
  ...f(COUNT, "o Conde de Oeiras ainda nos põe a todos em ruas direitas."),
  ...f(MARQUIS, "o Marquês ainda nos põe a todos em ruas direitas."),
  ...f({ ...high, to: 1850 }, "sem ele ainda vivíamos em barracas no meio das ruínas.", "enterrar os mortos e cuidar dos vivos, disse ele, e fez."),
  ...f({ ...low, to: 1850 }, "tem mão pesada. E não é só nos fidalgos.", "os Távoras foram ao cadafalso. E a seguir, quem é?"),
  ...f(high, "seja como for, agora as coisas fazem-se.", "digo-o eu: desta vez portaram-se bem connosco.", "é mão firme, e bem precisávamos."),
  ...f(low, "não sabem o que custa um pão.", "se pudessem, punham imposto no ar.", "nunca fizeram uma fila na vida."),
  ...f(devout, "Deus ilumine quem nos governa, que bem precisa.", "rezo pelos do Paço. Precisam mais do que muitos."),
  ...f(talky, "conheço um que tem um irmão a copiar cartas no Paço, e ele diz…"),
  ...f(moan, "seja quem for lá em cima, quem paga somos nós.", "prometer não custa, e pagar pagamos nós."),
  ...f(blunt, "eles mandam. Nós carregamos.", "eu vejo pelo preço do pão."),
  ...f({ kind: "gentleman" }, "governo forte, sim. Só queria que fosse mais barato."),
  ...f({ kind: "friar", to: 1850 }, "aquele não morre de amores por nós, os do hábito."),
  ...f({ kind: "elder" }, "já os vi chegar e já os vi ir."),
  ...f(LATE, "os ministros caem, os impostos ficam."),
  ...f({ ...LATE, ...blunt }, "ministros novos. O pão é o mesmo."),
  ...f({ ...LATE, ...devout }, "tiraram os conventos, Deus lhes perdoe."),
  ...f({ ...LATE, ...talky }, "li a discussão toda no jornal, e olha que te digo…"),
  ...f({ ...LATE, ...moan }, "eleições! E quem conta os votos, gostava eu de saber."),
  ...f(MID, "fazias bem em baixar a voz quando falas do governo."),
  ...f({ ...MID, ...blunt }, "fico calad{o|a}. Tenho família."),
  ...f({ ...MID, ...devout }, "rezo por este país. Em voz baixa."),
  ...f({ ...MID, ...talky }, "aqui não. Passa lá por casa, que eu conto-te o que ouvi."),
  ...f({ from: 1911, to: 1960, ...moan }, "contam cada escudo, e é sempre do nosso."),
    ...f({ from: 1986 }, "agora é Bruxelas que decide tudo, dizem."),
  ...f({ ...NOW, ...blunt }, "voto. Não muda nada. Voto na mesma."),
  ...f({ ...NOW, ...devout }, "Deus os ilumine, que as sondagens não."),
  ...f({ ...NOW, ...talky }, "o meu sobrinho conhece o motorista de um deputado. Cada uma!"),
  ...f({ ...NOW, ...moan }, "sobem-me os impostos e aumentam-se a eles."),
];

// The same for a work: high is for it, low against, the rest could go either way.
d.workView = [
  ...f({}, "voltaram a falar em fazer {work}.", "que achas de fazer {work}?", "{work}, dizem eles. Logo se vê.", "fazer {work}, toda a gente tem opinião.", "quem paga {work}? É o que eu queria saber.", "ouvi os pedreiros a falar de fazer {work}.", "{work}? Só acredito quando vir a pedra.", "para fazer {work} eram precisos cem braços."),
  ...f(high, "{work}: é disso que a cidade precisa!", "façam {work}, que eu carrego a pedra.", "gostava de ver {work} antes de morrer."),
  ...f(low, "{work}? Dinheiro deitado ao rio.", "primeiro o pão, depois {work}.", "{work}? E quem é que pediu isso?"),
  ...f(devout, "se Deus quiser, ainda vemos {work}.", "antes um altar novo do que {work}, mas quem sou eu?"),
  ...f(talky, "no mercado não se falava de outra coisa: {work}.", "tenho uma ideia sobre fazer {work}, ninguém pensou nisto."),
  ...f(moan, "{work}, e o meu telhado a pingar.", "e quem carrega para fazer {work}? Gente como eu."),
  ...f(blunt, "{work}. Podia ser pior.", "{work}? Talvez."),
  ...f({ role: "builder" }, "com {work}, tinha trabalho até ficar de cabelo branco."),
  ...f({ kind: "gentleman" }, "fazer {work} era bom para o comércio, lá isso era."),
  ...f({ kind: "elder" }, "{work}! Já não vou ver isso."),
];

// Answers: they must fit whatever was just said, so they name nothing.
d.agree = [
  ...f({}, "pois é.", "assim dizem.", "lá isso é verdade.", "quem diz o que quer, ouve o que não quer.", "disse o mesmo ontem.", "disseste tudo.", "tens razão.", "lá isso, não há que ver.", "é a pura verdade.", "quem fala assim não é gago.", "tiraste-me as palavras da boca.", "contra isso não há argumentos.", "a quem o dizes.", "há muito que penso assim.", "bem dito."),
  ...f(devout, "valha-nos Deus.", "Deus é testemunha de que é assim.", "Deus te ouça.", "é a verdade, por Nossa Senhora.", "assim seja."),
  ...f(talky, "foi o que eu disse ao barbeiro, tal e qual!", "isso mesmo! E digo-te mais.", "pois, pois, e a minha comadre diz o mesmo.", "zangam-se as comadres, sabem-se as verdades.", "ai, se tens razão, sempre o disse."),
  ...f(moan, "claro que tens razão, e de que nos serve?", "é como diz o outro: quem não chora não mama.", "tens razão. E ainda vai piorar.", "quem me dera que não tivesses razão.", "sempre foi assim, por mal dos nossos pecados."),
  ...f(blunt, "pois.", "sim.", "certo.", "nem mais nem menos.", "nem mais."),
  ...f({ kind: "friar" }, "falas bem, alma de Deus."),
  ...f({ kind: "elder" }, "tens mais juízo do que muitos da tua idade."),
  ...f({ role: "guard" }, "não digo que não."),
  ...f({ kind: "lady" }, "pois é, não é verdade?"),
  ...f({ kind: "gentleman" }, "é precisamente o meu parecer."),
  ...f({ kind: "beggar" }),
];

d.disagree = [
  ...f({}, "não vejo as coisas assim.", "não foi isso que eu ouvi.", "estás a ver mal.", "não, não, não.", "quem é que te disse isso?", "isso não me entra na cabeça.", "isso é um disparate, e tu sabes.", "não é o que eu tenho visto.", "aí é que te enganas.", "nisso não te acompanho.", "é exatamente ao contrário.", "ora essa! Pensa lá bem.", "andas a ouvir quem não deves.", "não é assim que me lembro.", "aí é que nós não nos entendemos."),
  ...f(devout, "Deus te perdoe, não é assim.", "isso não são palavras de cristão.", "pela Santa Cruz, percebeste tudo ao contrário.", "vou rezar por ti, que estás a ver mal.", "o frade tinha muito que dizer sobre isso."),
  ...f(talky, "não, espera, espera, que eu conto-te como foi mesmo.", "isso disse o sacristão, e também estava enganado.", "ai não. Ai não, não. Senta-te, que eu explico.", "ouve, estás a ver tudo às avessas, e digo-te porquê.", "podia dar-te dez razões, a começar pela minha tia."),
  ...f(moan, "cada um puxa a brasa à sua sardinha.", "és igual a todos.", "de fora, tudo é fácil.", "errado, e quem paga é gente como eu.", "ninguém pensa no outro lado da coisa, pois não?"),
  ...f(blunt, "não.", "errado.", "ora, cantigas.", "enganas-te.", "nem pensar."),
  ...f({ kind: "elder" }, "eu estava lá, e tu não."),
  ...f({ kind: "gentleman" }, "com todo o respeito, isso é absurdo."),
  ...f({ kind: "lady" }, "ora, não me parece."),
  ...f({ kind: "friar" }, "devagar, criatura. Não é assim."),
  ...f({ role: "guard" }, "no teu lugar, não repetia isso."),
];

d.doubt = [
  ...f({}, "será?", "se tu o dizes.", "quem te disse isso?", "só vendo.", "talvez. Talvez não.", "isso não me soa bem.", "ouviste isso onde?", "dizem tanta coisa.", "aqui há gato.", "essa já eu ouvi.", "pode ser. Pode ser.", "logo se vê.", "e tu acreditas?", "pelo sim, pelo não, eu não me fiava.", "pode ser, mas eu fechava a bolsa."),
  ...f(devout, "Deus sabe. Eu não.", "só Deus pode dizer.", "oxalá seja assim, mas duvido.", "rezo para que seja verdade, e fico com as minhas dúvidas.", "também São Tomé quis ver para crer."),
  ...f(talky, "tem graça, porque o barbeiro disse-me exatamente o contrário.", "quem conta um conto acrescenta um ponto, e tu contas bem.", "olha, ouvi uma coisa parecida, mas não era bem isso.", "a sério? É que no chafariz diziam outra coisa.", "espera, é o mesmo que disse que o Carmo ia cair?", "conta lá tudo, e depois digo-te o que penso."),
  ...f(moan, "isso são histórias da carochinha.", "quem vê caras não vê corações.", "é bom de mais para ser verdade, logo não é.", "isso quando as galinhas tiverem dentes.", "pois, e eu sou a rainha de Espanha."),
  ...f(blunt, "hum.", "ai sim.", "duvido.", "quem diz?", "talvez."),
  ...f({ kind: "elder" }, "já ouvi isso contado quatro vezes, de quatro maneiras."),
  ...f({ kind: "sailor" }, "isso é história de marinheiro, e eu sei do que falo."),
  ...f({ kind: "friar" }, "pergunta-me daqui a uma semana."),
  ...f({ kind: "gentleman" }, "gostava de ver isso por escrito."),
];

d.console = [
  ...f({}, "já passou. Respira.", "fica aqui fora comigo até acalmar.", "depois da tempestade vem a bonança.", "não és só tu, sabes?", "anda lá, não é assim tão mau.", "senta-te um bocadinho. Pronto.", "já passámos por pior, tu e eu.", "quem canta seus males espanta.", "o que não tem remédio, remediado está.", "pronto, pronto. Isto passa.", "há males que vêm por bem.", "não há mal que sempre dure.", "bebe um golinho disto, que faz bem.", "fizeste o que podias.", "amanhã é outro dia."),
  ...f({ ...devout, h: [6, 20] }, "logo rezo um terço por ti."),
  ...f(devout, "Deus aperta mas não afoga.", "Deus não dá mais do que se pode aguentar.", "Nossa Senhora já viu pior, e há de te valer.", "deixa isso nas mãos de Deus."),
  ...f(talky, "aconteceu o mesmo à minha comadre, e olha para ela agora!", "tinhas de ouvir o que passou o sapateiro, e está rijo.", "anda comer lá a casa, e contas-me tudo.", "fala comigo. Faz bem falar.", "lembras-te daquele meu desgosto? Passou. Passa tudo."),
  ...f(moan, "estamos todos no mesmo barco, e mete água.", "é duro, não digo que não. É duro para todos.", "mal de muitos, consolo é.", "chora, se quiseres. É de graça, a única coisa que é.", "se te serve de consolo, eu estou pior."),
  ...f(blunt, "isso passa.", "cabeça erguida.", "não é nada.", "anda. Levanta-te.", "toma. Agarra-te ao meu braço."),
  ...f({ kind: "friar" }, "vem à igreja, há sempre lugar."),
  ...f({ kind: "nun" }, "havemos de te lembrar nas nossas orações, criatura."),
  ...f({ kind: "elder" }),
  ...f({ role: "guard" }, "comigo aqui não acontece nada."),
  ...f({ role: "builder", to: 1900 }, "as casas novas aguentam, são feitas para isso."),
  ...f({ kind: "varina" }, "anda, criatura, limpa os olhos. Toma lá uma sardinha."),
  ...f({ kind: "beggar" }),
];

d.mock = [
  ...f({}, "ora ouçam esta! Devias ter ido para pregador.", "ai, quanta sabedoria! Foste tu que pensaste nisso?", "burro velho não aprende línguas.", "vai contar isso às sardinhas.", "tu e o Papa, não?", "e a seguir dizes-me que o rio corre para cima.", "que cabeça tens! Pena o que lá vai dentro.", "vai mas é trabalhar."),
  ...f(devout, "Deus ajuda os tolos, não tens nada a temer.", "pois sim, e eu sou bispo."),
  ...f(talky, "espera até eu contar esta no chafariz!", "andaste a falar com o meu primo, nota-se."),
  ...f(moan, "tu é que sabes tudo, pois claro.", "claro. E eu a ouvir-te, que sou tol{o|a}."),
  ...f(blunt, "palhaço.", "ah, ah.", "essa é boa."),
  ...f({ kind: "varina" }, "ai, criatura, tens a boca maior que a minha canastra."),
  ...f({ kind: "elder" }, "quando tiveres a minha idade, vem-me dizer isso."),
  ...f({ kind: "gentleman" }, "tem muita graça, sim senhor."),
  ...f({ kind: "sailor" }, "tu afogavas-te num balde."),
];

d.deflect = [
  ...f({}, "não falemos disso.", "já comeste?", "como vai a tua mãe?", "e lá por casa, tudo bem?", "que me dizes àquelas nuvens?", "deixa lá isso. Ouviste os sinos?", "é uma maneira de ver. E a perna?", "esse chapéu é novo, ou é de mim?", "olha-me para aquele ali.", "que horas serão?", "pergunta-me outra coisa.", "não tenho cabeça para isso. E a tua irmã?", "chega disso. Cheira-me a pão, ou não?", "isso fica para outro dia. Que há de novo contigo?", "sei lá eu. Viste o rio hoje?"),
  ...f(devout, "isso é com Deus. Vais à festa?", "não me meto nisso. Vais à missa?", "falemos de coisas melhores. E a família?", "isso é para o confessor. Viste a procissão?", "Deus sabe, eu não. Tens ido a São Roque?"),
  ...f(talky, "isso lembra-me, já te contei da cabra da minha tia?", "pois, pois, mas soubeste da filha do padeiro?", "ai, por falar nisso, nem sabes quem vai casar.", "e isso faz-me lembrar uma história, ouve esta.", "tem graça dizeres isso. O meu primo voltou do Brasil, sabias?"),
  ...f(moan, "nem me fales nisso. Já me bastam os pés.", "e a mim que me importa? Já tenho os meus problemas.", "com estas costas, não consigo pensar nisso agora.", "isso não é nada. Deixa-me contar do senhorio.", "e quem quer saber? De mim ninguém pergunta."),
  ...f(blunt, "não é comigo.", "deixa isso.", "fica para outra vez.", "pergunta a outro.", "adiante."),
  ...f({ role: "guard" }, "não ouvi nada. Vai com cuidado."),
  ...f({ kind: "maid" }, "não sei dizer, eu só trabalho lá."),
  ...f({ kind: "friar" }, "isso é para cabeças mais sábias que a minha."),
  ...f({ kind: "gentleman" }, "aqui na rua não, se faz favor."),
  ...f({ kind: "lady" }, "disso não se fala. E a sua mãe, como está?"),
];

d.cutShort = [
  ...f({}, "agora não.", "não tenho tempo para isto.", "não tenho nada a dizer-te.", "deixa-me em paz.", "vai bugiar.", "já ouvi que chegue.", "chega.", "fica para outro dia.", "hoje não, já disse.", "acabou a conversa.", "passa de largo.", "não gastes o teu latim.", "segue o teu caminho.", "tu sabes bem porque não te falo.", "nem comeces, que acabas mal."),
  ...f(devout, "Deus te perdoe. Eu ainda não.", "vai com Deus, e vai já.", "rezo por ti, de longe.", "o que tenho a dizer não é coisa de cristão.", "Deus dá-me paciência, mas não para isto."),
  ...f(talky, "não. E nunca pensei dizer isto a ninguém.", "hoje falo com toda a gente, menos contigo.", "toda a gente sabe o que fizeste, portanto nem tentes.", "mais uma palavra e conto tudo no chafariz.", "pela primeira vez na vida, não tenho nada a dizer."),
  ...f(moan, "como se eu já não tivesse que aturar.", "só me faltava esta.", "uma pessoa não pode ter sossego?", "é só isto que me calha, não é? Deixa-me.", "tu também não. Hoje não."),
  ...f(blunt, "não.", "vai-te embora.", "basta.", "vai à tua vida.", "sai da frente."),
  ...f({ role: "guard" }, "circula."),
  ...f({ kind: "gentleman" }, "creio que não temos nada a tratar."),
  ...f({ kind: "lady" }),
  ...f({ kind: "maid" }, "chamam-me lá em cima."),
  ...f({ kind: "varina" }, "ou compras ou sais-me da luz."),
];

d.part = [
  ...f({}, "bem, vou andando.", "tenho de ir.", "tem cuidado contigo.", "cumprimentos aos teus.", "havemos de falar.", "já te prendi muito.", "vai com cuidado.", "até à próxima.", "ficava, mas o trabalho não espera.", "vai lá, que eu também vou.", "até amanhã, se cá estivermos.", "deixo-te com isso.", "já devem estar a perguntar por mim.", "vou antes que deem pela minha falta.", "é tudo. Passa bem."),
  ...f(devout, "fica com Deus.", "vai com Deus.", "até amanhã, se Deus quiser.", "Nossa Senhora te acompanhe.", "lembra-te de mim nas tuas orações."),
  ...f(talky, "tenho de ir, que eu falava o dia todo, tu conheces-me.", "ai, tenho de fugir! Lembra-me de te contar da minha tia.", "só mais uma coisa, e vou. Não, depois conto-te.", "saudades a todos, mas mesmo a todos.", "passa lá por casa, que ainda agora começámos."),
  ...f(moan, "bem, de volta ao mesmo. Para nós não há descanso.", "não tenho tempo, nunca tenho.", "vou, que ninguém o faz por mim.", "bem, se não nos virmos, é porque morri.", "lá vou eu, por aquelas escadas outra vez."),
  ...f(blunt, "até mais.", "vou indo.", "até logo.", "vou à minha vida.", "adeus."),
  ...f({ kind: "friar" }, "ide em paz, e a paz seja convosco."),
  ...f({ kind: "nun" }),
  ...f({ kind: "maid" }, "se chego tarde, ela esfola-me."),
  ...f({ role: "porter" }, "aquele navio não se descarrega sozinho."),
  ...f({ role: "guard" }),
  ...f({ kind: "beggar" }, "Deus lhe pague, Deus lhe pague."),
  ...f({ kind: "gentleman" }, "um seu criado."),
  ...f({ kind: "lady" }, "apareça lá em casa, quando assentar a poeira."),
  ...f({ kind: "elder" }, "vai, vai. Eu fico aqui sentado."),
  ...f({ kind: "sailor" }, "a maré não espera por ninguém."),
];

d.apology = [
  ...f({}, "falei de mais. Desculpa.", "estive mal, e vim dizer-to.", "perdoa-me. Não estava em mim.", "pensei melhor, e a culpa foi minha.", "nunca o devia ter dito.", "devo-te um pedido de desculpa, e aqui está.", "não quero isto entre nós. Desculpa.", "nem tenho dormido, a pensar nisso."),
  ...f(devout, "confessei-me, e agora digo-to a ti. Perdoa-me.", "pelo amor de Deus, perdoa-me."),
  ...f(talky, "ando para te dizer, já disse a toda a gente: fiz mal.", "a vizinha de baixo disse-me para vir, e aqui estou: desculpa."),
  ...f(moan, "pronto, estive mal. Como se já não me bastasse o resto.", "desculpa. Sou sempre eu quem tem de o dizer."),
  ...f(blunt, "fiz mal.", "desculpa."),
  ...f({ kind: "gentleman" }, "peço-lhe perdão. Excedi-me."),
  ...f({ kind: "lady" }, "fui indelicada, e arrependo-me."),
  ...f({ kind: "friar" }, "falei com ira, e arrependo-me."),
  ...f({ role: "guard" }, "passei das marcas. Sem ressentimentos."),
];

d.forgive = [
  ...f({}, "está esquecido.", "deixa lá. Já dissemos os dois o que chega.", "afinal, não foi nada de mal.", "não se fala mais nisso.", "águas passadas não movem moinhos.", "no teu lugar, tinha feito o mesmo.", "dá cá a mão.", "a vida é curta de mais para andar com isso às costas."),
  ...f(devout, "assim como nós perdoamos a quem nos tem ofendido.", "se Deus perdoa, quem sou eu?"),
  ...f(talky, "ai, anda cá! Já disse a toda a gente que estava esquecido.", "não foi nada, não foi nada. Anda comer, e falamos."),
  ...f(moan, "pronto. Já tenho desgostos de mais para guardar esse.", "eu perdoo. É mais do que me fazem a mim."),
  ...f(blunt, "esquece.", "pronto."),
  ...f({ kind: "elder" }, "na minha idade não se pode ter inimigos."),
  ...f({ kind: "friar" }, "tens o perdão, cá em baixo e lá em cima."),
  ...f({ kind: "lady" }),
];

// Whoever is named here may be standing in front of the speaker, or may be long gone, and may be a man or a woman.
d.scarBad = [
  ...f({}, "não me esqueci do que {who} fez.", "eu sei o que {who} fez, e Deus também.", "o que {who} me fez, ainda o trago comigo.", "tenho boa memória, e {who} está nela.", "entre mim e {who}, isto não acabou.", "ainda vejo aquele dia, com {who}.", "já tive melhor ideia de {who}.", "tu podes perdoar a {who}. Eu não posso."),
  ...f(devout, "rezo para perdoar a {who}. Ainda não consegui.", "Deus há de julgar {who}. Eu só me lembro."),
  ...f(talky, "já contei a toda a gente o que {who} fez, e conto-te a ti.", "pergunta na rua por mim e por {who}."),
  ...f(moan, "havia de ser {who}, não é? Calha sempre a alguém.", "depois de tudo o que aturei, ainda {who}."),
  ...f(blunt, "{who}. Não me esqueço.", "{who} deve-me."),
  ...f({ role: "guard" }, "{who}: lembro-me da cara, e do que veio com ela."),
  ...f({ kind: "beggar" }, "até {who} podia ter dito uma palavra boa."),
];

d.scarGood = [
  ...f({}, "não me esqueço do que {who} fez por mim.", "não há muitos como {who}.", "devo a {who} mais do que sei dizer.", "quando mais ninguém quis, {who} quis.", "por {who} fazia tudo, é a verdade.", "boa alma, {who}.", "lembro-me muitas vezes do que {who} fez.", "foi um bom dia, aquele em que conheci {who}."),
  ...f({ ...devout, h: AWAKE }, "ponho {who} nas minhas orações, todas as noites."),
  ...f(devout, "Deus há de pagar a {who}. Eu não posso."),
  ...f(talky, "digo a toda a gente o que {who} fez, já devem estar fartos.", "alguma vez te contei daquele dia com {who}?"),
  ...f(moan, "hoje ninguém faz nada por ninguém, tirando {who}.", "se não fosse {who}, nem sei."),
  ...f(blunt, "{who} é boa gente.", "{who} esteve comigo."),
  ...f({ kind: "beggar" }, "{who} deu-me pão quando os outros olhavam para o lado."),
  ...f({ kind: "elder" }, "{who} tem mais coração que muitos, e já vi o bastante."),
];

d["aim.peace"] = [
  ...f({}, "tenho de fazer as pazes com {who}.", "já dura há tempo de mais, isto com {who}.", "gostava de ir ter com {who} e pôr tudo em pratos limpos.", "tenho saudades de falar com {who}, para ser franc{o|a}.", "disse coisas a {who} que preferia não ter dito.", "alguém tem de dar o primeiro passo, ou eu ou {who}.", "se vires {who}, diz que perguntei.", "um dia destes vou procurar {who}."),
  ...f(devout, "não posso ir ao altar com isto entre mim e {who}.", "Deus quer-me em paz com {who}, e eu também."),
  ...f(talky, "a minha comadre não me larga: faz as pazes com {who}.", "já tenho pensado no que hei de dizer a {who}."),
  ...f(moan, "hei de ser eu a ir ter com {who}, claro."),
  ...f(blunt, "vou falar com {who}. Está na hora.", "eu e {who} temos de acabar com isto."),
];

d["aim.score"] = [
  ...f({}, "{who} há de me pagar.", "cá se fazem, cá se pagam, e {who} vai aprender.", "com {who} ainda não acabei.", "ainda me vingo de {who}, vais ver.", "um dia {who} há de precisar de mim, e então veremos.", "estou à espera de {who}, e sei esperar.", "{who} julga que me esqueci. Pois que julgue.", "hei de ter de {who} o que me é devido."),
  ...f(devout, "Deus me perdoe o que tenciono fazer a {who}.", "a vingança é do Senhor, mas eu dou-Lhe uma ajuda com {who}."),
  ...f(talky, "conto à cidade toda o que {who} fez, espera e verás.", "ajusto contas com {who} no meio da praça, diante de todos."),
  ...f(moan, "{who} safa-se sempre, e quem paga é gente como eu."),
  ...f(blunt, "{who} vai pagar.", "vou à procura de {who}."),
  ...f({ role: "guard" }, "{who} que não me apareça pela frente, com farda ou sem ela."),
];

d["aim.job"] = [
  ...f({}, "preciso de trabalho. Seja o que for.", "sabes de alguém que precise de gente?", "tenho boas mãos, e estão paradas.", "dizem que nas obras faz falta gente, foi o que ouvi.", "carrego o que for, por uma jorna.", "fui ao estaleiro, e nem levantaram a cabeça.", "não sou de luxos. Diz-me quem precisa de braços.", "se ouvires de alguma coisa, lembra-te de mim."),
  ...f(devout, "São José, arranjai-me uma jorna.", "acendi uma vela por trabalho, e agora peço-te a ti."),
  ...f(talky, "o meu primo conhece um mestre, já lhe pedi duas vezes.", "já perguntei em todas as lojas daqui até ao Rossio."),
  ...f(moan, "querem sempre alguém mais novo.", "sem trabalho, e a renda é a mesma."),
  ...f(blunt, "preciso de trabalho.", "há trabalho?"),
  ...f({ kind: "maid" }, "a casa já não me quer. Quem precisa de uma boa criada?"),
];

d["aim.friend"] = [
  ...f({ h: [10, 22] }, "és a primeira pessoa com quem falo hoje."),
  ...f({ h: [10, 23] }, "não há um sítio onde a gente se junte, à noitinha?"),
  ...f({}, "há muito que ninguém me pergunta como estou.", "nesta rua não conheço vivalma, a sério.", "custa, não ter ninguém com quem estar.", "gostava de ter com quem partilhar um copo, mais nada.", "não queres vir comigo até ali?", "longe da vista, longe do coração, e eu cá sozinh{o|a}."),
  ...f(devout, "falo com Nossa Senhora. Só Ela me ouve.", "depois da missa vão todos juntos, e eu vou para casa."),
  ...f(talky, "falo com as paredes, sabes? E elas não respondem.", "eu falo muito, bem sei. Mas a quem hei de contar?"),
  ...f(moan, "nunca ninguém me bate à porta, nem uma vez.", "todos têm alguém. Eu não mordo, sabes?"),
  ...f(blunt, "dava-me jeito ter companhia.", "conheço pouca gente aqui."),
];

d["aim.work"] = [
  ...f({}, "queria ver aqui {work}, e digo-o a quem quiser ouvir.", "dava uma semana de jorna para ver {work}.", "se falássemos todos, tínhamos {work}.", "ando sempre a dizer: {work}.", "eu cá quero {work}.", "o meu voto é para {work}, e o teu devia ser.", "se me deixassem, mandava fazer {work}.", "pensa bem em fazer {work}. É o único que tem juízo."),
  ...f(devout, "prometi uma vela a Santo António, se vir {work}.", "reza comigo, para vermos {work}."),
  ...f(talky, "já tenho meia rua a falar de fazer {work}.", "deixa-me explicar porque tem de ser {work}."),
  ...f(moan, "há anos que peço {work}, e quem me ouve?"),
  ...f(blunt, "precisamos de fazer {work}.", "{work}. Outra coisa não serve."),
];

d["aim.house"] = [
  ...f({}, "quero um teto meu, é só o que peço.", "tenho o olho num quarto ao pé das arcadas.", "três numa cama, e eu quero melhor.", "a renda vai subir. Tenho de arranjar outra coisa.", "um dia hei de ter uma porta com chave minha.", "sabes de algum quarto vago?", "um quarto com janela. É pedir muito?", "grão a grão enche a galinha o papo: ando a juntar."),
  ...f(devout, "Santo António acha o que se perde. Há de achar-me um quarto.", "se Deus quiser, uma casa minha antes de morrer."),
  ...f(talky, "o sacristão diz que há um andar vago, lá para o Carmo.", "eu digo-te a casa que quero, e como queria a cozinha."),
  ...f(moan, "fazem uma cidade inteira, e nem um quarto para gente como eu.", "o meu quarto mete água, e cada ano pedem mais."),
  ...f(blunt, "preciso de um quarto.", "ando à procura de casa."),
  ...f({ role: "builder" }, "já fiz cem casas, e não moro em nenhuma."),
];

d["aim.fear"] = [
  ...f({ h: [12, 24] }, "não durmo nem mais uma noite cá em baixo."),
  ...f({}, "quero morar lá em cima, longe do rio.", "tenho de me afastar destas paredes, já não aguento.", "um sítio sem terceiro andar. É tudo o que quero.", "ando a pensar na casa da minha irmã, para os lados de Benfica.", "é para o alto que eu vou, ouve o que te digo.", "já vi rio que chegue. Vou-me embora daqui.", "deixa-me só tirar os meus daqui para fora."),
  ...f(devout, "fiz uma promessa, se sair viv{o|a} da Baixa.", "vou para onde haja igreja em cima de rocha."),
  ...f({ ...talky, season: [2, 3, 4, 5, 6, 7, 8] }, "já disse a todos: pelo São Miguel já cá não estou."),
  ...f(talky, "a minha tia mora na Graça, e lá nunca mexeu. Diz ela."),
  ...f(moan, "vão dizer que sou cobarde. Pois que durmam eles aqui."),
  ...f(blunt, "vou para cima.", "aqui não fico."),
];

d["aim.leave"] = [
  ...f({}, "já não tenho nada que me prenda aqui.", "estou fart{o|a} de Lisboa, e Lisboa de mim.", "embarco no primeiro navio que me leve.", "dizem que do outro lado da água se começa de novo.", "ando a juntar para a passagem.", "um dia destes procuras-me e já cá não estou.", "quem não arrisca não petisca.", "esta cidade já levou o melhor de mim."),
  ...f({ to: 1950 }, "vou para o Brasil. Pior não há de ser."),
  ...f({ from: 1955 }, "vou para França, como toda a gente."),
  ...f(devout, "perguntei a Deus se devia ir, e parece-me que disse que sim.", "acendo uma vela em São Roque e vou-me embora."),
  ...f(talky, "não disse a ninguém, só a ti, ao barbeiro e ao padeiro.", "o meu primo escreve que lá as ruas são de… enfim, são ruas."),
  ...f(moan, "dei o corpo a esta cidade, e ela deu-me o quê?", "que arranjem outro para passar fome."),
  ...f(blunt, "vou-me embora.", "já chega. Vou."),
];

d.aimMet = [
  ...f({ h: AWAKE }, "hoje durmo descansad{o|a}, digo-te eu."),
  ...f({}, "ora bem! Até que enfim.", "nunca pensei ver este dia.", "disse que fazia, e fiz.", "pronto. Menos uma coisa na cabeça.", "demorou, mas está feito.", "até cantava, se soubesse.", "por uma vez, correu como eu queria."),
  ...f(devout, "graças a Deus e a Santo António.", "agora vou pagar a promessa. Deus ouviu-me."),
  ...f(talky, "nem adivinhas! Senta-te, que eu conto-te tudo.", "tenho de ir contar isto ao barbeiro."),
  ...f(moan, "até que enfim. E depois disto tudo, não é grande coisa.", "está feito, valha o que valer."),
  ...f(blunt, "feito.", "pronto, já está."),
];

d.aimFailed = [
  ...f({}, "deu em nada, como eu devia ter sabido.", "pronto, acabou. Tentei.", "agora não vale a pena pensar nisso.", "bem podia ter adivinhado.", "tanto trabalho para nada.", "não era para ser.", "há coisas que se largam, e pronto.", "não quero falar disso."),
  ...f(devout, "seja feita a Vossa vontade, é o que vou dizendo.", "Deus escreve direito por linhas tortas."),
  ...f(talky, "conto-te onde correu mal, é uma longa história.", "a minha comadre bem disse desde o princípio, e não se cala."),
  ...f(moan, "é sempre assim. A gente como eu nunca lhe calha nada.", "para que é que eu tento?"),
  ...f(blunt, "falhou.", "não deu."),
];

// Said to nobody: someone alone, thinking aloud, and not in an emergency.
d.mutter = [
  ...f({ h: [14, 20] }, "daqui a pouco querem a ceia."),
  ...f({}, "ora o que é que eu vinha cá fazer?", "onde é que deixei aquilo?", "mais um dia, mais um dia…", "devia ter dito qualquer coisa.", "o que diria a minha mãe…", "tenho de mandar arranjar estes sapatos.", "se ao menos parasse, nem que fosse uma hora…", "aquela parede não está direita, olha que não.", "aquele homem olhou para mim, juro.", "quantos eram? Três? Quatro?", "será que ainda vou a tempo?", "ora, ora, ora…", "não que alguém me pergunte…", "quem diria…"),
  ...f(devout, "Senhor, tende piedade de nós.", "Santa Maria, Mãe de Deus…", "rogai por nós, pecadores, agora e na hora…", "Santo António, onde é que eu pus aquilo?", "Avé Maria, cheia de graça…"),
  ...f(talky, "e devia ter-lhe dito, devia ter-lhe dito logo…", "então eu digo-lhe, e ele diz-me…", "tenho de me lembrar de contar isto no chafariz.", "espera até saberem disto no barbeiro.", "havia uma coisa que eu queria contar a alguém…"),
  ...f(moan, "como se eu não tivesse mais que fazer.", "ai, os meus pés…", "nem uma palavra de agradecimento, nem uma.", "isto nunca mais acaba, nunca mais acaba…", "e a culpa ainda há de ser minha."),
  ...f({ ...blunt, season: COLD }, "frio."),
  ...f(blunt, "pronto.", "hum.", "toca a andar.", "basta disso."),
  ...f(low, "outra vez não, outra vez não…", "ainda está a tremer, ou sou eu?", "longe das paredes…", "meu Deus, o rio…", "para quê, afinal?", "estou tão cansad{o|a} disto tudo."),
  ...f(high, "ora aqui está uma coisa boa.", "lá-lá-lá…", "afinal não foi mau dia."),
  ...f({ role: "porter" }, "com as pernas, com as pernas…"),
  ...f({ role: "builder" }, "duas de cal, uma de areia… ou era ao contrário…"),
  ...f({ role: "shipwright" }, "aquela tábua está um dedo curta. Bem disse."),
  ...f({ role: "guard" }, "mais quatro horas. Quatro horas."),
  ...f({ kind: "friar" }, "Pater noster, qui es in caelis…"),
  ...f({ kind: "nun" }, "a roupa, os doentes, depois vésperas…"),
  ...f({ kind: "sailor" }, "devia ter ficado no mar."),
  ...f({ kind: "galego", to: 1900 }, "ai, Galiza, Galiza… tão verde…"),
  ...f({ kind: "fisherman" }, "o vento não presta para amanhã."),
  ...f({ kind: "elder" }, "conheci um que morava ali. Como se chamava…"),
  ...f({ kind: "beggar" }, "faltam-me uns tostões para um pão, e já lá vai o dia…"),
  ...f({ kind: "maid" }, "a água, o lume, os sapatos dela, a água outra vez…"),
  ...f({ kind: "gentleman" }, "a seis por cento, isso dá… não."),
  ...f({ kind: "lady" }, "francamente, o estado desta bainha."),
  ...f({ kind: "varina" }, "seis vendidas, e a canastra ainda cheia."),
];

d.invite = [
  ...f({}, "anda ver o que se passa com {place}.", "vens comigo ver {place}?", "anda ver {place}, que há muito que ver.", "vou ver {place}. Vens?", "vai toda a gente ver {place}.", "anda ver {place}, que te faz bem.", "nunca foste ver {place}? Então vem comigo.", "vamos ver {place}, tu e eu."),
  ...f(devout, "vamos ver {place}, e paramos a rezar pelo caminho.", "se Deus nos der tempo, vamos ver {place}."),
  ...f(talky, "anda, vamos ver {place}, e vou-te contando tudo pelo caminho.", "prometi levar alguém a ver {place}, e tu és alguém."),
  ...f(moan, "anda ver {place}, que nesta terra não há mais nada.", "não vais querer vir comigo ver {place}, já sei."),
  ...f(blunt, "{place}. Vens?", "anda ver {place}."),
  ...f({ kind: "gentleman" }, "acompanhe-me a ver {place}. Vale a pena."),
  ...f({ kind: "lady" }, "tem de vir ver {place} comigo."),
];

d.inviteYes = [
  ...f({}, "porque não? Vai à frente.", "de boa vontade. O passeio faz-me bem.", "está bem, só desta vez.", "espera que vou buscar o chapéu.", "vá lá, convenceste-me.", "ia mesmo para esses lados.", "o trabalho espera uma hora.", "pensei que nunca mais pedias."),
  ...f(devout, "com a licença de Deus, vou.", "de boa vontade, e rezamos pelo caminho."),
  ...f(talky, "ai, sim! E vais-me contando da tua irmã pelo caminho.", "sim, sim, que tenho tanto para te contar."),
  ...f(moan, "se os meus pés me levarem até lá.", "pronto. Pior do que aqui não há de ser."),
  ...f(blunt, "vamos.", "está bem."),
];

d.inviteNo = [
  ...f({}, "não posso. Hoje não.", "fica para outra vez, tenho muito que fazer.", "gostava, mas estão à minha espera.", "com estes pés, não.", "vai tu. Depois contas-me.", "já vi, obrigad{o|a}.", "nem me atrevo. Já estou atrasad{o|a}.", "pede-me no domingo."),
  ...f(devout, "prometi estar na igreja.", "hoje não. Tenho as minhas orações."),
  ...f(talky, "ai, adorava, mas prometi à minha tia, e ao sacristão…", "não posso, e digo-te porquê, é uma longa história."),
  ...f(moan, "e quem me faz o trabalho, então?", "ver aquilo? Já tenho desgostos que cheguem."),
  ...f(blunt, "não.", "não posso."),
  ...f({ kind: "maid" }),
  ...f({ role: "guard" }, "estou de serviço."),
];

d.habit = [
  ...f({}, "a esta hora costumo vir ver {place}.", "dou sempre a volta para ver {place}, nem sei porquê.", "por esta hora é sempre {place}, comigo.", "não passo um dia sem ver {place}.", "{place} a esta hora: é o melhor do meu dia.", "os pés levam-me a ver {place} sem eu pedir.", "há anos que venho ver {place}.", "visito {place} como quem visita um velho amigo."),
  ...f(devout, "venho ver {place} e rezo uma Avé-Maria, todos os dias.", "depois das orações, é sempre {place}."),
  ...f(talky, "{place} é onde se ouve tudo, e encontro toda a gente.", "vai ver {place} e pergunta por mim, que me conhecem."),
  ...f(moan, "outra vez {place}, que nesta terra não há mais nada.", "só me resta ir ver {place}, e os pés já não dão."),
  ...f(blunt, "vou ver {place}. Todos os dias.", "{place}. Sempre."),
  ...f({ kind: "elder" }, "fico a ver {place} todos os dias, e como fazem tudo mal."),
];

// Ways in and out of a sentence. They belong to a voice, and go only where they fit.
const pieces = (opens, closes) => [...opens.map((t) => [t, "open"]), ...closes.map((t) => [t, "close"])];
const VOICE_PIECES = {
  devout: {
    plain: pieces(["Deus me perdoe,", "por Nossa Senhora,", "Deus é testemunha,", "sabe Deus,"], ["Se Deus quiser.", "Graças a Deus.", "Louvado seja Deus."]),
    grim: pieces([], ["Valha-me Deus.", "Deus nos acuda.", "Deus nos valha."]),
  },
  talkative: {
    plain: pieces(["e digo-te mais,", "cá entre nós,", "nem vais acreditar,", "como eu dizia,", "olha que te digo,"], ["Bico calado.", "Dizia a minha mãe.", "Pergunta por aí."]),
    grim: pieces([], ["Mas tu sabes como é."]),
  },
  complaining: {
    plain: pieces(["ai,", "a meu ver,", "mas enfim,", "para variar,"], ["Enquanto dura."]),
    grim: pieces(["e ainda por cima,"], ["E ninguém quer saber.", "É sempre o mesmo.", "E quem me ouve?"]),
  },
  blunt: {
    plain: pieces(["olha,", "francamente,", "ora,", "pois,"], ["É o que é.", "E mais nada."]),
    grim: pieces([], ["Digam o que disserem."]),
  },
};
const GRIM = ["hunger", "fear", "anger", "tired", "dear", "governor", "edict"];
const LIGHT = ["weather", "work", "proud"];
const REPLIES = ["agree", "disagree", "doubt"];
const SOFT = { devout: "sabe Deus,", talkative: "cá entre nós,", complaining: "ai,", blunt: "ora," }; // these go before an answer of any kind
for (const [voice, { plain, grim }] of Object.entries(VOICE_PIECES)) {
  const add = (intents, list) => {
    for (const intent of intents) for (const [t, part] of list) d[intent].push({ t, part, voice });
  };
  add(GRIM, [...plain.filter(([, part]) => part === "open"), ...grim]);
  add(LIGHT, plain);
  add(["workView"], plain.filter(([, part]) => part === "open"));
  add(REPLIES, [[SOFT[voice], "open"]]);
}
d.mock.push({ t: "ah,", part: "open" });
d.greet.push({ t: "Deus te guarde.", part: "close", voice: "devout" });
d.part.push({ t: "A paz seja contigo.", part: "close", voice: "devout" });

export default d;
