# Ostrov Prduch

Prototyp podle `princip.txt`: rovný izometrický ostrov z barevných stavebnicových dílků a osm ovladatelných trosečníků.

## Jak si zahrát

Ve Windows dvakrát klikněte na **spustit.bat**. Hra se připraví a otevře v prohlížeči. Okno spouštěče ponechte otevřené. Po ukončení hraní jej zavřete.

Je potřeba Node.js 20.12 nebo novější. Při prvním spuštění se stáhnou knihovny; další spuštění fungují i bez internetu. Všechny herní objekty se kreslí přímo v programu.

Pro mobil použijte adresu vypsanou ve spouštěči jako „Mobil na stejne Wi-Fi“. Počítač i mobil musí být ve stejné místní síti a počítač musí běžet. Pokud se Windows zeptá na přístup do sítě, povolte jej pro vaši soukromou síť. Číslo mapy je uložené v adrese, například `http://localhost:4173/?mapa=2406`.

## Ovládání

Kliknutím na název **OSTROV PRDUCH** v horní liště otevřete v levém panelu informace o mapě: velikost, rozlohu souše, počty trosečníků, zvířat, šelem, budov a parcel i celkovou kapacitu skladů. V tomto pohledu je také číslo mapy, kopírování odkazu a tlačítko pro nový ostrov. Přehled se průběžně aktualizuje a na mobilu automaticky otevře postranní panel.

- Tažení pravým tlačítkem myši nebo dvěma prsty současně: posun mapy. Levé tlačítko a jeden prst slouží k výběru. Krátké pravé kliknutí zadá vybrané postavě akci; tažení žádný příkaz nevydá.
- Kolečko, tlačítka + / − nebo dva prsty: přiblížení.
- Kliknutí na objekt: jeho popis a souřadnice v deníku vlevo. Na mobilu se deník otevře automaticky.
- Šipky nebo WASD: posun. Home nebo domeček: celý ostrov. + / −: přiblížení.
- Přehledová mapka: kliknutím přesunete pohled.
- Levý panel: informace pouze o objektu vybraném na mapě.
- Kliknutí na samotné políčko ukáže i všechny volné předměty na jeho zemi, s ikonkami a počty. Hromádky na stejném políčku se sčítají a přehled se aktualizuje při odnášení; není potřeba trefit konkrétní kládu nebo kámen.
- Mřížka: zobrazení políček. Pauza: zastavení zvířat a vln.
- „Objevit jiný ostrov“: jiná mapa. Tlačítko Zpět v prohlížeči vrátí předchozí mapu.

Pro připomínku stačí napsat číslo mapy, název objektu a jeho políčko, například „mapa 2406, borovice [12, 18] je moc malá“. Číslo mapy určuje terén a počáteční rozmístění objektů. Zvířata se během prohlížení procházejí, proto se jejich poloha mění.

## Co je hotové

Moře, mělčiny, písečná pláž, tráva, jezírko, borovice a duby, bobulové keře, kámen, železo, uhlí a zlato. Ostrov má 84 × 84 políček, přibližně dvojnásobnou délku a šířku a čtyřnásobnou plochu původní mapy. Na pobřeží leží ztroskotaná loď. Terén je rovný, výška stavebnicových dílků je pouze výtvarný efekt.

Ovce, divočáci a jeleni se procházejí po ostrově a prchají před bdělými dospělými šelmami. Vlk, medvěd, tygr a jaguár loví zvěř; ulovené zvíře zmizí z mapy. Šelma 10 sekund požírá kořist a potom **2 minuty spí**: leží s bublinkou **Zzzz**, nehýbe se, neloví a neútočí na lidi. Po probuzení může znovu lovit. Každý druh šelmy začíná samcem a samicí poblíž sebe, celkem je na mapě osm šelem, dál od přistání.

Zvířata jsou složená z drobnějších prostorových dílů se zkosenými hranami a izometrickým světlem. Ovečky mají členitou vlnu, berani rohy, jeleni paroží, divočáci štětiny a kly; šelmy se liší stavbou těla, ocasem a kresbou srsti. Laně a kolouši jsou bez paroží, jehňata bez beraních rohů. Zvířata se natáčejí do osmi směrů. Při chůzi střídají nohy, při útěku a lovu mají delší běžecký krok. Šelmy při toulání chodí pomaleji než při lovu. Před spánkem postupně složí nohy, sníží tělo a zavřou oči; při probuzení zase vstanou. Ve spánku lehce dýchají. Animace kroku odpovídá uražené vzdálenosti, při stání se zastaví a pauza zmrazí i lehání a vstávání. Modely a sdílené sady animačních snímků vznikají v `src/animal-art.ts`; nejsou potřeba externí obrázky. Chování zvířat zůstává oddělené od jejich vzhledu.

Samci a samice jsou i mezi běžnými zvířaty. Dospělý samec a samice stejného druhu ve vzdálenosti do 1,6 políčka mohou mít **jedno mládě za 5 minut**; první interval běží od začátku hry a po páření se obnoví oběma rodičům. Při páření se u obou na 5 sekund objeví bublina se srdíčkem. Mládě se narodí přibližně za minutu, i když se rodiče mezitím rozejdou. Samice ukazuje odpočet do narození; pokud v okolí není volná souš, porod počká na bezpečné místo. Při připravenosti hledají blízkého partnera. Spící šelmy a mláďata se nepáří. Mládě vznikne na volné dosažitelné souši u rodičů, postupně roste a **za 2 minuty dospěje**. Malé šelmy do dospění neloví ani neútočí. Mláďata se drží poblíž matky, pokud to cesta dovolí. Samice jelena nemá paroží; samci ho získají až v dospělosti. Detail zvířete ukazuje pohlaví, mládě/dospělost, činnost a zbývající čas růstu nebo spánku. Přehled mapy počítá také mláďata. Pauza zastaví pohyb, spánek, rozmnožování i dospívání.

**Ochrana skupinou:** dva živí trosečníci do vzdálenosti 3 políček od sebe jsou chránění. Šelmy na ně neútočí a drží se od nich dál. Samotáře v dosahu mohou napadnout a ubrat mu zdraví; příchod dalšího člověka zastaví další útoky. Mrtvý člověk ochranu neposkytuje. Zdraví začíná na 100, při 0 se trosečník ihned znovu objeví na svém počátečním místě u lodi se zdravím 100 a bez předchozího pokynu. Pro inventář se zaznamená přesná poloha úmrtí a kopie nesených předmětů; oživený člověk má prázdný inventář. Předměty zůstávají v bedýnce, kterou lze vybrat trosečníkem. Zdraví a ochrana jsou uvedené v panelu. Obnovení stránky zahájí nové dobrodružství. Brnění a šavle jsou zatím vzhled postav; aktivní obrana zbraněmi přijde v další etapě.

Jména na mapě i v detailu odpovídají pohlaví a věku: jelen / laň / kolouch, beran / ovečka / jehně, divočák / bachyně / sele; dále vlk / vlčice, medvěd / medvědice a tygr / tygřice. Po dospění vybraného mláděte se název automaticky změní.

Na břehu poblíž lodi se objeví Jáchym jako ninja se dvěma šavlemi, Kryštof a Štěpa v brnění, Éďa s krátkými světlými vlasy, kulatou hlavou a fialovým trikem a Anička s dlouhými světlými vlasy a dlouhými modrými šaty. Kliknutím na postavičku na mapě zobrazíte její informace, zdraví a akce v levém panelu. Potom klikněte na volné místo na souši. Panáček vyhledá cestu kolem stromů, keřů, skal, nerostů a vody. Trasu uvidíte na mapě, stav a políčko se průběžně aktualizují v panelu.

Nové kliknutí změní cíl. Nedostupný cíl ponechá předchozí platnou cestu. Na mobilu zavřete panel tlačítkem **Vybrat cíl na mapě** a klepněte na zem. **Zastavit na nejbližším políčku** dokončí právě probíhající krok. Escape nebo křížek v panelu zruší výběr panáčka; zadanou cestu dokončí.

Panáčci a zvířata zatím mohou procházet stejnými políčky. Pauza v pravém panelu zastaví zvířata, šelmy, jejich útoky a moře; panáčci plní pokyny i při pozastaveném okolí. Po načtení stránky nebo změně ostrova se panáčci vrátí na začátek. Další potřeby a léčení přijdou v dalších etapách.

## Práce, stavění a předměty

Nová parcela se vyznačí pouze nízkými kamennými základy na zemi, shodně pro dům, sklad i věž. Uvnitř je vidět každé zabrané políčko (2 × 2, 3 × 3 nebo 1 × 1). Stěny a sloupy začnou růst až při stavění; předem nad parcelou nestojí žádný rám.

Posádku nově doplňují Justýnka s dlouhými hnědými vlasy, zeleným trikem a modrými kraťasy, Mirunka s krátkými hnědými vlasy a červenými šaty a Lída s dlouhými světlými vlasy a růžovými šaty. Všech osm postav má vlastní příběh a lze je ovládat stejně jako původní posádku.

Nově lze postavit **strážní věž za 2 dřeva a 2 kameny**. Vzorem je dětská LEGO stavba: hnědé zakřivené sloupy, zelená podlážka, ochoz se zábradlím, růžové detaily a žlutá vlajka. Věž používá běžnou parcelu a 12 sekund práce po dodání materiálu. Zatím nemá bojové bonusy, sklad ani místa k ukrytí. Grafika zachovává izometrii; postavičky mají žluté hlavičky a stavby výraznější spoje, kulaté výstupky a plastové odlesky.

U vybraného trosečníka nastavte akci: Pohyb, Pokácat strom, Vytěžit kámen, Zabít zvíře, Vytěžit nerost, Stavět, Nosit předměty nebo Automatika. Pracovní režim vyhledá nejbližší dosažitelný cíl; pravým kliknutím na vhodný objekt zadáte konkrétní cíl i příslušnou akci. Šelmy lovit nelze. Práce trvá 4 sekundy, těžba nerostu 8 sekund. Strom vytvoří na svém místě přesně 5 jednotlivých klád, kámen, nerost nebo lovené zvíře 3 kusy odpovídajícího zboží. Vytěžené kusy zůstávají na zemi, dokud je někdo nevyzvedne. Po kliknutí na sklad nebo vrak uvidíte v levém panelu pouze jeho vlastní obsah a kapacitu.

Postava unese nejvýše **2 kusy včetně nástrojů**. Sekera a jedna kláda tedy vyčerpají obě místa. Každý kus má samostatný obrázek v ruce, na zemi nebo u rozestavěné budovy. Skrytý je pouze obsah skladu; dodané stavební suroviny se po dokončení zabudují do budovy. Nosič s akcí **Nosit předměty** nejprve vrátí své nástroje do dostupného skladu, případně je odloží na zem, a potom přenáší až dva kusy. Přednost mají potřebné suroviny pro stavby, zbytek odnáší do skladu. Umí materiál vyzvednout i ze skladu a donést ho na stavbu. Pravým kliknutím na ležící předmět zadáte přenášení konkrétní hromádky; levým zobrazíte její obsah.

Pro novou parcelu otevřete ikonu kladiva nad levým menu a vyberte Dům, Skladiště nebo Strážní věž. Potom pohybujte myší nad mapou: náhled ukazuje všechna obsazená políčka zeleně, překážky červeně. Levým kliknutím potvrdíte pouze celé volné místo. Pravé tlačítko nebo Escape umisťování zruší. Dům zabírá 2 × 2 políčka, sklad 3 × 3 a věž 1 × 1. Kontrolují se i postavy, jejich cesty, zvířata, voda a ostatní stavby. Vznikne pouze parcela s 0 %. Dům stojí 2 dřeva a 1 kámen, sklad 3 dřeva a 2 kameny. Materiál se musí fyzicky donést ze skladu nebo ze země. U parcely je vidět každý dodaný kus; žádné zásoby se nepřesouvají automaticky. Po zajištění materiálu stavba vyžaduje 12 sekund práce po příchodu dělníka, více dělníků přispívá současně. Stavitelé i nosiči přicházejí k dostupnému okraji celého půdorysu.

Levé tlačítko myši vybírá a zobrazuje informace. S vybraným člověkem pravé tlačítko zadá akci podle cíle: strom = kácet, kámen = těžit kámen, nerost = těžit nerost, běžné zvíře = lovit, parcela = stavět, bedýnka = vyzvednout předměty, volné místo = dojít tam. Pro sekeru nebo krumpáč si postava nejdřív dojde do skladu a potom pokračuje ke konkrétnímu zvolenému cíli. Pravé kliknutí zachová výběr postavy. Bez vybrané postavy nic nezadá.

Kliknutím na parcelu nebo hotovou stavbu otevřete její detail s tlačítkem **Zbourat stavbu** a přesným přehledem vrácených surovin. Bourání proběhne hned a vrátí **polovinu stavebního materiálu**, u rozestavěné budovy pouze polovinu už dodaných kusů. Každý druh se zaokrouhluje dolů: hotový sklad za 3 dřeva a 2 kameny vrátí 1 dřevo a 1 kámen; prázdná parcela nevrátí nic. Materiál zůstane viditelně na zemi na původním políčku stavby. Obsah bouraného skladu se vysype celý, schovaní lidé vyjdou ven a související pracovní úkoly se zruší bez ztráty neseného nákladu. Půdorys se uvolní; vrácené předměty je před novou stavbou potřeba odnést. Vrak se nebourá.

Vybranému člověku klikněte pravým tlačítkem na dokončený dům: dojde k němu a schová se. Dům má dvě místa včetně rezervací pro příchozí. Uvnitř je člověk chráněný před šelmami a nepracuje. V panelu zvolte Vyjít z domu nebo jinou akci, aby vyšel ven.

Dům vychází z dětské LEGO předlohy: světlé kostkové stěny, plochá modrozelená střecha s výstupky a velké hnědé dveře s proskleným horním dílem. Zachovává izometrický pohled a při stavění mu postupně rostou stěny.

Vytěžené dřevo a kámen putují přednostně přímo na nejbližší dosažitelnou rozestavěnou budovu, která je potřebuje. Postava na místě předá jen chybějící množství. Zbytek může odnést na další stavbu a potom do skladu. To funguje i při plném skladu; nástroje si postava ponechá. Pokud zásobování mezitím dokončí někdo jiný, nosič si najde jiný cíl.

Stavitel potřebuje kladivo. Ve vraku jsou od začátku dvě kladiva, dvě sekery a dva krumpáče; kapacita vraku je 6 předmětů. Pro nástroj se chodí do skladu nebo na místo, kde leží odložený. Po smrti zůstane spolu s nákladem na zemi. Kácení, těžba a stavění mají animovaný pohyb nástroje pouze při skutečné práci. Dvě ruce zobrazují přesně dva nesené kusy, včetně kombinací nástroje a suroviny nebo dvou různých surovin.

Automatika přednostně zásobuje parcely, vyzvedává vytěžené kusy, získává chybějící materiál a pomáhá stavět. Náklad i nástroje po smrti zůstanou jako jednotlivé předměty na přesném místě úmrtí. Před schováním do domu postava odloží své předměty venku. Stavby, zásoby a náklad se zatím neukládají mezi obnoveními stránky.

Ve vraku je od začátku sklad s kapacitou 6 jednotlivých předmětů: dvě sekery, dva krumpáče a dvě kladiva. Každý dokončený sklad má dalších 50 míst. Nástroje jsou fyzické předměty: dřevorubec jde pro sekeru, těžař kamene nebo nerostů pro krumpáč a stavitel pro kladivo. Pokud je nástroj u jiného člověka, čeká. Při změně práce nepotřebný nástroj vrací do skladu; plný sklad přijme jen tolik nákladu, kolik se vejde, zbytek zůstává u člověka. Při nedostatku materiálu dělník čeká na zásobování parcely. Pro začátek označte parcelu skladu a zapněte automatiku.

Levý panel zobrazuje vždy jen objekt vybraný kliknutím na mapu. U člověka ukazuje zdraví, příběh, náklad, akce a ochranu; u zvířete popis a činnost; u skladu jeho obsah a kapacitu; u domu obyvatele a tlačítka pro jejich odchod. Seznam postav, vrstvy ani plovoucí karta se nezobrazují. Křížek zruší výběr. Objekty se přepínají na mapě, panel nemá posuvník.

Panel políčka ukazuje souřadnice a druh terénu; při výběru člověka také tlačítko **Poslat sem**. Stavební nabídka je výhradně pod ikonou kladiva nad levým menu, kde vidíte cenu, půdorys a vlastnosti budov. Vedle kladiva je ikona přehledu mapy. Nedostatek materiálu nebrání označení parcely, dělník počká na její zásobování. Akce postavy zůstávají přímo tlačítky, bez rozbalovacích seznamů.
Kliknutí na dlaždici nikdy neotevírá modální okno. Na mobilu se zobrazí levé menu bez ztmavení a blokování zbytku mapy, takže lze rovnou vybrat další dlaždici.

## Vývoj

```sh
npm ci
npm run dev
```

Vývojový server má automatické obnovení po úpravách a běží na portu 5173. Spouštěč používá sestavenou verzi na portu 4173 (případně následujícím volném portu).

```sh
npm run build
npx playwright install chromium --only-shell
npm test
```

Použité technologie: TypeScript, Phaser 3, Vite. Mapa je deterministická podle čísla 1–999999 v parametru `mapa`. Kód je rozdělen na generování světa (`src/world.ts`), kreslení dílků (`src/art.ts`), mapu a ovládání (`src/game.ts`) a rozhraní (`src/main.ts`, `src/style.css`).
