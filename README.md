# Ostrov Prduch

Prototyp podle `princip.txt`: rovný izometrický ostrov z barevných stavebnicových dílků a pět ovladatelných trosečníků.

## Jak si zahrát

Ve Windows dvakrát klikněte na **spustit.bat**. Hra se připraví a otevře v prohlížeči. Okno spouštěče ponechte otevřené. Po ukončení hraní jej zavřete.

Je potřeba Node.js 20.12 nebo novější. Při prvním spuštění se stáhnou knihovny; další spuštění fungují i bez internetu. Všechny herní objekty se kreslí přímo v programu.

Pro mobil použijte adresu vypsanou ve spouštěči jako „Mobil na stejne Wi-Fi“. Počítač i mobil musí být ve stejné místní síti a počítač musí běžet. Pokud se Windows zeptá na přístup do sítě, povolte jej pro vaši soukromou síť. Číslo mapy je uložené v adrese, například `http://localhost:4173/?mapa=2406`.

## Ovládání

- Tažení myší nebo jedním prstem: posun mapy.
- Kolečko, tlačítka + / − nebo dva prsty: přiblížení.
- Kliknutí na objekt: jeho popis a souřadnice v deníku vlevo. Na mobilu se deník otevře automaticky.
- Šipky nebo WASD: posun. Home nebo domeček: celý ostrov. + / −: přiblížení.
- Přehledová mapka: kliknutím přesunete pohled.
- Zaškrtávátka v deníku: skrytí a zobrazení skupin objektů.
- Mřížka: zobrazení políček. Pauza: zastavení zvířat a vln.
- „Objevit jiný ostrov“: jiná mapa. Tlačítko Zpět v prohlížeči vrátí předchozí mapu.

Pro připomínku stačí napsat číslo mapy, název objektu a jeho políčko, například „mapa 2406, borovice [12, 18] je moc malá“. Číslo mapy určuje terén a počáteční rozmístění objektů. Zvířata se během prohlížení procházejí, proto se jejich poloha mění.

## Co je hotové

Moře, mělčiny, písečná pláž, tráva, jezírko, borovice a duby, bobulové keře, kámen, železo, uhlí a zlato. Ostrov má 84 × 84 políček, přibližně dvojnásobnou délku a šířku a čtyřnásobnou plochu původní mapy. Na pobřeží leží ztroskotaná loď. Terén je rovný, výška stavebnicových dílků je pouze výtvarný efekt.

Ovce, divočáci a jeleni se procházejí po ostrově a prchají před šelmami. Vlk, medvěd, tygr a jaguár loví zvěř; ulovené zvíře zmizí a počty v průzkumnickém deníku se aktualizují. Šelma potom 10 sekund požírá kořist. V každé mapě začíná jedna šelma od každého druhu, celkem čtyři, dál od přistání. Na přehledové mapce jsou označené červeně. V detailu zvířete je vidět jeho aktuální činnost.

**Ochrana skupinou:** dva živí trosečníci do vzdálenosti 3 políček od sebe jsou chránění. Šelmy na ně neútočí a drží se od nich dál. Samotáře v dosahu mohou napadnout a ubrat mu zdraví; příchod dalšího člověka zastaví další útoky. Mrtvý člověk ochranu neposkytuje. Zdraví začíná na 100, při 0 se trosečník ihned znovu objeví na svém počátečním místě u lodi se zdravím 100 a bez předchozího pokynu. Pro inventář se zaznamená přesná poloha úmrtí a kopie nesených předmětů; oživený člověk má prázdný inventář. Předměty zůstávají v bedýnce, kterou lze vybrat trosečníkem. Zdraví a ochrana jsou uvedené v panelu. Obnovení stránky zahájí nové dobrodružství. Brnění a šavle jsou zatím vzhled postav; aktivní obrana zbraněmi přijde v další etapě.

Na břehu poblíž lodi se objeví Jáchym jako ninja se dvěma šavlemi, Kryštof a Štěpa v brnění, Éďa s krátkými světlými vlasy, kulatou hlavou a fialovým trikem a Anička s dlouhými světlými vlasy a dlouhými modrými šaty. V záložce **Osadníci** vyberte jméno (pohled se k postavě přiblíží), nebo klikněte na postavičku. Potom klikněte na volné místo na souši. Panáček vyhledá cestu kolem stromů, keřů, skal, nerostů a vody. Trasu uvidíte na mapě, stav a políčko se průběžně aktualizují v panelu.

Nové kliknutí změní cíl. Nedostupný cíl ponechá předchozí platnou cestu. Na mobilu zavřete panel tlačítkem **Vybrat cíl na mapě** a klepněte na zem. **Zastavit na nejbližším políčku** dokončí právě probíhající krok. Escape nebo záložka Průzkum zruší výběr panáčka; zadanou cestu dokončí.

Panáčci a zvířata zatím mohou procházet stejnými políčky. Pauza v pravém panelu zastaví zvířata, šelmy, jejich útoky a moře; panáčci plní pokyny i při pozastaveném okolí. Skrytí vrstvy v deníku mění pouze zobrazení, její zvířata se dál pohybují a loví. Po načtení stránky nebo změně ostrova se panáčci vrátí na začátek. Další potřeby a léčení přijdou v dalších etapách.

## Práce, stavění a předměty

U vybraného trosečníka nastavte akci: Pohyb, Pokácat strom, Vytěžit kámen, Zabít zvíře, Vytěžit nerost, Stavět nebo Automatika. Pracovní režim vyhledá nejbližší dosažitelný cíl; kliknutím na vhodný objekt zadáte konkrétní cíl. Šelmy lovit nelze. Práce trvá 4 sekundy, těžba nerostu 8 sekund. Po dokončení získá člověk náklad a odnese ho do dokončeného skladu. Bez skladu čeká s nákladem; stavebník a automatika mohou mezitím stavět sklad. Obsah skladu je společný a ukazuje se dole na mapě.

Pro parcelu klikněte na volnou souš bez vybraného člověka nebo u vybraného nastavte Stavět. Tlačítko Stavět nahoře přepne vybraného člověka do tohoto režimu. V nabídce vyberte Dům nebo Sklad. Vznikne pouze parcela s 0 %. Dům stojí 2 dřeva a 1 kámen, sklad 3 dřeva a 2 kameny. Materiál se postupně rezervuje ze skladovaných zásob, takže nezabírá malý vrak. Po zajištění materiálu stavba vyžaduje 12 sekund práce po příchodu dělníka, více dělníků přispívá současně.

Vybranému člověku klikněte na dokončený dům: dojde k němu a schová se. Dům má dvě místa včetně rezervací pro příchozí. Uvnitř je člověk chráněný před šelmami a nepracuje. V panelu zvolte Vyjít z domu nebo jinou akci, aby vyšel ven.

Automatika přednostně ukládá náklad a získává chybějící materiál pro parcely, potom pomáhá stavět. Inventář funguje: náklad i nástroj po smrti zůstanou jako bedýnka na místě úmrtí. Vyberte člověka a klikněte na bedýnku, aby věci vyzvedl; pracovní režim je pak odnese do skladu. Stavby, zásoby a náklad se zatím neukládají mezi obnoveními stránky.

Ve vraku je od začátku sklad s kapacitou 5 jednotlivých předmětů: jedna sekera a jeden krumpáč. Každý dokončený sklad má dalších 50 míst. Nástroje jsou fyzické předměty: dřevorubec jde pro sekeru, těžař kamene nebo nerostů pro krumpáč. Pokud je nástroj u jiného člověka, čeká. Při změně práce nepotřebný nástroj vrací do skladu; plný sklad přijme jen tolik nákladu, kolik se vejde, zbytek zůstává u člověka. Při nedostatku materiálu dělník čeká na zásobování parcely. Pro začátek označte parcelu skladu a zapněte automatiku.

V levém seznamu má každý člověk zdraví a vlastní výběr akce. Kliknutím na jeho jméno se otevře plovoucí karta vedle menu. Křížek kartu zavře, výběr člověka zůstává aktivní. Karta zobrazuje příběh, zdraví, náklad, činnost a ochranu. Na úzké obrazovce se otevírá nad mapou.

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
