// "The Silent Bell": what the game master gets with the two Christmas maps. Notes, things to find, how each figure talks, and cues (see mods/cues.js).
const L = (en, tr, lt) => ({ en, tr, lt });
const hide = (id, s, n, t = 1) => [id, { s, n, t }]; // things to find are looked up in i18n, so they are written in English here

const NOTES = {
  en: `THE SILENT BELL: first half, about an hour

THE STORY. Every Christmas Eve the bell of Hollybell shows Father Christmas the way. This year the bell's tongue is gone. The Frost Queen, Isolde, had it taken: the bell rings for everyone, but nobody ever invited her. In truth she WAS invited. The letter was never delivered.

BEFORE YOU START
- Hand out minis under Players: Brann, Odo, Wren, Tilda. Erase the ones nobody plays.
- The cues bring their own music. In one room, tap the people icon under Sounds, so that only the TV or your device plays it.
- Rolls: d20. Easy 6, normal 10, hard 14. Children may always try twice.

1. THE SQUARE. Switch to Direct at the top. Cues "1. Opening", then "2. Bram asks for help".
2. LOOKING AROUND. Players tap things to search them.
   Presents: the old letter. It decides the ending, so make sure they get it.
   Snowman: a goblin's mitten.  Sleigh: honey cake, good for wolves.  Stall: a little silver bell.
   Stuck? Play "3. Footprints".
3. ACROSS THE BRIDGE. Brush the fog away. Two wolves (attack +3, damage d6). They are only hungry: honey cake or a kind word (10) is enough.
4. THE TENT. Snik is afraid and confesses. A present or a kind word makes him a guide.
5. TO THE HILL. Tools > Scenes > New scene > Frost Queen's hall. The players' minis come along, and the hall has cues of its own.

6. THE END. Open this village again under Tools > Scenes. Play "7. The bell rings", then "8. On the roof". Have a real present ready under your own table.`,
  tr: `SUSAN ÇAN: birinci yarı, yaklaşık bir saat

HİKÂYE. Her Noel arifesinde Hollybell'in çanı Noel Baba'ya yolu gösterir. Bu yıl çanın tokmağı yok. Onu Buz Kraliçesi Isolde aldırdı: çan herkes için çalıyor, ama onu kimse davet etmedi. Aslında DAVET EDİLMİŞTİ. Mektup yerine hiç ulaşmadı.

BAŞLAMADAN ÖNCE
- Oyuncular menüsünden minileri dağıt: Brann, Odo, Wren, Tilda. Kimsenin oynamadığını sil.
- Anlar kendi müziğini getirir. Aynı odadaysanız Sesler'de insan simgesine dokun; yalnızca TV ya da senin cihazın çalsın.
- Zarlar: d20. Kolay 6, normal 10, zor 14. Çocuklar her zaman iki kez deneyebilir.

1. MEYDAN. Üstten Yönet'e geç. "1. Açılış", sonra "2. Bram yardım istiyor".
2. ETRAFI ARAMA. Oyuncular eşyalara dokunup arar.
   Hediyeler: eski mektup. Sonu o belirler, mutlaka bulsunlar.
   Kardan adam: bir goblin eldiveni.  Kızak: ballı kek, kurtlara iyi gelir.  Tezgâh: küçük gümüş çan.
   Takıldılar mı? "3. Ayak izleri".
3. KÖPRÜNÜN ÖTESİ. Sisi parmağınla aç. İki kurt (saldırı +3, hasar d6). Sadece açlar: ballı kek ya da tatlı bir söz (10) yeter.
4. ÇADIR. Snik korkar ve itiraf eder. Bir hediye ya da tatlı söz onu rehber yapar.
5. TEPEYE. Araçlar > Sahneler > Yeni sahne > Buz Kraliçesi'nin salonu. Oyuncuların minileri de gelir, salonun kendi anları var.

6. SON. Araçlar > Sahneler'den bu köyü yeniden aç. Oynat: "7. Çan çalıyor", ardından "8. Çatıda". Kendi masanızın altında gerçek bir hediye hazır olsun.`,
  lt: `NUTILĘS VARPAS: pirma pusė, apie valandą

ISTORIJA. Kiekvienas Kūčias Hollybell varpas rodo kelią Kalėdų Seneliui. Šiemet dingo varpo šerdis. Ją liepė paimti Ledo karalienė Isolde: varpas skamba visiems, bet jos niekas nepakvietė. Iš tiesų ji BUVO pakviesta. Laiškas nebuvo įteiktas.

PRIEŠ PRADEDANT
- Žaidėjų meniu išdalyk figūrėles: Brann, Odo, Wren, Tilda. Niekieno nežaidžiamas ištrink.
- Akimirkos turi savo muziką. Jei esate viename kambaryje, skiltyje Garsai paliesk žmonių ženklą, kad grotų tik televizorius arba tavo įrenginys.
- Metimai: d20. Lengva 6, įprasta 10, sunku 14. Vaikai visada gali bandyti du kartus.

1. AIKŠTĖ. Viršuje įjunk režisūrą. „1. Pradžia“, tada „2. Bram prašo pagalbos“.
2. PAIEŠKOS. Žaidėjai paliečia daiktus ir juos apieško.
   Dovanos: senas laiškas. Jis lemia pabaigą, tad pasirūpink, kad rastų.
   Sniego senis: goblino pirštinė.  Rogės: medaus pyragas vilkams.  Prekystalis: sidabrinis varpelis.
   Užstrigo? „3. Pėdsakai“.
3. UŽ TILTO. Nubrauk rūką. Du vilkai (ataka +3, žala d6). Jie tik alkani: užtenka pyrago ar gero žodžio (10).
4. PALAPINĖ. Snik išsigąsta ir prisipažįsta. Dovana ar geras žodis padaro jį vedliu.
5. Į KALVĄ. Įrankiai > Scenos > Nauja scena > Ledo karalienės menė. Žaidėjų figūrėlės keliauja kartu, o menė turi savo akimirkas.

6. PABAIGA. Vėl atverk šį kaimą per Įrankiai > Scenos. Paleisk „7. Varpas skamba“, tada „8. Ant stogo“. Po savo stalu turėk tikrą dovaną.`,
};
const NOTES2 = {
  en: `THE SILENT BELL: second half, about an hour

1. THE GATE. Cue "1. The hall". Old Snowbeard (attack +4, damage d8) asks his riddle: cue "2". The answer is YOUR WORD, or a promise. Other clever answers count too. A fight is possible, but he would rather have a hug.
2. INSIDE. Brush the fog away room by room.
   West: her desk (diary), and a table set for guests who never came. The Caroller is there: cue "3". She helps if the family really sings a verse.
   East: the goblins' chest (hot chocolate, heals 8), presents, and Nibs, who is homesick and wants to go along.
3. THE THRONE. Cue "4. The Queen speaks". Now let them talk.
   The old letter: she reads it. Cue "6. The ice melts". No roll needed.
   Without the letter: three good arguments, or rolls of 14, 12 and 10. An invitation for tonight counts as two.
   If they attack: cue "5. The storm". Isolde has 40 hit points, attack +5, damage d8. At half she stops and asks: "Why did you come?"
4. She gives the bell's tongue back. Tools > Scenes > Christmas village, for the end. Put a queen mini by the fire there, so everyone sees that she came.`,
  tr: `SUSAN ÇAN: ikinci yarı, yaklaşık bir saat

1. KAPI. "1. Salon". İhtiyar Karsakal (saldırı +4, hasar d8) bilmecesini sorar: "2". Cevap: SÖZ. Başka akıllıca cevaplar da olur. Dövüşülebilir, ama o bir kucaklaşmayı yeğler.
2. İÇERİSİ. Sisi oda oda aç.
   Batı: çalışma masası (günlük) ve hiç gelmeyen konuklar için kurulmuş sofra. Şarkıcı hayalet orada: "3". Aile gerçekten bir şarkı söylerse yardım eder.
   Doğu: goblinlerin sandığı (sıcak çikolata, 8 can verir), hediyeler ve evini özleyen Nibs. O da gelmek ister.
3. TAHT. "4. Kraliçe konuşuyor". Şimdi bırak konuşsunlar.
   Eski mektup: okur. "6. Buz eriyor". Zar gerekmez.
   Mektup yoksa: üç iyi sebep ya da 14, 12 ve 10 zarları. Bu geceye davet iki sayılır.
   Saldırırlarsa: "5. Fırtına". Isolde 40 can, saldırı +5, hasar d8. Yarıya inince durup sorar: "Neden geldiniz?"
4. Çanın tokmağını geri verir. Son için Araçlar > Sahneler > Noel köyü. Oraya, ateşin yanına bir kraliçe minisi koy ki geldiği görülsün.`,
  lt: `NUTILĘS VARPAS: antra pusė, apie valandą

1. VARTAI. „1. Menė“. Senis Sniegbarzdis (ataka +4, žala d8) užmena mįslę: „2“. Atsakymas: ŽODIS, pažadas. Tinka ir kiti sumanūs atsakymai. Galima kautis, bet jis mieliau apsikabintų.
2. VIDUJE. Nubrauk rūką kambarys po kambario.
   Vakaruose: rašomasis stalas (dienoraštis) ir stalas svečiams, kurie neatvyko. Ten Giesmininkė: „3“. Ji padeda, jei šeima iš tikrųjų padainuoja posmelį.
   Rytuose: goblinų skrynia (karštas šokoladas, gydo 8), dovanos ir namų pasiilgęs Nibs, kuris nori eiti kartu.
3. SOSTAS. „4. Karalienė prabyla“. Dabar leisk jiems kalbėtis.
   Senas laiškas: ji perskaito. „6. Ledas tirpsta“. Mesti nereikia.
   Be laiško: trys geri argumentai arba metimai 14, 12 ir 10. Kvietimas šįvakar verta dviejų.
   Jei puola: „5. Pūga“. Isolde turi 40 gyvybių, ataka +5, žala d8. Likus pusei ji sustoja ir klausia: „Kodėl atėjote?“
4. Ji grąžina varpo šerdį. Pabaigai Įrankiai > Scenos > Kalėdų kaimas. Prie laužo pastatyk karalienės figūrėlę, kad visi matytų ją atvykus.`,
};

export const eve = (at, mini, lang) => ({
  notes: { s: NOTES[lang] || NOTES.en, m: [] },
  hidden: [hide(at.gifts, 'An old letter: For Isolde, on the hill', 6), hide(at.snowman, 'A goblin\'s mitten, full of gingerbread crumbs', 8), hide(at.sleigh, 'A honey cake that smells wonderful', 6), hide(at.stall, 'A little silver bell that hums near magic', 12)],
  cast: [[mini(4), { p: 'Bram runs the tavern of Hollybell. Warm, quick, worried about the children. The tongue of the chapel bell was stolen tonight and she begs for help. She saw small footprints going to the bridge.' }], [mini(5), { p: 'Snik, a small goblin who speaks of himself by name. Frightened and sorry. He stole the tongue of the bell for the Frost Queen, who promised him a warm place to sleep. He has never had a Christmas present.' }]],
  cues: [
    { i: 'e1', mu: 'silent', z: 1, at: [16, 16.4], v: { y: 0.35, e: 0, d: 22, p: 1, l: -1 }, n: L('1. Opening', '1. Açılış', '1. Pradžia'), c: L('The Silent Bell', 'Susan Çan', 'Nutilęs varpas'), u: L('Christmas Eve in Hollybell', 'Hollybell\'de Noel arifesi', 'Kūčios Hollybell kaime'), t: L('Snow is falling on Hollybell. Tonight the chapel bell must ring, so that Father Christmas can find the village through the storm. The tree is lit. The children are waiting. But the bell is silent.', 'Hollybell\'e kar yağıyor. Bu gece şapelin çanı çalmalı ki Noel Baba fırtınada köyü bulabilsin. Ağaç ışıl ışıl. Çocuklar bekliyor. Ama çan susuyor.', 'Hollybell kaime sninga. Šiąnakt turi suskambėti koplyčios varpas, kad Kalėdų Senelis per pūgą rastų kaimą. Eglutė šviečia. Vaikai laukia. Bet varpas tyli.') },
    { i: 'e2', mu: 'village', z: 1, k: 'say', m: mini(4), n: L('2. Bram asks for help', '2. Bram yardım istiyor', '2. Bram prašo pagalbos'), t: L('[afraid] There you are! Somebody has stolen the tongue of the bell. No ringing, no Father Christmas! [tender] Please, look around the square. You have until midnight.', '[afraid] İşte geldiniz! Biri çanın tokmağını çalmış. Çan çalmazsa Noel Baba da gelmez! [tender] Lütfen meydana bir bakın. Gece yarısına kadar vaktiniz var.', '[afraid] Pagaliau! Kažkas pavogė varpo šerdį. Nebus skambesio, nebus ir Kalėdų Senelio! [tender] Prašau, apsidairykite aikštėje. Turite laiko iki vidurnakčio.') },
    { i: 'e3', z: 2, at: [10.6, 14.6], n: L('3. Footprints', '3. Ayak izleri', '3. Pėdsakai'), t: L('Small footprints lead from the chapel, past the snowman and over the bridge. Whoever made them was in a hurry, and was eating gingerbread.', 'Küçük ayak izleri şapelden çıkıyor, kardan adamın yanından geçip köprüye gidiyor. Her kiminse acelesi varmış ve zencefilli kurabiye yiyormuş.', 'Nuo koplyčios, pro sniego senį ir per tiltą veda maži pėdsakai. Kas juos paliko, labai skubėjo ir valgė meduolį.') },
    { i: 'e4', mu: 'sorrow', z: 2, at: [17.1, 15.7], k: 'note', n: L('4. The old letter', '4. Eski mektup', '4. Senas laiškas'), h: L('For Isolde, on the hill', 'Tepedeki Isolde\'ye', 'Isoldei, ant kalvos'), t: L('Dear Isolde,\n\nChristmas is no Christmas when somebody sits alone. Come and eat with us. Your chair is the one by the fire, and we will keep it free.\n\nEverybody in Hollybell\n\n(On the back, in another hand: Could not deliver. The snow was too deep.)', 'Sevgili Isolde,\n\nBiri yalnız otururken Noel, Noel olmaz. Gel, bizimle ye. Ateşin yanındaki sandalye senin, onu boş tutacağız.\n\nTüm Hollybell halkı\n\n(Arkada, başka bir el yazısıyla: Teslim edilemedi. Kar çok derindi.)', 'Miela Isolde,\n\nKalėdos ne Kalėdos, kai kas nors sėdi vienas. Ateik pavalgyti su mumis. Tavo kėdė prie ugnies, ją paliksime laisvą.\n\nVisas Hollybell kaimas\n\n(Kitoje pusėje, kita ranka: Nepavyko įteikti. Sniegas buvo per gilus.)') },
    { i: 'e5', mu: 'tension', z: 3, at: mini(6), n: L('5. Wolves', '5. Kurtlar', '5. Vilkai'), s: 'owl', t: L('Two wolves step out between the trees, thin and white with snow. They do not growl. They sniff at your bags.', 'Ağaçların arasından iki kurt çıkıyor, zayıf ve karla kaplı. Hırlamıyorlar. Çantalarınızı kokluyorlar.', 'Iš medžių išeina du vilkai, liesi ir apsnigti. Jie neurzgia. Jie uosto jūsų krepšius.') },
    { i: 'e6', mu: 'mystery', z: 4, k: 'say', m: mini(5), n: L('6. Snik confesses', '6. Snik itiraf ediyor', '6. Snik prisipažįsta'), t: L('[afraid] Do not hurt Snik! Snik only carried it! The Frost Queen wanted the tongue of the bell. [sad] She lives on the hill. She has not laughed for a hundred years.', '[afraid] Snik\'e vurmayın! Snik onu sadece taşıdı! Çanın tokmağını Buz Kraliçesi istedi. [sad] Tepede oturuyor. Yüz yıldır hiç gülmedi.', '[afraid] Neskriauskite Sniko! Snik tik nunešė! Varpo šerdies norėjo Ledo karalienė. [sad] Ji gyvena ant kalvos. Ji nesijuokė šimtą metų.') },
    { i: 'e7', mu: 'christmas', z: 6, at: [16, 16.4], v: { y: 0.2, e: 0, d: 17, p: 1, l: -1 }, md: 5, s: 'bell', n: L('7. The bell rings', '7. Çan çalıyor', '7. Varpas skamba'), c: L('Merry Christmas!', 'Mutlu Noeller!', 'Linksmų Kalėdų!'), u: L('The bell of Hollybell rings again', 'Hollybell\'in çanı yine çalıyor', 'Hollybell varpas vėl skamba'), t: L('The bell rings out over the snow. Doors open, and everybody comes to the tree. By the fire stands a chair that was empty for a hundred years. Tonight somebody is sitting in it.', 'Çanın sesi karın üstünde yankılanıyor. Kapılar açılıyor, herkes ağacın yanına geliyor. Ateşin başında yüz yıldır boş duran bir sandalye var. Bu gece orada biri oturuyor.', 'Varpo garsas sklinda virš sniego. Atsiveria durys, ir visi renkasi prie eglutės. Prie ugnies stovi kėdė, šimtą metų buvusi tuščia. Šiąnakt joje kažkas sėdi.') },
    { i: 'e8', z: 6, at: [16, 15.6], v: { y: 0.1, e: 0, d: 13, p: 1, l: -1 }, s: 'sleigh', n: L('8. On the roof', '8. Çatıda', '8. Ant stogo'), t: L('Hush. Little bells, high above the clouds. Something lands on the roof: hooves, and a deep laugh. And when you look under the tree, there are presents that were not there before. One of them has your name on it.', 'Şşş. Bulutların üstünden küçük çan sesleri. Çatıya bir şey konuyor: toynaklar ve tok bir kahkaha. Ağacın altına bakınca, az önce orada olmayan hediyeler görüyorsunuz. Birinin üstünde senin adın yazıyor.', 'Ša. Aukštai virš debesų skamba varpeliai. Kažkas nusileidžia ant stogo: kanopos ir sodrus juokas. O po eglute guli dovanos, kurių ką tik nebuvo. Ant vienos užrašytas tavo vardas.') },
  ],
});

export const hall = (at, mini, lang) => ({
  notes: { s: NOTES2[lang] || NOTES2.en, m: [] },
  hidden: [hide(at.desk, 'Her diary. The last line: Christmas again, and again no letter for me.', 8, 0), hide(at.chest, 'A flask of hot chocolate: heals 8 hit points', 8), hide(at.pile, 'A present: To my first guest, if one ever comes', 10), hide(at.bare, 'A paper star with a name on it: Isolde, aged seven', 10), hide(at.sleigh, 'A warm blanket that keeps out any frost', 8)],
  cast: [[mini(0), { p: 'Old Snowbeard, a giant made of snow who guards the door. Slow, solemn and secretly lonely. He asks one riddle: what must you give away before you can keep it? The answer is your word. He never gives the answer away, only hints.' }], [mini(1), { p: 'The Caroller, a gentle ghost who sang here every Christmas until the queen forbade music. Whispers. She longs to hear a carol. If somebody sings, she tells that the queen believes nobody ever invited her.' }], [mini(2), { p: 'Nibs, a tiny homesick goblin, cousin of Snik. Cheerful when somebody is kind. Wants to see a Christmas tree with lights.' }], [mini(3), { p: 'Isolde, the Frost Queen. Proud, cold and polite, and deeply hurt: the bell rang for everybody and nobody ever invited her. She keeps the tongue of the bell. She softens when she hears that a letter was written to her, or when somebody invites her and means it.' }]],
  cues: [
    { i: 'h1', mu: 'wonder', z: 1, at: [16, 22.6], v: { y: 0.15, e: 0, d: 19, p: 1, l: -1 }, n: L('1. The hall', '1. Salon', '1. Menė'), c: L('The Frost Queen\'s Hall', 'Buz Kraliçesi\'nin Salonu', 'Ledo karalienės menė'), u: L('Nobody has laughed here for a hundred years', 'Burada yüz yıldır kimse gülmedi', 'Čia šimtą metų niekas nesijuokė'), t: L('Dark walls rise out of the snow. No music. No smell of baking. In front of the door stands a snowman as tall as a house. Then he turns his head.', 'Karın içinden karanlık duvarlar yükseliyor. Müzik yok. Kurabiye kokusu yok. Kapının önünde ev kadar bir kardan adam duruyor. Sonra başını size çeviriyor.', 'Iš sniego kyla tamsios sienos. Jokios muzikos. Jokio pyragų kvapo. Prie durų stovi namo aukščio sniego senis. Ir tada jis pasuka galvą.') },
    { i: 'h2', z: 1, k: 'say', m: mini(0), n: L('2. The riddle', '2. Bilmece', '2. Mįslė'), t: L('Halt. Nobody comes in who cannot answer. What must you give away before you can keep it?', 'Durun. Cevap veremeyen içeri giremez. Nedir o ki, tutmak için önce vermen gerekir?', 'Stokite. Kas neatsakys, tas neįeis. Ką pirma turi duoti, kad galėtum laikytis?') },
    { i: 'h3', mu: 'sorrow', z: 2, k: 'say', m: mini(1), n: L('3. The Caroller', '3. Şarkıcı', '3. Giesmininkė'), t: L('[whispering] I sang here every Christmas, until she forbade it. [sad] It is so quiet now. Sing me one verse, and I will tell you what hurts her.', '[whispering] Her Noel burada şarkı söylerdim, ta ki o yasaklayana dek. [sad] Artık öyle sessiz ki. Bana bir kıta söyleyin, ben de size onu neyin üzdüğünü anlatayım.', '[whispering] Kasmet per Kalėdas čia giedojau, kol ji uždraudė. [sad] Dabar taip tylu. Padainuokite man vieną posmelį, ir pasakysiu, kas ją skaudina.') },
    { i: 'h4', mu: 'mystery', z: 3, k: 'say', m: mini(3), n: L('4. The Queen speaks', '4. Kraliçe konuşuyor', '4. Karalienė prabyla'), t: L('[proud] So it is quiet at last. A hundred years that bell rang for everybody. [sad] Never for me. Not one of you ever asked me to come.', '[proud] Demek sonunda sessizlik. O çan yüz yıl herkes için çaldı. [sad] Benim için hiç çalmadı. Hiçbiriniz beni bir kez olsun çağırmadınız.', '[proud] Pagaliau tylu. Šimtą metų tas varpas skambėjo visiems. [sad] Tik ne man. Nė vienas iš jūsų manęs nepakvietė.') },
    { i: 'h5', mu: 'boss', z: 3, at: [16, 11], v: { y: 0.2, e: 0, d: 19, p: 1, l: 0 }, s: 'thunder', n: L('5. The storm', '5. Fırtına', '5. Pūga'), t: L('The doors slam shut. Frost races over the floor, and the air is full of splinters of ice.', 'Kapılar çarparak kapanıyor. Kırağı yerde hızla yayılıyor, hava buz kıymıklarıyla doluyor.', 'Durys užsitrenkia. Šerkšnas bėga grindimis, o ore sukasi ledo šukės.') },
    { i: 'h6', mu: 'wonder', z: 3, k: 'say', m: mini(3), s: 'magic', n: L('6. The ice melts', '6. Buz eriyor', '6. Ledas tirpsta'), t: L('[surprised] You did ask me. It was only the snow that kept your letter. [tender] Here, take the tongue of the bell. And... is my chair still free?', '[surprised] Beni çağırmışsınız. Mektubunuzu alıkoyan yalnızca karmış. [tender] Alın, çanın tokmağı sizin. Peki... sandalyem hâlâ boş mu?', '[surprised] Jūs mane kvietėte. Laišką sulaikė tik sniegas. [tender] Štai, imkite varpo šerdį. O... ar mano kėdė dar laisva?') },
  ],
});
