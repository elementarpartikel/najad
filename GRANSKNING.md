# Granskningar av Najad Studio

## Uppföljning i 0.10.3

Två granskningar av 0.10.2 har följts upp i koden och med isolerade Chrome-profiler. Tabellen skiljer mellan fel som gick att återskapa och bedömningar som beror på enhet och material.

## Vad ändrades?

| Område | Bedömning och åtgärd |
| --- | --- |
| Offline | Den tidigare kontrollen kunde fastna vid första installationen eller ge klartecken från föregående version. Status följer nu installation, väntan på omstart och fel. En trasig fil får tre försök. Det går att försöka igen från installationsrutan. |
| Uppdatering | Varje fil i offlinepaketet kontrolleras mot SHA-256 vid hämtningen. Oförändrade ljud verifieras och återanvänds lokalt. Varje version har en separat cache tills uppdateringen aktiveras. Det kräver tillfälligt plats för båda versionerna. Inget fönster laddas om mitt i arbetet. |
| Projekt | Dubbelklick väljer rätt klipp även vid flermarkering. Sparandet söker upp klippets spår med id. Ett textmarkeringsdrag utanför en dialog stänger den inte. Stängningsskyddet gäller också bakgrunden. |
| Elevfiler | Kontrollen av bland annat vågform, ljudkategori, noter, mute och solo har skärpts. Felgränser runt dialoger och studio fångar renderingsfel. Nya projektfiler innehåller appversion. Om ett ljud saknas avbryts öppningen med en förklaring för att undvika att eleven sparar över originalet med en ofullständig låt. |
| Lagring | Appen begär beständig lagring. Installationsrutan och pilotkontrollen visar resultatet och varnar vid liten återstående kvot. Ett misslyckat startförsök blockerar inte versionshistoriken för nästa projekt. Upprepade varningar dämpas och gränsen på 96 MiB ger en tydlig förklaring. |
| Tidslinje | Ett klick på loopbandet skapar ingen ändring. Ett nytt loopområde under uppspelning startar från den nya början. En sökning under ljudförberedelsen ersätter den gamla begäran. Vid sena timers fortsätter nästa loop från rätt tidsposition. En lång paus i webbläsaren kan ändå ge ljudavbrott. |
| Ljud | Gitarrprovet behåller uppspelningspositionen när förstärkaren justeras. Metronomen går förbi mastereffekter och nivåmätare. Tystad huvudvolym återgår till föregående nivå. Borttagna effekter lämnar inga dolda kurvor. EQ och kompressor styrs i serie. Förstärkare och master använder dubbel översampling. |
| Inspelning och minne | Klippstarten kompenseras för schemaläggningen och rapporterad utgångsfördröjning. Pianorullen använder ljudklockan och kompenserar utgångsfördröjningen. Egna ljud har en separat minnesbudget. En inspelning som överskrider budgeten tömmer inte övriga ljud. Stämapparaten klarade syntetiska toner ned till 38 Hz. |
| MIDI | Fil och realtid använder samma anslagsskala. Nytt anslag avslutar föregående pedalhållna ton med samma tonhöjd. Ett långt trumslag ger bara ett anslag. Fem trumljud innebär en ungefärlig mappning. Export över 15 melodistämmor ger ett meddelande i stället för kanalkrockar. |
| Klassrum | Elevsvar med enbart mall-id känns igen för alla sex mallarna. Bildstöd visar inga instrumentnamn. Högkontrastläget bevarar skillnaden mellan tangenter, toner, steg och färgval. |
| Bygge | Startfilen kontrollerar ändringsdatum. Bygget skapar resurser i dist. Pilotprovet skriver i checks som standard. Netlify anger manifestets filtyp, begränsar enhetsåtkomst och låter webbläsaren behålla filer med innehållshash. |

## Kontroller och avgränsningar

- Bygg med `npm run build` och kör `npm test`. Det inkluderar tester av felaktiga projektfiler, flermarkering, loopband, pedal, anslag och avbrutna installationer i en underkatalog. Fler prov finns i [README](README.md).
- De jämförda ljudpaketen från 0.9 och 0.10.3 har samma 783 ljudfiler och kontrollsummor. Det bevisar inte att varje ny projektfunktion kan läsas av äldre appar. Äldre appar kan heller inte visa den nya versionsvarningen.
- Det finns ingen generell grund för att ta bort parallella signalvägar. Reverb, eko och chorus bygger på blandningen med originalsignalen. En kompressor med fördröjning kan däremot ge fasproblem vid parallell blandning.
- Uppgiften om 50–100 ms fördröjning är en uppskattning. Testa verklig synk, prestanda, skolans lagringspolicy och omstart utan wifi på de Chromebooks och headset som ska användas.
- Hämta projektkopior före byte eller rensning av profil.

## Uppföljning i 0.11.0

De uppskjutna förslagen har följts upp med filkoppling för installerad PWA, direkt filsparning, skydd mot samtidiga skrivningar, automatisk effektavslutning i WAV, dB-reglage och lokal ljudberäkning i en arbetstråd. Extra fördröjningskompensation kan justeras per profil. En innehållssäkerhetspolicy gäller både på Netlify och för de cachade HTML-sidorna.

Projekthistoriken och spårändringarna är utbrutna i `projectState.ts`. Filhantering och lås har egna moduler. Enhetstester och GitHub Actions kompletterar webbläsartesterna. [Användning och provning](README.md) beskriver hur filkoppling och reservvägar fungerar.

Webbläsartestet använder riktiga filhandtag i isolerad lagring men simulerar operativsystemets filväljare och startmeddelande. Prova även **Öppna med** i appen Filer på skolans Chromebook, spara i en lokal mapp och öppna filen igen med wifi avstängt. Flikskyddet innebär separata kopior. Det sker ingen samredigering eller synkronisering.

## Granskningarna av 0.11.0 och ändringar i 0.11.1

Båda granskningarna utgick från `07f15d1`. Testerna i [README](README.md) går att köra lokalt. Följande fel har fått särskilda prov.

- **Offline.** En aktiv service worker kan finnas utan att styra den öppna fliken. Statusraden och pilotkontrollen kräver nu att rätt version styr fliken. `offline-test.mjs` provar en sådan flik, misslyckad installation, uppdatering, saknad startsida och både misslyckad och lyckad reparation under `/najad/`. Vid ett fel avslutas återstående skrivningar innan en ofullständig ny cache tas bort.
- **Sparning.** `workflow.mjs` kontrollerar att en orörd flikkopia lämnar projektlistan oförändrad. Efter redigering kan kopian raderas från originalfliken när den andra fliken stängts. Filkoppling per projekt, spärrad filväljare, ändringar på disk, filkommandon i dialoger och sparning innan en annan fil öppnas ingår. `upgrade.mjs 0.11.0` provar att en sparad låt kan återöppnas, spelas och tas bort offline efter uppdatering.
- **Redigering.** `regression.mjs` öppnar båda klippen i en flermarkering, framkallar ett renderingsfel under en instrumenttagning och kontrollerar att dialogen går att stänga. Det provar även mixerns nivå, återställning efter tystning och plats på små skärmar. `stage.mjs` jämför färgerna på pianotangenter i noteditorn med hög kontrast.
- **Ljud.** En simulerad arbetstråd som har fastnat avbryts vid stopp. Mönstret går sedan att spela igen med en riktig arbetstråd. Enhetstester kontrollerar trumsvansar vid taktgränser, normaliserad WAV-svans och samma säkerhetspolicy online och offline.

Andra ändringar omfattar frikopplade ljudfiler vid import, kontroll av arkiv före direkt skrivning, skydd för versionshistorik mellan flikar, jämnare gitarrprovspelning, separat förbikoppling av kompressorn samt korrigeringar i MIDI, automationskurvor och notredigering. Bygget skapar de 41 genererade filerna och utvecklingsservern gör detsamma vid start via `npm run dev`.

### Begränsningar och fortsatta prov

- Gränsen 256 MiB gäller summan av egna ljud som används i ett projekt. Den begränsar hur mycket data som kopieras från disk. Avkodat ljud kan ta betydligt mer minne än filstorleken. Korta tagningar rekommenderas på datorer med lite minne.
- Fördröjningen beror på vad Chrome rapporterar för ljudingång och ljudutgång. Kontrollera med skolans headset och fysiska MIDI-klaviatur. Belastningsprovet med 144 klipp och två rapporterade processorer simulerar en del av miljön. Det mäter ingen fysisk Chromebook.
- Förslagen om en extra cache i arbetstråden, en separat syntesväg vid tangenttryck och större omstrukturering av huvudkomponenten kan bedömas separat efter mätning på elevdatorer. Nuvarande arbetstråd håller en beräkning åt gången och stängs efter 30 sekunders vila.

## Uppföljning i 0.11.2

Den 17 december 2026 provades en lokal produktionsbyggnad i tillfälliga Chrome-profiler. Inga elevfiler eller riktiga inspelningar användes.

| Område | Åtgärd och prov |
| --- | --- |
| Projektfiler och inlämningar | Samtliga skrivvägar läser tillbaka arkivet före leverans. Samma MIDI-prov med 16 spår, fyra dubbleringar och 131 072 toner gav ett elevsvar på 529 707 byte. Lärarens inkorg tog emot det. Studion öppnade både det nya projektet och en okomprimerad äldre fil på drygt 8 MB. Felaktig referens till ett ljud nekades utan projektbyte. |
| Spår och tagningar | En ny pianostämma kunde läggas till vid 127 spår. Vid 128 startades varken ett nytt instrument eller en ny mikrofontagning. Vid framkallat avkodningsfel gick det att hämta tagningen. Ett konstruerat äldre projekt med 256 MiB plus en byte egna ljud gick att öppna som ett mindre urval. Det provet testar filval och storlekskontroll, inte avkodning av stora inspelningar. |
| Flikar och filer | En manuell version i en tillfällig flikkopia får ett eget lokalt projekt i samma databastransaktion. En sparad fil i en orörd flik skapar ingen ensam koppling. Ett framkallat lagringsfel vid Spara som lämnade den tidigare filen oförändrad även efter omstart och ytterligare sparning. |
| Redigering | Ctrl + S i instrumentdialogen lämnar rutan öppen. Ctrl + Enter godkänner klippet. Mellanslag markerar tidslinjens fokuserade klipp. Horisontell förflyttning behåller MIDI 0 och 127. Det sena slaget med swing finns med i WAV och ett kort trumslag precis före taktstrecket gav bara en takt vid MIDI-import. |
| Offlinepaket | Både pilotkontrollen och ljudmotorn upptäckte ett avsiktligt tömt cacheinlägg. Reparationen hämtade bara den berörda ljudfilen och uppspelningen fungerade igen offline. Alla 783 ljudfiler avkodades. Kallstart med avstängd server och nätverk samt uppgradering från 0.11.1 passerade. |
| Klassrum | Sex projektmallar, lokal återkoppling, CSV, 40 elevsvar, 14 övningar och varning vid ofullständig cache provades. Kör samma appversion hos elever och lärare eftersom äldre läsare saknar stöd för delade notmönster. |

### Prestanda och avgränsning

`node tools/bench.mjs --large --production` med 144 klipp, 1024 × 690, två rapporterade processorkärnor och fyrdubblad CPU-bromsning gav 581 ms från klick till att Pausa visades i slutbygget. Uppspelningens klocka och nivåmätare gick framåt. Tiden gäller gränssnittet och mäter inte den första hörbara tonen. `node tools/stability.mjs --slow` kör även spar- och återställningsproven med samma CPU-inställningar.

En fysisk Chromebook med skolans policy, begränsat minne, mikrofon och headset återstår att prova. Följ [Pilotguiden](pilot/Pilotguide.html) i en elevprofil. Installera och uppdatera medan nätet är tillgängligt. Stäng alla fönster, koppla ned wifi, starta om enheten och prova både lokal lagring och överlämning av en testfil till en annan profil. Rensa inte elevens webbplatsdata.

## Ny granskning av 0.11.2 och rättningar i 0.11.3

Jag jämförde ett sparat produktionsbygge av 0.11.2 med det nya bygget i separata Chrome-profiler. Jag fördröjde en filkontroll, nekade valda databasoperationer och provade ljud och toner vid gränsvärden. Alla fem fallen finns nu i [stabilitetsprovet](tools/stability.mjs).

| Risk | Vad som gick att återskapa i 0.11.2 | Rättning och motprov i 0.11.3 |
| --- | --- | --- |
| Hög, fel låt skrivs över | När läraren avbröt en långsam hämtning av en elevkopia och öppnade nästa låt kunde förra låten sparas under den nya låtens id. | Dialogens livslängd styr om resultatet får användas. I provet behöll nästa låt sitt namn och id och ingen gammal hämtning startade. Normal export och återkoppling fungerar fortfarande. Även sena resultat vid öppning och versionsåterställning kontrolleras. |
| Hög, missvisande sparbesked | När lagringen nekade just projektet gick det ändå att spara versioner och filkopplingar utan tillhörande låt. | Databasen kontrollerar att låten finns i samma transaktion som skriver uppgifterna. Inga extra poster blev kvar. En separat projektfil gick att rädda och en manuell version i en tillfällig flikkopia fick fortfarande en egen låt. Äldre lösa poster raderas inte automatiskt. |
| Medel, förlorade toner | Tre toner med samma tonhöjd på steg 0, 1 och 2 blev två vid vänsterpil. | Hela gruppen stannar vid kanten. Högerpil flyttade sedan alla tre till 1, 2 och 3. Även kopiering och kvantisering skyddas mot kollisioner. |
| Medel, blockerad WAV | En oläsbar inspelning på ett bortvalt spår stoppade export av ett fungerande solospår. | Bara hörbara spår behöver avkodas vid export. Resultatet innehöll ljud och var sex sekunder långt, inklusive arrangemangets slut. Ett skadat ljud som ska höras behöver fortfarande ersättas. |
| Medel, för lång inspelning | När bildrutorna uteblev fortsatte mikrofonen efter femminutersgränsen. | En timer och inkommande ljudblock kontrollerar gränsen. Med simulerad mikrofon, stoppade bildrutor och ett klockhopp på 301 sekunder avslutades tagningen och ett klipp skapades. Provet omfattar varken fem verkliga minuter eller ett helt vilande operativsystem. |

### Offline och enklare datorer

- `npm test` omfattar bland annat alla 783 ljudfiler, byte av projekt, två flikar, reparerad installation, skadad ljudcache och uppdatering under `/najad/`. `node tools/cold-start.mjs` stänger Chrome och servern och startar sedan om Chrome med nätverket avstängt. `node tools/upgrade.mjs 0.11.2` provar uppgradering med ett befintligt projekt.
- `node tools/stability.mjs --slow` provar bland annat 256 klipp med totalt 131 072 toner och en äldre inlämning över 8 MB. `node tools/pilot.mjs` provar klassrumsflödet, inklusive 40 elevsvar.
- `node tools/bench.mjs --large --production` gav 592 ms från klick till att Pausa visades med 144 klipp, 1024 × 690, två rapporterade kärnor och fyrdubblad CPU-bromsning. Spelklockan och nivåmätaren rörde sig. Ett enstaka tidsprov säger lite om prestandaskillnaden mot 0.11.2 eller fördröjningen fram till hörbart ljud.
- En fysisk Chromebook återstår att prova med skolans lagringspolicy, minnesgränser, mikrofon och headset. Använd [Pilotguiden](pilot/Pilotguide.html) och en testlåt i en elevprofil.

## 0.11.4 · Motgranskning av 0.11.3

Underlaget var två externa granskningar och den lokala arbetskopian av 0.11.3. Den ena rapportens 17 punkter innehöll flera delfrågor och den andra blandade testade fel med en hypotes om Chromes filbehörighet. Vi räknar därför inte antalet punkter som ett antal bekräftade fel.

Tre underagenter ansvarade för ljud, musikredigering respektive lagring. Huvudagenten hanterade gränser, återställning, offlinepaket, integration och slutprov. Ljud och redigering motgranskade varandra. Lagringsgranskaren prövade även huvudagentens lösningar. Instruktionerna finns i [AGENTS.md](AGENTS.md).

### Vad som ändrades och vad som faktiskt prövades

| Område | Bedömning och kontroll |
| --- | --- |
| Äldre projekt | Gränserna slog även mot minskningar. I Chrome öppnades en lokalt lagrad låt med 130 spår, urvalet avbröts och öppnades igen, två spår togs bort ett i taget och 128 spår exporterades. En separat kopia av en del av ett spår med 2 002 klipp lästes tillbaka. Äldre filer kan valideras för urval upp till 1 024 spår och 10 000 klipp per spår inom befintlig huvudgräns på 16 000 000 byte. Arbetsgränserna är fortfarande 128 spår, 2 000 klipp per spår och 256 MiB egna ljud. |
| Loopar och arrangemang | UI och läsare hanterar flyttalsavrundning vid ett kvarts slag. Motgranskning visade att även IndexedDB och versionshistoriken behövde samma korrigering. Förskjutning och automation över 100 000 slag stoppas före lagring. Sektionsslut använder värdet precis före nästa del. Prov täcker tempoökning, sektionskopiering och export efter omstart. |
| Lås och filåtkomst | En låst låt avvisades innan projektdata lästes. Snabb textinmatning i en flikkopia gav en läsbar utgångsversion. Manuell version efter framkallat läsfel lämnade föregående aktivt projekt i fred. Avbrutna hämtningar i projektlistan och historiken gav ingen fil. Titeln får bara ett tillägg för flikkopia. |
| Bekräftelse på disk | Det gamla förloppet med en verklig nekad systembehörighet är fortfarande en hypotes. Den nya dialogen gav ett färskt användarklick efter 5,5 sekunders väntan i Chrome. Avbryt och filkonflikt provades med webbläsarens isolerade filsystem. |
| Minne | Borttagna inspelningar lämnar den aktiva låten. Ett prov kontrollerade att samplerljud behölls, att ångra återställde inspelningen och att den föll ur historiken efter 41 ändringar. Äldre ögonblicksbilder, urklipp, startprojekt och avkodat ljud kan fortfarande använda minne. |
| Sång, tempo och sampler | Ett större syntesfönster ensamt gav fel tonhöjd i oktavprovet. Med justerad läsning gav 220 Hz en körstämma på 110 Hz utan luckorna i testtonen. Tempoprovet 135 till 100 BPM fångar den tidigare dubbla attacken. Vid halverad hastighet och förskjuten start gav samplern 1 323 000 ramar vid 44,1 kHz. |
| Gitarr, mixer och förlyssning | Stämningen provades med syntetiska toner upp till 192 kHz samplingsfrekvens. Gitarrslingans beroenden har begränsats, referenstonen följer huvudvolymen och stoppas vid stängning. Sena toner stoppas och samma ljudtid används för mixerändringar. Kurvor och export provades. Frånvaro av alla hörbara knäppar på fysisk utrustning är inte verifierad. |
| Beatmaker och pianorulle | Prov täcker oregelbundna trumslag, borttagning och kvantisering, bibehållen halvstegston, tangentbord, sammanhållen ångring av styrka och MIDI 0–127. Sista slaget inom klippet visas på sista steget även om swing fördröjer anslaget. |
| Nya följdfel | Motgranskaren fann att en kopierad ton kunde bli 0,00833 steg lång och blockera sparning. Samma kopia lästes tillbaka vid 0,01 steg efter rättning. Det nya stoppet för sena toner kunde också tysta noteditorns eget anslag. Stoppen sker nu före det nya anslaget. |
| Notbild, MIDI och undervisning | Bindebågar knyts till tonhöjd, tidigare toner kortas vid inmatning, taktgrupper i 6/8 och ackordrytmer följer två huvudslag. Utskriftsprovet kontrollerar sidan fram till afterprint. MIDI-namn med å, ä, ö och à avkodas före klippning. Prov med okänd lektionsidentitet, nya steg och återkoppling passerade. Bildstödet korrigerades. Lärarens öppning går till studion och den valda kommentaren följer med. |
| Bibliotek och PWA | De elva tempomärkta looparna har originaltempo. Jämförelsen gav 228 instrument- och mönsterposter med toner i biblioteket. Rapportens 440 räknade även samma objekt i underkatalogerna. Appikonens sol och våg skalas tillsammans. En saknad guide hämtades från rätt adress och en okänd sida gav 404. Kontrollmeddelanden hanterar saknad svarsport och läsfel. |
| Versionshantering | Sju spårade projektfiler är avsiktliga exempel och har nu egna undantag i .gitignore. GitHub Actions har inte körts för detta lokala bygge. Inga huvudversioner av utvecklingsverktygen uppgraderades. |

### Slutprov

Bygget, 16 Node-prov och samtliga Chrome-delar av `npm test` passerade. Samtliga 783 ljudfiler avkodades offline. Vi körde även kallstart efter full Chrome-omstart med avstängd server och nätverk, uppgradering från 0.11.3 med 16 bevarade klipp, stabilitet med CPU-bromsning och alla tilläggsprov i [KVALITETSKRAV.md](KVALITETSKRAV.md). SHA-256 stämde för 807 filer i det lokala webbpaketet inklusive service workern.

Första enskilda mätningen gav 702 ms. Vi körde därför tre växelvisa par med samma test, 144 klipp, två rapporterade kärnor, 1024 × 690 och fyrdubblad CPU-bromsning. 0.11.3 gav 572, 384 och 411 ms. 0.11.4 gav 401, 474 och 419 ms. Skillnaden mellan medianerna var 8 ms, liten jämfört med spridningen. Mätningen avser tid från klick till att Pausa visas. Den mäter varken ljudlatens eller fysisk Chromebook-prestanda.

Öppna frågor finns i [STATUS.md](STATUS.md).

## 0.11.5 · Oberoende granskning av lokala 0.11.4

17 december 2026. Vi sparade den lokala källkoden och det byggda 0.11.4 innan ändringarna. Git HEAD låg kvar på 0.11.1. Tre underagenter granskade filhantering, musikredigering respektive ljud. Musikgranskaren kontrollerade även filskrivningen, ljudgranskaren prövade MIDI och notbild, och filgranskaren kontrollerade projektbyte, profil, offline och återställning. Huvudagenten granskade ändringarna och körde slutproven. Vi använde tillfälliga Chrome-profiler och syntetiska projekt.

### Återskapade fel och motprov

| Område | Vad vi såg och hur vi kontrollerade rättningen |
| --- | --- |
| Projektbyte | När låset för en versionskopia dröjde kunde Escape följt av en ny redigering ändå resultera i byte till kopian. I `workflow.mjs` ligger den nya redigeringen nu kvar i originalet. Utan avbrott öppnas kopian som vanligt. |
| Filkonflikter | Ett ändrat ljud med samma antal byte och tidsstämpel undgick kontrollen. En annan skrivares resultat efter stängningen kunde även bli utgångspunkt för nästa sparning. Nu jämförs innehållet och en konflikt ger en varning. Motgranskningen hittade samma lucka vid Spara som till en befintlig fil. Även det fallet ingår i provet. |
| Tidslinje och pianorulle | Ctrl+D mitt i en dragning gav först en kopia som försvann när musknappen släpptes. Efter rättningen återstår två klipp respektive båda tonerna. Vanlig dragning, ångra, export och återöppning fungerar. |
| Steginmatning | Efter byte av taktart kunde ett steg från föregående takt hamna utanför den korta sluttakten när man kopierade takten. Nästa ton gjorde filen omöjlig att exportera. Markören återgår nu till början av den nya takten. Prov i 3/4 och 4/4. |
| MIDI | En ton från puls 15 359 till 15 360 vid 480 pulser per fjärdedel kunde ge en extra ton och ett nytt klipp. Minimilängden används nu efter uppdelningen. Prov med slut på gränsen och strax efter, även vid 32 767 pulser per fjärdedel. Ett följdfel som dolde tonen i notbilden upptäcktes och rättades. |
| Pauser | Pausen på position 4 lämnade en rest av anslaget vid 3,85 men raderade tonen vid 7,85 som visas på 8. Ett äldre stabilitetsprov förutsatte att en ton visad på 4 skulle flyttas till 3 efter redigeringen. Vi ersatte det antagandet med ett ackordsprov. En ton från 3 förkortas, en kort ton som slutar exakt vid 4 bevaras och anslaget som visas på 4 försvinner. Det exporterade resultatet kontrolleras. |
| Ljud | Avstängd distorsion fördröjde och begränsade signalen. Exporten är nu identisk med torr signal i provet, medan aktiv effekt och automation fortfarande hörs i mätdata. Vågformen återgav tidigare tystnad för ljud enbart i höger kanal. Provspelning i gitarrstudion följer det markerade utsnittet, inklusive ett kort mönster över loopgränsen. |
| Ljudminne | Kopior av samma inspelning kunde avkodas på nytt när cachen var full. 16 olika inspelningar i 32 klipp gav 16 avkodningar efter rättningen. Buffertstorleken simulerades. |
| Offline och profil | Med `node tools/review115.mjs --old` försvann cachen i `najad-pilot/` på grund av prefixet `najad-` (vanliga `najad/` omfattades inte), ett av två klipp försvann och endast den senast gjorda övningen fanns kvar. Samma prov på 0.11.5 behåller cachen, båda klippen och båda resultaten. Favoriter, nollställning och ett simulerat skrivfel kontrollerades också. |
| Äldre projekt | Äldre arrangemang kunde ha punkter bortom 100 000 slag som blockerade nästa ändring. Enhetsprovet jämför värdet längs den lästa kurvan med originalet. Motprovet upptäckte ett litet negativt avrundningsfel vid en befintlig nollpunkt på gränsen. Den punkten kopieras nu exakt. |

### Slutprov och avgränsningar

`npm run build`, samtliga 16 Node-prov, Chrome-delarna av `npm test` och tilläggsproven i [KVALITETSKRAV.md](KVALITETSKRAV.md) passerade efter rättningarna. Uppgraderingen från 0.11.4 behöll testlåten med 16 klipp. Full omstart av Chrome fungerade utan server och nät. Alla 783 ljudfiler avkodades offline. Klassrumsprovet hanterade 40 kopior av samma elevsvar. Stabilitetsprovet med CPU-bromsning omfattade även 131 072 toner och fel vid lokal sparning. Alla 807 filer i det lokala webbpaketet verifierades med SHA-256.

**Prestanda.** Med 144 klipp, 1024 × 690, två rapporterade kärnor och fyrdubblad CPU-bromsning gick klockan och mätarna framåt. Den ursprungliga mätningen varierade från 425 till 914 ms på 0.11.5 i sex växelvisa jämförelser. Den räknar även in testverktygets arbete och väntan. Därför lade vi till `clickToPauseMs` i `tools/bench.mjs`, från klickhändelsen till att knappen byter namn till Pausa. I tre nya växelvisa par gav 0.11.4 tiderna 772, 311 och 337 ms och 0.11.5 gav 354, 321 och 311 ms. Spridningen är för stor för att dra slutsatser om en liten prestandaskillnad. Ingen av mätningarna visar ljudlatens eller resultat på en fysisk Chromebook.

Äldre filkopplingar och mycket stora befintliga mål har begränsad ändringskontroll enligt [BESLUT.md](BESLUT.md). Profillistorna skyddas mot inaktuella vyer men två exakt samtidiga skrivningar är inte en gemensam transaktion. Gitarrprovet upprepar grundperioden från startpunkten för mönster som är längre än en hel period. Redan felplacerade toner i äldre lokala projekt flyttas inte automatiskt. Förläng vid behov klippet i pianorullen och kontrollera tonerna före export. Fysisk utrustning återstår enligt [STATUS.md](STATUS.md).

## 0.11.6 · Granskning av lokala 0.11.5

17 december 2026. Vi sparade den byggda 0.11.5 samt källkod och tester innan ändringarna. Vi läste båda externa rapporterna. Tre underagenter gjorde separata genomgångar av filer och versioner, redigering respektive ljud. De prövade sedan varandras lösningar. Huvudagenten kontrollerade integrationen och granskade även offlineinstallation, tangentbord, notbild och paketering. Alla låtar, fönster, filer och enheter i proven var testdata eller simulerade.

### Har samma fel kommit tillbaka?

De externa rapporterna beskriver i huvudsak **äldre fel som nu har fått egna prov** och **andra vägar genom samma funktioner**. En ny observation är inte tillräcklig för att datera när ett fel infördes. Vi jämförde med den sparade 0.11.4 där det gick. Inget i rapporterna visar att en tidigare rättad filkonflikt eller samma fel vid MIDI-import har återkommit.

| Område | Bedömning och kontroll |
| --- | --- |
| Versionshistorik | Bekräftat i Chrome på både 0.11.4 och 0.11.5. Det gick att minska en äldre låt, men en tidigare version med 130 spår eller 2 005 klipp nekades vid Återställ. Nu erbjuds ett urval även vid hämtning och kopiering. Testet avbryter och kontrollerar originalet samt öppnar de sista fem klippen som ny låt. Ljud över 256 MiB är ett annat fall eftersom versionshistoriken har ett eget tak på 96 MiB. |
| Omladdning och koppling | Bekräftat i båda versionerna. En annan fliks nya låt kunde ersätta den man såg efter omladdning. Spara som i en orörd flikkopia tappade kopplingen efter den första redigeringen eller en manuellt sparad version. Flikens id och den väntande filkopplingen hanteras nu separat. Vi provade också borttagen låt och ett långvarigt lås. |
| Två snabba uppdateringar | Äldre fel i rensningen. 0.11.5 skyddade andra registreringar men kunde radera en nyare nedladdning för samma registrering. `updates116.mjs --old` höll en fil i den tredje installationen, stängde sista fliken, lät den andra aktiveras och släppte filen. Noll cachar återstod. Ny kod skyddar installationen även vid övergång från 0.11.5. |
| Automationspunkter | Kod och Chrome på 0.11.5. Efter en nedåtpil och Ctrl+Z stod punkten kvar på 98 %. Nu återgår den till 100 %. Gör om, mellanslag och punktens egen Delete testades. Att bara flytta stopPropagation räckte inte eftersom studion även undantar fokuserade knappar från mellanslag. |
| Dragning | Det tidigare Ctrl+D-provet gäller klipp och pianorulle. En annan väg i Beatmaker lade till slag efter Ångra. Vi provade även Ångra följt av Gör om under samma dragning på tidslinje, loopområde och automationspunkt. En ny vanlig dragning fungerar efter avbrottet. |
| Delade klipp | Äldre positionsberäkning. Vid 120 BPM gav inspelning i högra halvan av åtta slag en ton runt steg 2,76. Med rättningen låg tonen i intervallet 16–32 och uppspelningen började vid två sekunder. Vi provade också en loop över mönstrets skarv samt export och återöppning. |
| Ton- och klippgränser | Beatmaker varnade för sent vid 512 toner och steginmatning kunde fortsätta trots avvisat slag. En trumma på 15,99 hindrade förkortning till fyra slag. MIDI-tiden bevaras och trumslagets anslag avgör. I pianorullen kunde ett drag ut och tillbaka flytta en ton två steg. Vi kontrollerade även ångra och gör om efter ändrad längd. |
| Notbild | Begränsningen räknade på klippet före redigering. Vi bekräftade felaktigt aktiverad helvisning vid gränsen genom att öka från 15 till 16 toner i ett kort upprepat klipp. Den rapporterade kraschen vid 30 000 utlagda toner var en kodrisk. Vi behövde inte krascha ett projekt för att visa felet. Nu kontrolleras utkastet och upprepningarna beräknas utanför renderingen. Klippet går att spara även när helvisningen är avstängd. |
| Distorsion och mono | Både 0.11.4 och 0.11.5 klippte den torra signalen med en aktiv nollkurva. Förra rättningen för helt avstängd effekt håller. I ett starkt testackord gav den torra signalen 8 341, nollkurvan 1 390 och 1 % effekt 1 382 i 16-bitars WAV. Efteråt gav nollkurvan 8 341 och 1 % gav 8 264. En tyst stereogren kunde också höja mono från 8 341 till 11 796 vid förbikoppling av kompressor och reverb. Nu gav båda 8 341. |
| Tempo och klang | Även dessa fel uppmättes på båda tidigare versionerna. Glass Pad från 70 till 95 BPM fick en diskontinuitet som försvann med en kort toning. För hi-hat på Klang 0,5 sjönk avvikelsen från cirka 12 dB till under 0,01 dB vid 44,1 kHz. Vid 48 kHz mättes cirka 0,86 dB i ett separat prov. Den tidigare beskrivningen av skillnaden som liten var missvisande. |

### Följdfel under arbetet med 0.11.6

- En återöppnad flikkopia kunde i första försöket bli den gemensamma aktiva låten igen. Ett särskilt test kontrollerar nu id efter omladdning och ny sparning. Vi såg också att Chrome kunde hålla kvar ett tidigare lås efter stängning. En kort väntan vid start undviker onödiga kopior utan att ta över någon annans lås.
- Första lösningen för överlappande uppdateringar behöll en oanvänd cache efter återgång till ett tidigare bygge. Vi provade därför även följden 1 → 2 → 1 med fördröjd installation.
- När förlyssningen började på rätt ställe kunde ett tidigare trumanslags avklingning försvinna vid klippstart eller fortsätta efter slutet. Nu jämförs även ett utsnitt mitt i ett slag. Markören provades efter Rensa och efter uppspelning i en kort sluttakt.
- Ett tidigare klassrumsprov använde samma svar 40 gånger. Nu får varje svar egen kod och volym. Prov med 41 filer ska ge en tydlig gränsvarning. Det nya klassrumspaketet innehåller en aktuell guide och sex nygenererade lektionsfiler.

### Försök att motbevisa fynden

En nyans gäller att göra ett trumklipp **längre**. En ton med start strax före den gamla gränsen blockerar inte en ökning som ger plats åt tonen. Det reproducerbara felet var förkortning tillbaka till slaggränsen. För helvisning bekräftades den felaktiga storlekskontrollen direkt. Vi tillskriver inte alla sådana klipp en krasch. För gitarrens långa loopar kvarstår det dokumenterade valet att förlyssna på grundperioden. Vi har inte flyttat övningar eller lagt till externa tjänster.

### Ytterligare kontroll av WAV och installation

I ett slutprov med skolans arrangemang skiljde som mest 23 steg i 16-bitars PCM efter återöppning med mastering. Nästa körning gav två steg. Vi kunde reproducera variationen i isolerade omrenderingar men inte det högsta enskilda värdet. När spåren summerades parvis i fast ordning blev fyra omrenderingar av samma arrangemang identiska. Vi införde den ändringen i exporten. I hela lärarflödet med slutlig kod gav jämförelsen noll avvikande sampel både utan och med mastering. Provets befintliga tolerans ändrades inte.

I ett installationsprov kunde en webbläsaruppdatering hinna före klicket på Försök igen. Testservern håller nu kvar felsvaret tills knappen kan användas. I första utkastet blev filen också korrekt i ett delprov där nästa försök skulle misslyckas. Det delprovet fångade misstaget och använder nu uttryckligen en fortsatt trasig fil. Det är en ändring i testupplägget.

Den andra externa rapportens tillägg nämnde tre mindre lagringsfynd utan att lista vilka de var. Vi har bedömt de konkreta påståendena och granskat området självständigt. Den här granskningen omfattar inte en fysisk pilot eller körning av arbetsflödet på GitHub.

### Slutprov 0.11.6

- `npm run build` med typkontroll och hela `npm test` godkändes. De 16 Node-proven och Chrome-proven kördes i en separat lokal kopia. Slutjämförelsen gav samma innehåll i `src` och `tools` samt samma SHA-256 för `dist/sw.js`, som innehåller kontrollsummorna för alla förladdade filer. Alla 783 ljudfiler avkodades offline. Både en tredje version och återgång till den första lämnade en komplett cache med 806 resurser.
- Uppgradering 0.11.5 → 0.11.6 behöll 16 klipp och offlineuppspelning. Chrome startades även om med avstängd server och avstängt nät. Pilot, klassrum, skola, studio, produktion, framförande, scen, tidssträckning och återställning klarade separata Chrome-prov. Vi körde delproven på nytt efter den första avvikelsen i skolans WAV-prov. Stabilitet med fyrdubblad CPU-bromsning provades före sista justeringen av exportsummeringen. Det vanliga stabilitetsprovet passerade även på slutbygget.
- Paketkontroll med SHA-256 gav 807 av 807 webbpaketsfiler inklusive service workern. Klassrumspaketets sju filer stämde mot `pilot/`. Guiden överensstämmer med `dist/pilot.html`.
- Prestanda kräver uppföljning. Med 144 klipp, fönster 1024 × 690, två rapporterade processorkärnor och fyrdubblad CPU-bromsning gav ett prov under samtidig belastning 4 042 ms från klick till att knappen bytte namn till Pausa. Följande fyra enskilda prov kördes i ordningen 0.11.5, 0.11.6, 0.11.6, 0.11.5. Tiderna var 1 961, 2 403, 3 610 och 2 637 ms. Klocka och mätare fungerade i alla prov. 0.11.6 var långsammare i båda jämförelserna, men även 0.11.5 varierade kraftigt och gick mycket långsammare än vid föregående granskning. Två par räcker inte för att avgöra orsaken. Mät på skolans utrustning före pilot. Knappens namnbyte mäter inte den första hörbara tonen.

## 0.11.7 · Prestanda och motprov den 17 december 2026

Utgångspunkten var den lokala 0.11.6. Distributionsfiler och källkod sparades separat för jämförelsen. Tre underagenter undersökte ljudförberedelse, bibliotek och mätmetod. Huvudagenten ändrade tidslinjen, granskade koden och samordnade slutproven. En annan agent än författaren granskade varje ändring i studion.

### Vad som bromsade arbetet

- När tolv kopior av samma ljud låg först i arrangemanget väntade alla fyra platser på samma resultat. I ett kontrollerat prov hölls läsningarna kvar före avkodning. Då påbörjade 0.11.6 en läsning medan 0.11.7 började läsa tre olika filer och skapa ett instrumentljud. Isolerad mätning av enbart ljudändringen gav 575 respektive 593 ms i median till Pausa, tre försök per version med stor spridning. Samtidigheten är belagd. Det går inte att tillskriva ljudändringen ensam en säker tidsvinst.
- Ljudbiblioteket räknade om sökträffar och byggde om rader vid orelaterade ändringar. Även tidslinjens klipp bearbetades på nytt när uppspelningsläget ändrades. Nu återanvänds oförändrade delar. Ett särskilt prov med samma monterade ljudrad bekräftade att ett nytt projekt och en ny inspelningsspärr fortfarande gäller. Provet omfattade även förlyssning, favoriter, ljudpaket, fiol och återöppning.
- I en låt med 24 008 takter minskade antalet taktnummer i webbsidan från 24 008 till 96. I det nya provet fungerade rullning till takt 24 001, zoom, återgång till början, saxverktyg, ångra och F2. Ett separat motprov med tangentbordsfokus och två fönsterbredder kontrollerade läget vid bland annat takt 63, 65, 1 025 och 22 501. Det här begränsar arbetet med taktnummer. Antalet åtkomliga klipp är oförändrat.

### Kontroll av musik och mätmetod

- Oberoende prov kontrollerade samplerljud med samma filnamn i olika projekt, två filnamn för samma inspelning, olika nivåer och anslagsstyrkor, begränsade intervall och avbruten förberedelse. Vid stopp och ny loopstart fick den gamla uppspelningen inget startbesked. Exempellåtens WAV med mastering var identisk i agentens bytejämförelse.
- Mätprovet använder en importerad låt med 12 spår, 144 klipp, upprepade ljud, låtdelar, textföljning och mastering. Chrome på Windows rapporterar två processorkärnor med fyrdubblad CPU-bromsning och 1 024 × 690 bildpunkter. Nätet kopplas från efter installation. Första uppspelningen görs i en ny profil och därefter spelas samma låt igen från början.
- Mätningen börjar vid klicket. Det första startanropet kan schemalägga en källa framåt i tiden. Första signal betyder den första avläsningen över 0,0001 i studions stereomätare. Tiden inkluderar väntan på en bildruta. Ett motprov med en puls på 1 ms visade att mätaren kan missa en kort attack. Mätvärdet gäller jämförelselåten med kontinuerligt ljud. Fysisk ljudfördröjning, faktisk minnesgräns och ChromeOS ingick inte i försöket.

### Mätresultat

Två serier med omvänd ordning gav sex försök per version. En version i taget, inga andra Najad-prov samtidigt. Tabellen visar median och hela intervallet i millisekunder. Ingen körning är borttagen.

| Händelse från klick om inget annat anges | 0.11.6 | 0.11.7 |
| --- | ---: | ---: |
| Ljudsystemet kör | 124,5 (32–363) | 117 (33–839) |
| Första startanrop | 408,5 (284–2148) | 1018,5 (247–2415) |
| Knappen visar Pausa | 461,5 (316–2496) | 1135,5 (293–2926) |
| Första avläsning med signal | 556 (347–2721) | 1207,5 (313–3353) |
| Från körande ljudsystem till första startanrop | 281,5 (246–1953) | 902 (214–1769) |
| Omspelning, första startanrop | 20 (16–77) | 14,5 (11–18) |
| Omspelning, Pausa | 47,5 (39–241) | 40,5 (29–101) |
| Omspelning, signal | 92 (89–269) | 93 (73–128) |

Första signal i körordning, med omspelning inom parentes.

1. 0.11.6 · 549 (89)
2. 0.11.7 · 313 (73)
3. 0.11.7 · 361 (73)
4. 0.11.6 · 347 (89)
5. 0.11.6 · 563 (89)
6. 0.11.7 · 3353 (120)
7. 0.11.7 · 2054 (112)
8. 0.11.6 · 1923 (166)
9. 0.11.6 · 2721 (269)
10. 0.11.7 · 2620 (128)
11. 0.11.7 · 329 (74)
12. 0.11.6 · 421 (95)

I tre av de sex intilliggande paren var 0.11.7 snabbare till första signal, i tre långsammare. Skillnaden i median påverkas av att tre första spelningar i 0.11.7 men två i 0.11.6 tog över en sekund. Den största avvikelsen kom i par tre, där även tiden för att starta ljudsystemet ändrades från 54 till 839 ms. Omspelning gav snabbare startanrop i fem par och tidigare uppmätt signal i fem. Tiderna varierar kraftigt. Ljudsystemets uppstart och mätarens väntan på nästa bildruta påverkar särskilt första spelningen. Mätningen ger ingen garanti för en viss starttid och ingen säker slutsats om orsaken till en långsam enskild start. Testa även en låt med många olika ljud på skolans enklaste enhet.

Separat biblioteksprov på slutbygget, två rapporterade kärnor och fyrdubblad CPU-bromsning. Med 240 inlästa ljudrader var medianen för metronomen 74,0 ms i 0.11.6 och 20,0 ms i 0.11.7. Favoritknappens median gick från 95,1 till 6,3 ms. Det är tiden från programstyrt klick till ändrad knappstatus, åtta mätningar per knapp efter två uppvärmningsklick. Den isolerade kontrollen av biblioteksändringen visade samma riktning.

### Slutprov

- `npm run build`, typkontroll, `npm test` med 16 Node-prov och `npm run test:studio` godkändes. Ljudprovet avkodade alla 783 ljudfiler offline. Separata prov av MIDI, noter, gitarr, elevläge och tidssträckning godkändes. Även det långsamma stabilitetsprovet öppnade 256 klipp med totalt 131 072 toner och en äldre okomprimerad fil över 8 MB.
- Uppgradering 0.11.6 → 0.11.7 behöll projektet med 16 klipp. Chrome kunde öppnas på nytt med server och nät avstängda, ändra projektet och spela. Uppgradering, kallstart och tidssträckning kördes på ett separat bygge med samma SHA-256 för `sw.js` och dess lista över filhashar. Den separata testkopian saknade först exempelfilen och fullständig MIDI-modul. Samtliga programsviter inklusive scenprovet kördes därför i projektroten.
- Stabilitetsprovet väntade ibland på att alla dialoger skulle försvinna efter Öppna. En fil med en uppgift öppnar avsiktligt Lektionsuppgift. Provet bekräftar nu dialogen och går vidare med Till studion för båda filformaten. Filprovet fick en gång en timeout när flikkopian skulle tas bort. Nu aktiveras originalfliken först, bekräftelsefrågan kontrolleras och ett eventuellt felmeddelande loggas. Omprovet lyckades. Orsaken till den enstaka tidsgränsen är inte fastställd. Ingen ändring av fillås eller radering i appen.
- Webbpaketets 807 filer inklusive service worker stämde mot bygget vid SHA-256-kontroll. Klassrumspaketets sex lektionsfiler och guide stämde mot `pilot/` och guiden stämde mot `dist/pilot.html`. Inget har publicerats.

## 0.11.8 · Första uppspelning, minne och granskningen av 0.11.7

Utgångspunkt den 17 december 2026 var den oincheckade arbetskopian 0.11.7. Källkod, tester och webbversion sparades före ändringarna. Tre underagenter ansvarade för ljud, vågformer och noter. De granskade sedan varandras ändringar och huvudagentens arbete med filer, flikar och offline. Samtliga webbläsarprov använder syntetiskt innehåll och tillfälliga Chrome-profiler.

### Första uppspelning

Rapporten identifierade en synkron tempoanpassning på huvudtråden. Den kan fördröja svar från instrumentens arbetstråd. Det går inte att avgöra hur stor del av den tidigare uppmätta variationen den orsakade. En separat lokal arbetstråd hanterar nu tempoanpassningen. En kontroll med ljudenhetens start fördröjd visade att 0.11.8 kunde skicka första jobbet redan under väntan. När uppspelningen stoppades då uteblev det gamla startbeskedet. En omspelning kunde återanvända tidigare ljud.

- Exempellåten efter offline-omladdning gav sex svar från syntesen och ett verkligt arbetarsvar med 211 680 sampel per kanal för tempoanpassningen.
- Mono och stereo, 44,1 och 48 kHz, gav samma sampel som i 0.11.7 i den oberoende kontrollen. Den prövade även ett jobb över kopieringsgränsen och nästa jobb efter avbrott. Riktig arbetstråd och blockerad arbetarstart gav lika stereosampel och WAV. Ett test med avsiktligt blockerad arbetstråd bekräftar reservvägen.
- Live-Reverb tonar nu ned i stället för att kapa den bearbetade signalen omedelbart. Snabb återaktivering avbröt frånkopplingen. Ett motprov upptäckte ett separat nivåsteg när den sista stereogrenen kopplades loss. En konstant centrerad monosignal på 0,25 gav vänster nivå 0,24996 efter 55 ms och 0,17678 efter 140 ms, cirka 3 dB lägre. Panoreringen behandlar mono och stereo olika. En generell förstärkningsändring skulle ge fel vid annan panorering eller stereoinspelning. Frågan är öppen.

### Minnesprov och gränssnitt

Med 32 olika egna inspelningar på vardera två sekunder, två klipp per inspelning och ett biblioteksspår prövades både omslag av kön och delning av avkodade ljud. Provet fördröjde varje avkodningsanrop 50 ms.

| Observation | 0.11.7 | 0.11.8 |
| --- | ---: | ---: |
| Högst antal samtidiga avkodningsanrop för vågformer | 32 | 2 |
| WAV-indata under samtidiga anrop, byte | 5 646 208 | 352 888 |
| Totalt antal avkodningar | 32 | 32 |
| Omräknade klippbeskrivningar på övriga spår vid volymjustering | 32 | 0 |
| Detsamma under fem dragsteg | 160 | 0 |

Separat observation av Chromes `Runtime.getHeapUsage` efter skräpsamling, med lokal testrutt utan service worker. När första gruppens WAV-data lästs och avkodningarna pausats var `backingStorageSize` 6 424 585 respektive 1 134 185 byte. Efter att alla vågformer ritats var värdena 12 066 889 respektive 12 070 836 byte. Besparingen gäller tillfälliga data under inläsningen. Den mätningen täcker varken allt avkodat ljud eller hela webbläsarens minnestopp. Resultatet visar ingen minskning av den varaktiga förbrukningen.

### Övriga fynd och motprov

- En ångrad redigering av en biblioteksvågform kunde lämna kvar den redigerade bilden. Ritningen är nu knuten till rätt inspelning och bibliotekets förberäknade data har företräde. Alla 607 filbaserade ljud i biblioteket har sådana data. Ångra, Gör om och offline-omladdning kontrollerades.
- Efter återöppning av en bakgrundsflik, byte till B och tillbaka till A, med en avsiktligt försenad läsning av B:s filkoppling, tappade 0.11.7 både startvalet och länken till A. I den nya versionen behölls båda utan att skriva om projektdata. Även direkt val av samma låt, nekad skrivning av startvalet och ångra tillbaka till den lästa låten ingick. En annan granskare kontrollerade en ändrad flikkopia, nekad öppning av låst projekt och oförändrat ändringsdatum.
- Stora äldre versioner går direkt till urval utan dubbelt titeltillägg. Kopiera i projektlistan stoppar kopiering av en hel låt som kräver urval.
- En kontroll som hittat ett skadat ljud kan annars hinna radera ett nyreparerat svar. Ett deterministiskt prov höll kvar borttagningen, begärde reparation två gånger och kontrollerade sedan ljudet och paketet igen. En enda hämtning räckte och inget inaktuellt fel skickades efter reparationen.
- Vid en fri delning från steg 5,333 till 11,333 visade steginmatningen tidigare ett decimaltal. Den visar nu steg 7 med ettbaserad numrering. Kvantiserade noter hamnade på 6 och 11 i mönstrets nollbaserade koordinater. Förlorad pekarfångst, vanligt drag, byte till Pulsbas, export och återöppning kontrollerades. Inspelningsprovet använde styrd ljudklocka. En andra kontroll jämförde 100 000 intervall mot en uttömmande sökning bland möjliga rutpunkter.

### Mätresultat

Tre jämförelsepar i ordningen AB, BA och AB gav tre försök per version. A är 0.11.7 och B är 0.11.8. Chrome på Windows med två rapporterade kärnor, fyrdubblad CPU-bromsning, 1 024 × 690 bildpunkter och nätet avstängt efter installation. Låten hade 12 spår, 144 klipp, upprepade ljud, låtdelar, textföljning och mastering. Varje försök började i en ny profil och följdes av Stoppa och Spela från början. En version i taget, inga andra Najad-prov samtidigt. Tabellen visar median och hela intervallet i millisekunder. Ingen körning är borttagen.

| Händelse från klick om inget annat anges | 0.11.7 | 0.11.8 |
| --- | ---: | ---: |
| Ljudsystemet kör | 260 (249–294) | 237 (210–256) |
| Första startanrop | 1046 (889–1048) | 675 (456–884) |
| Knappen visar Pausa | 1243 (1239–1355) | 750 (499–1107) |
| Första avläsning med signal | 1287 (1287–1641) | 857 (577–1183) |
| Från körande ljudsystem till första startanrop | 754 (629–797) | 438 (246–628) |
| Omspelning, första startanrop | 52 (31–54) | 42 (28–43) |
| Omspelning, Pausa | 168 (84–170) | 126 (71–133) |
| Omspelning, signal | 180 (86–185) | 137 (77–143) |

Första signal i körordning, med omspelning inom parentes.

1. 0.11.7 · 1287 (185)
2. 0.11.8 · 857 (137)
3. 0.11.8 · 1183 (143)
4. 0.11.7 · 1287 (180)
5. 0.11.7 · 1641 (86)
6. 0.11.8 · 577 (77)

Alla tre jämförelseparen gav tidigare signal med 0.11.8. Medianen blev 430 ms kortare, ungefär 33 procent i just detta prov. Första avläsning betyder att studions ordinarie stereomätare har sett ett värde över 0,0001. Måttet inkluderar väntan på en bildruta. Det mäter inte högtalar- eller hörlurslatens. Belastningen på datorn varierar och även uppstarten av ljudsystemet skiljer sig mellan försöken. Tre par räcker inte för att förutsäga prestandan på en viss Chromebook. Jämför med 0.11.7 som kördes i samma serie, eftersom tidigare mätningar gjordes under andra förhållanden.

### Slutprov

- `npm run build` med typkontroll och hela `npm test` godkändes på slutbygget. De 17 Node-proven och Chrome-proven omfattade även uppdatering och återgång, avkodning av samtliga 783 ljudfiler offline, låsta projekt, gamla stora versioner och de nya riktade proven.
- Uppgradering 0.11.7 → 0.11.8 bevarade 16 klipp och offlineuppspelning. Efter att Chrome stängts kunde en befintlig låt öppnas, ändras och spelas vid kallstart med både nät och testserver avstängda. Separata kontroller av scen, MIDI, gitarr, sång och tempoanpassning godkändes.
- Samtliga delar i `npm run test:studio` godkändes vid körning på slutbygget, med omprov. Vid en samtidig tung körning rapporterade `performance.mjs` noll av tre förväntade toner. Samma oförändrade prov gick igenom separat inklusive tonlängd, ångra, gör om och sparning. Det går inte att avgöra av resultatet om händelser fördröjdes i provverktyget eller i studion. Prova detta under belastning på elevdatorer.
- I ett tidigare prov visade filprovet att den stängda flikens lås ännu var upptaget. Testet kontrollerar nu att Chrome har släppt det innan radering. Låsskyddet i studion är kvar. I ett annat prov räckte inte den särskilda åttasekundersgränsen för att visa dialogen för 130 spår. Provet kontrollerar nu först att föregående sparning blivit klar och tillämpar samma tidsgräns som för övriga delar i stabilitetsprovet. Både vanligt och CPU-bromsat prov klarade även 256 klipp, 131 072 toner och en äldre okomprimerad inlämning över 8 MB.
- SHA-256 verifierades på alla 808 webbpaketsfiler inklusive service worker, och på de sju filerna i klassrumspaketet. De sex övningsfilerna anger 0.11.8. Pilotguiden är identisk med den byggda guiden. Inget har skickats till GitHub eller Netlify. Inga prov utfördes på en fysisk Chromebook.

## 0.11.9 · Oberoende motprov och kombinationer den 17 december 2026

Utgångspunkt var den lokala 0.11.8. Källkod och bygge sparades separat för jämförelsen. Tre underagenter ansvarade för kombinationer i Chrome, instrumentinspelning respektive ljudvägen vid Reverb. Huvudagenten tog fram en fristående modell av låtdelarna, rättade kurvberäkningen, granskade ändringarna och körde slutproven. Granskarna korsprovade inspelning och Reverb. En annan granskare minskade kurvfelet till två redigeringar och kontrollerade beräkningen oberoende.

### Resultat och motprov

[Fyndregistret](FYND.md) innehåller två övertagna frågor och fem nytillkomna fynd. Tre produktfel kunde visas i 0.11.8, varav två nyupptäckta. Två följdfel introducerades och rättades under utvecklingen. Två fynd var testproblem. Inget tidigare rättat fel har visats återkomma och inga av de sju fynden står öppna inom de provade fallen. Det är första omgången med stabila id:n. Underlaget räcker ännu inte för att beräkna en trend över flera versioner.

- **N-001.** I en tidigare belastad körning hittade provet inga toner. Bilden visade takt 2 och besked om tre toner. Vid reproduktion fanns noll i andra takten och tre i första. Exporten innehöll alla tre. `performance.mjs` väljer första takten och `record119.mjs` kontrollerar båda takterna samt tonerna i filen.
- **N-004 och N-005.** Ett separat prov levererade flera tidsstämplade händelser samtidigt. 0.11.8 sparade fem toner med längden 0,12 steg, däribland en ton från inräkningen. Sluttonen saknades. Med hänsyn till tiden i kön blev start och längd riktiga, men i mellanbygget var en tangentbordston vid fokusförlust 1,5 steg i stället för 0,5. Efter rättning gav både tangentbord och MIDI 0,5 steg i motprovet. Slutprovet gav sex korrekta toner även efter omladdning offline. Den kontrollerade andra tagningen använder simulerad MIDI och låsta klockor. Första tagningen använder löpande ljudklocka och simulerade tangenttryck.
- **N-007.** Under första svitkörningen efter ändringen gav `notes118.mjs` steg 5,2856 i stället för 5,3. Ljudklockan stod stilla medan tangenttryckningen fick verklig kötid. Provets klockor synkroniserades. Samma kontroll med tolerans en miljondels steg gav 5,3. Den separata fördröjningskontrollen ligger kvar.
- **N-003.** Frö 119, steg 11 gav ett negativt kurvvärde på cirka −1,11 × 10⁻¹⁶. Reproduktion i 3/4 med fem entaktsdelar och en linjär volymkurva från 0 på slag 0 till 1 på slag 18. Flytta den femte delen först, duplicera sedan den andra direkt efter sig själv. Nivån på slag 6 ska vara exakt 0. Nu går det även att spara och läsa tillbaka låten. Ett oberoende jämförelseprov med 100 000 tvåpunktskurvor fann 4 054 avvikelser vid ändpunkten i den gamla beräkningen. De 300 000 jämförda inre värdena var oförändrade.
- **N-002 och N-006.** När Reverb övergick från stereo till mono ändrade panoreringen nivån tvärt. I första rättningen blev det bättre att slå av effekten men sämre att ta bort en stark effekt. Ett separat motprov fångade borttagningen. Den aktiva kedjan kan nu behålla effekten tyst och låta övriga effekter fortsätta arbeta.

| Största steg mellan två sampel, normaliserad nivå i syntetiskt prov | 0.11.8 | 0.11.9 |
| --- | ---: | ---: |
| Monospår, centrerat, växling av 60 % Reverb | 0,073226 | 0,000262 |
| Samma, borttagning och återinsättning | 0,055170 | 0,000282 |
| Borttagning med efterföljande Delay | 0,054540 | 0,000496 |
| Borttagning med Kompressor | 0,283550 | 0,000020 |

Mellanbygget gav 0,12812 vid borttagning i andra raden. Slutprovets 17 fall låg under 0,003 i nivåsteg och 0,001 i avvikelse mot WAV vid kontrollpunkterna. Jämförelsen använder uppspelningskoden med renderad ljudklocka i Chrome vid 44,1 kHz. Oberoende impulsprov visade ingen ny fördröjning. En ändring av flera effekters ordning kan fortfarande bygga om kedjan. Spår med både mono och stereo följer tidigare hantering.

### Slutkontroll

- `npm run build`, `npm test` och `npm run test:studio` godkändes. Alla 20 Node-prov gick igenom. Modellen körde 128 frön × 64 steg i fem taktarter med klipp, automation, ångra, gör om och filrundtur. Chrome körde 100 steg vardera med frö 119 och 4294967295 offline. Vyn, projekten i IndexedDB och historikens knappar kontrollerades efter varje steg. I ett separat motprov upptäcktes en avsiktligt felaktig förväntad klippstart redan i första steget.
- Uppgradering 0.11.8 till 0.11.9 bevarade testlåten med 16 klipp. Efter fullständig Chrome-omstart med nät och server avstängda kunde låten öppnas, ändras och spelas. Scen, MIDI, gitarr, sång, tidssträckning, skolövningar och lärarflöden klarade kontrollerna.
- Chrome på Windows med två rapporterade kärnor, fyrdubblad CPU-bromsning och 144 klipp i 12 spår. I separat körning registrerades första signalen efter 641 ms och vid omspelning efter 191 ms. I svitkörningen, medan andra prov också pågick, blev det 523 respektive 103 ms. Dessa observationer ger ingen säker jämförelse mellan versionerna. Vid ritning av 32 egna ljud överlappade högst två avkodningsanrop.
- SHA-256 verifierades på webbpaketets 808 filer och på de sju filerna i klassrumspaketet. De sex lektionsfilerna anger 0.11.9. Pilotguiden är identisk med den byggda guiden. Inget har publicerats.
- Fysisk Chromebook, verklig mikrofon och MIDI, vila och händelser som anländer efter avslutad inspelning behöver provas på skolan. Se [STATUS.md](STATUS.md).

## Najad Studio 0.12.0 · 18 december 2026

Utgångspunkt var 0.11.9 på `c304a7b` och ett sparat webbpaket av samma version. Huvudagenten ansvarade för integration, ljudväg, projekt och det gemensamma bygget. Tre underagenter fördelade arbetet mellan ljudkällor och kontroll av ljudmotorn, takteditering och gränssnitt samt oberoende prov av slutflöden. Testerna använde separata Chrome-profiler med inbyggda eller syntetiska ljud.

### Fynd och motprov

- [N-010 till N-014](FYND.md) är verifierade. Ett äldre fel i taktgränsen och fyra fel i mellanbyggen av den nya ljudvägen. Inga återöppnade fynd, övertagna öppna fel eller kvarstående bekräftade fel i denna granskning. N-012 liknar N-002 men orsakades av den nya stereobufferten. Det gamla reverbprovet klarade även det nya bygget.
- Steg 15,99 och 16 ska ligga i skilda takter. En kopierad sen ton ska inte avrundas till början av takten efter målet. Fasta gränsfall kompletteras av 300 kombinationer med bestämda frön och taktarter. Ett 6/8-klipp med partiell andra takt användes som motprov vid återläsning.
- Enbart vänster kanal hade gett ett svagt eller tyst slag med vissa stereokällor. Provet använder en 300 Hz-signal i höger kanal. Originalklippet raderas. Efter klipp ut och klistra in har projektet exakt en ljudfil med rätt byte. Den exporterade mixen är hörbar och identisk efter lokal omladdning och efter ny import.
- Två granskare kunde oberoende visa en nivåskillnad på cirka 3 dB när en tom rad panorerades. Steget från 0 till 1 procent på en spelad rad, helt panorerad rad på delvis panorerat spår och mono efter stereoklipp avslöjade varför enbart filtrering av tomma rader inte räckte. Sista provet i `tools/reverb119.mjs` gör 72 WAV-renderingar i 18 grupper med fasta lägen, automation, reverb och kompressor. En separat granskare provade den sista ändringen först i minnet och sedan på källkoden.
- Granskaren av ljudpaketet kontrollerade de 39 ljudfilerna, återläste alla 49 nya val och renderade de åtta kompen i 50, 100 och 200 BPM under utvecklingen. De uppmätta WAV-topparna låg mellan −19,35 och −12,27 dBFS. Proven säger inget om volymen i en elevs hörlurar.

### Lokala slutprov

Bygge med typkontroll och hela `npm test` godkändes med 29 Node-prov samt webbläsarprov. Alla 822 ljudfiler avkodades utan nät. Kombinationsprovet i Chrome körde 100 steg med frö 119. Uppgraderingen från 0.11.9 behöll 16 klipp och offlineuppspelning. Kallstart med stängd server och avstängt nät, `stage.mjs` och `stretch.mjs` godkändes. De sex nyexporterade lektionsfilerna lästes åter av projektprovet. Webbpaketets 848 filer kontrollerades med SHA-256 mot bygget, klassrumspaketets sju filer mot `pilot/` och guiden även mot `dist/pilot.html`.

Hela **npm run test:studio** och det separata **node tools/class120.mjs --slow** godkändes. Det sistnämnda använde stängd server och nätanslutning, 1024 × 650 pixlar, två rapporterade kärnor och fyrdubblad CPU-broms. Visuellt omprov på 768 × 600 med hög kontrast och stora knappar utfördes separat under utvecklingen. Trummix kan kräva vertikal rullning.

Med 144 klipp i belastningsprovet dröjde det 2 056 ms till första uppmätta signal och 97 ms vid omspelning. Vid ett separat prov i följd gav 0.11.9 och 0.12.0 nedanstående värden i millisekunder. Varje cell visar första spelning och omspelning.

| Version | Startanrop | Signal i mätare | Knapp byter namn |
| --- | --- | --- | --- |
| 0.11.9 | 1951 / 144 | 2215 / 431 | 2150 / 407 |
| 0.12.0 | 2396 / 21 | 2694 / 101 | 2655 / 74 |

Tiderna varierar med datorns belastning och bildrutor. Enstaka körningar räcker inte för att avgöra en stabil hastighetsskillnad. Fysisk Chromebook, ljudfördröjning i hörlurar, skolans lagringspolicy och delade profiler återstår. Inget publicerat för 0.12.0.

### Inför publicering

Ny export från Git-index, npm ci, bygge, npm test, kallstart, stage, stretch och test:studio passerade. Skillnaden i kontrollsummor för nio textfiler mot arbetskopian kom från radslut. Alla ljudfiler var identiska. Separat granskning av huvudsidan i Chrome på 320 till 1366 pixlar kontrollerade länkar, tangentbord och att ett tystat spår inte gav signal. Ett saknat mellanrum i den smala rubriken rättades. Spelaren visas först när JavaScript och Web Audio är tillgängliga.

## 0.12.1 – oberoende granskning av 0.12.0 den 18 december 2026

Utgångspunkt var den rena arbetskopian `53dedd0` och ett separat sparat produktionsbygge. Tre underagenter tog var sitt område inom ljud, redigering och tillgänglighet. Huvudagenten kontrollerade rapporten mot koden, hanterade MIDI, egna ljud, huvudsidan och provmetoden samt körde det gemensamma slutbygget. Andra än författarna granskade även ändringarna. Vi använde syntetiska projekt och avskilda Chrome-profiler.

### Resultat mot den externa rapporten

| Område | Reproduktion, rättning och motprov |
| --- | --- |
| 1. Ljudnivå | På samma stereomaterial gav två startlägen 3539 respektive 1769 vid full panorering och 1769 respektive 1251 i mitten. Vi fann även nivåfelet med opanorerade trummor och en senare stereofil. Nu skiljs inspelad stereo från trummornas nivåjustering. Vi jämförde loop, spolning, överlapp, panorering, automation och WAV. I Gitarrstudion kontrollerades även förstärkarens ingång i båda versionerna. Helt och klippt panorerat trummönster får faktorn √2 och piano behåller 1. |
| 2. Reverb | När rumsklangen sattes till 60 procent minskade största uppmätta steg i ett trumprov från 0,10558 till cirka 0,00019. Även stereofiler utan trummor berördes. Lägg till, ta bort och sätt tillbaka rumsklangen med Delay kvar. Provgränsen är 0,003 för berörda växlingar. |
| 3. MIDI | Avstängd bastrumma och dämpad rad gav båda 127 i den gamla exporten. Vi läste tillbaka riktiga MIDI-händelser. Den tysta raden utelämnas och övriga får 23, 91 och 127 i accentprovet. Utan överstyrning behåller ett importerat anslag på 91 sitt värde. |
| 4. Egna ljud | Beskärning till 1,25 s av en 2,30 s lång fil kunde ge ett extra sampel. Ny avrundning, tolerans för äldre klipp och egna utsnitt kontrollerades före och efter att källklippet tagits bort och projektet öppnats igen. Ett andra prov skilde två utsnitt ur samma fil. |
| 5. Steginmatning | Två slag med 1/16 valdes tidigare på 0 och 2. Nu hamnar de på 0 och 1. När två steg inte får plats visas en förklaring. Även tät följd, åttondelar, pianorulle och inspelning ingår. |
| 6. Tangentbord | Mina beats behåller fokus vid sparande och radering. Behåll får fokus först. Vi provade också ändringar från en andra flik, Enter på Återställ mix och Ctrl+Z. Status visas i en statusregion, panelknappar använder enbart `aria-pressed`. |
| 7. Huvudsida | Med avstängda bildrutor stod knappen kvar på Stoppa exempel och ljudenheten var aktiv i 0.12.0. Nu stängs den även utan bildrutor. Nekad enhet och snabb start, stopp, start kontrollerades. Sidans verifiering ingår i standardprovet. |
| 8. Swing | Taktens längd följer med till syntes och MIDI. Slag precis före inre och sista taktstrecket fick samma fördröjning i alla fem taktarter. Även byte mellan 4/4 och 3/4 och tillbaka kontrollerades. |
| 9. Redigering | Eget ljud följer med vid kitbyte. Ångra återställer mixen. Ctrl+A och Delete tar inte bort osynliga slag. Färdiga beats följer 6/8 och skyddar andra takter i delade klipp. Vi provade även kopiering till en ofullständig takt. |
| 10. Tillgänglighet och återställning | Kontroll vid 768 × 600, stora knappar, hög kontrast, taktart i listan, förval, namndubbletter, originalnamn vid återställning och felmeddelande för okända trumljud. Huvudsidans hopplänk och fokusmål kontrollerades vid 360 px. |

### Fynd utöver rapporten och egen motgranskning

- Ett mycket sent slag kunde avrundas till tick 1920 och skapa en extra takt. I provet hamnar det nu på 1919. Två tangenttryck före nästa rendering kunde bli ett enda slag. En annan flik kunde dessutom få fokus att försvinna genom att ta bort sista beatet.
- Två mellanbyggen gav följdfel. En för bred ljudrättning ändrade distorsionen på vanliga monofiler. Ett reglagetag kunde kräva flera ångra efter fokusbyte. Båda har egna motprov.
- Filprovet stannade när originalfliken skulle radera en flikkopia. Vid ett av tre instrumenterade försök fanns samma låsägare kvar efter stängning. I ett oberoende minimiprov löste Playwright `waitForFunction(async () => false)` efter 2 ms. Ett synkront falskt villkor nådde tidsgränsen. Tolv anrop i fyra prov väntar nu på det faktiska svaret. Vi ändrade inte låset, och det är fortfarande förbjudet att radera en låt som en annan flik håller öppen.
- Två Vite-prov försökte öppna samma port. WebSocket är nu avstängt i båda. Under arbetet låg ett nytt Node-prov före filens asynkrona förberedelser så att Vite hann stängas. Provet ligger nu efter förberedelserna. Även tidsgräns, fördröjt sant svar och fel har prövats.
- [Fyndregistret](FYND.md) har 25 nya id, N-015–039. Där ingår två testproblem och två följdfel i mellanbyggen. Inga återöppnade, övertagna eller kvarstående bekräftade fel i de undersökta fallen. Äldre N-010 gällde visningen, medan N-025 gällde swing i ljud och MIDI.

### Slutprov

- `npm run build`, `npm test` med 33 Node-prov och webbläsarprov samt `npm run test:studio` godkända. Alla 822 lokala ljudfiler avkodades offline. Ett förnyat bygge gav identisk `sw.js` inklusive filernas kontrollsummor.
- `upgrade.mjs 0.12.0` behöll projektet med 16 klipp och offlineuppspelning. `cold-start.mjs` startade om Chrome utan server och nät. `stage.mjs`, `stretch.mjs` och `class120.mjs --slow` godkända. Det utökade provet `editor121.mjs` kördes separat på både 0.12.0 och slutbygget.
- I ett belastningsprov med 144 klipp, två rapporterade kärnor och fyrdubblad CPU-broms registrerades den första signalen efter 353 ms och omspelning efter 72 ms. Det är ett enskilt mätarprov. Det säger inte hur snabbt ljudet når hörlurarna på skolans Chromebook.
- SHA-256 kontrollerades för 848 filer i webbpaketet och sju i klassrumspaketet. Ingen publicering. Fysisk Chromebook, skärmläsare, mikrofon, MIDI-enhet och hörlursprov återstår enligt [STATUS.md](STATUS.md).

## 0.12.2 – granskning inför klassrumspilot den 18 december 2026

Utgångspunkt var den oincheckade arbetskopian 0.12.1. Före ändringarna sparades bygget i `checks/version-0121` och källorna i `checks/base122`. Git HEAD var 0.12.0. Tre underagenter granskade filhantering, offlinepaket och omstartsprov. Huvudagenten byggde Pilot-vyn, kontrollerade ändringarna och körde gemensamma prov. Andra granskare läste även filkopplingen och Pilot-vyn.

### Vad som kunde motbevisas eller bekräftas

- **Filskydd.** Testet blockerade bara lokala projektskrivningar. Det gick fortfarande att skriva två spår i en separat fil. Efter omstart öppnades den äldre låten med ett spår. I 0.12.1 kunde en bekräftad överskrivning då ersätta tvåspårsfilen med den gamla låten. När den lokala versionen är föråldrad får den nu inte överta den nya filens kontrollsumma. Vi provade också en lyckad sen transaktion, avbruten filväljare och ett skrivfel med samma feltyp som ett frivilligt avbrott.
- **Offline.** Efter att pilotguiden tagits ur cachen och en hämtning misslyckats stod Redo offline kvar i 0.12.1. Vi visade även att ett tidigare godkänt resultat i Pilot kunde ligga kvar när en separat kontroll redan hade signalerat fel. En annan kontroll använde en skriptfil med rätt kontrollsumma men fel innehållstyp. Chrome avvisade filen medan den gamla fullständiga kontrollen godkände den. Okända webbadresser ska fortfarande kunna ge 404 utan att skada installationsstatusen.
- **Omstartsprov.** En sidstart med nät följd av avstängt wifi gav ingen möjlighet att bekräfta omstarten. I en separat Chrome-profil stängde vi hela webbläsaren och servern, öppnade utan nät och kontrollerade både låt och provmarkör. Ljudet kvitterades i testkoden. Vi har inte kontrollerat att det hördes i ett par fysiska hörlurar.
- **Motgranskning.** En granskare upptäckte i första kodutkastet att återanslutning kunde ändra rapporten och att en för gammal markör dolde rensningsknappen. Båda förhållandena rättades före första gemensamma bygget. Rapporten jämfördes före och efter återanslutning. En utbytt markör och en markör äldre än 24 timmar avvisades. Kompaktläget vid 768 × 600 döljer statusknappen. Ett prov fick därför vänta på laddat tillstånd i dokumentet. Installationsvyn finns i Arkiv. Vi kontrollerade också 1024 × 650, stora knappar, kontrast samt fyra utskrivbara A4-sidor.
- **Avgränsning.** [N-040–N-046](FYND.md) är sju nya id, varav fem gäller 0.12.1 och två det första utkastet. Inga återöppnade eller övertagna öppna id. Appen kan inte avgöra om en ny sida kom från en omladdning, ny flik eller full omstart. Därför krävs även användarens bekräftelse. Filbyte, hörlurar, skolans inloggningspolicy och fysisk Chromebook återstår enligt [STATUS.md](STATUS.md).

### Egen slutgranskning av 0.12.2

Jag jämförde de ändrade källorna med den sparade arbetskopian, granskade flödet från autosparning till filkoppling och kontrollerade att omstartsprovet bara skriver en separat markör i sessionens databas. Jag provade särskilt att neka just markörens skrivning efter lyckad provlagring och att ta bort en cachefil efter godkänd grundkontroll. Det första fallet gav inget omstartsgodkännande. Det andra drog tillbaka det gamla resultatet och gav en hämtbar rapport över felet. Efter rensning stämde databasens projekt och historik med utgångsläget. Det utökade provet finns i `tools/pilot122.mjs`.

- Bygge och typkontroll, hela `npm test` med 33 Node-prov, avkodning av 822 ljudfiler och 100 steg offline med frö 119 godkända. Alla delprov i studiosviten kördes i grupper. Även Beatmaker i långsam profil, kallstart utan server, scen, tidssträckning och uppgradering från 0.12.1 med 16 bevarade klipp gick igenom.
- Kontrollsummorna stämde för 848 filer i webbpaketet och sju i klassrumspaketet. De sex lokala lektionsfilerna har version 0.12.2 och klarade återläsning. Ingen publicering eller fjärrkörning.
- I enskilda mätningar blev första signalen betydligt senare än vid förra granskningen. Jag körde därför samma belastningsprov växelvis i båda versionerna under denna session. Två rapporterade kärnor, fyrdubblad CPU-broms, 144 klipp, ny profil per körning och nätet avstängt vid uppspelning.

| Körning | Version | Första startanropet | Första signal i mätaren | Signal vid omspelning |
| --- | --- | --- | --- | --- |
| 1 | 0.12.2 | 1293 ms | 1645 ms | 142 ms |
| 2 | 0.12.1 | 1192 ms | 2161 ms | 201 ms |
| 3 | 0.12.2 | 1997 ms | 2291 ms | 150 ms |
| 4 | 0.12.1 | 1103 ms | 2058 ms | 126 ms |

Startanropet låg senare i båda körningarna av 0.12.2. Första uppmätta signalen låg både före och efter jämförelseversionen. Två körningar per version räcker inte för att avgöra om skillnaden är bestående. Den tydligaste kvarstående osäkerheten är tiden före första uppspelning på skolans utrustning. Provet mäter inte hörlurslatens. Inga kvarstående bekräftade fel i de undersökta fallen.

## 0.12.3 – omgranskning av lokal 0.12.2 den 18 december 2026

Utgångspunkten var arbetskopian och webbbygget från 0.12.2. Git HEAD är den äldre 0.12.0. Kopior av källor och bygge sparades separat före ändringarna. Vi använde syntetiska låtar i isolerade Chrome-profiler på Windows och läste den externa rapporten mot både källor och mätningar. Inga elevfiler eller driftmiljöer användes.

### Prövning av rapporten

- Tre underagenter ansvarade för filhantering, offline respektive ljud. Jag följde de tre kodvägarna för sena sparbesked, granskade ljudets kanalval, effektordning och reparationskön och ansvarade för Pilot, steginmatning, kontrast, prestandaprov och gemensamt bygge. Offlinegranskaren prövade sparskyddet genom läsning. Filgranskaren granskade mina ändringar i ljudstart och editor. Ljudgranskaren kontrollerade därefter hanteringen av pausad enhet och belastningsprovet.
- Alternativ förklaring till de tre filfelen var att en säkerhetskopia bara såg felkopplad ut i gränssnittet. `save123.mjs --old` läste själva filerna efter omladdning och Ctrl+S. Två spår blev ett i alla tre fallen. I den nya versionen fanns båda kvar. En längre väntan på en korrekt lokal skrivning ger fortfarande en bestående koppling. Ett nej när filen har ändrats på disk bevarar både öppet projekt och fil.
- Enbart nyckelkontroll hade kunnat fungera om trasigt innehåll alltid gick att radera. Kontrollerade undantag i `maintenance118.test.mjs` visar varför det antagandet är otillräckligt. Data behålls vid tillfälliga läsfel, återstående filer kontrolleras och ett misslyckat försök utan nät kan följas av reparation. I Chrome reparerades ikonens medietyp även när samtliga filnamn fanns. Det var simulerade lagringsfel, ingen skadad fysisk disk.
- Ljudprovet använde Web Audio i Chrome med en kontrollerad ljudklocka vid 44,1 kHz. Med panorering helt åt vänster minskade största uppmätta nivåsteget vid urkoppling av Kompressor från 0,33943 till 0,00109 och vid återinfört Reverb efter Delay från 0,20558 till 0,00124. Provet kräver mindre än 0,003 samt ett kvarvarande eko. Även 10 ms mellan borttagning och återinsättning provades. Vi jämförde distorsion, förstärkare, ekonivå vid automation och enskilda sampel mot WAV. Nivåerna vid en extra monofil och en faktisk stereofil jämfördes med ett ensamt trumklipp. Detta mäter signalen före den fysiska ljudutgången.
- I 0.12.2 kunde en pausad enhet ge godkänt ljud och en bakåtställd klocka ge omstartsbekräftelse i samma dokument. Tre snabba tryck gav positionerna 0, 0, 7 inklusive befintlig ton. Samma prov i 0.12.3 ger 0, 2, 4, 7. Ett klipp på två steg låter eleven välja ett kortare notvärde och gå runt mellan stegen. Kontrollen av färg och fokus ingår i `class120.mjs`.
- I motgranskningen hittade vi även en paus under beredning, ett sent fel från ett ersatt ljudval och en möjlig låsning vid nekad instrumentstart. De två första bekräftades mot tidigare version med `reverb119.mjs --old123`. `review123.mjs` provocerar nu även fel vid skapande av enheten och vid dess återstart. Eleven kan fortsätta redigera samma klipp. Öppning av Pilot, flikbyte, nätåterkomst, fel tid, gammal markör och ändrad markör med samma tid provas separat. Slumpvärdet ingår inte i rapporten.

### Slutsats om återkommande fel

[Fyndregistret](FYND.md) har 15 nya id, N-047–N-061. Inga återöppnade eller övertagna öppna id och inga kvarstående bekräftade fel i de undersökta fallen. Fyra följdfel gäller en väntande filkoppling, två effekter av nivåkompensation före bearbetning och kontrast efter fokusändring. Övriga fynd gäller tidigare obesökta fall eller regler som skilde sig mellan delsystem. De gamla direkta proven finns kvar. Publicering och fysisk pilot ingick inte.

### Prestanda och motprov på färdigt bygge

SHA-256 var identisk för `audio.ts`, `effects.ts`, `pattern.ts` och `patternQueue.ts` i de sparade källorna från 0.12.1 och 0.12.2. Det stärker granskarens bedömning om ljudvägen. Fyra filer räcker inte för att bevisa orsaken till en äldre enskild mätning på 353 ms. Ljudenhetens starttid varierar. I 0.12.3 får de första jobben i ljudkön starta före den synkrona konstruktionen av ljudenheten. Behörighetsanropet ligger fortfarande i samma användarhändelse.

`node tools/bench.mjs --large --production --runs=3` kördes först med `--baseline` och sedan utan. Tabellen visar millisekunder från klick i separata profiler, 144 klipp, två rapporterade kärnor, fyrdubblad CPU-bromsning och avstängt nät. Jämför samma position i respektive serie.

| Version | Skapa ljudenhet | Första startanrop | Första utslag i mätaren | Utslag vid omspelning |
| --- | --- | --- | --- | --- |
| 0.12.2 | 33 / 8 / 10 | 195 / 161 / 169 | 309 / 223 / 227 | 75 / 74 / 76 |
| 0.12.3 | 30 / 10 / 8 | 186 / 165 / 156 | 312 / 238 / 220 | 74 / 70 / 75 |

Övriga enstaka körningar gav 539 ms för 0.12.2 och 305 ms för 0.12.3. Vid 539 ms tog skapandet av ljudenheten 207 ms. Ingen av dessa körningar mätte ett lika långsamt enhetsanrop som de äldre loggarna på cirka 365 ms. Vi kan varken belägga en varaktig försämring eller utlova en vinst på 300–370 ms. Mätaren uppdateras per bildruta. Den mäter inte hörlurslatens.

Med tillvalet `--mixed` har varje spår omväxlande ett monokomp och en stereofil samt Delay och Kompressor. Hälften börjar med varje ljudtyp. Med mastern inräknad skapades 13 respektive 25 kompressorer. Den enstaka mätningen gav 315 ms till signal och 89 ms vid omspelning i 0.12.2, 340 respektive 107 ms i 0.12.3. Detta är ett startprov. Långvarig belastning med överlappande klipp och verklig ljudutgång behöver mätas på skoldatorn.

Samma korrigerade läsfelsprov kördes från både den gamla och den nya arbetskatalogen. I `checks/base123` returnerade den gamla workern felaktigt sant efter ett läsfel med samtliga nycklar kvar. Den nya klarade såväl det provet som samtidiga kontroller och reparation. Även vid full omstart av Chrome med avstängd server och utan nät gick det att läsa provmarkör och projekt samt spela. Uppgradering från 0.12.2 bevarade alla 16 klipp i testlåten.

**Precisering av rapporten**. Versionsnumret i `sw.js` förekommer i den inbäddade pilotguiden. Workerns egen versionsnyckel bygger på innehållets hash. Fältet `appVersion` finns i projektfilerna. Alla sex lektionsfiler har version 0.12.3. Webbarkivets 848 poster och klassrumsarkivets sju poster kontrollerades med SHA-256, inklusive identisk guide. Alla sex lektionsnamn har UTF-8-flagga.

### Slutkontroll

`npm run build`, `npm test` (34 Node-prov och webbläsarproven), `npm run test:studio`, `upgrade.mjs 0.12.2`, `cold-start.mjs`, `stage.mjs`, `stretch.mjs` och `class120.mjs --slow` passerade. Alla 822 ljudfiler avkodades utan nät. Kombinationsprovet körde 100 steg med frö 119. Alla sex lektionsfiler lästes tillbaka. Även 40 syntetiska elevsvar ingick. Efter den sista ändringen i hanteringen av nekad instrumentstart kördes standardprovet om i sin helhet mot slutbygget. Testloggarna ligger lokalt under `checks/`, bland annat `suite123-final.log`, `studio123.log` och `cold123.log`.

Kvar att göra i fysisk elevprofil är att prova verklig filbehörighet, hörlurar, mikrofon, ChromeVox, längre uppspelning med blandade spår och omstart av själva datorn med wifi avstängt. Den simulerade CPU-profilen begränsar inte all hårdvara eller alla ljudtrådar.

## 0.13.0 – klassrumsprov den 18 december 2026

Utgångsversionen var arbetskopian 0.12.3, sparad före ändringarna i `checks/base130` och `checks/version-0123`. Senast publicerad version är 0.12.0. Detta är en lokal version. Projektets nästa praktiska steg är prov på skolans utrustning. Därför fick Pilot två nya frivilliga prov som kan köras med nätet avstängt.

### Oberoende kontroll och motprov

Tre underagenter delade på projektfilen, mikrofonen och en oberoende läsgranskning. Jag ansvarade för integration, rapport, konfliktkontroll, gränssnitt, webbbygge och körning av de gemensamma proven. Jag läste hur provdata skapas och jämförs, när inspelningsbehörighet begärs, hur mikrofonspår stängs och hur sena resultat hindras från att uppdatera en ny omgång.

- **Äldre flik rensar nyare omstartsprov.** På 0.12.3 blev posten i IndexedDB tom efter att en flik rensade med föråldrad information. Det var en verklig radering. Efter rättningen läser skrivtransaktionen först det aktuella värdet och kan neka ändringen. Nästa avsiktliga rensning fungerar.
- **Samtidiga försök att starta provet.** I mellanbygget var databasposten skyddad men den äldre fliken erbjöd fortfarande Förbered. Granskaren föreslog ett motprov med två flikar som båda sett tomt läge. Vi kunde återskapa det felaktiga knappvalet. Den färdiga versionen visar den aktuella markören och låter ingen av de redan öppna flikarna bekräfta en ny omstart. [Fyndregistret](FYND.md) har två nya id, N-062 och N-063, inga återöppnade, övertagna öppna eller kvarstående bekräftade fel.
- **Fil och låt.** Samma fil under ett nytt namn godtas. En tidigare provfil, ändrat innehåll av samma längd och för stor fil godtas inte. Storleksprovet läser inga byte ur den stora filen. Ett avbrutet filval räknas inte som ett lyckat prov. En fördröjd läsning avbröts genom byte till Lektionsbank och gav inget sent godkännande. Hela det lokala projektlagret med en syntetisk låt jämfördes före och efter. Inget i lagret ändrades.
- **Mikrofon.** Försök med syntetiskt ljud via Web Audio, nekad behörighet, tystnad, sen behörighet, nytt försök och hörbar signal. Webbläsarprovet kontrollerar att spåren slutar vid resultat, avbrott, flikbyte, dold sida och stängd dialog. En sent beviljad äldre ström får inte avsluta den nya. Den vanliga grundkontrollen frågar aldrig efter mikrofon. Tidigare basuppspelning stoppas när mätningen börjar.
- **Tillgänglighet.** Pilot kontrollerades i Chrome vid 1024, 768 och 480 pixlars bredd. De två smalare visningarna använde större text och hög kontrast. Inga kontroller krävde sidledsrullning. Tangentbordsfokus och Escape provades. På låg skärm behöver läraren rulla ned till de frivilliga proven och rapporten. Den utskrivbara guiden höll sig inom fyra A4-sidor i utskriftsläget.

### Prestanda och begränsningar

På Windows i lokala Chrome-profiler med två rapporterade kärnor och fyrdubblad CPU-bromsning gick det att spela upp 144 klipp offline. Första utslaget i mätaren kom efter 347 ms och vid omspelning efter 73 ms. Med blandade spår och 25 kompressorer var tiderna 486 respektive 105 ms. Skapandet av ljudenheten tog 31 respektive 184 ms. Varje scenario kördes en gång. Dessa värden visar funktion och kan inte användas för att fastställa förändrad prestanda eller fördröjning i hörlurar.

Mikrofonprovet visar bara en nivåökning. Elevens verkliga inspelning och ljudkvalitet behöver provas med hörlurar på skoldatorn. Filprovet testar lokal hämtning och återläsning. Verklig överskrivning, delning mellan datorer, skolans profilpolicy och ChromeVox kräver fysisk pilot. Ingen elevdata, fysisk mikrofon eller extern tjänst användes i de automatiska proven.

### Slutkontroll av 0.13.0

Godkänt lokalt på Windows i Chrome med syntetiska projekt och simulerad mikrofon. `npm run build`, `npm test` inklusive 34 Node-prov och de tre nya Chrome-proven, `npm run test:studio`, uppgradering från 0.12.3, `cold-start.mjs`, `stage.mjs`, `stretch.mjs` och det separata belastningsprovet med blandade spår passerade. Alla 822 ljudfiler avkodades utan nät och 100 steg med frö 119 passerade. När ett nytt mikrofonprov avbröts återstod det tidigare godkända filprovet i rapporten. Den fulla omstarten stängde Chrome och servern, öppnade utan nät och återläste markör och projekt.

Webbarkivets 848 poster och klassrumsarkivets sju poster kontrollerades med SHA-256. Guiden i klassrumspaketet var byteidentisk med webbpaketets guide. Sex lektionsfiler med version 0.13.0 lästes tillbaka. Även `git diff --check` och `node tools/needs-build.mjs` gav noll. Detaljer finns lokalt i bland annat `checks/suite130.log`, `checks/studio130.log`, `checks/pilot130old.log`, `checks/pilot130collision.log` och `checks/cold130.log`. Ingen publicering gjordes.

## 0.13.1 · Oberoende rapport om 0.13.0 och egna motprov

Utgångspunkt var den lokala appen 0.13.0. Git HEAD var 53dedd0 och motsvarade 0.12.0. Källor och webbbygge för 0.13.0 sparades separat för jämförelsen. Alla projekt i proven var syntetiska. Tre underagenter undersökte filhanteringen, service workern och mikrofonen. En annan än författaren läste ändringarna i filkoppling, provmarkör, filprov och ljudstart. Huvudagenten granskade koden, körde slutproven och kontrollerade leveranserna. Inget publicerades.

### Vad som gick att återskapa

- **Filskydd.** Vid nekad autosparning sparades två spår i en räddningsfil medan ett fanns kvar lokalt. Efter byte A → B → A räckte det att fördröja eller neka läsningen av B:s filkoppling. Ctrl+S ersatte räddningsfilen med den äldre låten. I 0.13.1 bevarades två spår i båda fallen och ett i den separata filen. En normalt sparad koppling återställdes fortfarande med överskrivningsfråga. Att välja samma låt behöll osparade ändringar.
- **Omstartsmarkör.** Ett injicerat läsfel fick knappen Bekräfta att försvinna i 0.13.0. En skrivning köad direkt efter rensning gav beskedet att markören sparats. I 0.13.1 gick det att bekräfta på nytt, rapporten behöll resultatet efter en avbruten rensning och den konkurrerande skrivningen gav en konflikt vid nästa åtgärd. Testet kontrollerar även innehållet i den hämtade rapporten.
- **Offline.** Fyra nya Node-prov fallerade med 0.13.0. De provar fel medietyp med snabbkontroll före och under reparation, helt otillgänglig cache och övergående fel vid listning respektive öppning. Alla sex underhållsprov passerade efter rättning. Vanlig snabbstart läser bara nycklar. Full kontroll av filinnehållet görs separat.
- **Mikrofon.** Det tidigare provet begärde standardbehandling och missade korta växlande signaler efter ett startklick. Tystad ingång och nekad start av ljudklockan gav missvisande råd. I Chrome med syntetisk ingång och riktiga ljudnoder skildes dessa fall från tystnad och nekad mikrofonåtkomst. En sen ström efter avbrott stoppades utan att den nya mätningen avbröts. Enhetens verkliga brusnivå och skolans behörigheter återstår.
- **Fokus och läsbarhet.** Enter tappade knappfokus i 0.13.0. Vid 768 pixlar mätte flikarna 59, 42, 42, 42 och 42 pixlar. I 0.13.1 behölls fokus och samtliga mätte 59 pixlar. Etikett, värde och överrubrik mätte 16 pixlar mot tidigare 11,7, 13 och 11. Kontroll av hög kontrast omfattade även länken, rapportknappen och statusfärgen.
- **Ljud.** När konstruktion av AudioContext nekades fick tangenttryck, gitarrens referenston och stämapparaten felbesked i appen. Efter återställning kunde proven fortsätta. Vid kodläsning hittades också för tidig registrering av ljudnoder i ljudredigering och förlyssning. Källan registreras nu först när den startat. Sångstudion rensar sitt felbesked vid nästa lyckade start. Inspelning skiljer mikrofonfel från fel efter beviljad åtkomst.

### Avgränsning

Tio nya fynd i [fyndregistret](FYND.md), varav tre följdfel med egna mekanismer. Inga tidigare id återöppnades. Den tidigare felbeskrivningen för N-047 gällde en annan redigering av låten. Här var det en kvarvarande filkoppling efter två projektbyten. Flera samtidiga klick på filväljaren var en risk vid kodläsning. Den redovisas tillsammans med stoppad filläsning. Användarhandboken beskriver nu att rapportresultaten försvinner redan när lärarverktygen stängs. Den fullständiga provlistan hämtas ur paketets testkommando.

Vid den första körningen av det nya motprovet väntade testet på en synlig statusknapp även när smal vy dolde den. Det rättades i provet genom att kontrollera status i dokumentet och återgå till bred vy. Det var inget fel i studion. Prestandaprovets gamla förväntan om en kompressor per blandat spår gällde en ännu äldre version. Såväl 0.13.0 som 0.13.1 använder två per blandat spår och en för mastern.

### Slutprov lokalt

- `npm run build` och `npm run test:studio` godkända. Uppgraderingen från 0.13.0 behöll låten med 16 klipp. Vid `cold-start.mjs` stängdes Chrome och testservern. När Chrome öppnades igen utan nät gick låten att spela upp och omstartsmarkören fanns kvar. Ljudbekräftelsen var simulerad. Även scenprovet och tidssträckningen passerade.
- `npm test` passerade samtliga 38 Node-prov och Chromeproven fram till filprovet. En ny kontroll krävde att knappen helt skulle sakna skugga även med tangentbordsfokus. CSS-regeln för fokus ger avsiktligt en mörk kant runt den gula konturen. Provet delades därför upp. Det kontrollerar först synlig fokusmarkering, flyttar sedan fokus och kontrollerar att muspekaren inte ger den inaktiva knappen en inre ram. Båda delarna godkändes utan ändringar i bygget. Provet höll också kvar en filläsning, utlöste 15-sekundersgränsen utan väntetid och bekräftade att ett sent svar inte skrev över felet. Nästa läsning lyckades.
- Webbpaketets 848 poster stämde med integritetslistan och service workern. Klassrumspaketets sju poster stämde med pilotmappen. Kontroll med SHA-256, samtliga sex lektionsfiler med appversion 0.13.1. Pilotguiden är likadan i webben och klassrumspaketet.

- Slutet av standardsviten kördes separat på samma webbbygge. `file130.mjs`, `mic130.mjs`, `pilot130.mjs`, `save131.mjs` och `pilot131.mjs` passerade. Vid borttagning av en tillfällig byggväg i sparprovet låg ett villkor med namnet `local` kvar. Det gav ReferenceError i testkoden. Offlineomladdning är nu obligatorisk i det provet och omkörningen gick igenom. Även det slutliga motprovet `pilot131.mjs --old` återgav felen. Skärmbilderna av rapporten och hög kontrast vid 768 pixlar granskades visuellt.

### Uppspelning i samma testmiljö

Windows och Chrome med syntetisk låt, 144 klipp, två rapporterade kärnor, fyra gångers CPU-bromsning och frånkopplat nät. Tre nya profiler per version med `node tools/bench.mjs --large --production --runs=3`, även med `--baseline` för 0.13.0. Millisekunder från klick till första utslag i mätaren.

| Version | Första spelning, tre prov | Median | Omspelning, tre prov | Median |
| --- | --- | --- | --- | --- |
| 0.13.0 | 1176, 1778, 1611 | 1611 | 112, 218, 274 | 218 |
| 0.13.1 | 1734, 1298, 764 | 1298 | 251, 127, 136 | 136 |

I studiosvitens enskilda mätning fick 0.13.1 först 1366 ms och sedan 143 ms. Med blandade spår och 25 kompressorer gav 0.13.0 i ett prov 1806 respektive 273 ms och 0.13.1 gav 1881 respektive 306 ms. De nya proven av båda versionerna varierar avsevärt och är långsammare än den äldre engångsmätningen. Inget tydligt stöd för en generell versionsskillnad. Mätaren är beroende av bildrutor. Hörbar latens, mikrofon, hörlurar, faktisk filbehörighet, ChromeVox och kallstart på en fysisk skol-Chromebook återstår.

## 0.14.0 · Tonartsanpassning, 19 december 2026

Utgångspunkt var 0.13.1 (874ede0). Tre underagenter arbetade separat med ljudvägen, biblioteket och verifiering. Huvudagenten ansvarade för tonartsregler, infogning, klipp, inställningar, lagring och slutbygge. Inga elevfiler eller användarprofiler användes.

### Prov och motprov

- En oberoende granskare provade alla 24 × 24 kombinationer av dur och moll. De fasta proven i `tools/keys140.test.mjs` räknar separat på varje märkt ljudloop i alla 24 tonarter. 123 ljudloopar omfattas. 61 har inbyggda effekter. Okända tonarter, enstaka ljud och trummor undantas. Import och sparning med de 26 lägena för respektive ljud provades separat i minnet, totalt 3 198 fall. Äldre klipp och manuella nollvärden hålls isär. Förfalskad tonartsmetadata får inte ersätta katalogens uppgift.
- `tools/key140.mjs --slow --screens` med stängd server och avstängt nät gav D-moll från Rain Neon, och F-dur vid dragning av Marimba Groove. Ångra återställde det tomma läget. Ljudmätning gav fem halvtoners höjning och samma längd 9,6 s vid 100 BPM. Förlyssning, uppspelning och källorna som skickas till WAV stämde överens. Vi kontrollerade även olika inställningar för samma ljud, omstart, byte från en äldre fil och aktiv anpassning av den. Projektet innehöll inga nya ljudfiler.
- `tools/audio140.mjs` mätte den färdiga stereofilen med en syntetisk 220 Hz-ton. Resultatet var 294 Hz, 165 Hz, 294 Hz och 220 Hz samt 183,5 Hz för en äldre effektloop med hastighetsanpassning från 120 till 100 BPM. Arbetstråd och reservväg gav samma data. Avbrott och återanvändning fungerade.
- En underagent provade tangentbord, byte av tonart med aktivt filter, 1024 × 568 samt 480 × 720 med stora knappar och hög kontrast i utvecklingsläget. Huvudagenten granskade det färdiga biblioteket och klippens märkning i 1366 × 768. Ett lokalt lyssningsprov i `checks/Tonartsprov-0.14.0.najad` använder samma två ljud i originaltonart och med automatisk anpassning. Startanropet för dess fyra klipp kom efter cirka 448 ms första gången och 11 ms andra gången i en enskild körning med två rapporterade kärnor och fyrdubblad CPU-broms. Mätningen avser anrop i Web Audio, inte ljud ut till hörlurarna.
- `npm run build` och `npm test` passerade, inklusive 42 Node-prov och 100 steg med frö 119 offline. 822 ljudfiler avkodades. Uppgradering från 0.13.1 bevarade testprojektet med 16 klipp. Kallstart med både Chrome och servern avstängda före omstarten fungerade utan nät. 847 poster i offlinepaketet och båda zip-arkiven verifierades med SHA-256. Inget publicerat.

### Fynd

Två nya id i [fyndregistret](FYND.md). N-074 berör automatval och N-075 testets öppningsbekräftelse. Båda är verifierade. Inga återöppnade, övertagna öppna eller kvarstående fynd i de berörda flödena. Äldre effektloopar med avvikande tempo har behållit tidigare uppspelning. Deras märkning visar att angiven tonart är originalets. Verklig ChromeOS-maskin, hörlurslatens, ljudkvalitet vid stora förskjutningar och många samtidiga unika loopar behöver prövas i skolan.

### Slutprov på bygget

Även `npm run test:studio`, `node tools/stretch.mjs`, `node tools/stage.mjs` och omproven för uppgradering och kallstart passerade. I belastningsprovet med 144 klipp kom första signalen på mätaren efter 356 ms vid första starten och 82 ms vid nästa. Ett separat lokalt prov med 12 spår à 12 klipp kördes offline i tvåkärnig profil med 4× CPU-broms. Rain Neon och Marimba Groove användes växelvis, först i Auto och sedan med −4, −3, −2, −1, +6, +1, +2, +3, +4 och −5 halvtoner. Första anropet till ljudkällan kom efter 1 156 respektive 781 ms. Spelklockan gick och inga sidfel rapporterades. De två proven har olika innehåll och mätpunkter. Båda är enstaka mätningar, inga garantier för en fysisk dator.

## 0.14.1 · Oberoende granskning av lokala 0.14.0, 20 december 2026

Utgångspunkt var det sparade bygget i `checks/version-0140`, med motsvarande källor i `checks/base141`. Tre underagenter undersökte separat ljud, lagring och gränssnitt. Huvudagenten undersökte ackorden, granskade ändringarna och körde slutproven. Chrome på Windows med tillfälliga profiler, syntetiska projekt och lokala biblioteksljud. Inga elevfiler. Sju nya fynd N-076–N-082 i [fyndregistret](FYND.md), inga återöppnade.

### Poly Pluck och Rain Neon

En frekvensanalys av Rain Neon i biblioteket gav stöd för Dm – B♭ – Gm – A under fyra takter. En annan färgning av sista ackordet är A7. Detta är en musikalisk tolkning. Bilden visar ett klippnamn men räcker inte för att avgöra vilken projekttonart som var vald. I en separat rekonstruktion av bildens följd byttes C-dur till D-moll. 0.14.0 visade C trots att de första klingande tonerna motsvarade F, A och C. På det nya bygget visar samma följd F · C · Dm · B♭ · F · B♭ · C · F. Bytet är reversibelt.

- Underagenterna prövade namnen med andra metoder än webbläsarprovet. Huvudagenten upprepade funktionsprovet med 144 000 kombinationer i Node, inklusive omvändningar, tre- och fyrklanger, fem taktarter, fyra spelsätt, sparning och återgång. Det är ingen uppmätning av 144 000 ljudfiler.
- Motprov under utveckling visade att manuellt sänkt ters kunde lämna kvar en dursymbol. Det ger nu ett neutralt namn när den gamla följden inte kan verifieras. Omkastade toner kunde även tappa märkningen. Sparningen räknar nu tonerna oberoende av ordning. Fasta prov finns i `keys140.test.mjs`.
- Samma princip användes för ljud och gränssnitt. En sökning som behåller stoppknappen ska fortsätta spela. Ett förlängt klipp med förskjuten början ska kunna gå över loopgränsen. Ett oförändrat original ska inte tonas om. Vid exakt oktav och motsvarande tempo uppmättes hopp på cirka 0,127 och 0,267 av full skala i det syntetiska WAV-provet före rättning och noll efter.
- En separat utvecklingsserver upptog först provport 4323. Efter stängning kunde samma test starta. Paketprovet observerar hörbar AudioContext separat från förrendering. En parallell förlyssning som avbröts under förberedelse av låten påverkade inte låtens uppspelning i ljudagentens motprov.

### Slutprov

- Bygge med typkontroll, `npm test` (43 enhetstester samt webbläsarprov) och `npm run test:studio` godkända. I det stora provet med 144 klipp uppmättes 309 ms till signal vid första start och 89 ms vid nästa. Enstaka mätning på testdatorn.
- `chords141.mjs --example` exporterade ett projekt med två spår, spelade in resultatet i en WAV på 9,6 sekunder och kontrollerade återimport offline. Båda filerna ligger lokalt i checks. Separata prov för tonartsbyte, ångra, sparning, återställning, fortsatt redigering och förlyssning godkända.
- Uppgradering 0.14.0 → 0.14.1 med 16 klipp, kallstart med stängd server och avstängt nät, `stage.mjs`, `stretch.mjs` och `key140.mjs --slow --screens` godkända. I tonartsprovet rapporterade Chrome två kärnor och CPU-bromsen sattes till fyra. Ljudet höjdes fem halvtoner och längden var fortsatt 9,6 s. Webbpaketets 848 filer och klassrumspaketets 7 filer motsvarade källorna enligt SHA-256.
- Inga öppna fel bland de sju verifierade fynden. Fysisk Chromebook, verklig ljudutgång och hur eleverna uppfattar harmoniken återstår att pröva. Inget publicerat.

### Publicering av 0.14.1

GitHub och Netlify uppdaterades med 77fc76c. Publik huvudsida, demospelare, länk, PWA-manifest och 847 cacheposter verifierades i separat Chrome-profil. Efter omstart offline öppnades det sparade Rain Neon-projektet. Pilotprovet hittade sin markör och Poly Pluck kunde läggas till och spelas upp. Netlifys kontrollsummor för 846 filer var identiska med det lokala bygget. I licenses.txt skilde enbart kommentarmarkeringarna runt abcjs-licensen.

Efter de sju produktfynden återöppnades testproblemet N-008 i GitHub Actions. Ett fördröjt lås i Chrome visade att provet skrev i det gamla sökfältet. Ackordprovet använder nu samma väntan på avslutat projektbyte som de tidigare rättade proven. Fördröjt och normalt byte passerade lokalt. Ingen ändring av appen.

## 0.15.0 · 20 december 2026 · Lokal granskning

Utgångspunkt var 0.14.1 med lokalt uppdaterad produktinriktning. Ett sparat bygge finns i checks/version-0141. Allt provmaterial är syntetiskt. Tre underagenter ansvarade för lagring och projektformat, enhetskontroll och presentation respektive provsviter och kontinuerlig integration. Granskningen av konvertering och arbetsyta gjordes även av andra än författarna.

### Prov och motprov

- En vanlig fil ska behålla sitt namn och sin koppling. Äldre uppgiftsdata ska stanna i källan. Kontrollera filens byte, den nya låtens id, frånkoppling, eget ljud, notmaterial, text och anteckningar. Avbryt öppningen, jämför Ctrl+S med Spara som och kontrollera historiken efter omstart. I ett för stort projekt med 129 spår ska även ett mindre urval vara rent. Precis som tidigare krävs en kontroll av användarens eget innehåll före delning.
- Vid en oberoende provning med två flikar fick varje kopia egen identitet, ursprunglig lagring behölls och anteckningar fanns kvar. En äldre rubrik som motsvarade uppgiftens titel följde först med. Kopian får nu namnet Musikkopia i det fallet. Enhetstestet kontrollerar även kod i rubriken och att vanliga låttitlar behålls.
- Den nya verktygsraden granskades oberoende på 1024 × 650. Kontrollera direkt start, fritt byte av vy, tom låt och musikmall med stängd server. Underagentens egna prov omfattade även mindre och större skärmar, större text, kontrast, fil, simulerad mikrofon och guideutskrift. Tangentbords- och hjälpmedelsprov på fysisk enhet återstår.
- Versionsbytet ändrar ingen av de 822 FLAC-, OGG- och WAV-filerna. De jämfördes byte för byte. Bygget minskade från 48 278 161 till 48 218 316 byte. Av 848 filer ligger 847 i förhandscachen. Guiden stämmer med public/pilot.html. Samtliga filer i det lokala webbpaketet jämfördes med dist via SHA-256.

### Slutprov i 0.15.0

- Typkontroll och produktionsbygge, npm test med 45 godkända enhetsprov, npm run test:studio samt separata prov för uppgradering, kallstart, Enkelt läge med sänkt CPU-hastighet, tonartsanpassning med sänkt CPU-hastighet, tidssträckning, noteditor och gitarr passerade i lokala testprofiler. Även presentationssidan och offlineguiden kontrollerades. Det lokala webbpaketet Najad-Studio-0.15.0-webb.zip har 848 verifierade filer.
- Efter uppdatering från 0.14.1 bevarades 16 klipp och inställningen för enkel vy. Det gick att välja hela arbetsytan och starta om offline. Ett separat prov stängde Chrome helt och öppnade projektet med avstängd testserver och avstängt nät. Uppspelningen fungerade.
- Två rapporterade logiska processorer och fyrfaldig CPU-strypning i Chrome. Arbetsytan provades vid 1024 × 650. I ett enskilt uppspelningsprov med 144 klipp vid 1024 × 690 registrerades signal i webbläsaren 471 ms efter klick och 89 ms vid omspelning. Det här mäter varken MIDI-anslag eller ljudutgångens fördröjning. Separat stabilitetsprov med 256 klipp och 131 072 toner klarade sparning utan nät.
- Prov på fysisk Chromebook, riktiga behörighetsdialoger och ljud via fysiskt MIDI-keyboard och mikrofon återstår. Filproven använde testfiler i Chromes privata filsystem. Inga fjärrkörningar eller publiceringar gjordes.

Nya fynd är testproblemet N-083 och titelhanteringen N-084. Båda är åtgärdade. Inga återöppnade fynd i de prövade flödena. För kvarvarande utrustningsprov och tidigare begränsningar, se [STATUS.md](STATUS.md).

## 0.15.1 · 20 december 2026 · Oberoende granskning

Arbetskopian 0.15.0 sparades under checks/version-0150 före arbetet. Git HEAD avsåg 0.14.1. Tre underagenter granskade arkiv, offline och tillgänglighet. Huvudagenten granskade deras ändringar, kontrollerade Arkiv och Chromes tillgänglighetsträd, uppdaterade uppgraderingsprovet och körde slutproven. En annan granskare läste även service workern och Arkiv-rättningen. Det ledde till motprov med frikopplad cache och kompletterad beskrivning av tempo. Kontrollerna kördes med syntetiska projekt och distribuerade exempel i isolerade profiler.

### Utfall och alternativa förklaringar

- **N-084 återöppnades.** Kort ursprungsrubrik gav redan Musikkopia, men tidigare kopiering kunde lägga till eller kapa flera suffix så att samma rubrik följde med. Nytt enhetsprov föll på den tidigare implementationen. Arkivgranskaren prövade 34 000 kombinationer med en till fyra kopieringar och läste de sju tidigare distribuerade exemplen. Spåren bevarades i samtliga sju efter återläsning. En vanlig fil behåller sin titel. Äldre egna titlar som sammanfaller med uppgiftsdata kan också få namnet Musikkopia. Kontrollera alltid eget material före delning.
- **N-085 och N-086 gäller offline.** I Chrome avlägsnades ett redan läst ljud under en full kontroll. En extra post höll antalet nycklar oförändrat. 0.15.0 gav grönt trots att hämtningen misslyckades. En separat import med rätt byte och fel innehållstyp avvisades av Chrome utan att tidigare klartecken togs tillbaka. Med 0.15.1 visas varning i båda fallen, reparationen lyckas och en väntande uppdatering kan inte få grönt från äldre aktiv version. Enhetsprov skiljer förlorad post från frikopplat cachehandtag. Ingen frekvens för sådana lagringsfel har uppmätts.
- **N-087 och N-088 gäller ljudbiblioteket.** Vid 683 × 384 respektive 512 × 325 med större text och hög kontrast ökade resultatytan från 7 respektive 0 till 75 pixlar. Vid 1024 × 650 var den 230 pixlar både före och efter. Kontrollera att Enter når sökningen och att Tab når en synlig träff. Fokus återgår till Ljud efter stängning. Alla sex mallar gick att nå med Tab och stänga med Escape i båda vyerna.
- **N-089 och N-090 gäller navigering.** I 0.15.0 försvann markeringen när Arkiv stängdes med Escape, fokus lämnade menyn utan att hitta tillbaka till Arkiv och Tab ut lämnade menyn öppen. På slutbygget behölls markeringen och Mina projekt kunde öppnas med Enter. Chromes tillgänglighetsträd visade rätt beskrivningar för projektnamn, offlinestatus, tonart, tempo och taktart. Även efter öppning av Fyra popackord angavs rätt låt, C dur och 108 BPM.
- **Omfattning.** Sex nya fynd, ett återöppnat och inga övertagna öppna eller kvarstående bekräftade produktfel i dessa prov. Se [fyndregistret](FYND.md). Uppföljning på fysisk utrustning kvarstår.

### Slutprov i 0.15.1

- Produktionsbygge och typkontroll, npm test med 47 enhetsprov, npm run test:studio, cold-start, simple150 och key140 med --slow, stretch och stage godkända. Alla 822 ljud avkodades utan nät och var byteidentiska med 0.15.0. Samtliga 847 kontrollsummor för förhandscachen stämde. Alla 848 filer i Najad-Studio-0.15.1-webb.zip matchade dist med SHA-256. Bygget är 48 220 389 byte.
- Uppgradering från både 0.14.1 och 0.15.0 bevarade testprojektet med 16 klipp och vyvalet. Kallstart med helt stängd Chrome, avstängd server och avstängt nät klarade återöppning och uppspelning. Testmiljön använde isolerade profiler, webbläsarens privata filsystem, simulerad MIDI och testmikrofon.
- Med två rapporterade processorer och CPU-bromsning med faktor fyra klarade stabilitetsprovet 256 klipp och 131 072 toner. En separat serie med 144 klipp i 1024 × 690 gav 530, 215 och 204 ms till uppmätt signal i webbläsaren vid första spelning och 85, 90 och 74 ms vid omspelning. I studiosvitens enstaka körning var motsvarande tider 350 och 76 ms. Tiderna varierar med bland annat ljudkontextens start och bildrutor. De mäter inte fysisk ljudlatens eller MIDI-respons.
- Prov på fysisk Chromebook med ChromeVox, mikrofon, keyboard och systemets filväljare återstår. Inga ändringar på GitHub eller Netlify.

## 0.16.0 · 20 december 2026 · Instrumentrespons och MIDI

### Arbetssätt och motprov

Tre underagenter arbetade med livespel och ljud, MIDI-enheter respektive prestanda och oberoende granskning. Huvudagenten ansvarade för tagningar, pianorulle, kvantisering, integrering och slutprov. Utgångsläget var det lokala produktionsbygget 0.15.1 i en separat katalog. Jämförelsen gäller denna arbetskopia, inte historiken på GitHub.

- Den första granskningen identifierade ett försenat ljud efter släpp, kanal- och pedalproblem och en kollision mellan återanslutning och val av ingång. Samma förlopp kördes på 0.15.1 och den nya koden med simulerade portar i Chrome. Fördröjd avkodning styrdes med en spärr för att skilja ett sent ljud från ett fel på klockan.
- En annan agent prövade tagningar och kvantisering med egna exempel. Exakta trettiotvådelar vid 200 BPM måste förbli två anslag. Ett C-ackord med bara 6 ms spridning över en mittpunkt ska samlas. När korrigering skulle skjuta flera toner före start begränsas förskjutningen gemensamt. Ångra återställer Auto. Den exporterade filen för blandat spel behöll datorns A i fyra steg även när MIDI spelade utanför den synliga oktaven.
- En provton som släpptes under inräkningen ersatte innehållet i Ny tagning på ett mellanbygge. I slutprovet blev innehållet oförändrat efter avbrott. En tidig ton som hålls in på första slaget ska fortfarande spelas in. Vid kontroll av sparade positioner låses både klockan och den simulerade ljudfördröjningen, eftersom Chrome kunde ändra sin uppskattning under provet. Den separata responsmätningen använder verklig webbläsartid.
- Utöver fasta exempel prövar `take160.test.mjs` 10 000 klippta mönster med sex anslag vardera, frö 20261220. Inga nya dubbletter, anslag utanför det hörbara intervallet eller ändrade tonhöjder och styrkor i dessa fall.
- Felprovet i `regression.mjs` förutsatte en strängomvandling vid varje omritning. Efter optimeringen utlöses det avsiktliga renderingsfelet i klaviaturen. Fortsatt kontroll av stängning och redigering efter felet.
- I provet av trasig uppdatering kunde Playwright missa Försök igen när knappen försvann eller flyttades. Att invänta lagringsbeskedet var otillräckligt. I ett omprov blev det ingen registrerad aktivering trots att klickkommandot slutfördes. Testservern väntar nu med att byta ut den trasiga filen tills knappen aktiveras med Enter. Provet räknar aktiveringar och kontrollerar samma fel, omstart, cache och återhämtning som tidigare. Musvägen fungerade i tidigare körningar. Det är fortfarande oklart vad som orsakade missen under hög belastning.
- Tretton nya registrerade fynd N-091–N-103, inklusive två testproblem och följdfel i mellanbyggen. Inga återöppnade fynd och inga kända olösta fel i de verifierade fallen. Se [fyndregistret](FYND.md).

### Mätning utan nät

`response160.mjs` kördes växelvis tre gånger per version med ny Chrome-profil, servern avstängd, nätet frånkopplat, 1024 × 650, två rapporterade processorkärnor och fyrfaldig CPU-broms. Efter instrumentval och anslutning av simulerad MIDI mättes tiden från MIDI-händelsens tidsstämpel till anropet av `AudioBufferSourceNode.start` för Flygel. Alla 39 toner per version startade i ordning. Median i millisekunder med minsta och största observation inom parentes.

| Händelse | 0.15.1 | 0.16.0 |
| --- | ---: | ---: |
| Första tonen, 3 prov | 29,7 (28,1–30,5) | 2,2 (2,2–4,2) |
| Korta toner, 24 anslag | 0,8 (0,4–2,7) | 0,6 (0,4–3,8) |
| Ackord, 12 anslag | 0,8 (0,6–1,7) | 0,2 (0–0,6) |

Störst skillnad gäller första tonen. Förberedelse kan ske redan under instrumentvalet. Vid omedelbart spel innan avkodningen är färdig kan en mycket kort ton utebli i medhörningen. De följande enskilda tonerna varierade och det långsammaste omtaget tog längre tid än i jämförelseversionen. Tidigare prov med annan belastning varierade kraftigt. Förvänta inte samma tider på andra enheter.

Chrome rapporterade 10 ms för `baseLatency` och 0 eller 48 ms för `outputLatency` på slutbygget. Noll kan vara ett värde innan mätningen är klar. Uppskattningarna ingår inte i tabellen. Mätvärden nära noll begränsas av webbläsarens klockupplösning. USB, ljudkort, hörlurar och faktisk tid tills ljudet hörs behöver mätas på fysisk utrustning.

Ett mellanbygge gav 37 layoutberäkningar per spelprov mot tidigare 20. När senaste anslag och tangentmarkering uppdaterades tillsammans sjönk antalet till 19 i samtliga tre slutprov. En annan agent granskade även tömning av anslagsvärdet vid byte och återställning. Signalmätning med OfflineAudioContext för klassisk bas, piano och synt gav rätt grundton och högst 0,15 dB nivåskillnad i de valda exemplen efter korrigering för medhörningens nivå. Små skillnader i klang och i trumslagets kanter kan finnas kvar.

### Slutprov i 0.16.0

Produktionsbygget och typkontrollen, `npm test` med 55 enhetsprov, `npm run test:studio`, uppgradering från 0.14.1 och 0.15.1, kallstart, simple150 och key140 med CPU-broms, stretch och stage godkändes i Chrome på Windows. Vid uppgradering fanns samma låt med 16 klipp kvar. Omstart med stängd server och avstängt nät gav lokal uppspelning. Alla 822 ljud avkodades utan nät och var byteidentiska med 0.15.1. Alla 847 kontrollsummor för förhandscachen stämde. De 848 filerna i Najad-Studio-0.16.0-webb.zip matchade dist med SHA-256. Bygget är 48 231 516 byte.

Projektprovet med 256 klipp och 131 072 toner fungerade offline. I det separata uppspelningsprovet med 144 klipp gick det 340 ms från klick till första signal och 71 ms vid upprepning. Det gäller uppspelning av ett arrangemang. Tiderna för en spelad MIDI-ton redovisas ovan. Fysisk Chromebook, Arturia MicroLab, pedal och den hörbara latensen är kvar att kontrollera. Ingen publicering.

## 0.16.1 · 20 december 2026 · Oberoende stabilitetsgranskning

### Utgångsläge och metod

Den lokala 0.16.0 sparades i `checks/version-0160` och källkoden i `checks/src-0160`. Tre underagenter undersökte separat ljudmotorn, MIDI och offlineuppdateringar. Huvudagenten granskade inspelningstider, samtidig inmatning, projektfil och fysisk MIDI-anslutning. Därefter läste agenterna varandras och huvudagentens rättningar. Huvudagenten kontrollerade ändringarna och körde om proven på det gemensamma bygget.

Sex nya och fyra återöppnade fynd, samtliga rättade i de provade fallen. Se [N-093, N-094, N-098, N-103 och N-104–N-109](FYND.md). Ett av de återöppnade fynden var tidigare klassat som ett problem med själva provet.

- **Riktig Web MIDI på Windows.** I en isolerad Chrome-profil öppnades det anslutna Arturia MicroLab efter omstart utan nät och med stängd server. I 0.16.0 stod porten fortfarande som öppen en sekund efter både Koppla från MIDI och Stäng. I 0.16.1 bekräftade Chrome stängd port i båda fallen och ny anslutning fungerade. Den automatiserade webbläsaren behövde båda MIDI-behörigheterna för den tillfälliga lokala adressen. Provet kontrollerar att Najad begär och får vanlig MIDI utan SysEx. Inga data skickades till instrumentet.
- **Simulerade spelhändelser.** Två separata pedaler, omtag på en annan kanal, byte av instrument och bortkoppling med två ingångar prövades även på 0.16.0. Tidigare försvann pedalägaren eller också började Najad lyssna på det andra instrumentet. Manuell växling, återanslutning och första anslutning efter tom lista finns kvar.
- **Tid och längd.** En styrd förändring på 48 ms i Chromes utgångsuppskattning kortade en ton från två till 1,68 sextondelar i 0.16.0 vid 100 BPM. Följande ton hamnade på 5,68 i stället för 6. Nu är längden två och nästa anslag ligger på 6. En skärmtangent släpptes samtidigt som datorns A fortfarande hölls. Hela längden på tre steg fanns kvar efter export. En tidig provton med −150 ms och stopp efter första slaget lämnar tidigare tagning kvar. Den första uppskattningen kan knytas till ett anslag i sista halva steget av inräkningen, även om den tonen sedan släpps före noll.
- **Belastning.** Åtta takter med och utan komp provades med styrd ljudklocka, inklusive 128 fyrklanger, 512 toner, automatstopp, filkontroll och omstart offline. Detta provar dataflöde och gränser. Det ersätter inte ett lyssningsprov i verklig tid. Vid många klingande toner prioriterades avklingning för avstängning. När alla hölls blev den äldsta avstängd som tidigare.
- **Trummor.** Sen avkodning från ett tidigare ljudval gav fel eller extra slag. En annan granskare hittade A → B → A där den första rättningen missade två försenade slag av samma ljud. I slutprovet gav det ett slag. A → A utan byte gav två. Ett pågående val som verkligen misslyckas ger fortfarande felmeddelande. Slag som redan schemalagts för uppspelning kan fortfarande höras direkt efter byte.
- **Musklick vid reparation.** När en fördröjd uppgift om lite utrymme kom efter nedtryckningen flyttades knappen 10,72 px i 0.16.0. Samma koordinat fem pixlar från nederkanten gav ingen aktivering vid släpp. Vid 1024 × 650 i 0.16.1 låg knappen kvar och aktiverades en gång. Det tidigare provet med Enter kvarstår. Resultatet visar en möjlig orsak till de tidigare missarna. Alla historiska tidsgränsfel har inte kunnat förklaras.

### Jämförelse av respons

Tre växelvisa körningar per version av `response160.mjs`, ny profil, stängd server, avstängt nät, 1024 × 650, två rapporterade kärnor och fyrfaldig CPU-broms. Medianer i ms från simulerad MIDI-händelse till Web Audio-anrop för Flygel.

| Händelse per version | 0.16.0 | 0.16.1 |
| --- | ---: | ---: |
| Första ton, 3 prov | 2,7 | 2,3 |
| Korta toner, 24 anslag | 0,7 | 0,6 |
| Ackord, 12 anslag | 0,2 | 0,2 |

Alla 39 anslag per version startade i ordning. Skillnaderna är små. Mätningen ger stöd för bibehållen respons i dessa körningar. Chrome rapporterade 10 ms för grundfördröjningen och 0 eller 48 ms för ljudutgången på slutbygget. Ett värde på noll behöver inte betyda att utgången är fördröjningsfri. Tiden för första flygeltonen inkluderar inte fysisk USB-händelse, ljudkort eller hörlurar.

### Slutprov i 0.16.1

Typkontroll och produktionsbygge, `npm test` med 56 enhetsprov, `npm run test:studio`, uppgraderingar från 0.16.0, 0.15.1 och 0.14.1, kallstart, simple150 och key140 med CPU-broms, stretch och stage godkändes i Chrome på Windows. Vid uppgraderingen fanns samma låt med 16 klipp kvar. Projekt och uppspelning fungerade efter fullständig Chrome-omstart med stängd server och avstängt nät. Samtliga 822 ljud avkodades offline och var byteidentiska med 0.16.0. Alla 847 kontrollsummor för förhandscachen stämde. De 848 filerna i Najad-Studio-0.16.1-webb.zip matchade dist med SHA-256. Bygget är 48 232 493 byte.

Projektprovet med 256 klipp och 131 072 toner fungerade utan nät. I det separata arrangemangsprovet med 144 klipp gick det 353 ms från klick till signal vid första uppspelningen och 76 ms vid nästa. Det separata hårdvaruprovet upprepades för exakt vald MicroLab-port i båda versionerna. Toner, pedal och anslagsstyrkor i spelproven var simulerade. Fysisk Chromebook, spel på fysiska tangenter och akustisk fördröjning återstår att kontrollera. Ingen publicering.

Typkontroll och Git-kontrollen av blanktecken gick igenom. Vid separat formatkontroll föreslog Prettier samma radbrytning av det befintliga villkoret för reparation i `src/offline.tsx` i både 0.16.0 och 0.16.1. Den raden lämnades orörd.

## 0.16.2 · Från extern granskning till egna motprov

Utgångsläget var den lokala 0.16.1 med sparat bygge och källkopia, inte Git HEAD. Tre underagenter undersökte arkiv och lagring, ljud och inmatning respektive paneler och tillgänglighet. Huvudagenten granskade ändringarna och ansvarade för skydd av original, Enkelt läge, testfördelning och slutbygge. Underagenterna motgranskade flikskyddet, verktygsraden och kopplingen mellan ljudklocka och tagning.

Alla åtta huvudområden i den inkomna rapporten krävde ändringar. [Fyndregistret](FYND.md) skiljer på delproblemen. Tolv nya och fem återöppnade fynd, inklusive ett i mellanbygget. Inga kvarstående bekräftade fel i de undersökta fallen.

### Vad som gick att återskapa

- I 0.16.1 gick det att radera den enda lagrade låten efter automatisk omvandling. F5 gav därefter ett tomt projekt. `review162.mjs` använder en syntetisk låt, två flikar och ett avbrutet IndexedDB-anrop. Efter rättning krävs en lyckad lokal sparning eller att den beroende sessionen lämnas innan originalet kan raderas. Efter radering och omladdning fanns kopians text kvar. Ett separat prov med tre flikar visade att den andra beroende fliken fortfarande skyddade originalet efter att den första hade sparat. Både Web Locks och den nya koden behövs i flikarna för detta skydd mellan fönster.
- Äldre titlar och nullmarkering prövades mot sparad kod. Tre av sex arkivprov föll på utgångsversionen. Kodjämförelsen tar nu hänsyn till skiftläge och blanktecken. För en eller två tecken krävs en fristående träff. Det går inte att avgöra avsikten med en fritt skriven titel i samtliga fall.
- MIDI med ett stegs positiv justering gav tidigare ett senare anslag på 3,9 i stället för 3,0. Vid negativ justering kunde både ettan och ett kort anslag utebli. Den tidigare regeln för N-098 stod delvis i konflikt med det nya kravet. Gränsen för toner följer nu justerad tid. Ett verkligt avbrott under inräkning lämnar föregående klipp orört. Se [beslutet](BESLUT.md).
- En egen kombination av negativ justering med ändrad utgångslatens visade ett följdfel. Mellanbygget kortade första tonen från 1 till 0,68 sextondelar och flyttade nästa från 2 till 1,68. Slutbygget gav 1 respektive 2 i exporterad projektfil när fördröjningen ökade med 48 ms. Samma godkända anslag styr nu både inspelning och låsning av fördröjningen.
- Manuell kvantisering flyttade ett hörbart trumslag utanför ett delat klipp. Nu stannar det i klippet och dolda slag lämnas ifred. Sent ljudfel efter tangentsläpp visas om instrumentet fortfarande är valt. En försenad ton eller ett gammalt fel efter instrumentbyte ska fortfarande utebli.
- I Enkelt läge kontrollerades markerade ljud- och notklipp och återgång till avancerad zoom med avstängd magnet. Textstudio, effekter och mixer återgav fokus, Escape lämnade valt klipp markerat och en underdialog kunde stängas separat. Med större text och 200 px spalt ändrades lagringsbeskedets höjd från cirka 67 till 134 px i 0.16.1. Nu var höjden cirka 134 px hela tiden. Notbladets rubrik kontrollerades i utskriftskopian före simulerad utskrift och efter Ångra.

### Avgränsningar och förebyggande arbete

Normalt högerklick på Klang med korrekt pekarsläpp gav inget ångrafel. Ett avbrutet förlopp gjorde det. Högerklick på klaviaturen och två fingrar på samma trumma var separata fall. Service workerns explicita adress för indexfilen är en förenkling av adresshanteringen. Något separat fel där kunde inte bekräftas. GitHub Actions har nu 33 webbläsarkommandon plus tre extraprover i ena jobbet och 27 plus nio i det andra. Körtiden på GitHub är okänd. Ingen ändring av tidsgräns, inga nya driftberoenden och ingen publicering.

### Slutprov i 0.16.2

Produktionsbygget med typkontroll, `npm test` med 60 enhetsprov, `npm run test:studio`, kallstart, stage, stretch samt uppgradering från 0.14.1, 0.15.1, 0.16.0 och 0.16.1 gick igenom. Enkelt läge, tonartsbyte och åtta takters inspelning provades även i långsammare profil. Fullständig Chrome-omstart med avstängd server och avstängt nät gav tillbaka låten och fungerande uppspelning. 847 SHA-256-värden stämde. Alla 822 ljud är byteidentiska med 0.16.1 och webbarkivets 848 filer stämmer med bygget.

Det stora offlineprovet med 256 klipp och 131 072 toner gick igenom. Vid en körning med 144 klipp tog det 358 ms från klick till signal första gången och 74 ms vid upprepning. Detta mäter uppspelningsstart i testprofilen. Fysisk Chromebook, akustisk fördröjning, riktigt MIDI-keyboard och skärmläsare återstår för denna version.

## 0.17.0 · Ackordassistenten

Utgångsläge 0.16.2, commit 82de657, med ren arbetskatalog och en sparad kopia av bygget. Tre underagenter ansvarade för ljudprofiler, ackordtolkning respektive synkron förlyssning. Huvudagenten byggde gränssnitt, koppling till redigerbara spår och projektprov. Arbetet granskades korsvis, med separat kontroll av tidsgränser, tempo och avbrott. Tre nya fynd N-122–N-124 åtgärdades och inga tidigare fynd återöppnades. Se [fyndregistret](FYND.md).

### Musikaliska motprov

- Alla 123 tonartsmärkta loopar kontrollerades i tolv transponeringar. En andra jämförelse i skilda taktarter, med klippta och upprepade delar samt förskjutning mellan −12 och +12 halvtoner gav 12 300 överensstämmande fall. Detta provar om intervallen och osäkerhetsbedömningen följer tonartsbytet.
- Fyra takter per loop i 4/4 gav 492 takter. 258 fick ett tydligare förslag, 145 ett osäkert och 89 inget förslag. 205 av takterna fick även ett alternativ. Detta är ingen uppmätt träffsäkerhet. En ensam baston med kraftiga övertoner kan exempelvis likna en treklang. Ett byte mitt i takten kan ge en tvetydig tolkning.
- I syntetiska motprov gav 24 dur- och molltreklanger i motfas rätt grundton och ackordtyp. Tystnad gav inga förslag. Ett C tillsammans med G kan stödja både dur och moll. För C tillsammans med C♯ gav den första implementationen samma förslag, men efter rättning avstår den.
- Rain Neon i D-moll gav Dm · B♭ · Gm · A med A7 i sista takten som alternativ. I C-dur gav både Auto-loopen och det infogade brutna kompet Am · F · Dm · E. Marimba Groove i originaltonarten gav C · F · C · G med osäker andra takt. En 9,6 sekunders WAV med Rain Neon och brutna Poly Pluck-ackord kontrollerades för ljud i samtliga takter och provlyssnades i en nedmixad version. Det ersätter inte prov med hörlurar på riktig enhet.

### Flöden och belastning

- Kontrollsummor för ljud och profiler kontrollerades mot ändrade ljudbyte, ändrade vikter och ofullständiga rader. Två lokala genereringar med olika radslut gav samma filer. Tre nya testområden gäller profiler och tolkning, motorns förlyssning och hela användarflödet. Inga personliga ljud användes.
- `assistant170.mjs --slow --screens` öppnade assistenten för första gången efter att testservern stängts och nätverket kopplats från i Chrome. Två rapporterade processorkärnor, fyra gångers CPU-broms och 1024 × 650. Vi kontrollerade även 512 × 380 med större text och hög kontrast. Åtta takter fick plats vid normal text i 1024 × 650. Den lilla vyn kräver rullning.
- En del av en loop på 36,25 slag med start 3,75 och förskjutning 4 fick ett nytt komp från 35,75 till 40. Ackordet efter en paus började på steg 16 trots Motrytm. Byte till C-dur gav rubriken – · E7. Enskilda notklipp, editorernas metadata, tidigare ackordval, radering via Ångra, Gör om, export och omladdning kontrollerades separat.
- Slutbygget omfattar 48 373 760 byte, en ökning med 138 250 byte från 0.16.2. Assistentens separata skript är cirka 42 kB gzip. Alla 849 filer i offlineförteckningen stämde mot lokala SHA-256-värden. Alla 822 ljud var identiska med 0.16.2. Webbarkivets 850 filer inklusive service workern stämde med bygget.

### Slutprov i 0.17.0

Produktionsbygget med typkontroll, 70 enhetsprov, hela `npm test`, `npm run test:studio`, kallstart, stage, stretch samt uppgradering från 0.16.2, 0.16.0, 0.15.1 och 0.14.1 gick igenom. Testlåten behöll 16 klipp och spelade offline efter varje uppgradering. Projektprovet med 256 klipp och 131 072 toner fungerade. I ett annat prov med 144 klipp mättes 353 ms från klick till signal vid första starten och 89 ms vid nästa.

I ett separat prov stängdes hela Chrome-profilen och den lokala servern efter installation och sparande av Rain Neon. Efter omstart utan nät öppnades assistenten för första gången. Med två rapporterade processorkärnor och 4× CPU-broms tog det cirka 585 ms från klick till bildrutan med fyra ackord, 27 ms nästa gång. Vid Lyssna tillsammans var tiden till Web Audio-anrop 308 respektive 5 ms. Båda ljuden fick samma starttid. Det nya kompspåret sparades och gick att spela efter omladdning. Detta är enskilda mätningar i Chrome på Windows. Fysisk Chromebook, akustisk fördröjning och verklig minnesbelastning på den enheten återstår. Inget har publicerats.

## 0.17.1 · Oberoende granskning av lokala 0.17.0

Tre underagenter undersökte ackord och tonarter, ljudmotorn respektive tillgänglighet och klippbyten. Huvudagenten sparade källkod, verktyg och det aktuella produktionsbygget före ändringar. Git HEAD var 0.16.2. Jämförelsen gäller det lokala 0.17.0. Granskarna läste varandras lösningar, och huvudagenten kontrollerade ändringar och prov i den gemensamma arbetskopian.

**Sju nya fynd och två återöppnade** i [fyndregistret](FYND.md). N-026 gäller förlorat tangentbordsfokus i fler kontroller. N-123 gäller samma tysta slutackord som tidigare vid en ny klippgräns. Inga öppna fynd togs över från förra versionsgranskningen. Samtliga nio är rättade i de provade fallen.

### Vad som gick att motbevisa

- Analysen behöver inte få ny teori för att lösa rubrikfelen. I referensprovet följde själva ackordförslagen tonhöjd och överlapp. Däremot läste rubriken enbart anslagen, och förutsatte att alla transponerade toner gick att spela. Två fasta prov föll på den sparade koden. Ett separat kontrollprov med 60 480 kombinationer per version av ackord, pauser, omvändningar, tonarter, spelsätt och taktarter gav rätt resultat i båda versionerna. Det säger inget om träffsäkerheten i godtycklig inspelad musik.
- Förlyssningen och tidslinjen använde samma start och förskjutning före spårmix. Ljudgranskaren prövade 84 syntetiska jämförelser vid 44,1 och 48 kHz. Felet uppstod när nästa försök fick vänta på samma avbrutna hämtning. Ett mellanbygge ökade antalet samtidiga hämtningar för ett kallt instrument och förkastades. Det fasta provet kräver två väntande hämtningar även när uppspelningen tillkommer.
- Ett steg inom klippet garanterade inte att ett kort slutackord hördes. Med första takten tom, tyst källspår, A7 och Motrytm var WAV helt tyst vid 0,50001 slags avslutning i 0.17.0. Nu är den uppmätta toppen 6 489 i 16 bitar. Vid 0,75 och 1 slag behålls motslaget. Redigering i pianorulle och återimport bevarade klipplängden.
- Ett saknat assistentskript gav korrekt varning från service workern. Själva dialogen tappade ändå användarens påbörjade följd, och samma fel återkom efter en lyckad reparation. Nu fungerar Bygg själv under felet. Efter reparation med nätet påslaget stängdes servern och nätet av igen. En ny dialog öppnade assistenten med förslaget C utan omladdning.
- I tangentbordsprovet gick det ofta att tabba vidare redan i 0.17.0. Kontroll av aktivt element efter varje Enter avslöjade att själva fokusmarkeringen försvann. Byte mellan två klipp som delar samma ljud provar att de får egna val. Paus och oförändrat förslag har olika betydelse. Höjd och textstorlek kontrollerades också med större text och hög kontrast.

### Begränsningar

Gammal, redigerad musik med ett eget eller redan missvisande namn döps inte om automatiskt när en tidigare ackordföljd inte kan verifieras. Utkasten i assistenten hör till den öppna dialogen. En avkodning som redan startat kan dra processortid en kort stund efter ett avbrott. Inget fysiskt prov med ChromeOS, ChromeVox, hörlurar eller enhetens verkliga minnesgräns ingår.

### Slutprov i 0.17.1

Produktionsbygget med typkontroll, 72 enhetsprov, hela `npm test`, `npm run test:studio`, kallstart, stage och stretch gick igenom. Uppgradering från 0.17.0, 0.16.2, 0.15.1 och 0.14.1 bevarade testlåtens 16 klipp och offlineuppspelning. Även det stora projektprovet med 256 klipp och 131 072 toner fungerade. För en annan låt med 144 klipp tog det 337 ms till utslag på Web Audio-mätaren och 78 ms vid nästa start.

I en isolerad Chrome-profil på Windows stängdes hela Chrome och testservern efter installation och sparande av Rain Neon. Efter omstart utan nät tog öppning av assistenten 192–215 ms till första bildrutan med fyra förslag och 45–48 ms vid nästa försök, med två rapporterade kärnor och fyrdubbel CPU-tid. Med Poly Pluck tog det 311–317 respektive 3–4 ms till Web Audio-anrop. Starttiderna sammanföll. Kompspåret fanns kvar efter omladdning och låten spelades offline. Detta är två prov på samma dator. Fysisk Chromebook, ChromeVox, akustisk fördröjning och faktisk minnesbelastning på enheten återstår.

De 123 profilerna och samtliga 848 filer i offlinemanifestet verifierades. De 822 ljudfilerna är identiska med 0.17.0. Slutbygget omfattar 48 375 426 byte, en ökning med 1 666 byte. Kontrollsummorna och service workern var oförändrade efter en sista formatering av ljudkoden och ombygge. Det lokala webbarkivets 849 filer inklusive service workern stämde med slutbygget.

## 0.18.0 · Analys av egna ljud, 20 december 2026

Utgångspunkt var den lokala arbetskopian 0.17.1. Källkod, verktyg och bygge sparades separat före ändringarna. Git HEAD var 0.16.2. Tre underagenter delade upp puls, tonanalys och förlyssning. De korsgranskade även varandras områden och huvudagentens integrering. Huvudagenten kontrollerade ändringarna, lade till gränsprov och körde slutbygget. Inga användarfiler användes.

### Fynd och försök att motbevisa dem

Sex nya fynd. N-132–N-136 och ett återöppnat N-124 rättades. N-137 gäller äldre biblioteksdata och står under utredning. De rättade felen gäller den nya användarvägen och mellanbyggen. Detaljer och klassning finns i [fyndregistret](FYND.md).

- En annan agent prövade 1 012 kombinationer av klipp, tempo, startförskjutning och taktart med verkliga beräkningsfunktioner och simulerade anrop i Node. Start, längd och noter stämde. Den jämförelsen omfattade inte lagring. I Chrome öppnades därför en projektfil med två sammanhängande bitar i omvänd lagringsordning. Efter tempobyte började andra biten och kompet på slag 7,5. Kompet var 12 slag och WAV-källan byteidentisk.
- Förlyssningen av egna ljud var tidigare ingen användarfunktion i assistenten. Ett direkt prov mot den gamla interna ljudvägen visade att den spelade alla 11 025 ljudrutor vid önskat utsnitt på 2 205. Ny väg spelar utsnittet utan att börja om vid filslut. Vanlig förlyssning utan utsnitt och loopar som ska upprepas kontrollerades också.
- Det var möjligt att få sex parallella avkodningar även om gränssnittet förkastade gamla svar. I provet med blockerad avkodare kördes därefter bara första och sista anropet, ett i taget. I webbläsaren kontrollerades även överförda buffertar och att tråden stannar efter resultat, avbrott, stängning och byte till Bygg själv.
- En tyst takt kunde få ett säkert C när en flyttalsrest normaliserades. Tystnad runt 300 ms och 2,4 s, en ensam ton, kromatik, bredbandigt brus och korta klingande ackord prövades separat. En extra takt av en enda avrundad ljudruta provades mot ett verkligt avslut på 25 ms.
- Ett första prov med låtens 100 BPM mot 120 BPM gav F i stället för Am. Nu ger en tydlig puls rätt inledande taktindelning i provet. Med motfas mellan stereokanalerna gav provet fortfarande C, G, Am, F och 251 ms mot 250 ms. Bytet till 100 BPM och tillbaka krävde ingen ny analys. Ett separat svep av syntetiska jämna pulser täckte 50–200 BPM. Sådana pulser är enklare att tolka än inspelad musik.

### Slutprov

- Produktionsbygge, `npm test` med 91 godkända enhetsprov och efterföljande webbläsarprov. Alla 822 ljud gick att avkoda offline. Uppdatering från 0.14.1, 0.15.1, 0.16.2 och 0.17.1 bevarade testprojektet med 16 klipp och offlineuppspelning i var sin profil.
- I `cold-start.mjs --harmony` stängdes Chrome och servern före ny start utan nät. Rain Neon gav fyra förslag. En ny inspelning av en syntetisk Dm-treklang via MediaRecorder gav Dm. Det testar inspelningsvägen utan fysisk mikrofon. I Chrome med två rapporterade logiska processorer och fyrdubbel CPU-tid tog det cirka 219 och 43 ms att visa Rain Neon första respektive andra gången. Till Web Audio-start tog det 363 och 3 ms. Detta mäter inte ljudkortets latens.
- I `analysis180.mjs --slow` tog 90 s syntetiskt stereoljud 404 ms från knapptryck till visat resultat i en körning på 1 024 × 650 px. Importen var redan gjord. En fil på 90,2 s avvisades för analys. I ett nytt prov tog samma analys 383 ms. Infogning från takt nio vid byte till 100 BPM gav 32 slag på rätt plats. Efter ytterligare tre klipp behövde första klippet analyseras igen och behöll både Fmaj7 och 217 ms.
- `npm run test:studio`, vanligt omstartsprov, instrumentrespons, ackordassistent, Enkelt läge och tonartsanpassning med CPU-broms samt stretch och stage godkända. I 144-klippsprovet offline tog det 346 ms till första uppmätta signal och 75 ms vid nästa start. Enstaka mätvärden i Chrome, utan garanti för fysisk hårdvara.
- Alla 849 filer i offlineförteckningen stämde mot sina SHA-256-värden. Samtliga 822 ljud var identiska med 0.17.1. Offlinebygget inklusive service worker växte med 16 295 byte till 48 391 721 byte. Alla 850 filer i det lokala webbarkivet jämfördes med bygget.

### Musikaliska motprov och kvarstående osäkerhet

En separat åttatakters WAV med bas, brutna ackord och slagverk gav 120 BPM och C, G, Am, F två gånger. Tre OGG-filer från biblioteket importerades också med vanliga filväljaren utan förberedda svar. Rain Neon gav Dm och Marimba Groove möjlig C. Båda saknade tydlig puls. Med 66 respektive 110 BPM och första slaget vid noll blev följderna Dm, B♭, Gm, A respektive C, F, C, G.

Bell Motif gav osäkra 168 BPM mot märkta 84 och möjlig C♯. En annan beräkning på vänsterkanalens signal jämförde sinus och cosinus för MIDI-toner 40–97 i kvartssekunder. Tonstyrkan summerad över oktaver var cirka 3 797 för C♯ mot 234 för C. Även de befintliga tonprofilerna för torr och våt version visar C♯, F och G♯. Källnamnen i `public/sounds/sources.json` anger C. N-137 behöver en separat kompatibilitetskontroll. `storage.ts` hämtar på nytt bibliotekets tonart när en fil öppnas. En tyst ändring av katalogen skulle kunna ändra uppspelningen av tidigare projekt i Auto. Katalog och ljud lämnades orörda.

Fysisk Chromebook, ChromeVox, verkligt minnestryck och inspelning med riktig mikrofon återstår. CPU-bromsen simulerar varken dessa förhållanden eller en bestämd hastighet i arbetstråden.

## 0.18.1 · Oberoende granskning av analys och tonartsuppgifter, 20 december 2026

Utgångspunkt var den oincheckade arbetskopian 0.18.0. Git HEAD låg på 0.16.2. Före ändring sparades källkod, verktyg och produktion i separata provkataloger. Tre underagenter granskade ljudkatalogen, projektkompatibilitet respektive gränssnittet för ljudanalys. Huvudagenten kontrollerade kod, prov och motprov samt byggde gemensam dist. Katalog- och filgranskarna kontrollerade ändringarna i tonartslogik, sökning och fokus. Bara syntetiska projekt och lokala biblioteksljud användes.

### Fynd

Ett övertaget öppet fynd N-137 blev verifierat för åtta biblioteksfiler. Fem nya fynd N-138–N-142 rättades och verifierades. Inga återöppnade produktfel. Ett återöppnat testproblem N-007 rättades. Inga kvarstående bekräftade fel i de undersökta fallen. Två olika fokusproblem kunde återskapas i 0.18.0. Båda har andra orsaker än N-026. Här fick resultatrubriken fokus utanför bilden eller tog över från en annan kontroll. Se [fyndregistret](FYND.md).

### Kontroll av biblioteket

Alla 220 poster med tonartsuppgift i 0.18.0 ingick. Av dem var 123 ljudloopar, 72 melodiska notmönster och ett basljud. Resterande 24 trummönster hade ärvt Am från samma mall som melodidelarna. De ingick därför i fritextsökning på Am. Den märkningen är borttagen i nya mönster. De melodiska mönstrens toner ryms inom C-dur/A-moll. Det bekräftar tonförrådet. Vilken ton som uppfattas som hemton kan variera. Autokorrelation av stabila delar i Sonic Pi-basen gav cirka 48,5 Hz, förenligt med G1.

`auditKeys181.mjs` avkodade varje märkt OGG-fil i Chrome utan nät. En separat spektrumanalys vid 8 192 Hz jämfördes med källnamnen, de förberedda tonprofilerna och en oberoende genomgång med appens tonanalys på ljudet. Original och motsvarande effektversion jämfördes. Rain Neon och Marimba Groove behöll sina tonarter. Ljudfiler och redan beräknade tonprofiler är byteidentiska med 0.18.0.

| Ljudpar | Ändring | Underlag och osäkerhet |
| --- | --- | --- |
| Bell Motif, även Cathedral | C till C♯ | De tydligaste tonerna är C♯, F och G♯. Samma förskjutning i båda versionerna. F är här samma klingande ton som E♯. |
| Slow Weight, även Endless Pad | D till E♭ | E♭ och B♭ dominerar. Även en svag mycket låg D-komponent hör till mätbilden. Ingen entydig ters. Behåll därför källans durangivelse och korrigera grundtonen. |
| Cathedral, även Endless Pad | A till Am | Tydligt C tillsammans med A och E. Den svaga C♯-komponenten räcker inte för A-dur. |
| Low Choir, även Half Speed Dream | D till Dm | D och A med F snarare än F♯ även efter effektbearbetning. |

Vid jämförelse med tolv skalor fick en annan skala mer än 14 procentenheters försprång i 12 av 123 fall före rättning och fem efter. Det är en signal för granskning, inget mått på antalet fel. I Bells och Bells · Cathedral kan G, B och D bilda dominanten i C-moll. Fold Bass har stark E och inslag av F, vilket inte fastställer en ny grundton. Tape Chords och Tape Chords · Cassette växlar mellan bland annat C och C♯ med D, G och A i basen. De fem behåller källangivelsen. Flerstämmighet, böjda toner och effekter gör att enskilda loopar fortfarande bör provlyssnas med övriga spår.

### Motprov i tidigare och ny version

- En oberoende jämförelse i Node använde åtta ljud, 26 lägen för projektets tonart och 27 lägen för klippets transponering i lokal representation och efter en respektive två filåterställningar. Samtliga 16 848 jämförelser bevarade transponering och väntad visning.
- I Chrome utan nät exporterades WAV från samma syntetiska projekt i båda byggena. Alla åtta äldre Auto-klipp gav byteidentiskt ljud, även jämfört med en fast referens. I F♯-dur ligger tidigare Bell Motif på −6 halvtoner och ny Auto på +5. Det avslöjar fel vid oktavgränsen. Ett uttryckligt byte av ett klipp påverkade bara det klippet. Ångra återställde ljudet. Omladdning, delad ljudreferens, automatisk och manuell transponering, saknad tidigare tonartsuppgift, blandning av nya och äldre klipp samt upprepad återimport ingick.
- I 0.18.0 gav Bb träff på Brass Fanfare men B♭ gav ingen. I det nya bygget hittade båda stavningarna samma ljud. C♯ och E♭ testades även med C# och Eb.
- Med stor text och hög kontrast i 0.18.0 låg den fokuserade rubriken utanför bilden vid 320 × 460 och delvis utanför vid 512 × 300. Vid 1 024 × 650 syntes den redan. Alla tre fungerar i det nya bygget. Ett fördröjt svar lät användaren behålla fokus i klippväljaren. Vid 115 BPM gick det att välja såväl 100 som 120 BPM. Två Enter i följd ändrade inte tillbaka tempot.

### Slutprov och avvikelse

- Produktionsbygge och typkontroll godkända. 94 av 94 enhetsprov godkända. Vid första körningen av `npm test` uteblev ett anslag i `notes118.mjs`. Omedelbar omkörning gick igenom. Återstående del av test:offline och hela test:editing kördes därefter i följd och godkändes.
- **N-007.** Underagentens läsning och huvudagentens kontroll visade att stoppets tidsstämpel i provet inte följde de simulerade tangenttrycken. Vid 120 BPM låg den frysta ljudklockan 0,05 steg eller 6,25 ms efter start. Med en kontrollerad kötid på 25 ms och stillastående ljudklocka tolkades stoppet som steg −0,15. Ett stopp under inräkning ska avbryta tagningen. Med samma kötid och 25 ms framflyttad ljudklocka sparades tonen på steg 5,3. Noll kötid och fryst klocka gav också 5,3. Den verkliga kötiden vid första avvikelsen loggades inte. Det rättade provet använder samma klocka för tangenter och stopp. Det kontrollerar även att tagningen innehåller en ton före sparning. Positionens tolerans är oförändrad. Rättat prov och det separata realtids- och köprovet `record119.mjs` godkända. Inspelningskoden lämnades orörd.
- Hela `npm run test:studio`, extra prov för instrumentinspelning, tonartsanpassning, tidssträckning, scenverktyg, enkelt läge och ackordassistent godkända. Uppdatering från 0.14.1, 0.15.1, 0.16.2, 0.17.1 och 0.18.0 bevarade testprojektet med 16 klipp och offlineuppspelning. Både vanligt omstartsprov och `cold-start.mjs --harmony` med stängd server och omstartad Chrome utan nät fungerade. Även en ny tagning via MediaRecorder med syntetisk mikrofon gav Dm.
- I Chrome med två rapporterade logiska processorer och CPU-broms tog analys av 90 s syntetiskt stereoljud 405 ms från knapptryck till svar. Med 144 klipp tog det 346 ms till första uppmätta signal och 90 ms vid nästa uppspelning. Resultaten gäller enskilda mätningar. En riktig Chromebook med avstängt wifi, ChromeVox, begränsat minne och fysisk mikrofon återstår.
- En separat körning av katalogverktyget med utdata i provkatalogen gav identisk katalog. Endast åtta tonartsfält skiljer den från 0.18.0. Samtliga 822 ljud gick att avkoda offline. Alla 849 poster i offlineförteckningen stämde mot sina SHA-256-värden. Bygget inklusive service worker växte med 1 192 byte till 48 392 913 byte. Alla 850 filer i Najad-Studio-0.18.1-webb.zip stämmer med det lokala bygget.

## 0.18.2 · Uppföljning av den externa granskningen, 20 december 2026

### Underlag och ansvar

Jämförelsen gäller den sparade lokala arbetskopian 0.18.1. Git HEAD låg kvar på 0.16.2. Vi använde syntetiska projekt och separata Chrome-profiler. Tre underagenter undersökte ljudstart, projektmigrering respektive fokus och reglage. Granskaren av fokus läste också ljudändringarna och påpekade risker vid väntande mikrofonåtkomst och avbrott. Arkivgranskaren kontrollerade fokusändringarna. Ljudgranskaren kontrollerade assistenten. Huvudagenten kontrollerade kod, motprov och gemensamt bygge.

Tolv nya id:n N-143–N-154 och tre återöppnade N-056, N-084 och N-116 verifierades. Inga öppna id:n övertogs från 0.18.1. Inga bekräftade fel från rapporten kvarstår. Vi räknar skilda orsaker för sig även när de står under samma punkt i rapporten. Hjälp, dokumentation och testfördelning redovisas separat. Att ett fel hittats nu säger inte vilken version som införde det.

### Resultat och motprov

- En syntetisk samplertreklang gav samma säkra C i 0.18.1 oavsett fyra olika grundtangenter. Det visar att analysen saknade underlag för tonhöjden. En verklig inspelning behöver inte ens vara stämd. Den vanliga nottreklangen ger fortsatt C. Ett ljud i Sampler hänvisas till Bygg själv.
- En inspelad treklang på 250 ms vid 50 BPM passerade längdkravet men försvann vid nästa kontroll. I `harmony182.test.mjs` följer antalet slag av verklig tid och tempo. Under 100 ms avstår analysen. Kortare än ett slag visas som osäkert. Rain Neon använder fortfarande bibliotekets gräns. Ett halvt slag behöver inte ge samma ackord som hela takten. Därför kontrolleras att förslaget finns och är osäkert, utan krav på Dm.
- `analysis180.mjs --before182` jämfördes med nytt bygge. Flytt av första slaget från 250 till 2 250 ms lämnade förr kvar Am över ett G. Nu visas G och det egna Am kommer tillbaka vid återgång. Ändring av tonart kan göra ett eget Cm och förslaget lika. Då försvinner den överflödiga återställningsknappen. Prov med åtta indelningar, sju egna pauser, tio mellanvärden och en nionde redigering visar att den äldsta indelningen faller bort först när den nionde används.
- Kontroll av två klipp infogade i omvänd tidsordning, 127 och 128 spår, smal effektloop, verktygsrad, hög kontrast, decimalfel och versionshistorik. Ett kompspår med tempobyte återgick med ett enda Ångra. Gör om, sparning, omladdning och ljudfilens innehåll kontrollerades. Hjälpen gick att läsa med avstängd server.
- Filtreringen för melodiska notmönster gav 72 i C-dur och noll i D-moll i jämförelseversionen. Alla 120 följer redan projektets tonart. Provet jämför alla valbara tonarter och låter samma toner ha respektive sakna Am-märkning. De 123 märkta ljudlooparna kontrollerades igen offline. Samma fem tvetydiga resultat som i 0.18.1 ger inga nya belägg för att ändra tonarterna.
- `focus182.mjs` prövar effektbiblioteket även när det redan är öppet och när öppnaren försvunnit. I trummixen testades fönsterbyte mitt under dragning följt av piltangent och Ångra. Utfallet ändrades från 100 till förväntade 60. Tidigare prov av fokusflytt inom fönstret gick igenom.
- `device182.mjs` simulerar en ljudenhet som inte startar. Förut kunde ljudredigering, sång, gitarrklipp och referenston starta tyst. Nu visas ett fel. Nytt försök, sent svar efter stängning och frigjord mikrofon prövades. Det säger inget om drivrutiner på verkliga enheter.
- `migrate182.mjs` reproducerar luckan med en syntetisk post song utan info:legacy och med äldre metadata. Att en installerad äldre version skulle ha skapat just denna kombination är inte belagt. Listan kan nu visa originalet efter byte från orörd musikkopia. Även skadad post, borttagning och återöppning provades. Sex historiska mallnamn prövades mot egna namn, suffix och projektfil.

### Kontroller i Windows och Chrome

- Typkontroll och produktionsbygge, 100 av 100 enhetsprov, test:offline, test:editing, test:studio, båda kallstarterna, två uppgraderingar, auditKeys181, stage och stretch godkända. Alla 822 ljud kunde avkodas utan nät. GitHub Actions har nu tre separata jobb med tonartsgranskning och kallstart av ackordanalysen. Jobben provades lokalt. Ingen publicering eller fjärrkörning gjordes.
- Sist förtydligades texten i Kom igång. I det ombyggda paketet tog analys av 90 sekunder syntetisk stereo 453 ms med två rapporterade processorkärnor och fyrfaldig CPU-broms. Det är ett enskilt Chrome-prov. Fysisk Chromebook, ChromeVox, mikrofon och faktisk minnespress återstår.
- Efter ombygget godkändes analys och hjälp offline, jämförelse av äldre Auto och WAV med 0.18.0, båda kallstarterna samt uppdatering från 0.16.2 och 0.18.1 med 16 klipp och offlineuppspelning. Fokus, migrering, ljudenhet och grundprovet kördes också om. De 849 filerna i offlineförteckningen matchade sina SHA-256-värden. Alla 822 ljud var identiska med 0.18.1. Inklusive service worker omfattar bygget 48 396 898 byte, en ökning med 3 985 byte. Alla 850 filer i Najad-Studio-0.18.2-webb.zip verifierades mot dist.

## 0.18.3 · Trummor, tempo, fokus och skydd för musikkopior, 20 december 2026

Utgångspunkt var GitHub-versionen 0.18.2, f6197d7. Tre underagenter ansvarade för trummor, puls och effektpanel. Huvudagenten kontrollerade projektbyte, redigering, testsviter och gemensamt bygge. Ljudgranskarna provade varandras lösningar. Fokusgranskaren kontrollerade också huvudagentens ändringar.

Sex nya id:n N-155–N-160 och ett återöppnat N-110. Inga öppna id:n övertogs. Samtliga sex områden i rapporten hade bekräftade avvikelser. Det finns en risk i påståendet att låtar aldrig kunde gå förlorade. I ett konstruerat fall med nekad första sparning av en musikkopia kunde en annan flik radera det enda sparade originalet. En varning när fliken stängs ger ingen sparad kopia.

- I Chrome med fördröjd avkodning gav ett kort trumslag noll starter i 0.16.0 och 0.18.2. I det nya provet gav samma slag en start. Släppt sampler och uttryckligt stopp gav noll. A → B → A gav ett slag, A → A två. Det är en följd av N-091. Provets klocka är styrd och mäter inte fysisk ljudfördröjning.
- I 6/8 gav 105, 120 och 150 BPM först 70, 80 och 100 BPM. I webbläsaren gav fyra syntetiska 6/8-takter i 120 BPM tidigare tre takter och ett tempobyte till 80. Nu visas fyra takter, 24 åttondelar och samma tempo efter att kompspåret lagts till och låten öppnats igen. Motgranskningen fångade även svaga mellanslag i snabb 3/4 med annat projekttempo. Ett separat prov vid 48 kHz jämförde snabb vals med verkligt långsam puls. Vid tvetydighet kan användaren själv välja ett nytt tempo.
- Effektpanelen förlorade fokus i tre bekräftade fall i 0.18.2. Escape nådde då tidslinjen och tog bort markeringen. Prov med tillägg, borttagning, rensning, aktivt filter, ändrad ordning och Ångra/Gör om bekräftar fokus i panelen. Sista Ångra och Gör om på tidslinjen flyttar fokus till kvarvarande knapp. Chrome kan skjuta upp fokusförlust efter spärrad knapp till nästa omritning. Provet väntar därför in layouten.
- Redigera saknades i Enkelt läge vid 991 px och bredare för enskilt klipp. När flera klipp redan var markerade fanns ytterligare en väg. Pekprovet kopierar och klistrar in vid 1 024 × 650. Kontroll av synliga knapptexter och lägets tillstånd gjordes i Chrome. Skärmläsare och röststyrning på fysisk Chromebook återstår.
- Avbruten databastransaktion simulerade misslyckad första skrivning efter öppning via Mina projekt. Originalet kunde före rättningen raderas från en annan flik. Nu blockeras radering lokalt och i den andra fliken. Efter lyckad sparning gick originalet att ta bort och kopian att öppna efter omladdning. Tidigare skydd vid appstart provades separat. Inga riktiga användarprojekt användes.

Typkontroll och 104 enhetsprov godkända. Riktade prov av trumslag, tempo, effektpanel, kommandon och originalskydd godkända i gemensamt bygge. Inga bekräftade fel från rapporten kvarstår. Resultaten gäller Windows och Chrome. Egna inspelningar med varierande tempo och faktisk in- och utmatning på Chromebook kräver lyssningsprov.

## 0.19.0 · Komposition och arrangering, 21 december 2026

Utgångspunkt var 0.18.3 (c1ff36c) med lokalt uppdaterad projektplan. Webbpaket och källor sparades för jämförelse. Tre underagenter tog var sitt område, gemensam ackordläsning, pianorulle respektive Form och Textstudio. Huvudagenten byggde variationer, integrerade, granskade koden och ansvarade för slutbygget. Ackordgranskaren kontrollerade Form, formgranskaren pianorullen och pianogranskaren variationerna. Huvudagenten provade ackordläsningen från både notdata och studions gränssnitt.

Sju nya fynd N-161–N-167 i [registret](FYND.md). Fyra påvisades i 0.18.3, tre i mellanbyggen. Inga återöppnade fynd. Alla sju har fasta motprov. Ett annat försök att välja Stämma med en exakt jämförelse av hela etikettens text väntade förgäves eftersom alternativen ingick i elementet. Provets val via fältets tillgängliga namn fungerade med oförändrat webbpaket.

- Efter duplicering av första takten i ett tvåtaktsklipp på 0.18.3 satt kopian och svansen ihop. Den hörbara fasen var rätt även förut. Den nya gränsen ger oberoende redigering. En flytt av en del som skulle skapa ett klipp kortare än lagringsgränsen stoppas nu. Vid en kurvpunkt 0,00005 slag före gränsen bevaras värdet. Oberoende kontroll med Rain Neon och förskjutning 0,125 gav 0,85 i original och kopia, tidigare cirka 0,575 i originalet. Kopiering med och utan musik, flera taktarter och Ångra/Gör om provades.
- I 6/8 gav en förskjutning på 3,0000000000000004 det första redigerbara steget 13 i stället för 12. Förskjutningen 3 gav 12. I ändrad kod ger båda 12. Vid 3,00000001 är första hela steget 13. En separat granskare provade med och utan tonstöd. Projektets tider ändras inte.
- Höger del av C · G · Am · F ger Am · F och i D-dur Bm · G. Tidigare infogad text finns kvar vid tonartsbyte. Prov med upptakt, hållen ton, loop, omvändning och överlapp kontrollerar att bara rätt källa ger noter. Samplerns tangenter får ingen automatisk ackordtolkning. Motrytm i 6/8 provades både som hel figur och med enbart den tysta inledningen.
- Den oberoende variationsgranskaren provade 6 000 kombinationer av tonart, taktart, instrument och variant. Ett särskilt gränsprov hittade att kortaste tillåtna C kunde försvinna före ett G. Efter rättning bevaras alla sex tonerna i detta fall. Enhetsprov kontrollerar också lås över klippgränsen, 512 toner, 128 spår, felaktig automation, transponering, paus och en oförändrad vers.
- Chrome på Windows med avstängd server och avstängt nät klarade Rain Neon, Poly Pluck, bas med två låsta takter, avbrott, ångring, export, filöppning, melodi och byte av kompet bara i kopian. Vid två rapporterade kärnor och fyrdubbel CPU-broms tog förnyad förlyssning cirka 35 ms från klick till att provet såg tre schemalagda källor. Dessa buffertar omfattade 6 773 760 byte, använd JavaScript-heap vid avläsningen cirka 17,3 MB. Det är en ögonblicksbild med förberedda ljud. Uppmätt utgångslatens, hela processens minnesbehov och faktisk spelkänsla på Chromebook återstår.

### Slutprov i 0.19.0

- Produktion och typkontroll, 123 enhetsprov varav 19 nya, test:offline, test:editing, test:studio, auditKeys181, stage och stretch godkända lokalt. Tonartsgranskningen har kvar fem signaler som i 0.18.1. Inga ljud eller katalogtonarter har ändrats. Vid 144 klipp i den enklare testprofilen var tiden från klick till startanrop 186 ms första gången och 10 ms vid omspelning. Första uppmätta signal kom efter 346 respektive 74 ms. Dessa enskilda mätningar gäller webbläsaren.
- För samtliga taktarter jämfördes schemalagda källors stickprov ur ljudbuffertarna med WAV-renderingens indata. Kontroll av längd, hörbar bas och tyst parti med tystat källspår vid 120 BPM. Fyra takter gav 8 s i 4/4, 6 s i 3/4 och 6/8 samt 4 s i 2/4. Åtta takter i 5/4 gav 20 s uppdelat på 30 och 10 fjärdedelar. Slutbygget klarade även pianoprovet med CPU-broms.
- Uppdatering från sparad 0.16.2, 0.18.2 och 0.18.3 bevarade testlåt, 16 klipp, läge och offlineuppspelning. De första två körningarna av cold-start stannade före installation. I nya beständiga Chrome-profiler i sandlådan saknades aktiv service worker och cache. Ett separat försök att öppna en tom testcache gav samma interna CacheStorage-fel i 0.18.3 och 0.19.0. I tillfälliga testprofiler utanför sandlådan gick både vanlig omstart och --harmony igenom på samma bygge. Efter full Chrome-omstart med server och nät avstängda fungerade projekt, spelning, bas från brutet Poly Pluck-komp samt inspelning och Dm-analys med syntetisk mikrofon. Den bakomliggande orsaken till Chrome-felet i sandlådan är inte fastställd.
- Kontrollerade samtliga 849 sökvägar och SHA-256 i offlineförteckningen samt att guiden stämmer med public/pilot.html. Alla 822 ljud är byteidentiska med 0.18.3 och avkodades utan nät. Bygget inklusive service worker växte med 24 374 byte till 48 423 512 byte. Alla 850 filer i det lokala webbpaketet stämmer med dist. Inga fjärrjobb eller publicering. Fysisk Chromebook, ChromeVox, verkligt minnestryck och utrustning återstår.

## 0.19.1 · Motprov för komposition och arrangering, 21 december 2026

Utgångspunkt var arbetskopian och det lokala webbpaketet 0.19.0. Git låg kvar på 0.18.3. Källor och uppackat webbpaket från 0.19.0 sparades var för sig. Tre underagenter ansvarade för ackord, kopior respektive variationer. De granskade även varandras områden och huvudagentens skydd för delade klipp och MIDI-export. Huvudagenten kontrollerade kod, provdata, jämförelse mot sparade källor och det gemensamma bygget. Endast syntetiska projekt och separata provprofiler i Chrome på Windows.

I [fyndregistret](FYND.md) finns tio nya fynd N-168–N-177. Nio kunde visas i 0.19.0. N-173 är ett följdfel i ett mellanbygge. Fyra tidigare fynd återöppnades, N-018, N-024, N-026 och N-124. Inga öppna fynd övertogs från 0.19.0.

### Vad motproven visade

- Höger del av C · G · Am · F ger Am · F och blir Bm · G i D-dur. Vid verklig delning mitt i en takt räknas kvarhållna toner. Vid ett brutet C med ett slags upptakt gav däremot enbart visningens taktstreck tidigare ett föreslaget Em och baston 40. Nu är bastonen 36 på båda sidor. Granskaren provade även start 1,25 och F♯-dur. Ett separat motprov med start 0,04 och tonlängd 15,8 steg visade att ljudet slutade vid 3,99 men att mellanbygget gav en ny baston vid 4. En helt tyst del ger nu paus även för föreslagna ackord.
- I ett Am7 med fyra anslag togs A bort i första halvan och G i andra. Tidigare gav summan av tonerna fortfarande Am7. Nu visas de samtidiga treklangerna C och Am. Vid D-dur ger de D och Bm. En oberoende granskare vände på ordningen. Hela, brutna och omvända septimackord samt egna namn ingick i motproven.
- I en avkortad pianorulle ändrade Kopiera till nästa takt den dolda tonen på steg 16 från 64 till 60. Nu skyddas även en ton som skulle fortsätta förbi klippets slut. I 5/4 provades oberoende ett klipp som saknade 0,0001 slag, exakt två takter, en längre not och omslag. Vanliga kopior kan sparas och öppnas igen.
- Med klipplängden 4,00000000000001 i C följt av F fanns sex toner i notunderlaget och MIDI trots att endast C skulle med. Separat kontroll med MIDI-återläsning i fem taktarter bevarade ett verkligt överlapp på 0,0000002 fjärdedelar men rensade avrundningsrester. Två omtag av samma ton runt taktstrecket i 4/4 fick var sitt tick. Exakt anslag på taktstrecket ligger kvar där.
- Lodrät ändring av kopians nivå vid 8 kunde ta bort punkten vid 7,9999. Det ändrade interpolerad volym vid slag 4 från 55 till 32,5 procent. Den punkten och en egen vid 9,99995 bevaras nu. Även efter flytt, med rutnät av och på samt vid piltangenter i 6/8. Avsiktlig flytt till exakt samma tid ersätter punkten där.
- Vid 2 000 klipp på ett spår ryms ett 31 eller 32 slag långt ersättningskomp i ett klipp även i 3/4, 6/8 och 5/4. Ett längre avsnitt delas fortfarande. Granskaren hittade också att starten 10,007 kunde ge en felaktig längd efter 32 slag. Sparning och återläsning kontrollerades i alla fem taktarter. En verklig förlängning spärrar fortsatt ersättning.
- I Enkelt läge vid 320, 512 och 1024 px fick båda sidknapparna plats och kontrastförhållandet för låst ackord steg från 1,00 till 15,67 med Mer kontrast. Enter följt av Tab fungerade i båda riktningarna. Vid oberoende omprov med 17 takter i 5/4, även vid 480 px, behölls låset i takt 8 och förslaget sparades i tre klipp på 30, 30 och 25 fjärdedelar.

### Slutprov i 0.19.1

- Bygge, typkontroll, test:offline, test:editing, test:studio, stage och stretch godkända. 134 enhetsprov varav 11 nya. Samma elva kontrollerades med de förväntade gamla resultaten på sparade källor. Inga kvarstående bekräftade fel från denna granskning. Tonartsgranskningen av 123 ljud gav byteidentisk rapport med 0.19.0, inklusive fem tidigare granskningssignaler.
- I samtliga fem taktarter jämfördes tonhöjd, början och slut i nedladdad MIDI med sparade bastoner, samt taktart och tempo med projektet. Stickprov ur ljudbuffertarna i förlyssning och WAV-rendering gav samma energi. Kontrollerade längd, nivå och paus i WAV. Vid 120 BPM gav fyra takter i 4/4, 3/4, 6/8 och 2/4 respektive 8, 6, 6 och 4 sekunder. Åtta takter i 5/4 gav 20 sekunder. De första sex rymdes i ett klipp om 30 fjärdedelar och de sista två i ett klipp om 10. Femte takten fick ny basrytm medan sjätte och åttonde behöll sina tre anslag och sjunde sin paus.
- På 1024 × 650 med två rapporterade kärnor och fyrdubbel CPU-broms tog förnyad förlyssning av Rain Neon med Poly Pluck och bas 37 ms till tre observerade schemalagda källor. Ljudbuffertarna omfattade 6 773 760 byte, använd JavaScript-heap vid avläsningen 17 962 884 byte. Bilden visade alla fyra takter och kontroller, två låsta i variant 1 och två olåsta i variant 2. Tonstöd passerade också med CPU-broms. Vid 144 klipp i belastningsprovet dröjde startanropet 199 ms första gången och 16 ms vid omspelning. Knappbytet tog 249 respektive 37 ms och den första uppmätta signalen 313 respektive 89 ms. Enskilda mätningar i Chrome, med förberedda ljud vid förnyad förlyssning.
- Uppgradering från 0.16.2, 0.18.2, 0.18.3 och 0.19.0 behöll provlåten med 16 klipp och offlineuppspelning. Båda omstartsproven kördes med beständiga tillfälliga profiler utanför sandlådan på grund av den tidigare konstaterade begränsningen med CacheStorage. Chrome stängdes helt. Med server och nät avstängda fungerade projekt, spelning, bas från brutet komp och Dm-analys med syntetisk mikrofon. I 5/4 duplicerades en vers, döptes om och flyttades efter sticket. Avbrott, ersättning, Ångra, Gör om, byte till Nattmusik och tillbaka samt en andra full omstart gav förväntade projektdata inklusive klipp, kurva och text.
- Alla 849 sökvägar och SHA-256 i offlineförteckningen stämde. Guiden matchade public/pilot.html. Samtliga 822 ljud var byteidentiska med 0.19.0 och avkodades offline. Bygget inklusive service worker växte med 1 122 byte till 48 424 634 byte. Alla 850 filer i Najad-Studio-0.19.1-webb.zip kontrollerades mot dist med SHA-256. Ingen publicering eller fjärrkörning. Fysisk Chromebook med begränsat minne, ChromeVox, verklig pekskärm, mikrofon, hörlurar och USB-MIDI återstår. Värdena ovan mäter varken hela processens minne eller fördröjningen till hörlurarna.

## 0.20.0 · Syntstudio och egna klanger

Utgångspunkt var den sparade lokala 0.19.1 i checks/version-0191 och motsvarande källor i checks/src-0191. Proven använde syntetiska projekt och separata Chrome-profiler i Windows. Tre nya bekräftade arkitekturproblem i mellanbyggen, N-178 till N-180, rättade och verifierade. Inga återöppnade fynd. Se [fyndregistret](FYND.md). Ljudmotorn, lagringen och panelen hade skilda författare. Granskningen korsade dessa områden med oberoende prov av ljudsignalen, två flikar och övergången mellan instrument, redigering och uppspelning.

### Fynd och motprov

- **N-178.** Två flikar lade samtidigt till Röd och Blå. Båda kunde få besked om att klangen sparats men vid omläsning fattades en. En annan körning tillät en 49:e favorit. En extra läsning kunde dölja felet. Efter byte till en gemensam läs- och skrivtransaktion i IndexedDB bevarades båda tilläggen och gränsen gällde i båda flikarna. I panelen fick en gammal bekräftelse inte ta bort en favorit som just döpts om i den andra fliken. Även full lagring och felaktiga värden provades. Projekt, versioner och projektfil förblev oförändrade.
- **N-179.** När tangenten hölls efter avklingningens slut kunde volymen börja sjunka för tidigt. Skillnaden mot mönstret var upp till 17,82 dB. Med hållnivån förankrad vid släpp blev största skillnaden 0,00078 dB avrundat uppåt i 23 jämförelser, inklusive alla 18 klangerna. Referenstonen låg på 440 Hz.
- **N-180.** Den oberoende granskaren lät ljudet börja och pausade därefter ljudklockan vid olika block för att släppa tangenten under anslag eller avklingning. När hela förloppet schemalades före start syntes inte felet. Vid verkligt påbörjad rendering bröts tonen vid 9 av 145 block i vardera 44,1 och 48 kHz. Med en uttryckligt beräknad nivå vid släpp och ny ramp klarade samtliga 290 fall jämförelsen med mönstret och en separat beräknad sinusnivå. Största avvikelse var 0,056 dB. Äldre bas och klaviatur jämfördes med 0.19.1, högst 0,00000006 i absolut skillnad per ljudprov.
- I provkoden hittade Stoppa både studions och pianorullens knapp. Valet begränsades till pianorullen och provet upprepades på samma bygge. Detta räknas som ett provfel.

### Delning, redigering och spelrespons

- Skapade Fyra popackord med bas från Variationer i 0.19.1. WAV överensstämde exakt vid öppning i 0.20.0. Under Lyssna valdes Bas · Syra, anslag 5 ms och filter 720 Hz. Ångra återgav originalets WAV. Gör om återställde klangen. Ett nytt notklipp på basspåret fick samma värden. Namnbyte och borttagning av favoriten påverkade inte versionen. Dess projektfil på 1 780 byte öppnades i en annan, tom profil utan favoriter, med server och nät avstängda. Skillnaden i WAV var noll.
- Den sparade läsaren 0.19.1 öppnade en vanlig fil men begärde uppdatering för en egen synt. Efter nekad öppning ändrade Ctrl+S bara den tidigare filen. Nya filer med egen klang behöver minst 0.20.0 för redigering.
- Kontrollerade panelen på 1024 × 650 och 512 × 400 med tangentbord, simulerad pekning, Enkelt läge, stor text och Mer kontrast. På liten yta går det att rulla till resten av kontrollerna. Provton utan ändring, reglage under uppspelning, gruppvis ångring, Gör om, avbrott och en kvarvarande separat favorit provades.
- Ljudprovet växlade från äldre bas till egen klang över en loopskarv och ändrade var och en av de tolv parametrarna. Kontrollerade återgång till cachad klang, arbete i bakgrundstråd och reservväg, förlyssning och WAV. I motorprovet med CPU-broms tog första anslaget 7 ms och 32 röster 48 ms att schemalägga.
- I produktionsbygget med två rapporterade kärnor och fyrdubbel CPU-broms tog första tangenttrycket med startad ljudmotor 7 ms till ljudanropet och simulerad MIDI 2,3 ms. Båda gav 130,81 Hz. Provade 16 omtag och 32 samtidiga röster. Sistnämnda tog 22,5 ms att schemalägga. Alla 50 anrop fick ett stopp. Vågdata i provet var 131 072 byte och använd JavaScript-heap vid avläsningen 16 882 808 byte. Den inspelade treklangen 60, 64 och 67 med anslagsstyrka 96 av 127 sparades och spelades offline.

### Slutprov i 0.20.0

- Bygge med typkontroll, 137 enhetsprov, test:offline, test:editing, test:studio, stage och stretch godkända. Tonartsgranskningen av 123 ljud var byteidentisk med 0.19.1, inklusive fem tidigare granskningssignaler. Inga kvarstående bekräftade fel från denna granskning.
- I den enklare profilen provades alla 18 klangerna i sex arrangemang från Norrsken till Drivis med trummor, bas, komp och melodi. Server och nät stängdes av innan projektet importerades. De 24 källorna schemalades inom 629 ms. Aktiva ljudbuffertar omfattade 16 934 400 byte, mer än återanvändningscachens 12 MiB. Stickprov ur varje buffert gav samma energi på tidslinjen och vid WAV-export. Alla innehöll signal. WAV var 24 sekunder vid 120 BPM. Använd JavaScript-heap efter export var 12 679 280 byte.
- Pianorullens tonstöd och Variationer provades på nytt med CPU-broms. Förnyad förlyssning av Rain Neon med Poly Pluck och bas tog 26 ms till tre schemalagda källor. I 4/4, 3/4, 6/8, 2/4 och 5/4 blev WAV-längderna 8, 6, 6, 4 och 20 sekunder.
- I studioprovet med 144 klipp, Textstudio och två rapporterade kärnor tog det 341 ms till startanropet och 512 ms till första uppmätta signalen, vid omspelning 14 och 73 ms. Förra slutprovets första signal kom efter 313 ms. Gjorde därför även en direkt jämförelse med samma bench.mjs --large --production på sparad 0.19.1 och aktuell dist. Ändrade enbart sökväg, versionsetikett och plats för resultat i jämförelsens testkopia.
- Tre prov per bygge i varsin Chrome-process följdes av tre nya starter per bygge med växlande ordning. Vid de fyra första uppspelningarna direkt efter ny Chrome-start per version blev tiden till uppmätt signal 477, 534, 361 och 623 ms i 0.19.1 respektive 678, 549, 301 och 716 ms i 0.20.0. Medianen steg från 506 till 614 ms. Även tiden tills ljudmotorn rapporterade att den var igång varierade kraftigt, 43–450 ms i 0.20.0. I två nya profiler med redan startad Chrome var tiderna till signal 289 och 279 ms respektive 299 och 315 ms. Omspelning av samma projekt tog 73–76 ms i de sex jämförelserna med 0.20.0. Skillnaden vid ny start behöver följas upp på fysisk utrustning. Dessa mätningar räcker inte för att avgöra orsaken.
- Uppgradering från 0.16.2, 0.18.2, 0.18.3, 0.19.0 och 0.19.1 behöll alla 16 klipp och offlineuppspelning. Båda omstartsproven kördes i separata beständiga testprofiler utanför sandlådan på grund av den tidigare begränsningen med CacheStorage. Chrome stängdes helt. Med nät och server avstängda fungerade projekt, spelning, bas från brutet komp och analys av Dm från syntetisk mikrofon. I 5/4 kontrollerades även flytt, avbrott, varierad kopia, Ångra, Gör om, projektbyte och andra omstarten. Efter tredje omstarten fanns Elpiano · Kväll med filter 3 410 Hz och favoriten Nattpiano kvar. Ingen skillnad i WAV före och efter omstart.
- Samtliga 849 sökvägar och SHA-256 i offlineförteckningen stämde. Guiden matchade public/pilot.html. Alla 822 befintliga ljud avkodades offline och var byteidentiska med 0.19.1. Bygget inklusive service worker växte med 21 242 byte till 48 445 876 byte. Alla 850 filer i Najad-Studio-0.20.0-webb.zip kontrollerades med SHA-256 mot dist. Ingen publicering.
- Fysisk Chromebook med begränsat minne och avstängt wifi, ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI återstår. JavaScript-heap och ljudbuffertar är separata mätvärden och ger ingen totalsiffra för processminnet. Schemaläggning och avläsning av nivåmätare mäter inte fördröjningen till hörlurarna.

## 0.20.1 · Motprov för klang och spelrespons

Utgångspunkt var källor och produktionsbygge från 0.20.0 i checks/src-0200 och checks/version-0200. Tre granskare undersökte signal, lagring respektive redigering. Lagrings- och redigeringsgranskarna kontrollerade varandras rättningar. Ljudgranskaren kontrollerade huvudagentens rättningar av starttid och arbetskö med en separat Web Audio-mätning. Prov med syntetiska låtar i Chrome på Windows. Sex nya verifierade fynd N-181–186 i [fyndregistret](FYND.md). Inget av dessa är en återöppning.

### Redigering och lagring

- **N-181.** Min ton och Min  ton med dubbelt blanksteg kunde visas likadant. U+200B gav en tom rad och Ny favorit (4/48) kunde bli både ett namn och en åtgärd. Befintliga tvetydiga favoriter fick separata etiketter utan ändring av rådata. Den oberoende granskaren lade också till Sång Å, Sang A och ett namn som sammanföll med menyvalet. Å och A hölls isär. Vid borttagning av en av två synligt likadana favoriter bevarades alla övriga. Listans numrering försvann när sista tvetydigheten rättades. Ny kontroll med två flikar, namnbyte, sammansatta tecken och radering med oförändrade projekt och versioner.
- **N-182.** Dra Filter från 8 400 till 7 180 Hz, mata in en ton med D under draget, fortsätt till 12 330 Hz, släpp och ångra. Tidigare försvann också den nya tonen. Den finns nu kvar när filtret återgår till 7 180 Hz. Vid Tab under draget och högerpil på Anslag från 8 till 9 ms ångras bara anslaget. Ett vanligt filterdrag ångras fortfarande i ett steg.
- **N-183.** Ctrl+Z mitt i ett drag kunde i både 0.20.0 och första mellanbygget leda till en ångrapost per pekarrörelse. Efter sex fortsatta steg gav Ångra 11 470 Hz i stället för 8 400 Hz. Rättat och kontrollerat med en annan följd om åtta steg samt med både Ctrl+Z och Ctrl+Y före fortsatt drag.
- Alla tolv klangparametrar hos Digital · Prisma ändrades en i taget. Varje ändring gav en annan ljudbuffert, Ångra, Gör om och ny Ångra återgav exakt förväntade PCM-värden. Ett sent svar från Bas · Syra ersatte inte ett nyare val av Elpiano · Kväll. Dessa motprov klarade även 0.20.0.

### Ljudsignal

- **N-184.** Vid 44,1 kHz motsvarar 35 ms och 5 ms 1 543,5 och 220,5 ljudramar. Vid uppspelning från början av låten respektive en avgränsad förlyssning dämpades den högsta MIDI-tonen med 4,06 dB i 0.20.0. Att förskjuta enbart nodens start till närmaste ram förklarade skillnaden. Efter rättning gav tidslinjen en avvikelse på 0,000042 dB mot WAV, avgränsad förlyssning 0 dB mot obeskuren. Kontroll av pianorullen, ton, ackord med tonkontroll, långsamt anslag, 16 omtag, svävning och vibrato. Referenstonen låg på 440,013 Hz respektive 439,998 Hz vid 44,1 och 48 kHz.
- Normala fall under hållen ton och utsläpp gav högst 0,00030 dB nivåskillnad vid 44,1 kHz och 0,022 dB vid 48 kHz. Vid 48 kHz kvarstår en skillnad på 3,05 dB för MIDI 127 med testets filter. Mönstret samplas om från 44,1 kHz medan livesynten körs vid enhetens frekvens. Oberoende beräkning vid 12 543,85 Hz gav 2,254 dB från linjär interpolering och 0,796 dB från filtrets frekvenssvar. Detta ytterfall bör ingå vid lyssning på fysisk utrustning.
- I produktionsbygget spelades samma ton, treklang och fyra snabba anslag genom tangentbords- och MIDI-hanterarna med samma styrka och kontrollerad ljudklocka. Testet använde FM-klocka · Droppar, volym 73 procent och klang 82 procent. Jämförelse med Lyssna, tidslinje och nedladdad WAV tog hänsyn till kanalens volym och panorering. I en körning var största skillnaden mellan tangentbord och MIDI 0,00000003 per ljudprov. Nivåskillnaden mellan signalvägarna efter nivåkompensation var mindre än 0,00032 dB även under utsläppet.
- Provfel under utveckling. Ett krav på bitidentiska flyttal för två separata Web Audio-grafer fick Node att försöka skriva en alltför stor differens. Den processen stoppades. Nytt prov mäter största absoluta skillnaden och jämför även nivå och korrelation i varje del. Ett annat prov behövde en explicit webbläsarkontext för de båda flikarna.

- **N-186.** Vid första körningen av reverb119 gav Reverb sist efter Delay ett nivåsteg på 0,0390 i mitten och 0,0781 med panorering åt vänster. Granskaren lokaliserade ekot till ljudram 9 261, före första effektbytet. Ett prov utan effekter visade ett första värde på 0,15 i stället för 0 på ram 1 544. Startögonblicket för källan och första automatiska volymvärdet kunde hamna på var sin sida om ramgränsen. Samma mekanism fanns i 0.20.0 vid 48 kHz. Volymen börjar nu på noll även före första schemalagda värdet. Med konstant insignal, både på tidslinjen och med avgränsad förlyssning, blev första värdet 0 och största steg under intoningen 0,00114 eller mindre vid båda frekvenserna. Oberoende prov med och utan effekter och med rättningen tillfälligt borttagen i en provkopia. Ordinarie effektprov klarade samma gräns på 0,003 som tidigare.

### Första uppspelningen med 144 klipp

Det tidigare utfallet på 506 ms i 0.19.1 och 614 ms i 0.20.0 gick inte att reproducera som en säker försämring. Exempellåten använder sex unika äldre mönster och två ljudfiler. Ingen av de 18 nya klangerna ingår i den. Vid omprov av de båda sparade versionerna med `node tools/start201.mjs --initial` var medianerna 2 000 och 1 163 ms. Belastningen varierade kraftigt även mellan starter av samma version. Exempelvis tog det mellan 239 och 2 283 ms till mätarutslag i 0.20.0. Jämför därför inte de absoluta tiderna med tidigare serier.

**N-185.** I båda äldre byggena väntade även ett första jobb i en tom kö på ett mikrosteg. Ljudenhetens konstruktion kunde därmed blockera arbetstrådens start. Separat prov av ledig kö, två följande jobb, avbrott under körning och väntan, misslyckad överföring till arbetstråd, lokal reservrendering och återstart. Rätt resultat och högst ett aktivt jobb per kö.

Slutjämförelsen kördes med `node tools/start201.mjs` i växlande ordning, sex nya Chrome-processer per version, separat offlineprofil, 1024 × 690, två rapporterade kärnor och fyrdubbel CPU-broms. Textstudio följde låten. Alla uppspelningar schemalade 144 källor. Tabellen visar medianer från samma serie. Tiderna mäts från klicket och räknas inte ihop.

| Mätning | 0.20.0 | 0.20.1 |
| --- | ---: | ---: |
| Första jobb till arbetstråden | 492,5 ms | 11 ms |
| Ljudenhet igång | 451 ms | 426,5 ms |
| Första anrop till en ljudkälla | 1 599 ms | 1 386 ms |
| Första utslag på nivåmätaren | 2 068 ms | 2 134,5 ms |
| Första utslag vid omspelning | 145 ms | 112,5 ms |
| Avkodade byte | 3 421 088 | 3 421 088 |
| Unika aktiva ljudbuffertar i byte | 8 655 360 | 8 655 360 |
| Använd JavaScript-heap efter start i byte | 19 467 052 | 19 148 546 |
| Använd JavaScript-heap efter omspelning i byte | 10 541 120 | 10 690 592 |

Det första jobbet kom före rapporten om körande ljudenhet i alla sex försök med 0.20.1 och efter i alla sex med 0.20.0. Första utslag varierade mellan 1 427 och 2 479 ms respektive 1 966 och 2 554 ms. I den tidigare serien med mellanbygget före N-186 var medianerna 3 368 och 3 060 ms. Resultatens riktning för mätarutslaget skiftade alltså mellan serierna. Mätaren väntar även på en bildruta. Tidigare köstart är verifierad, en bestämd förbättring av hörbar starttid är inte belagd. Prova på samma fysiska Chromebook vid jämn belastning. Minnesavläsningarna är ögonblicksbilder. De visar bara en del av processens minnesanvändning.

### Slutprov i 0.20.1

- Bygge med typkontroll, 139 enhetsprov, test:offline, test:editing, test:studio, stage och stretch godkända på slutbygget. Efter N-186 kördes alla tre sviter från början. Reverb sist efter Delay gav som mest 0,00124 med panorering åt vänster. Tonartsgranskningen av 123 ljud var byteidentisk med 0.20.0. De fem tidigare granskningssignalerna är kvar. Inga öppna bekräftade fel från denna granskning.
- I den bromsade profilen tog första tangenttrycket med startad ljudmotor 23,5 ms till ljudanropet och simulerad MIDI 2,1 ms. Båda gav 130,81 Hz. Provade 16 omtag och 32 samtidiga röster, som tog 35 ms att schemalägga. Alla 50 anrop fick ett stopp, vågdata för de 32 rösterna var 131 072 byte och använd JavaScript-heap 15 730 680 byte. Prov med sparad treklang godkänt. Motorprovet klarade 23 jämförelser med högst 0,000772 dB skillnad. Alla 290 kontroller av utsläpp under anslag eller avklingning passerade.
- Sex arrangemang med alla 18 klangerna offline. 24 källor med signal och samma energi i stickprov från tidslinje och WAV. Aktiva buffertar omfattade 16 934 400 byte, schemaläggningen tog 2 185 ms och JavaScript-heap var 8 299 112 byte efter export. Pianorulle, panel, Ångra, enklare läge och Variationer provades även med CPU-broms. Förnyad förlyssning av Rain Neon med Poly Pluck och bas tog 28 ms till tre schemalagda källor. WAV-längderna stämde i alla fem taktarter.
- Uppgradering från 0.16.2, 0.18.2, 0.18.3, 0.19.0, 0.19.1 och 0.20.0 bevarade testlåtens 16 klipp och offlineuppspelning. Fyra popackord med bas skapad i 0.19.1 gav oförändrad WAV i slutbygget. Syntprojektet på 1 780 byte öppnades utan favoriter i en separat tom offlineprofil med identisk WAV. Vid försök att läsa egen synt i 0.19.1 begärdes uppdatering och Ctrl+S ändrade bara den tidigare filen.
- Båda omstartsproven kördes i separata tillfälliga beständiga Chrome-profiler utanför sandlådan på grund av tidigare problem med CacheStorage. Chrome stängdes helt. Utan server eller nät fungerade projekt, spelning, bas från brutet komp och Dm-analys med syntetisk mikrofon. I 5/4 kontrollerades även flytt, avbrott, varierad kopia, Ångra, Gör om, projektbyte och andra omstarten. Efter tredje omstarten fanns filter 3 410 Hz och favoriten Nattpiano kvar. Ingen skillnad i exporterad WAV.
- Alla 849 sökvägar och SHA-256 i offlineförteckningen stämde. Guiden matchade public/pilot.html. Samtliga 822 ljud var byteidentiska med 0.20.0 och avkodades offline. Bygget inklusive service worker växte med 709 byte till 48 446 585 byte. Samtliga 850 filer i Najad-Studio-0.20.1-webb.zip kontrollerades mot dist med SHA-256.
- Fysisk Chromebook med begränsat minne och avstängt wifi, ChromeVox, pekskärm, mikrofon, hörlurar, USB-MIDI och verklig spelrespons återstår. Ingen publicering.

## 0.20.2 · Återgång, ackord och tangentbord · 21 december 2026

Utgångspunkt var den lokala 0.20.1 med 850 filer, 48 446 585 byte och sparade källor. Git HEAD låg kvar på 0.18.3. Tre underagenter granskade lagring, ackord respektive tangentbord. De provade också varandras rättningar. Huvudagenten kontrollerade läsning och besked, Form, ljudgränser samt jämförde webbläsarflöden och källor. Enbart syntetiska projekt och separata Chrome-profiler på Windows. Åtta nya fynd N-187–N-194 i [fyndregistret](FYND.md). Inget återöppnat.

### Reproduktion och motprov

- **N-187 och N-194.** I 0.20.1 fick två klipp egna syntklanger. Installerad 0.19.1 och 0.18.3 på samma adress spelade dem med andra klanger utan besked. Enbart öppning lämnade den lagrade låten intakt. Efter F2, nytt klippnamn och sparning fanns markören kvar utan klangdata för det ändrade klippet. 0.20.1 visade då Kunde inte läsa och noll klipp. Låten fanns i IndexedDB. Den äldre appens uppdateringsbesked i tidigare prov gällde filimport.
- Vid återkomst i 0.20.2 får användaren besked. Ljudet från det ändrade klippet stämde med den klassiska klangen. Övriga spår stämde med ursprunget. Provade lokal version före och efter ändringen, hämtning, kopia, avbrutet namnbyte, projektbyte och omstart. Inga ändrade lagrade data vid öppning. Efter egen sparning öppnades låten utan ny varning. En projektfil med exakt samma defekt avvisades. Ogiltig klang, okänd klangversion, trummor och sampler omfattas inte av återställningen. Vid omprov via Tenorsax visade en mellanversion Syntstudio för den klassiska klangen. Både F2 och nytt notklipp visar nu rätt val.
- **N-188.** I Chrome offline vid 1 024 × 650 gav C, G, Am, F med start 0,001 och 0,002 slag spärr för alla tre stämmor. Vid 0,05 kom tolv basanslag för Hela låten. Textstudio gav `– C | C G | G Am | Am F`. Vid 0, 0,001, 0,002 och 0,05 ger slutkoden åtta basanslag och `C | G | Am | F`. Första anslaget har klippets verkliga starttid. Källspåret är oförändrat efter export.
- Förskjutningar åt båda håll till och med 0,0625 slag i fem taktarter, förskjuten upprepning, klippsnitt på taktstreck, inledande och avslutande hel paus. Ett första förslag gav en extra paus vid start 4,05. En oberoende granskare hittade också ett hållet G över taktstrecket från 3,998 till 4,198. Båda fallen och de kortare 3,999–4,009 och 3,991–4,001 har fasta omprov. En ny ton på 0,0025 slag, en riktig paus, överlapp och en större upptakt är kvar. Om ingendera sidan om en taktgräns rymmer en ton på 0,01 steg kan förslaget fortfarande spärras.
- **N-189, N-190 och N-193.** Två pilar från första valet fastnade på Prova ton i 0.20.1. Nu nås Flygel i listan. Separat knapp ger fokus på Prova ton. Vid en tur ut ur och tillbaka till Digital · Prisma ersattes eget filter med 1 800 Hz. Efter rättningen är det egna värdet kvar. En oberoende granskare provade också ton 123 via Funkbas och simulerad MIDI mellan valen. 50 upprepningar från 8 400 till 8 900 Hz gav förut 8 890 Hz efter Ångra. Nu återkommer 8 400 Hz och nästa Ångra tar bort den tidigare tonen. Gör om, två skilda tryck, MIDI under upprepning och vanligt pekardrag kontrollerades separat.
- **N-191 och N-192.** Markerade klipp försvann efter ändring av namn och färg i Form. Nu ger knappen takt 3–4 och efter flytt takt 1–2 även när en kopia och en ny del har skapats. När en annan flik bytte namn på favoriten under bekräftelse av borttagning hamnade fokus tidigare på dokumentet. Nu går det till Välj favorit. Fokus på Filter lämnas kvar. Under utveckling av provet för stämmor förväxlade en sökning på etikett flera kontroller. Provet väljer nu listan med rollen combobox och namnet Stämma.
- **Utsläpp.** Inget nytt fel. Med utsläpp 2 500 ms och tangentsläpp efter cirka 0,48 s hörs signal vid 2,70–2,85 s i livespel, tidslinje och WAV när det finns plats. Vid ett klipp på en sekund blir det tyst vid gränsen trots att mönstret varar i fyra sekunder. Efter 3,02 s var samtliga tysta. Samma beteende i 0.20.0. Beslutet och hjälpen vid reglaget har förtydligats.

### Slutprov i 0.20.2

- Bygge med typkontroll, 147 enhetsprov, test:offline, test:editing, test:studio, stage och stretch godkända. Därefter kompletterande motprov mot sparade byggen och sex jämförelseprov mot källkoden i 0.20.1. Tonartsgranskningen av 123 ljud gav byteidentisk rapport med 0.20.1, inklusive fem tidigare granskningssignaler. Samtliga åtta bekräftade fynd är verifierade.
- Offline i Chrome med två rapporterade kärnor, fyrdubbel CPU-broms och 144 klipp gick första jobbet till arbetstråden efter 4 ms. Första anrop till en ljudkälla efter 193 ms och första utslag på mätaren efter 406 ms. Vid omspelning 11 respektive 73 ms. Aktiva buffertar 8 655 360 byte och använd JavaScript-heap 16 678 944 byte vid första avläsningen. En enda körning, ingen slutsats om förbättring jämfört med 0.20.1 eller om tid till hörbar signal på fysisk enhet.
- Bromsade prov med Tonstöd, Variationer, Syntstudio, MIDI, 16 omtag och 32 samtidiga röster godkända. Sex arrangemang med alla 18 klangerna gav signal i tidslinje och WAV. WAV-längder för fem taktarter stämde. Vanliga toner, ackord och omtag gav högst 0,022 dB skillnad mellan livespel och förlyssning. Vid 48 kHz kvarstår avvikelsen 3,05 dB för MIDI 127 med provets filter.
- Uppgradering från 0.16.2, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0 och 0.20.1 bevarade provlåtens 16 klipp och offlineuppspelning. Låten från 0.19.1 gav identisk WAV. Vid delning till en tom mottagarprofil utan favoriter gav även syntprojektet identisk WAV.
- Båda omstartsproven kördes i separata tillfälliga Chrome-profiler med beständig offlinecache utanför sandlådan. Efter fullständig omstart utan server och nät fungerade projekt, spelning, bas från brutet komp och analys av Dm med syntetisk mikrofon. I 5/4 fungerade flytt, avbrott, varierad kopia, Ångra, Gör om och projektbyte över andra omstarten. Efter tredje omstarten fanns syntklang och favorit kvar med identisk WAV.
- Alla 849 sökvägar och SHA-256 i offlineförteckningen stämde. Guiden matchade källfilen och de 822 ljuden var byteidentiska med 0.20.1. Bygget inklusive service worker växte med 3 306 byte till 48 449 891 byte. Samtliga 850 filer i Najad-Studio-0.20.2-webb.zip kontrollerades mot slutbygget med SHA-256.
- Fysisk Chromebook med begränsat minne, wifi av, ChromeVox, pekskärm, mikrofon, hörlurar, USB-MIDI och verklig spelrespons återstår. Inget har publicerats.

## 0.21.0 · Ljudredigering, sång och tagningar · 21 december 2026

Utgångspunkt var den sparade arbetskopian 0.20.2 med 850 filer och 48 449 891 byte. Tre underagenter ansvarade för ljudkurvor, tagningar respektive sång. De motgranskade varandras arbete och huvudagentens integrering i tidslinje, lagring och inspelning. Huvudagenten kontrollerade kod, provsignaler och hela arbetsflöden från redigering till delning. Syntetiskt innehåll, tillfälliga Chrome-profiler på Windows och lokala provservrar. Sju nya fynd N-195–N-201 i [fyndregistret](FYND.md). Inget återöppnat i denna granskning.

### Prov och motprov under utveckling

- **N-195.** Två lika, samfasiga signaler ska hålla jämn nivå genom en linjär skarv. Vid en millisekunds övertoning gav mellanbygget bara en tredjedel av väntad nivå i mitten. Två samtidiga klickskydd dämpade signalen. Efter justering av ramperna stämde både kort och lång övergång. Beskurna klipp, 44,1 och 48 kHz, uppspelning från mitten, slinga, förlyssning, stereo och WAV ingår i signalprovet. Tre klipp använde samma ljudbuffert på 1 058 400 byte.
- Den oberoende granskaren jämförde kurvor och schemalagda kommandon med en egen matematisk modell. 9 000 olika klipp med fria snitt, 50, 79, 137 och 200 BPM och 909 000 mätpunkter. Högsta beräknade avvikelse utanför klickskyddet var 5,47 × 10⁻¹⁴. För klipp utan mix var kommandona identiska med 0.20.2. Separata Web Audio-prov kontrollerade den faktiska signalen.
- **N-196 och N-197.** Sammanhängande delar av olika källor fick gemensam tidsreferens vid tempobyte. Därefter kunde en kopia av samma delar fortfarande få fel avstånd. Granskaren kopierade två tvåsekundersklipp med 100 ms övertoning i Chrome, bytte från 60 till 120 BPM och klistrade in. Kopian överlappade då 1 050 ms. Efter rättningen exporterades två separata grupper med 100 ms övertoning i båda. Motprov omfattade omvänd klippordning, snitt i skarven, lucka och fristående äldre ljud.
- **N-198–N-200.** En separat granskning av kod och beräkningar hittade att förlyssning av en takt kunde få hela klippets toningskurva, att Solo på ett tillfälligt tystat källspår kunde dölja övrigt komp och att negativ justering kunde läggas på igen vid varje ny tagning. Provade sammanlagt 192 kombinationer med 8 448 kontroller av snitt, tempo, övergångar och medhörning. Kontrollerade ursprunglig position vid 200 ms framflyttning samt upprepade tagningar i Chrome med normal inställning och med −250 ms inställd enhetsjustering. Projektets egna spår behöll sina inställningar.
- **N-201.** När sista steget i utkastet ångrades hamnade fokus på dokumentet. Tagning A får nu tillbaka fokus. Fortsätt därifrån leder direkt till Till sekund och efter borttagning kan delen återställas med Ångra. Oberoende prov av källbyte i Sångstudio, avbruten bearbetning, rätt A i Tagningar och återgång utan ändring. Avbrutet toningsdrag med Escape lämnade projektet intakt. Vid ett första omprov återanvändes koordinater efter avmarkering. Med ny markering kunde båda handtagen flyttas.
- **Sång.** Korrigering av en syntetisk ton på 228 Hz i intervallet 0,5–1,5 sekunder gav 220 Hz i avsnittet och noll PCM-stegs skillnad utanför i båda kanalerna. Den separata kören var tyst utanför valet. Före och Efter använde samma intervall. Kontrollerade inaktuell beräkning efter byte av avsnitt, avbrott, återöppning, separat spår och äldre helklippsväg.
- **Lagring och gränssnitt.** Provade 320, 512 och 1 024 pixlars bredd. Oberoende kontroller även med stor text och kontrast. Snitt med F2, trimning, två ångringar, separat baklängesljud, A/B, 100 ms skarv, tystning och versionshistorik. De två ursprungsfilerna var byteidentiska efter export av kombinationen. En ogiltig identifierare i det första syntetiska filprovet avvisades korrekt. Motprovet med giltigt id kontrollerar även delade ljudreferenser. Den sparade läsaren i 0.20.2 accepterade vanlig låt och begärde uppdatering för nya klippinställningar.

### Slutprov i 0.21.0 · 22 december 2026

- Bygge med typkontroll, 163 enhetsprov, test:offline, test:editing, test:studio, stage och stretch godkända. Alla 35 körningar i den samlade slutserien passerade. Fem tidigare granskningssignaler i tonartsgranskningen av 123 ljud var oförändrade. Rapportens SHA-256 var identisk med 0.20.2.
- I slutkoden passerade 299 signaljämförelser för klippmix. Jämförelse med 0.20.2 gav väntat äldre beteende i 35 kontroller. Filer med felaktiga inställningar stoppades även med delade Sound-referenser. En ny kombination kunde sparas, öppnas igen och exporteras utan extra kopior av källfilerna.
- Prov med CPU-broms, två rapporterade kärnor, små skärmar, syntetisk mikrofon och −250 ms inspelningsjustering godkänt. Sång, toningar, snitt, avbrott, ångra, sparning, projektbyte och nytt omtag kontrollerades. Bromsade äldre arbetsflöden inkluderade Tonstöd, Variationer, 16 omtag på instrument, 32 samtidiga röster och sex arrangemang med alla 18 syntklangerna. Förbehållet för MIDI 127 vid 48 kHz kvarstår med 3,05 dB för provets filter. Vanliga toner, ackord och omtag gav högst 0,022 dB.
- Uppgradering från 0.16.2, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0, 0.20.1 och 0.20.2 behöll provlåtens 16 klipp och offlineuppspelning. Återgång via 0.18.3 och 0.19.1 med lokala syntklipp gav fortsatt återställning med besked. Äldre låt och syntprojekt delat till tom profil gav oförändrad WAV.
- Båda omstartsproven kördes i separata tillfälliga Chrome-profiler med beständig offlinecache utanför sandlådan. Efter nedstängning av både server och nät fungerade projekt, spelning, Dm-analys med syntetisk mikrofon, arrangering i 5/4 och sparad syntklang efter tredje omstarten. I den nya delen av provet användes två sekunder ur den syntetiska mixen som källa för två klipp. Efter fjärde fullständiga omstarten var nivån −6 dB, intoningen 240 ms, uttoningen 100 ms och största skillnad i exporterad WAV noll PCM-steg.
- Alla 849 sökvägar och SHA-256 i offlineförteckningen stämde. Guiden matchade källfilen och alla 822 ljud var byteidentiska med 0.20.2. Grundpaketet inklusive service worker växte med 27 192 byte till 48 477 083 byte. Samtliga 850 filer i Najad-Studio-0.21.0-webb.zip kontrollerades mot slutbygget med SHA-256. Ingen publicering.

### Uppföljning av 144 klipp i 0.21.0

Enstaka körning i test:studio gav första jobb efter 8 ms, första ljudanrop efter 1 425 ms, mätarutslag efter 1 949 ms och omspelning efter 83 ms. Upprepade därför jämförelsen i två serier med sex nya Chrome-processer per version och serie. Växlande startordning, två rapporterade kärnor, fyrdubbel CPU-broms, offline och 144 källor. Tabellen anger medianer i ms.

| Version | Första jobb | Ljudenhet igång | Första ljudanrop | Mätare serie 1 | Mätare serie 2 | Mätare totalt | Omspelning |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.20.2 | 6 | 63 | 266 | 383,5 | 339 | 354,5 | 95,5 |
| 0.21.0 | 7,5 | 102 | 325,5 | 642 | 332,5 | 397,5 | 88 |

Första utslag varierade mellan 255 och 1 622 ms i 0.20.2 och mellan 302 och 2 462 ms i 0.21.0. Den sammanlagda medianen var 43 ms högre i 0.21.0. Skillnadens riktning skiftade mellan serierna. Någon bestående försämring av hörbar starttid är inte fastställd. Samma avkodade mängd 3 421 088 byte och aktiva buffertar 8 655 360 byte. Medianen för använd JavaScript-heap vid första avläsningen var 16 487 856 respektive 16 158 576 byte. Dessa ögonblicksbilder omfattar inte hela processens minne. Prova under jämn belastning på en fysisk enklare Chromebook med wifi av, hörlurar, mikrofon, pekskärm, ChromeVox och USB-MIDI i 0.21.1.

## 0.21.1 · Oberoende motprov av ljudklipp och tagningar · 22 december 2026

Utgångspunkt var den sparade arbetskopian 0.21.0 med 850 filer, 48 477 083 byte, och de motsvarande källorna. Utvecklingshistoriken i Git ligger längre tillbaka. Tre underagenter granskade skarvar, ljudredigering och lagring i separata byggen. Huvudagenten kontrollerade inspelningsstart och ersättning av klipp samt granskade ändringarna och körde slutproven. En annan granskare än författaren provade varje område. Testerna använde syntetiska projekt och separata Chrome-profiler på Windows.

Fjorton nya produktfynd N-202–N-215 i [fyndregistret](FYND.md). Inga återöppnade fynd, övertagna öppna fynd eller kvarstående bekräftade produktfel i de granskade fallen. Prestandaspridning, utrustningsprov och den kända avvikelsen för högsta synttonen vid 48 kHz redovisas separat.

### Ljud, redigering och motprov

- En fördröjd mikrofonfråga kunde starta inspelning efter Esc. Förutom Stoppa och Esc provades sent ja och nej under en annan inspelning, ny låt före sent svar samt stopp medan en arbetstråd hölls tillbaka. En annan granskare lade avbrottet direkt efter att webbläsaren lämnat strömmen. Bara det nya försöket startade MediaRecorder.
- Vid −250 ms ingångsjustering och ersättning av inspelningen i Sångstudio började nästa tagning omkring 0,27 slag för sent i ett föreprov. Nu börjar den på slag 0. Oberoende kontroll med ursprunglig förskjutning 200 ms, ändrad justering till +125 ms och omstart offline gav slag 2,4 före och 2 efter. I mellanbygget var startpunkten rätt men en bearbetad tredje tagning kunde höras bredvid A och B eftersom kategorin ändrats. F2 och Sångstudio bevarar nu samma uppgifter. Kontrollerat även med vanligt sångklipp och annat startläge.
- Vid kopiering i Form följt av tempobyte fanns ljud redan vid 3,5 s i 0.21.0. Nu är det tyst där och kopian hörs vid 4,5 s. 293 mätpunkter för skarv, förlyssning, tidslinje vid 44,1 och 48 kHz och WAV vid 44,1 kHz. En 1 ms mittdel med två 0,5 ms övertoningar behöll nivån. Största avvikelse i det nya provet var 0,00000174 i amplitud.
- En agent hittade ett ytterligare fall där fristående snitt fick en ny granne vid tempobyte. Huvudagentens separata kontroll använde sju delar om ett slag med matchande källpositioner 0–6. Lägg till ett klipp med längd L, källposition i−L och start (i−L)×r+d. Vänd ordningen, byt tempo med faktorn r och tillbaka. Testa i från 1 till 6, L i 0,125, 0,375 och 0,625, r i 0,5, 0,75, 1,125, 1,25, 1,5, 1,75 och 2 samt d i 0 och ±0,012 slag. 219 av 378 fall fick fel start i 0.21.0, noll i 0.21.1. De fasta proven täcker även sparning medan snitten ligger intill varandra.
- F2 sparade 750–752 ms som 2 ms i stället för 10. Vid tystning 0,4–0,6 s blev båda kanalerna tysta även vid +12 halvtoner och omvänd uppspelning i dubbelt tempo. En annan granskare provade delning vid 199–200 ms samt länkat läge med −12 halvtoner och normalisering. Fördröjt svar efter Stoppa ljud eller Återställ startade varken uppspelning eller ersättning. En ny lyssning fungerade. Fokus stannade i Nivå och toningar och Sångstudio. Sångprovet gav 228 till 220 Hz i markeringen och noll PCM-stegs skillnad utanför.

### Två flikar, kvot och versionshistorik

- Ett upptaget projektlås skyddade redan i 0.21.0. Efter att den andra fliken skrivit och släppt låset kunde ett äldre projektkort eller en äldre lista däremot användas för namnbyte, radering eller rensning. Kontrollera åter mot aktuell lagring. Motprov omfattade nytt namn, bara ny sparningstid, oförändrat antal men nya versionsnycklar och ny bekräftelse från aktuell lista. Avbrutet projektbyte lämnade den tidigare låten öppen och frigjorde låset.
- Två versioner delade en syntetisk datamängd på 96 MiB. En extra byte över gränsen avvisades. Vid avbruten transaktion fanns båda versionerna kvar, trots att källan inte längre användes i den aktuella låten. När den sista referensen försvann frigjordes den lagrade kopian. Projektfilens byte och klippinställningar stämde efter återläsning. Gränsprovet gäller lagring, utan avkodning av dessa 96 MiB. Med 1 MiB kvot i en ny Chrome-profil misslyckades en skrivning av 8 MiB med QuotaExceededError och föregående projekt gick fortfarande att läsa.

### Slutprov i 0.21.1 · 22 december 2026

- `npm run build` med typkontroll och 123 tonprofiler, 169 av 169 enhetsprov, hela test:offline, test:editing och test:studio samt stage och stretch godkända. Separata föreprov mot äldre versioner, jämförelse med filläsaren i 0.20.2 och bromsade prov för piano, variationer, syntklanger, filhantering och tagningar godkända. Smala dialoger kontrollerades vid 320, 512 och 1 024 bildpunkter. De fem tidigare granskningssignalerna från tonartsprovet är oförändrade. Loggen har samma SHA-256 som i 0.21.0. Tidigare dokumenterad avvikelse i livespel på cirka 3,05 dB för ett extremfall vid 48 kHz och MIDI 127 kvarstår.
- Nio uppgraderingar från 0.16.2, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0, 0.20.1, 0.20.2 och 0.21.0 godkända med samma sparade projekt, 16 klipp och offlineuppspelning. En vanlig ny fil gick att läsa med 0.20.2. Funktioner som använder format 2 ger ett uppdateringsbesked där.
- Båda omstartsproven kördes utanför sandlådan i egna tillfälliga Chrome-profiler med beständig offlinecache. Utan server och nät fungerade projekt, uppspelning, Dm-analys med syntetisk mikrofon och redigering i 5/4. Efter tredje omstarten stämde favorit och syntklang. Efter fjärde omstarten stämde tagningar, nivå −6 dB, intoning 240 ms och uttoning 100 ms. Största WAV-skillnad var noll PCM-steg i båda jämförelserna.
- Alla 849 sökvägar och SHA-256 i offlineförteckningen stämde, guiden var identisk med källan och alla 822 ljud var byteidentiska med 0.21.0. Bygget inklusive service worker växte med 2 754 byte till 48 479 837 byte. Samtliga 850 filer i Najad-Studio-0.21.1-webb.zip, 46 634 085 byte, verifierades mot bygget med SHA-256. Ingen publicering.

### Uppföljning av 144 klipp i 0.21.1

Enstaka prov i test:studio gav första jobb efter 20 ms, första ljudanrop efter 1 387 ms, första mätarutslag efter 1 925 ms och omspelning efter 151 ms. Den tidigare enstaka körningen i 0.21.0 gav 1 949 ms till mätarutslag. De två enstaka proven ingår inte i tabellen.

`node tools/start211.mjs` körde 36 nya Chrome-processer i följd utan parallella prov. Samma offlineprojekt, två rapporterade kärnor, fyrdubbel CPU-broms, 144 klipp och 144 startade källor varje gång. Alla sex startordningar för de tre versionerna användes en gång i vardera serien, i omvänd följd i serie två. Inga mätningar uteslöts. Råvärden i `checks/start211-0.21.1.json`. Medianer i ms, sex starter per version och serie.

| Version | Första jobb | Ljudenhet igång | Sista avkodning | Första ljudanrop | Mätare serie 1 | Mätare serie 2 | Mätare totalt | Omspelning |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.20.2 | 5 | 48,5 | 109 | 192,5 | 436,5 | 352,5 | 353,5 | 75,5 |
| 0.21.0 | 5 | 50 | 106,5 | 187,5 | 355 | 339 | 348,5 | 77 |
| 0.21.1 | 5,5 | 48,5 | 108 | 192 | 862,5 | 349 | 353,5 | 74 |

- Första utslag varierade mellan 311 och 2 012 ms i 0.20.2, 318 och 2 943 ms i 0.21.0 och 341 och 2 093 ms i 0.21.1. I första serien hade de sju första starterna över 400 ms redan till igångsatt ljudenhet. I andra serien låg alla 18 sådana tider mellan 44 och 51 ms. Där varierade första mätarutslag i 0.21.1 mellan 343 och 354 ms.
- Inom varje grupp om tre var 0.21.1 snabbare sex gånger och långsammare sex gånger mot vardera äldre versionen. Medianerna av de parvisa skillnaderna var 0 ms mot 0.20.2 och +3 ms mot 0.21.0. Skillnaden mellan totalmedianerna var 0 respektive +5 ms. Den tidigare skillnaden på 43 ms mellan 0.21.0 och 0.20.2 upprepades inte. Ingen bestående försämring är fastställd. Enstaka långsamma starter kvarstår och mätarutslag anger inte när ljudet hörs i hörlurarna.
- Avkodad mängd 3 421 088 byte och aktiva ljudbuffertar 8 655 360 byte var oförändrade. Medianen för använd JavaScript-heap vid första avläsningen var 16 128 930, 16 048 258 respektive 16 088 360 byte i versionsordning. Det är ögonblicksbilder av en del av processens minne. Fysisk enklare Chromebook med begränsat minne, wifi av, ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI återstår.

## 0.22.0 · Mixer och gemensamma effekter · 22 december 2026

Jämförelsen utgår från det verifierade webbpaketet och källorna för 0.21.1 i `checks`. Git HEAD ligger på 0.18.3. Tre underagenter hade avgränsade uppdrag inom mixer, lagring och ljud. Mixer och lagring granskades korsvis. Ljudgranskaren prövade huvudagentens spåringång och återinförde var för sig två fel i minnesbygget för att kontrollera att motproven reagerade. Huvudagenten kontrollerade ändringarna och körde slutproven. Fyra nya fynd N-216–N-219, inklusive ett testproblem. Inga återöppnade fynd.

- **Ljud.** `busSignal220.mjs --old` klarade 224 kontroller. Referensen med tre spår, mono, stereo, automation, distortion, EQ, delay, rumsklang, kompressor och mastering gav samma samplingsvärden som 0.21.1 på tidslinjen och i WAV. Kontroller med noll på sändningar respektive returer gav samma resultat. Separata försök med tyst, solo, grupp, borttaget spår, tre aktiva sändningar, nivåändringar under spel och upprepad normalisering. Första ekot kom vid rätt tid. I Chrome tillkom 128 sampel per följande återkoppling vid både 44,1 och 48 kHz, cirka 2,90 respektive 2,67 ms. Tio kopplingsvarianter gav samma förskjutning.
- **Spel.** I `instrument220.mjs` hade spåret grundpanorering höger och automation helt till vänster vid klippstart. Både tangentbord och simulerad MIDI, Lyssna och ny tagning gav signal till vänster och noll till höger. Ett annat spårs solo gav tystnad. Till N-217 och N-218 hör separata prov med fördröjd trumma och syntetisk sampler. I `anslag201.mjs` jämförs nu klaviatur, MIDI, mönster, tidslinje och WAV utan nivåomräkning i 0.22.0. Toleransen 0,05 dB kvarstår. 0.20.0 klarade sin tidigare kontroll.
- **Lagring och vy.** En äldre läsare öppnade v1/v2 och begärde uppdatering för v3. Återexport via 0.21.1 på samma adress prövades med och utan klippmix. Också sammanfogade tagningar och inspelningsförskjutning noll prövades separat. En oberoende granskare växlade mellan två spår, vanlig volym, historik och kopia. Original och kopia behöll egna nivåer. Mixerhuvud och kanaler fick plats vid fem bredder från 320 till 1 024 bildpunkter.

### 144 klipp i 12 spår

`node tools/start211.mjs --mixer` körde 36 nya Chrome-processer i två serier med alla sex ordningar. Nätet av, två rapporterade kärnor, fyrfaldig CPU-broms. Medianer i ms. Kolumnen mätare anger även hela intervallet. Minne gäller JavaScript-heap efter start respektive omspelning i MB.

| Version | Första jobb | Ljudenhet igång | Sista avkodning | Sista arbetarsvar | Första ljudkälla | Mätare | Omspelning | Minne |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.20.2 | 5 | 53,5 | 111 | 184 | 198 | 351,5 (316–509) | 85,5 | 15,97 / 10,57 |
| 0.21.1 | 5,5 | 55 | 113,5 | 186,5 | 198 | 356,5 (338–370) | 76,5 | 15,62 / 10,63 |
| 0.22.0 | 5 | 56 | 113,5 | 183 | 199,5 | 332 (322–361) | 73,5 | 16,03 / 10,67 |

Medianerna till mätarutslag i 0.22.0 var 342 och 329 ms per serie. Inom samma grupp om tre var 0.22.0 snabbare i 10 av 12 jämförelser med 0.21.1 och 8 av 12 med 0.20.2. Median för skillnaderna var −19 respektive −6,5 ms. Alla starter och omspelningar gav 144 källor och 8 655 360 byte aktiva buffertar. Första starten avkodade 3 421 088 byte i alla versioner. Inget belägg för försämrad normal starttid i denna profil. Mätaren kräver en bildruta och mäter inte högtalarens fördröjning.

Med båda effekterna på alla spår gav tre separata försök 553, 246 och 264 ms och vid omspelning 137, 103 och 119 ms. En gemensam rumsklang och ett gemensamt eko per uppspelning. Ytterligare ett prov med mono och stereo på varje spår gav 24 egna delay, ett gemensamt eko, ett rum och 25 kompressorer inklusive mastering. Dessa extraförsök är inte del av de 36 jämförelserna.

### Slutkontroll av 0.22.0

- Bygge med typkontroll, 123 lokala tonprofiler, 173 enhetsprov, test:offline, test:editing, test:studio, stage, stretch samt de bromsade proven och äldre motproven godkända. Efter N-219 kördes både det enskilda provet och hela redigeringssviten om med godkänt resultat. Tonartsgranskningen gav samma SHA-256 som i 0.21.1. Uppgraderingar från 0.16.2, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0, 0.20.1, 0.20.2, 0.21.0 och 0.21.1 med bevarade 16 klipp och offlineuppspelning godkända.
- Samtliga 849 poster i offlinelistan verifierade med SHA-256. Hela `dist` innehåller 850 filer, 48 485 852 byte, 6 015 byte mer än 0.21.1. Alla 822 ljud är byteidentiska. Installerbarhetskontrollen i Chrome rapporterade inga fel. Full omstart med tillfällig beständig profil utan server eller nät godkänd i grundprovet, med `--takes` och med `--mixer`. Efter fjärde omstarten var sändningarna 100/10 %, ekoreturen 51 % och mastering Pop. Samma WAV-längd och största skillnad 0 i PCM både med och utan delade effekter.
- Kvar för 0.22.1 är den särskilda oberoende granskningen enligt projektplanen. Kvar på fysisk enklare Chromebook är hörbar start, minne, ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI. Känd avvikelse för extrem syntklang vid 48 kHz kvarstår. Ingen publicering eller nytt webbarkiv.

## 0.22.1 · Oberoende granskning av mixern · 22 december 2026

Utgångsläge var den lokala 0.22.0. SHA-256 kontrollerades för de 850 filerna i `checks/version-0220` och 123 filer i `checks/src-0220` före ändring. Git HEAD låg på 0.18.3. Tre underagenter utredde oberoende av varandra signal och export, spårmeny och fokus samt spelade och inspelade toner. Huvudagenten ändrade produktkoden, provade borttagning i ljudkön och undersökte fokus med tangentbord. Respektive granskare läste rättningarna och provade med egen metod. Fem nya verifierade fynd N-220–N-224. Inga återöppnade fynd.

### Mixer och transport

- Två spår delade samma stereofil. De hade olika volym, panorering och sändningar till båda effekterna. I 0.22.0 blev Pausa till Spela när menyn öppnades. På ett mellanbygge utan stopp spelade även den borttagna kanalen vidare. Slutbygget behöll bara den kvarvarande kanalen utan nya källstarter. B:s topp låg nära 0,140 vid tystning och radering av A samt efter omladdning. Solo på A och borttagning av A släppte fram B även i följande loopvarv. Ångra återställde båda kanaler och gemensam ljudkälla. Enter på Ta bort spår flyttade fokus till B och efter sista spåret till Lägg till spår.
- Direkt mot ljudmotorn i 0.22.0 kunde borttagning medan ett ljud förbereddes leda till saknad kanal. Under upprepning hördes gamla A även när B släpptes fram. Den äldre menyn dolde dessa fall genom att stoppa ljudet. `drop221.mjs` använde samma inspelning och ett 0,25 sekunders loopvarv med en kontrollerad ljudklocka. Efter borttagningen var topparna 0 och 0,15 i återstoden av varvet och i kommande varv. Vid borttagning före ljudstart var även första anslaget korrekt.

### Signal och export

- Referensen för nya mixar byggdes av separata torra kanaler, en egen beräknad rumsimpuls och tidsförskjutna ekon. Två spår, separat nivå, tyst, solo, ändrad volym och borttaget spår jämfördes i båda kanalerna i tidslinje och WAV. Äldre referensmix jämfördes med 0.21.1. De tidigare signalproven omfattar även mastering, grupp, stereo och upprepad export.
- Vid 90 BPM med topp 0,972 nådde tionde ekot 0,00003419 mot trimtröskeln 0,00003. WAV-filen i 0.22.0 var 206 525 samplingsramar lång. Med rättningen blev det 228 687. En tyst förlängning av låten och den otrimmade uppspelningssignalen användes för att mäta slutet oberoende av uppskattningen. Vid 50, 90 och 200 BPM stämde alla slutpunkter exakt, även vid halvnivå, bara rum och en egen Delay före bussarna.
- Tystning, solo på ett annat spår och nollad sändning före arrangemangets slut kapade ekot med automatstopp i 0.22.0. Utan automatstopp fanns det kvar. Med den första rättningen kunde ändring av en regel under efterklang förlänga en låt på 0,3 sekunder till 19,297 sekunder. Efter avgränsning till sista klippslutet stannade den vid 10,3 sekunder.
- Spelprovet mätte effektivvärde 40–240 ms efter anslag vid 44,1 kHz i Chrome med simulerad MIDI. För Elpiano, Dagglimt och en egen stereosampling var avvikelsen från WAV mindre än 0,0001 dB efter rättningen. Den egna filen med olika signaler till vänster och höger behöll båda kanalerna som vanligt ljudklipp.

### 144 klipp och slutprov i 0.22.1

`node tools/start211.mjs --review` körde 36 nya Chrome-processer i två serier med alla sex ordningar. Inga parallella prov. Nätet av, två rapporterade kärnor, fyrfaldig CPU-broms. Medianer i ms, hela intervallet för mätarutslag. Minne är JavaScript-heap efter start respektive omspelning i MB. Underlag i `checks/start211-0.22.1.json` och `checks/v221-start.log`.

| Version | Första jobb | Ljudenhet igång | Sista avkodning | Sista arbetarsvar | Första ljudkälla | Mätare | Omspelning | Minne |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.21.1 | 5 | 52 | 109 | 177,5 | 190,5 | 346 (319–519) | 75 | 16,07 / 10,63 |
| 0.22.0 | 5 | 52 | 109,5 | 181 | 195 | 356 (303–366) | 73,5 | 16,11 / 10,70 |
| 0.22.1 | 5 | 51,5 | 110,5 | 178,5 | 193 | 349 (313–376) | 74,5 | 16,10 / 10,73 |

- För 0.22.1 var medianen 344 respektive 351 ms i de två serierna. Inom varje grupp om tre var 0.22.1 snabbare än 0.22.0 sex gånger, långsammare fem och lika snabb en gång. Median för skillnaderna −3 ms. Mot 0.21.1 sju snabbare och fem långsammare, median −5,5 ms. Alla starter och omspelningar gav 144 källor och 8 655 360 byte aktiva buffertar. Första starten avkodade 3 421 088 byte i alla versioner.
- I det separata ordinarie studioprovet tog starten 805 ms med 448 ms för att skapa ljudenheten. Motsvarande median för skapandet i de tolv jämförelsestarterna var 40 ms. Ingen tydlig bestående försämring, men enskilda starter kan ta längre tid. Mätarutslag i en bromsad testprofil ger ingen säker uppgift om hörbar start på Chromebook.
- Med rum och eko på tolv spår tog tre första starter 342, 303 och 322 ms. Omspelning 118, 129 och 132 ms. Ett gemensamt rum och ett gemensamt eko per uppspelning. Den blandade provlåten med 24 egna delay och 25 kompressorer inklusive mastering gav 502 respektive 133 ms. Dessa försök ingår inte i de 36 jämförelserna.
- Typkontroll, bygge, 173 enhetsprov, samtliga tre huvudsviter, stage, stretch, tidigare motprov och bromsade prov godkända. Samma SHA-256 för tonartsgranskningen som i 0.22.0. `signal221.mjs --compare` gav 86 godkända kontroller och den äldre versionen återgav de nio väntade avvikelserna. Även `mixer221.mjs --whole` godkänt med automatisk loop före och efter borttagning av längsta spåret samt efter stopp.
- Elva uppgraderingar godkända från 0.16.2, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0, 0.20.1, 0.20.2, 0.21.0, 0.21.1 och 0.22.0. 16 klipp och offlineuppspelning bevarade. Alla 849 filer i offlinelistan verifierade med SHA-256. Totalt 850 filer inklusive sw.js och 48 487 247 byte. De 822 ljuden är identiska med 0.22.0.
- Chrome med tillfällig beständig profil och avstängd server och nät efter installation. Grundprovet, `--takes` och `--mixer` godkända. Efter fjärde omstarten samma nivåer, toningar, mixinställningar, WAV-längd och identiska PCM-värden. Fysisk enklare Chromebook, hörlurar, pekskärm, mikrofon, ChromeVox och USB-MIDI återstår. Inget publicerat.

## 0.23.0 · Spelbar N-5 · 22 december 2026

Utgångspunkt är det sparade lokala 0.22.1-bygget i `checks/version-0221` med motsvarande källor i `checks/src-0221`. Tre underagenter arbetade med ljudmotor, panel och lagring. De granskade sedan integrationen från skilda håll. Huvudagenten kontrollerade kod, prov och skärmbilder på det gemensamma bygget. Fyra nya verifierade fynd N-225–N-228 under utvecklingen. Inga återöppnade, övertagna öppna eller kvarstående fynd i dessa flöden.

- **Röstval och tid.** Vid 137 BPM med insteg och överlapp gav den tidigare köordningen i mellanbygget första avvikelsen vid samplingspunkt 13 520 i ett styrt jämförelseprov. Omprov mot oberoende sortering gav samma signal i 27 fall. I Chrome användes riktiga ljudgrafer med styrd ljudklocka och separat cache. Samtliga 28 kontroller godkända. Röstfördelningen i motprovet beräknas fristående från spelarens kö och jämförs med samma synteskärna. Tre spelade och tre inspelade toner delar fem platser. Två skilda spår behåller varsin uppsättning. Vid släpp på klippgränsen blev WAV 1,489 s med ett 1,2 s utsläpp. Separat jämförelse med rum och eko gav 4,019 s och upprepad export med identiska värden.
- **Panel och tangenter.** Tidigt bygge provades isolerat. Efter stopp med A nere gick det inte att slå an C3 med musen förrän båda släppts. Fungerade efter fokusförlust eller instrumentbyte. Rättningen granskades separat och prövades med F på slutbygget. MIDI-pedalens läge vid själva sessionsbytet är kodgranskat. Ett kort tryck på en ratt ska lämna den orörd. Panelen har även justerats för höjd 650 px och tydligare tangenter i hög kontrast. Chrome klarade tre simulerade pekpunkter, klangbyte, ångra och åtkomst vid bredder 390, 760 och 1 024 px. Smala vyer kräver rullning i panelen.
- **Inspelning.** Utan server och nät mättes en ökning i signalenergi över 3 kHz vid filterändring med tre hållna toner. Kärnprovet kontrollerar kontinuerlig fas. Fyra takter, tre olika MIDI-anslagsstyrkor, pedal, ton i fjärde takten, omladdning, övning utan ändrade noter, MIDI-fil och självständig kopia prövades normalt samt med två rapporterade kärnor och fyrfaldig CPU-broms. Det är en simulering. Enhets- och webbläsarprov använder syntetiskt innehåll.
- **Lagring.** Ett oberoende gränsprov visade att ett tomt spår kunde förlora vägen tillbaka till N-5. Normal återgång fungerar med melodiklipp. Tidigare klangdata, trummor och nivåer bevarades i ett 0.22.1-projekt. Jämförelse med äldre läsare, IndexedDB, historik, ångra och felaktiga fält godkänd. Äldre appar kan spela den lokala låtens underliggande klang vid nedgradering. Projektfiler med N-5 får uppdateringsbesked i de provade äldre versionerna.

### Slutprov och 144 klipp i 0.23.0

- Typkontroll och bygge, 184 enhetsprov, samtliga tre huvudsviter, stage, stretch, tidigare motprov och bromsade prov godkända. Tonartsgranskningen har samma SHA-256 som i 0.22.1. Även `mixer221.mjs --whole` och de 86 jämförelserna i `signal221.mjs --compare` godkända.
- Samma 16 klipp och offlineuppspelning bevarade vid uppgradering från 0.16.2, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0, 0.20.1, 0.20.2, 0.21.0, 0.21.1, 0.22.0 och 0.22.1. Alla 850 filer i offlinelistan kontrollerade med SHA-256. Totalt 851 filer inklusive sw.js och 48 513 118 byte, en ökning med 25 871 byte. De 822 ljuden är identiska med 0.22.1.
- Grundprovet, --takes, --mixer och --n5 godkända med beständiga tillfälliga Chrome-profiler. Efter fyra fulla omstarter utan server eller nät skapades ett N-5-klipp med fyra toner i ett projekt i 5/4 med bland annat tagningar, mixer och mastering. Efter femte omstarten var klang, filter på 420 Hz, samtliga fyra toner och livespel kvar. WAV hade samma längd och största skillnaden i PCM var noll. Extra filprov med Sista färjan i `checks` gav sex klipp på tre N-5-spår, åtta takter och 19,373 s WAV inklusive efterklang efter offlineimport och omladdning.
- 36 starter i skilda Chrome-processer med 144 klipp utan N-5. Två balanserade serier med omvänd ordning i den andra. Samtliga värden i `checks/start211-0.23.0.json`. Medianer i ms till första mätarutslag, spridning och median för omspelning samt JavaScript-heap i byte vid första och andra spelningen följer nedan.

| Version | Serie 1 | Serie 2 | Totalt | Min–max | Omspelning | Heap först | Heap igen |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.22.0 | 357,5 | 337,5 | 353 | 311–509 | 74,5 | 16 188 894 | 10 697 738 |
| 0.22.1 | 356 | 351,5 | 353 | 311–399 | 81,5 | 16 084 338 | 10 719 938 |
| 0.23.0 | 344,5 | 333 | 333 | 306–370 | 74,5 | 16 149 550 | 10 796 226 |

- Mot 0.22.1 var 0.23.0 snabbare i sju av tolv grupper med en parvis median på −12,5 ms. Mot 0.22.0 var den snabbare i fem grupper och den parvisa medianen var +2 ms. Alla tre hade 5 ms till första jobb, 8 655 360 byte aktiva buffertar och 3 421 088 avkodade byte. Vid 0.23.0 tog starten av ljudkällorna 198 ms i median. Inget tydligt tecken på varaktig försämring. Studiosvitens separata start gav 367 ms. Med delade effekter på tolv spår blev de tre starterna 332, 278 och 269 ms och omspelningarna 103, 128 och 98 ms. Blandad belastning gav 349 respektive 140 ms.
- Hörbar anslagsfördröjning, långt spelprov, minne, pekskärm, ChromeVox, mikrofon och USB-MIDI på en fysisk enklare Chromebook återstår. Jämför både med och utan N-5 i 0.23.1. Ingen publicering eller ZIP.

## 0.23.1 · Oberoende motprov av N-5 · 22 december 2026

De lokala kopiorna i `checks/version-0230` och `checks/src-0230` säkrades före ombyggnad. SHA-256 jämfördes för samtliga 851 byggfiler och 131 käll- och konfigurationsfiler. Tre underagenter gjorde fristående prov av ljudsignalen, livespelet respektive inspelningen. Huvudagenten ändrade produktkoden. Granskarna kontrollerade rättningarna, för inspelningen genom kodläsning. Huvudagenten körde jämförelserna på sparad version och aktuell kod samt webbläsarproven på slutbygget. Fyra nya verifierade fynd N-229–N-232. Inga återöppnade, övertagna öppna eller kvarstående fynd i de berörda flödena.

- **Tangentägare.** Chrome fick ett simulerat KeyE-släpp med ändrat tecken efter en filterändring. I 0.23.0 låg tangenten och ljudet kvar. Samma anslags-id fick nu sitt släpp. Vanligt släpp, händelse utan kod, två fingrar och ett reglage, avbruten beröring, dator och pekare på samma tangent, pedal, två MIDI-kanaler, samma ton igen, fokusförlust, urkoppling och återanslutning kontrollerades. Vanligt instrument med pedal provades också. Tidigare panelprov omfattar hållna tangenter vid filterdrag.
- **Röstval.** På ett spår lagrades den senare treklangen före den tidigare. Uppspelning från början och WAV gav rätt fem toner. Insteg på eller efter andra ackordets start gav i 0.23.0 MIDI 45, 52, 59, 69, 76. Efter rättningen hörs 52, 59, 64, 69, 76. Mätning via separata frekvenser i signalen. Samma felmekanism gällde trimmad början och återgång i loop. Två spår gav alla sex toner. En sjätte röst ersatte i motprovet den svagaste släppta rösten före alla hållna. Lika anslagstid och fyra loopvarv jämfördes med separata klipp.
- **Klippslut.** Fyra sekunders utsläpp följde den beräknade kurvan även efter klippslut. Vid 4,3 s uppmättes amplituden 0,00524918 mot väntade 0,00525. WAV med efterklang blev 4,539 s och hade identiska sampel med den tyst förlängda referensen fram till trimningen. Utan efterklang slutade filen vid 0,5 s. Klassisk synt och Najad Synth 1 gav samma samplingsvärden som 0.22.1 vid uppspelning och i WAV. Signalproven använder riktiga ljudgrafer med styrd ljudklocka i ett separat minnesbygge.
- **Tagning och övning.** Inspelningsprovet i Chrome styrde tiderna för syntetiska MIDI-anslag relativt inräkningen. Kontrollerna jämförde planerade anslag och sparade noter, inklusive anslagsstyrkor, kvantisering, pålägg och avbruten ersättning. Automatstopp och manuellt stopp behöll samma filtervärde vid Ångra. I medspel följde ljudet längdändringarna och ett delat klipp behöll sin längd. Efter återgång till Najad Synth 1 bevarades föregående ljud och alla noter.

### Livespel och svarstid i 0.23.1

`n5Live231.mjs --slow --long` körde slutbygget i Chrome på Windows med avstängd server och webbläsarnätverk, två rapporterade kärnor och fyrfaldig CPU-broms. Två N-5-spår, trumkomp, chorus och rum. Efter 32 enskilda anslag med Kort pluck följde 601,168 sekunder med Varm stråkklang, fyra sekunders utsläpp och filterändringar under 304 femstämmiga ackord. 1 552 anslag inklusive mätningen och lika många släpp. 1 826 klangmeddelanden gick till livespåret. Det andra N-5-spåret fick bara sin notplan. Båda gav signal under spelet. Inget extra anslag eller hängande ton registrerades. Mätning av toppnivå per sekund kan inte utesluta korta ljudavbrott. JavaScript-heap vid första kontrollen var 18,68 MB och därefter 9,54–10,12 MB vid minutkontrollerna. Ingen tydlig kontinuerlig tillväxt. Det är ingen mätning av enhetens totala minne.

Tre tider för 32 anslag per prov, 95:e percentilen i ms vid 48 kHz. Kötiden mäts till tangenthantering i fönstret. Ljudklockan mäter från hanteringen till första samplingsvärde över 0,0001 i absolutvärde före spårets effekter. Rapporttiden mäts från tangentens tidsstämpel till att fönstret tar emot ljudtrådens besked. Den inkluderar även väntan på huvudtråden. Provets mätprocessor ingår enbart i testverktyget.

| Profil | Kö | Ljudklocka | Rapport tillbaka | Längsta rapporttid |
| --- | ---: | ---: | ---: | ---: |
| 0.23.1 ordinarie | ej uppmätt | 10,8 | 26,7 | 390,5 |
| 0.23.1 ordinarie omprov | 5,2 | 0,1 | 14,1 | 17,3 |
| 0.23.0 bromsad, kort omprov | 7,3 | 0,1 | 25,1 | 36,6 |
| 0.23.1 bromsad, kort omprov | 10,4 | 8,1 | 32,8 | 35,4 |
| 0.23.1 bromsad, inför långprovet | 24,3 | 10,8 | 78,6 | 79,1 |

Den enstaka rapporttiden 390,5 ms gällde första anslaget. Ljudklockan visade då 0,1 ms. Det första provet särmätte inte kön. Orsaken till väntan är okänd. Uppskattad intern tid genom att summera kö och ljudklocka per anslag gav 34,1 ms vid 95:e percentilen inför långprovet. Detta är två olika klockor med begränsad tidsupplösning. Fysisk anslagstid till hörbart ljud, ljudenhetens buffertar och hörlursväg är inte uppmätta. Målet 50 ms på fysisk Chromebook är därför inte verifierat.

### Starttid vid 144 klipp i 0.23.1

Totalt 96 starter med separata Chrome-processer och lika många omspelningar i bromsad profil. Varje rad har tolv starter i två balanserade serier. A upprepar föregående jämförelse utan N-5. B är den direkta jämförelsen med 0.23.0 på samma låt. C byter två av tolv spår till N-5. Båda instrumentens signaler och de 120 återstående källorna verifierades. Samma 8 655 360 byte aktiva klippbuffertar och 3 421 088 avkodade byte. Råvärden i `checks/start211-0.23.1.json`, `checks/start231-0.23.1.json` och `checks/start-instrument-0.23.1.json`.

Medianer i ms till första mätarutslag, min–max och omspelning. JavaScript-heap i byte för första start och omspelning.

| Prov | Version | Serie 1 | Serie 2 | Totalt | Min–max | Omspelning | Heap först | Heap igen |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 0.22.0 | 730 | 1 119 | 986 | 499–1 192 | 125 | 18 058 336 | 10 783 334 |
| A | 0.22.1 | 797,5 | 1 090 | 1 069 | 349–1 302 | 137 | 18 659 342 | 10 898 908 |
| A | 0.23.1 | 755 | 1 143,5 | 1 041,5 | 321–3 019 | 121 | 18 328 644 | 10 939 994 |
| B | 0.22.1 | 1 090 | 1 044,5 | 1 054 | 701–1 278 | 128,5 | 18 403 578 | 10 846 044 |
| B | 0.23.0 | 1 018 | 1 036,5 | 1 036,5 | 604–1 262 | 139,5 | 16 387 524 | 10 914 520 |
| B | 0.23.1 | 999,5 | 880,5 | 929 | 608–1 184 | 144 | 18 635 386 | 10 978 142 |
| C | 0.23.0 | 940,5 | 1 108,5 | 1 015,5 | 704–1 167 | 153,5 | 17 737 780 | 11 255 936 |
| C | 0.23.1 | 978,5 | 1 054 | 995,5 | 696–1 187 | 123 | 19 509 536 | 11 263 256 |

- A gav parvisa medianer +8,5 ms mot 0.22.0 och +72 ms mot 0.22.1. B gav −91,5 ms mot 0.22.1 och −46,5 ms mot 0.23.0, snabbare i åtta av tolv grupper i båda jämförelserna. C gav −12,5 ms mot 0.23.0, snabbare i sex av tolv par. Ingen entydig versionsförsämring. Stor variation även för oförändrade byggen. Första heapvärdet är högre för 0.23.1 i B och C, skillnaden minskar vid omspelning.
- I den förra granskningen gav 0.23.0 medianen 333 ms. Samma sparade bygge i B gav 1 036,5 ms. Medianen för att skapa ljudkontexten steg från 41 till 274,5 ms, sista avkodning från 111 till 493 ms och sista arbetarsvar från 182 till 750 ms. Flera delar av startförloppet varierade samtidigt. Testmiljön är en möjlig förklaring. Orsaken är inte fastställd. Behåll de långsamma starterna i uppföljningen.
- Utanför serierna tog studiosviten 3 452 ms och omspelningen 535 ms. Förprovet med två N-5 i 0.23.0 tog 2 745 respektive 200 ms. Med delade effekter på tolv spår gav tre försök på slutbygget 387, 281 och 239 ms, omspelning 137, 137 och 107 ms. Den blandade provlåten gav 394 respektive 140 ms.

### Slutprov i 0.23.1

- Typkontroll, bygge, 184 enhetsprov, samtliga tre huvudsviter, stage, stretch, tidigare jämförelser och bromsade prov godkända. Samma SHA-256 för tonartsgranskningen som i 0.23.0. Samtliga 86 kontroller i signal221 med jämförelse godkända. Även mixer221 med hel låt godkänt.
- Tretton uppgraderingar från 0.16.2, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0, 0.20.1, 0.20.2, 0.21.0, 0.21.1, 0.22.0, 0.22.1 och 0.23.0 behöll projektet med 16 klipp och offlineuppspelning. Den syntetiska 0.23.0-låten Sista färjan importerades utan nät, laddades om och återexporterades. Identiska låtdata och identiska PCM-värden i 3 417 412 byte WAV.
- Grundprov, --takes, --mixer och --n5 med tillfälliga beständiga Chrome-profiler godkända. Efter femte fulla omstarten offline i --n5 fungerade noter, klang, livespel och WAV med noll skillnad i PCM. Alla 850 filer i offlinelistan verifierade med SHA-256. Totalt 851 filer inklusive sw.js och 48 513 498 byte. Ökning med 380 byte sedan 0.23.0 och 26 251 byte sedan 0.22.1, under riktvärdet 250 KiB. Alla 822 ljudfiler oförändrade.
- Fysisk enklare Chromebook utan wifi, hörbar anslagsfördröjning, hörlurar, USB-MIDI, mikrofon, pekskärm och ChromeVox återstår. Ingen publicering eller ZIP.

## 0.23.2 · Rättning efter extern granskning, 23 december 2026

**Omfattning.** Arbetskopian 0.23.1 sparades i checks/version-0231 och checks/src-0231 före ombyggnad. Utgångsläget var 851 filer och 48 513 498 byte i webbpaketet. Jämförelsen gäller lokala byggen i separata Chrome-profiler på Windows med syntetiska projekt. Den omfattar också de fem äldre punkter som förtydligades under granskningen.

**Fynd.** 19 nya verifierade mekanismer N-233–N-251 enligt [fyndregistret](FYND.md). 16 påvisade i 0.23.1 och tre följdfel i mellanbyggen. Inga återöppnade eller kvarstående bekräftade fel i de undersökta fallen. Två skilda fokusfel i Form och Syntstudio redovisas var för sig. N-233 gäller en andra pekare under ett pågående drag.

- **Oberoende prov.** Separata granskare arbetade med pekare och fokus, förlyssning, volym och återimport, äldre fokusflöden, MIDI och klangbyte över loopgränsen. Huvudagenten kontrollerade ändringarna, provade äldre och nytt beteende samt ansvarade för slutbygget. Särskilda motprov för märkt och omärkt loop, rubriker, spårtyp, MIDI-program och anslagslängd. En annan granskare läste även rubrikändringarna och vägen för nytt notklipp.
- **N-5.** 60 rörelser efter att ett annat finger släppt tangenten gav fortfarande ett enda ångrasteg. Fyra tangentbordsvägar lämnade tidigare fokus på BODY. Enter och mellanslag på en skärmtangent väntar nu in tre sekunders anslag. Både lyssning och övning ger noll utsignal för det neddragna klippet medan ett tidigare komp på samma spår fortfarande hörs. En ton som hålls från noll kan höjas. N-5 på ett nytt spår gav typ 3, syntikon och program 80. Återgång till Flygel gav typ 2 och program 0 med oförändrade noter.
- **Lagring och ljudkälla.** Sparning utan nya noter bevarade volymen. Efter v4 → 0.23.1 → v1 rensades ett överblivet värde på 0,37 och klippets egen nivå på 0,37 låg kvar. Hela projektet jämfördes efter omladdning. Noteditor och Ackordassistent följde spårklangen, även med annan tonart. Ackordkompet och samplern behöll sina ljud. Samplerns pianorulle erbjöd inte N-5.
- **Tid och motprov.** Första sökprovet träffade loophandtaget och kunde förväxla ett vanligt omtag med en sökning. Klick under handtaget och kontroll av ett nytt anslag med positiv startposition bekräftade felet i 0.23.1. Bara den automatiska gränsen kortas vid sökning. Förlyssningsprovet jämför ljudramarna som heltal efter att samma ram uttryckts som 49 679,99999999999 och 49 680. Detta var två provfel.
- **Äldre flöden.** Med tonartsbyte till D dur visade alla tre väljarna D · A · Bm · G, Ackord utanför MIDI-området och Min rubrik. Det höga testackordet använder 120, 124 och 127 för att verkligen passera MIDI-gränsen. Ett nytt Syntstudio-klipp ärver ljudinställningarna och får neutralt namn. Form behåller fokus även vid sista tillåtna kopian. Ctrl+mellanslag vid Filter ger fokus på Avsluta tagning. MIDI särskiljer sena anslag och nästa takts början i fem taktarter. Ett motprov med förskjuten klippstart avslöjade N-251.
- **Klangbyte.** Chromes OfflineAudioContext vid 44,1 kHz gav tidigare 220 Hz från den dolda delen, nu 440 Hz från den valda delen. Prov med styrd position precis före omslag vid 51 BPM och med renderingsblock 16 204 vid 143 BPM. Ett separat minnesbygge med den första rättningen bekräftade N-250 vid inspelning. Slutkoden behöll 0,625 s i originalbufferten vid inspelning och 1,625 s i kopierat utsnitt vid lyssning över skarv. Hur ofta användaren träffar gränsen vid interaktivt spel är okänt.

### 144 klipp i 0.23.2

96 starter i nya Chrome-processer. Varje rad innehåller två serier med sex starter per version. A och B använder låten utan N-5. I C ligger 24 av klippen på två N-5-spår. Tabellen anger millisekunder från klick till mätarutslag, median för omspelning samt JavaScript-minne i byte. Underlag i checks/start211-0.23.2.json, checks/start231-0.23.2.json och checks/start-instrument-0.23.2.json.

| Prov | Version | Serie 1 | Serie 2 | Median | Min–max | Omspelning | Minne | Minne igen |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 0.22.0 | 2 085 | 1 849 | 2 085 | 360–2 728 | 100 | 17 330 846 | 10 737 740 |
| A | 0.22.1 | 2 093,5 | 2 007 | 2 007 | 372–2 585 | 124,5 | 17 129 614 | 10 522 388 |
| A | 0.23.2 | 2 155 | 2 157,5 | 2 157,5 | 380–2 833 | 85 | 18 337 994 | 10 746 172 |
| B | 0.22.1 | 348,5 | 348 | 348,5 | 317–384 | 84,5 | 16 066 180 | 10 643 140 |
| B | 0.23.0 | 357,5 | 372,5 | 369 | 336–503 | 74 | 16 184 820 | 10 738 302 |
| B | 0.23.2 | 346 | 358,5 | 350,5 | 325–511 | 74,5 | 16 071 274 | 10 724 400 |
| C | 0.23.0 | 356 | 369,5 | 364 | 337–399 | 89 | 16 385 732 | 10 942 916 |
| C | 0.23.2 | 382 | 364,5 | 371 | 338–409 | 87,5 | 16 365 378 | 10 997 432 |

- A gav parvisa medianer +74,5 ms mot 0.22.0 och +59,5 ms mot 0.22.1. B gav +6 ms mot 0.22.1 och −10 ms mot 0.23.0. C gav +17 ms mot 0.23.0 med fem snabbare och sju långsammare starter. Jämförelserna ger ingen entydig versionsförklaring till de långa starterna.
- För samma 0.23.2 i A och B tog ljudkontexten 447 respektive 41,5 ms i median, sista avkodningen 834 respektive 113,5 ms och sista arbetarsvaret 1 291 respektive 180 ms. Även samma 0.22.1 varierade kraftigt. Behåll de långsamma värdena för uppföljning. Aktiva buffertar 8 655 360 byte och avkodade ljud 3 421 088 byte i alla tre jämförelserna.
- Utanför serierna gav studiosviten 359 ms och omspelning 71 ms. Delade effekter på tolv spår gav 347, 262 och 254 ms med omspelning 108, 106 och 111 ms. Blandad låt gav 374 och 141 ms.

### Slutprov i 0.23.2

- Typkontroll och produktionsbygge med 123 tonprofiler, 190 av 190 enhetsprov, test:offline, test:editing, test:studio, stage, stretch, tidigare motprov och bromsade prov godkända på slutkoden. Alla 86 signalkontroller i signal221 godkända. Identisk SHA-256 för tonartsgranskningen i 0.23.1 och 0.23.2.
- Fjorton uppgraderingar från 0.16.2, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0, 0.20.1, 0.20.2, 0.21.0, 0.21.1, 0.22.0, 0.22.1, 0.23.0 och 0.23.1 bevarade provprojektet med 16 klipp och offlineuppspelning. Sista färjan från 0.23.0 återöppnades utan nät och gav samma projektdata och PCM i 3 417 412 byte WAV.
- Grundprov och --takes, --mixer samt --n5 i tillfälliga beständiga Chrome-profiler godkända. Efter femte fulla omstarten utan nät eller server fungerade N-5, noter och livespel. WAV gav noll skillnad i PCM. 850 av 850 offlinefiler kontrollerade med SHA-256. Totalt 851 filer inklusive sw.js och 48 517 424 byte, 3 926 byte mer än 0.23.1. Alla 822 ljudfiler oförändrade.
- Långprov vid 48 kHz i Chrome med två rapporterade kärnor, fyrfaldig CPU-broms, avstängd server och avstängt nät. 601,632 sekunder på ljudklockan, 317 femstämmiga ackord och 32 enskilda anslag, 1 617 anslag och lika många släpp. Två N-5, trummor, fyra sekunders utsläpp, filterrörelser och chorus. 95:e percentilen för enskilda anslag gav 10,8 ms i ljudklockan och 34,4 ms till besked i fönstret. Verklig tid till hörbart ljud på en fysisk enklare Chromebook är ännu okänd.
- Kvar på fysisk Chromebook med wifi av finns spelprov, pekskärm, hörlurar, USB-MIDI, mikrofon och ChromeVox. Ingen publicering eller ZIP.

## 0.24.0 · Full N-5-panel, 23 december 2026

**Utgångsläge och avgränsning.** Arbetskopian var 0.23.2 och Git HEAD 0.18.3. Kopior av 851 byggfiler och 131 käll- och konfigurationsfiler jämfördes byte för byte före ombyggnad. Det sparade webbpaketets offlinelista kontrollerades också med SHA-256. Endast lokala testprofiler, egna syntinställningar och syntetiska projekt användes. Fyra nya verifierade fynd i mellanbyggen, N-252–N-255 i [fyndregistret](FYND.md). Inga återöppnade eller kvarstående bekräftade produktfel i dessa prov.

**Oberoende kontroll.** Tre avgränsade uppdrag omfattade ljudkärna och frekvenssvep, klangbank och nivåprov samt lokal lagring och granskning av panelen. Huvudagenten kontrollerade kod, provresultat, gemensamt bygge, skärmbilder, filöverföring, tidslinje och WAV. En oberoende granskare hittade förlorat fokus vid ångring av filterläge och fel fas i den illustrerade vågformen. Ett separat impulstest visade en skillnad vid effektbyte efter tystnad. Skärmbilderna avslöjade att rattarnas visare i Enkelt behövde egna mått.

### Panel och klang

- Fem vybyten under ett hållet treklangsackord skickade inga anslags-, släpp-, stopp- eller klangmeddelanden. Alla sex reglage i Enkelt avspeglades i Avancerat. Paus höll fyra diagram stilla medan klangen ändrades, återstart visade ändringarna. Återställning av enskilt värde och hel klang, fokus och små skärmar kontrollerade. Bilder i [Enkelt](checks/v240-final-Enkelt.png), [Studie](checks/v240-final-Studie.png) och [Avancerat](checks/v240-final-Avancerat.png).
- Vid 44,1 och 48 kHz kontrollerades 324 frekvenspunkter samt byte under hållen ton, långsam drift, avstängning, röststöld och extrema värden. Äldre klanger och motsvarande neutrala v2 gav exakt samma sampel som 0.23.2. För en utökad klang med drift, chorus och rum jämfördes tidslinjen mot WAV. Upprepad export gav identisk PCM och avstängd drift ändrade signalen.
- 1 176 toner, MIDI 36–84 vid båda samplingsfrekvenserna, gav RMS 0,026–0,146 och topp högst 0,417 per ton. Två skilda ljud per familj. Ett extra prov med samma fras per par gav skillnader på cirka 0,5–3 dB mellan respektive pars starkaste viktade 400 ms. Mätningen använder ett högpass och en diskantlyftning för en relativ jämförelse. Individuell upplevelse i hörlurar behöver bedömas separat. [Lyssningsprov i WAV](checks/N5-klanger-0240.wav) och [redigerbar provlåt](checks/N5-klanger-0240.najad).
- Egna klanger provades i två flikar, även vid konkurrerande sparande, förändrad raderingsfråga, 48 poster, simulerat kvotfel och återförsök. Sex skadade eller okända format avvisades. Sparat spår förblev orört. Ett projekt med tolv spår och en egen utökad klang överfördes till en annan offlineprofil utan favoriter. Efter omladdning var projektdata och samtliga 1 237 132 byte WAV identiska. 0.23.2 avvisade den utökade klangen med uppdateringsbesked.

### Slutprov

- Typkontroll och bygge, 123 lokala tonprofiler, 206 av 206 enhetsprov, samtliga tre huvudsviter, stage, stretch, äldre jämförelser och bromsade prov godkända. Tonartsgranskningen har samma SHA-256 som i 0.23.2. Alla 86 kontroller i signal221 och 40 i n5Signal231 godkända. Sista färjan från 0.23.0 gav samma projektdata och oförändrad PCM i 3 417 412 byte WAV.
- 18 uppgraderingar från 0.13.1, 0.14.0, 0.16.2, 0.18.0, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0, 0.20.1, 0.20.2, 0.21.0, 0.21.1, 0.22.0, 0.22.1, 0.23.0, 0.23.1 och 0.23.2 godkända.
- Slutbygget omfattar 851 filer inklusive sw.js och 48 536 250 byte. Alla 850 filer i offlinelistan verifierade med SHA-256. 18 826 byte mer än 0.23.2. Inga ändrade ljudfiler bland de 822 befintliga.

### 144 klipp i 0.24.0

96 starter i nya Chrome-processer. Varje rad innehåller två serier med sex starter per version. A och B använder låten utan N-5. I C ligger 24 av klippen på två N-5-spår med tidigare klangformat. Millisekunder från klick till mätarutslag, median för omspelning samt JavaScript-minne i byte. Underlag i checks/start211-0.24.0.json, checks/start231-0.24.0.json och checks/start-instrument-0.24.0.json.

| Prov | Version | Serie 1 | Serie 2 | Median | Min–max | Omspelning | Minne | Minne igen |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 0.22.0 | 321 | 328,5 | 324,5 | 299–365 | 74 | 16 129 712 | 10 722 234 |
| A | 0.22.1 | 313,5 | 333 | 317 | 301–720 | 74,5 | 16 074 924 | 10 694 990 |
| A | 0.24.0 | 309,5 | 344,5 | 310,5 | 302–358 | 76 | 16 237 032 | 10 829 016 |
| B | 0.22.1 | 349 | 308,5 | 340,5 | 304–521 | 74 | 16 299 102 | 10 790 496 |
| B | 0.23.0 | 334,5 | 313,5 | 325 | 302–355 | 73,5 | 16 127 030 | 10 769 294 |
| B | 0.24.0 | 314 | 333,5 | 326 | 296–349 | 74,5 | 16 221 240 | 10 836 484 |
| C | 0.23.0 | 340,5 | 337 | 337,5 | 306–353 | 75 | 15 508 522 | 10 886 346 |
| C | 0.24.0 | 343,5 | 340 | 341,5 | 313–354 | 72 | 15 957 970 | 11 081 938 |

- Parvisa medianer i A var 0 ms mot 0.22.0 och −4 ms mot 0.22.1. B gav −9,5 ms mot 0.22.1 och +3,5 ms mot 0.23.0. I C var skillnaden +3,5 ms mot 0.23.0 med åtta långsammare, tre snabbare och ett lika resultat. Skillnaderna var små i denna miljö. De långa starterna vid tidigare mätningar behöver fortfarande följas upp på fysisk dator.
- Alla tre jämförelser gav 8 655 360 byte aktiva buffertar och 3 421 088 byte avkodat ljud. Median för ljudkontexten i 0.24.0 var 34, 34,5 och 34 ms i A, B och C. Utanför serierna gav studiosviten 347 ms och omspelning 89 ms. Delade effekter på tolv spår gav 312, 238 och 275 ms med omspelning 124, 108 och 101 ms. Blandad låt gav 328 och 152 ms.

### Livespel och omstarter i 0.24.0

- Två tiominutersprov utan nät i Chrome med fyra gånger långsammare processor, två rapporterade kärnor och 48 kHz. Två N-5-spår, trumkomp, filterrörelser, chorus och fyra sekunders utsläpp. Det tidigare provet klarade 352 femstämmiga ackord på 601,18 s. Med Studie, Norrsken, drift, chorus och rumsklang klarade det nya provet 354 ackord på 600,83 s. Efter 32 enskilda toner och ackorden stämde antal anslag och släpp i båda fallen.
- För de enskilda tonerna var 95:e percentilen för kötid 6,5 respektive 7,6 ms, i ljudklockan 10,8 respektive 10,7 ms och fram till besked i fönstret 26,2 respektive 32,9 ms. Se checks/v240-long.log och checks/v240-longpanel.log. Fördröjningen från fysisk tangent till hörbart ljud återstår att mäta på en enklare Chromebook.
- Alla fem omstartsprov med separata profiler och avstängd server och nätanslutning godkända. I det nya provet fanns filterform, drift, chorus, rumsklang, egen favorit och fyra diagram kvar efter full omstart. Noter och livespel fungerade och skillnaden i WAV efter femte omstarten var noll.

## 0.24.1 · Inspelning av N-5-filter, 23 december 2026

**Utgångsläge.** Lokal 0.24.0 med Git HEAD på 0.18.3. Före ombyggnad jämfördes 851 byggfiler och 136 käll- och konfigurationsfiler byte för byte. Referenserna finns i checks/version-0240 och checks/src-0240. Endast lokala testprofiler och syntetiskt innehåll.

**Oberoende kontroll.** Tre avgränsade uppdrag. Ljud och format granskades på Hög, styrning och tillgänglighet på Medel. Lagringsgranskaren prövade även ljudet med en separat spelare och jämförde de tolv ursprungliga klangerna mot 0.24.0 vid båda samplingsfrekvenserna. Ljud- och panelgranskarna prövade huvudagentens integration med klippförskjutning, kvarhållet drag, pålägg, fokus, volymkurva och separat rattändring. Huvudagenten kontrollerade ändringarna, provade gränser och körde slutproven på det gemensamma bygget.

### Musik, redigering och ljud

- [Fyrataktersprovet](checks/N5-svep-0241.najad) spelades in med mus i Chrome offline. Det gav 111 punkter, 48 schemalagda anslag för 48 noter och oförändrad grundklang. Stängd panel, insteg mitt i frasen, flytt till andra låtdelen, ångra och ändring av en punkt kontrollerades. Avstängd kurva gav samma WAV som före tagningen. Aktiv kurva gav identisk [WAV på 1 422 508 byte](checks/N5-svep-0241.wav) efter omladdning. Saknad instrumentmodul stoppade uppspelning och export, projektfilen gick att hämta och efter återställning lyckades WAV igen.
- Jämförelse mot beräknad frekvens och mot WAV med simulerad ljudklocka i Chrome. 44,1 och 48 kHz provades för spelaren och 44,1 kHz för WAV. En kvarhållen gest över klippslutet skyddas vid automatstopp. Enbart toner, manuell avslutning, ångra och gör om, separat resonans, avbrott och en avstängd tidigare kurva kontrollerades i gränssnittet.
- 25 reglage i Avancerat, elva i Studie och sex i Enkelt kontrollerades med mus, simulerad pekinmatning och tangentbord. Namn och formaterat värde med enhet i tillgänglighetsinformationen, fokus och återställning ingick. Namninmatning gav inga anslag och bokstavstangenter spelade igen efteråt. Klaviatur och aktivt reglage var åtkomliga vid 1 093 × 614, 819 × 480 och 390 × 720. De två första motsvarar arbetsyta vid 125 procent. Verklig zoom, styrplatta, pekskärm, uppläsning i ChromeVox, lyssning i hörlurar, faktisk anslagsfördröjning och USB-MIDI återstår på fysisk Chromebook.

### Slutprov

- Bygge och typkontroll, 123 lokala tonprofiler, 212 av 212 enhetsprov, test:offline, test:editing, test:studio, stage och stretch godkända. Tonartsgranskningen gav samma SHA-256 som i 0.24.0. Studiosvitens enskilda mätning med 144 klipp gav 353 ms från klick till mätarutslag, omspelning 74 ms.
- 851 filer inklusive sw.js och 48 542 530 byte, en ökning med 6 280 byte. Samtliga 850 filer i offlinelistan verifierade med SHA-256. Alla 822 befintliga ljudfiler är oförändrade.

- Alla 86 kontroller i signal221 och 40 i n5Signal231 godkända. I n5Audio241 med --prior godkändes 30 signalkontroller samt motprovet med fortsatt rattdrag vid klippslut. Sista färjan från 0.23.0 gav oförändrad PCM i 3 417 412 byte WAV. De tolv klangerna i 0.24.0 gav samma grunddata och byteidentisk WAV på 4 774 644 byte.
- Fem formatprov med NAJAD_COMPARE_0240 godkända. Prov mot den tidigare läsaren omfattade arkiv, lokal läsning och versionshistorik. Vid avbrutet projektbyte respektive nekad lagring bevarades föregående låt och tidigare version. En vilande kurva på ett spår utan instrument saknar lokal markör men bevarades vid lokal omsparning i 0.24.0.
- 19 uppgraderingar godkända från 0.13.1, 0.14.0, 0.16.2, 0.18.0, 0.18.2, 0.18.3, 0.19.0, 0.19.1, 0.20.0, 0.20.1, 0.20.2, 0.21.0, 0.21.1, 0.22.0, 0.22.1, 0.23.0, 0.23.1, 0.23.2 och 0.24.0. Samma sparade projekt med 16 klipp och uppspelning offline i varje prov.
- Delade effekter på tolv spår gav 345, 243 och 259 ms med omspelning 110, 112 och 109 ms. Blandad låt gav 317 och 152 ms.

### 144 klipp i 0.24.1

120 starter i nya Chrome-processer med fyrfaldig CPU-broms. Två balanserade serier med sex starter per rad och serie. A och B använder låten utan N-5. I C och D spelas 24 klipp på två N-5-spår, med 120 övriga ljudkällor. Tid från klick till mätarutslag i ms, median vid omspelning och JavaScript-minne i byte. Underlag i checks/start211-0.24.1.json, checks/start231-0.24.1.json, checks/start-instrument-0.24.1.json och checks/start-panel-0.24.1.json.

| Prov | Version | Serie 1 | Serie 2 | Median | Min–max | Omspelning | Minne | Minne igen |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 0.22.0 | 342,5 | 338,5 | 338,5 | 303–379 | 74 | 16 060 016 | 10 596 826 |
| A | 0.22.1 | 352,5 | 318 | 347,5 | 301–362 | 74 | 16 189 626 | 10 701 870 |
| A | 0.24.1 | 350 | 342,5 | 347 | 306–370 | 74,5 | 15 875 418 | 10 465 080 |
| B | 0.22.1 | 325,5 | 336 | 335,5 | 290–352 | 76,5 | 15 134 790 | 10 598 724 |
| B | 0.23.0 | 348 | 343,5 | 346 | 312–360 | 81,5 | 16 128 658 | 10 721 328 |
| B | 0.24.1 | 345 | 352,5 | 348 | 309–358 | 75 | 15 942 432 | 10 509 438 |
| C | 0.23.0 | 343 | 334,5 | 342,5 | 307–360 | 75,5 | 15 858 538 | 10 874 860 |
| C | 0.24.1 | 339,5 | 358,5 | 346 | 318–371 | 73 | 16 131 222 | 10 666 108 |
| D | 0.24.0 | 338 | 335 | 335,5 | 323–350 | 74 | 15 318 928 | 10 865 920 |
| D | 0.24.1 | 334 | 340,5 | 339,5 | 317–353 | 74 | 15 145 170 | 10 613 018 |

- Parvisa medianer i A var +5,5 ms mot 0.22.0 och +2 ms mot 0.22.1. B gav +8,5 ms mot 0.22.1 och +2 ms mot 0.23.0. C gav +2 ms mot 0.23.0. I D var sju starter långsammare, fyra snabbare och en lika. Skillnaden mellan medianerna var +4 ms mot 0.24.0 och den parvisa medianen +2 ms. Spridningen överlappar. Inga flersekundsstarter i dessa serier. Följ upp på fysisk Chromebook.
- Tre ytterligare körningar i samma Chrome-process med 4 096 punkter på vardera av två filterkurvor gav 348, 204 och 236 ms. Omspelning 98, 60 och 109 ms. JavaScript-minnet vid start var cirka 18–21 MB. De två senare försöken delar webbläsarprocess med det första och jämförs därför separat från D. Alla serier gav 8 655 360 byte aktiva buffertar och 3 421 088 byte avkodat ljud.

### Livespel, omstarter och kvarstående risk

- Två tiominutersprov med nät och server av, 48 kHz, två rapporterade kärnor, fyrfaldig CPU-broms, två N-5-spår, chorus, fyra sekunders utsläpp och trummor. Båda genomförde 354 femstämmiga ackord. 32 enskilda toner plus ackorden gav 1 802 anslag och lika många släpp per körning. Det första provet gav 600,92 s och provet i Studie med drift och rum 601,07 s. För de första 32 tonerna var 95:e percentilen 5,7 respektive 10,3 ms i kön, 10,8 respektive 8,0 ms i ljudklockan och 21,1 respektive 29,1 ms fram till besked i fönstret. Se checks/v241-long.log och checks/v241-longpanel-repeat.log.
- Första försöket med Studie nådde 420 s i sista periodiska rapporten, sedan överskreds väggklockans gräns. Loggfilen checks/v241-longpanel.log skapades 12.08 och avslutades 12.45. Även verktygsanslutningen bröts under körningen. Orsaken till avbrottet är inte fastställd. Hela omprovet gick igenom utan ändrade kriterier eller programändringar.
- Sex omstartsprov i separata Chrome-profiler, grundprov, --takes, --mixer, --n5, --panel och --motion, godkända. Det sista återställde inspelad rörelse, separat grundvärde, favorit, fyra diagram, toner och livespel efter femte fulla omstarten utan server eller nät. WAV hade noll skillnad i PCM. En annan offlineprofil öppnade den exporterade provlåten med [111 punkter](checks/v241-svep.png) och exporterade byteidentisk WAV. 0.24.0 avvisade samma projektfil med uppdateringsbesked.
- **Fynd.** Sex nya bekräftade fel, N-256–N-261 i [fyndregistret](FYND.md), varav tre i mellanbyggen. Inga återöppnade fynd eller kvarstående bekräftade produktfel i dessa prov. En äldre lokal läsare kan fortfarande visa ett allmänt läsfel vid en nyare klang. Prova äldre versioner i separat profil.

## 0.24.2 · 23 december 2026 · N-5, pianorulle och spår

### Granskning och motprov

- 0.24.1 säkrades före ombyggnad i `checks/version-0241` och `checks/src-0241`. Tre underagenter granskade tangentbord och fokus, klanghistorik och kompatibilitet respektive sparning och instrumentval. Oberoende motprov följdes av en samlad körning mot det sparade bygget och det nya slutbygget. Syntetiska låtar och separata profiler i Chrome. Loggar i `checks/v242-*.log`.
- `fokus242.mjs --old` visade att pilar flyttade C5 i steg 5 till C♯5 i steg 6 bakom N-5-panelen. Ctrl+D gav tre toner och Ctrl+A följt av Backspace lämnade noll. I 0.24.2 stannade båda tonerna och markeringen kvar. Samma notkommandon fungerade i pianorullen. Ångra och Gör om fungerade i båda vyerna. Efter omritning kontrollerades fokus vid Rensa, sista historiksteget och borttagning i volym- och filterkurvor.
- `klang242.mjs` provade Varm stråkklang, Bas, ångra, ändring till 900 Hz och återställning. Det gav 1 600 Hz mot tidigare 410 Hz. Även panelbyte, favoriter och båda raderingstangenterna provades. Fyra v1-klanger återfick rätt namn efter att Rum, Filterform, Drift, Chorus och Bandpass återställts var för sig. Norrsken återfick samma värden utan falsk varning. 0.23.2 kunde öppna och återexportera den återställda v1-klangen. Samma läsare stoppade fortfarande Rum på 20 procent.
- I mellanbygget visade ett oberoende motprov att två återställningar efter en ändring till 570 Hz på importerad neutral v2 krävde två ångringar. Bekräftat i `checks/v242-pre-patch.log`. Jämförelse av både aktuell klang och referens gör att en ångring nu räcker. Öppning och export utan redigering behåller den befintliga klangversionen.
- `spar242.mjs` provade ett tomt spår efter Använd klippklanger. Spara spårklang var tillgängligt och efter omladdning fanns Synth utan klipp i ett v1-projekt. Ett pianospår med aktiv N-5 fick rosa miniatyr vid sparning. Vid ersättning i Variationer förklarades när Elpiano hörs. Efter bortkoppling fanns samma klipp kvar, färgen återgick till pianots och ett vanligt byte till Flygel fungerade. Äldre miniatyrer uppdateras vid nästa sparning.
- I `n5Studio230.mjs` ersattes det tidigare kravet på spärrad knapp för ett tomt spår som kopplar bort N-5. Det nya provet läser dessutom tillbaka spåret. Inget krav på bevarade klipp togs bort.

### Slutprov

- Typkontroll och bygge, 123 tonprofiler, 212 av 212 enhetsprov, test:offline, test:editing, test:studio, stage, stretch och tidigare jämförelser godkända. Tonartsgranskningen gav samma SHA-256 som i 0.24.1. Studiosvitens enskilda mätning med 144 klipp gav 330 ms från klick till mätarutslag, omspelning 77 ms.
- 851 filer inklusive sw.js och 48 543 941 byte, en ökning med 1 411 byte. Alla 850 filer i offlinelistan verifierades mot SHA-256. Samtliga 822 ljudfiler var oförändrade.
- Alla 86 kontroller i signal221, 40 i n5Signal231 och 30 i n5Audio241 med --prior godkända. Oförändrad PCM för Sista färjan från 0.23.0 i 3 417 412 byte WAV. De tolv klangerna i 0.24.0 och filtersvepet i 0.24.1 gav byteidentiska WAV-filer mot respektive referens. Samtliga fem formatprov med NAJAD_COMPARE_0240 godkända.
- 20 uppgraderingar godkända, samma 19 utgångsversioner som i 0.24.1 samt 0.24.1. Varje gång samma sparade projekt, 16 klipp och uppspelning offline. Delade effekter på tolv spår gav 380, 248 och 270 ms, omspelning 106, 107 och 109 ms. Blandad låt gav 315 och 142 ms.

### 144 klipp i 0.24.2

120 starter i nya Chrome-processer med fyrfaldig CPU-broms. Två växelvisa serier med sex starter per rad och serie. A och B utan N-5, C och D med 24 klipp på två N-5-spår och 120 andra ljudkällor. Tid från klick till mätarutslag och omspelning i ms, JavaScript-minne i byte. Underlag i checks/start211-0.24.2.json, checks/start231-0.24.2.json, checks/start-instrument-0.24.2.json och checks/start-panel-0.24.2.json.

| Prov | Version | Serie 1 | Serie 2 | Median | Min–max | Omspelning | Minne | Minne igen |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 0.22.0 | 346,5 | 348 | 347,5 | 316–359 | 74,5 | 16 115 006 | 10 621 952 |
| A | 0.22.1 | 351,5 | 342,5 | 344,5 | 312–362 | 74 | 16 088 030 | 10 644 406 |
| A | 0.24.2 | 348 | 344,5 | 344,5 | 317–374 | 75,5 | 15 953 398 | 10 581 862 |
| B | 0.22.1 | 329,5 | 324,5 | 329,5 | 302–352 | 78 | 16 041 814 | 10 698 488 |
| B | 0.23.0 | 349,5 | 334 | 345 | 310–363 | 76 | 16 086 100 | 10 746 734 |
| B | 0.24.2 | 346 | 308,5 | 339,5 | 297–353 | 76 | 15 992 850 | 10 562 108 |
| C | 0.23.0 | 340,5 | 335,5 | 339 | 309–452 | 74,5 | 16 415 124 | 10 949 524 |
| C | 0.24.2 | 342,5 | 340 | 340 | 308–682 | 74,5 | 15 941 926 | 10 878 270 |
| D | 0.24.0 | 333,5 | 354 | 345 | 320–503 | 73 | 15 984 792 | 10 960 358 |
| D | 0.24.2 | 349,5 | 362,5 | 356 | 321–398 | 75 | 15 663 726 | 10 694 190 |

- Parvisa medianer i A var +3,5 ms mot 0.22.0 och −0,5 ms mot 0.22.1. B gav −1 ms mot 0.22.1 och −9,5 ms mot 0.23.0. C gav +4 ms mot 0.23.0. I D var sju starter långsammare och fem snabbare. Skillnaden mellan medianerna var +11 ms mot 0.24.0 och den parvisa medianen +4 ms. Båda serierna i D hade högre median i 0.24.2. Spridningen överlappar och vi följer upp på fysisk Chromebook.
- Längsta starten i C var 682 ms för 0.24.2 i serie 2, grupp 5. Första ljudjobbet tog 5 ms, ljudmiljön 399 ms och omspelning 72 ms. Även 0.23.0 och 0.24.0 hade enstaka långa starter med 168 respektive 189 ms för ljudmiljön. Ingen start tog över en sekund.
- Med 4 096 punkter på vardera av två filterkurvor i en separat Chrome-process gav tre körningar 481, 305 och 267 ms. Första ljudmiljön tog 194 ms. Omspelning 100, 91 och 91 ms. JavaScript-minne vid start cirka 15–22 MB. Samtliga serier gav 8 655 360 byte aktiva buffertar och 3 421 088 byte avkodat ljud.

### Livespel, omstarter och kvarstående risk

- Tre tiominutersprov med server och nät av, 48 kHz, två rapporterade kärnor, fyrfaldig CPU-broms, två N-5-spår, chorus, fyra sekunders utsläpp och trummor. Varje körning gav 352 femstämmiga ackord, totalt 1 792 anslag inklusive 32 enskilda toner och lika många släpp. Grundprovet tog 600,87 s, Studie med drift och rum 600,23 s och Studie med samma effekter samt aktiv filterkurva 600,26 s. I det sista provet varierade det uppmätta filtervärdet med 0,595 på den normaliserade skalan. Se `checks/v242-long.log`, `checks/v242-longpanel.log` och `checks/v242-longcurve.log`.
- För de 32 första tonerna i respektive prov var 95:e percentilen 7,2, 6,6 och 7,6 ms i kön, 10,8, 0 och 10,7 ms i ljudklockan och 24,2, 24,4 och 22 ms fram till besked i fönstret. Ljudklockan kan rapportera samma tid för anslag och första signal. Provet mäter inte den fysiska ljudutgången och kan inte utesluta hörbart knaster. Enklare Chromebook med wifi av, USB-MIDI, verklig anslagsfördröjning, hörlurar, styrplatta, pekskärm, 125 procent zoom och ChromeVox återstår.
- Sex omstartsprov i separata Chrome-profiler godkända, grundprov, --takes, --mixer, --n5, --panel och --motion. Efter femte fulla omstarten utan server eller nät kontrollerades filterrörelse, separat grundvärde, favorit, fyra diagram, toner, livespel och oförändrad PCM i WAV.
- **Fynd.** Nio nya id:n i [fyndregistret](FYND.md), N-262–N-270, varav N-270 i mellanbygget. N-236 återöppnades för notvyn och verifierades på nytt. Inga kvarstående bekräftade produktfel i dessa prov.

### Inför publicering av 0.24.2

- Bygge från Git-index med npm ci i en separat mapp utan tidigare utvecklingsstart eller sparade versioner. Två testproblem rättades, N-271 och N-272. Applikationskoden är densamma som i slutproven. Efter stoppet i spel221 kördes redigeringssviten vidare från och med det felande provet. Alla återstående 28 kommandon gick igenom.
- Offline- och studiosviter, tonartsgranskning, stage och stretch godkända i ren kopia. 211 enhetsprov där. Det 212:e provet kräver sparade källor från 0.23.2 och ingick i de lokala slutproven. Arkivjämförelserna för spel221 och klang242 kontrollerades separat. Ny uppgradering från 0.18.3 bevarade alla 16 klipp och offlineuppspelningen.
- Efter första pushen stannade [redigeringsjobbet](https://github.com/elementarpartikel/najad/actions/runs/51358318844) i mixer220.mjs. N-273 kunde visas genom att fördröja begäran om projektlås med 500 ms. Provet väntar nu in rätt låt och stängd dialog innan det trycker Enter. Samma krav på fokus, mixer och sparade data. Både det fördröjda och det normala provet gick igenom lokalt.
- I [nästa körning](https://github.com/elementarpartikel/najad/actions/runs/51360511916) gick mixerprovet igenom. N-274 i n5Studio230.mjs visades med en separat observation av rösträknaren och F-tangentens markering. Vid stopp gick fyra röster till noll, därefter slocknade markeringen. Normalprov i ren kopia och motprov med CPU-broms gick igenom efter att provet inväntat omritningen. Inga ändringar i ljudet eller appen.

## 0.24.3 · Livespel, redigering och inspelningsskydd · 23 december 2026

Utgångsversion 0.24.2 i checks/version-0242 och checks/src-0242. Tre underagenter granskade ljud, redigering och lagring och gjorde oberoende motprov. Huvudagenten kontrollerade ändringarna och körde om proven på slutbygget. Bluetooth och fysisk ljudutgång ingår inte. Nio nya fynd N-275–N-283, varav N-283 gällde kostnaden för mycket korta omtag efter ändrad framförhållning. N-216 om äldre skrivare och N-037 om asynkrona prov återöppnades. Alla verifierade i [fyndregistret](FYND.md).

### Simulerad MIDI i N-5

Chrome offline i 1 366 × 768 med Bas och fyrfaldig CPU-broms. En separat arbetstråd tidsstämplade inmatningen. Provet mätte tiden tills huvudtråden skickade anslaget till N-5. Varje mätning omfattade 48 toner per vy. Alla 768 anslag hade rätt tonhöjd, unikt id inom serien och exakt ett motsvarande släpp. Ingen dubbeltrigger. Tabellen visar median, 95:e percentil och längst tid i ms i körordning. Loggar i checks/v243-midi8-1.log till -4.log och checks/v243-midi2-1.log till -4.log.

| Rapporterade kärnor | Version | Noter, median / p95 / max | Panel, median / p95 / max |
| ---: | --- | ---: | ---: |
| 8 | 0.24.2 | 5,5 / 15,6 / 20,1 | 5,8 / 11,9 / 15,2 |
| 8 | 0.24.3 | 0,5 / 2,3 / 3,0 | 0,4 / 4,3 / 5,5 |
| 8 | 0.24.3 | 0,2 / 1,5 / 2,5 | 0,3 / 18,8 / 49,3 |
| 8 | 0.24.2 | 4,7 / 13,9 / 17,7 | 5,4 / 13,3 / 16,3 |
| 2 | 0.24.2 | 0,3 / 0,9 / 3,5 | 0,3 / 5,3 / 5,5 |
| 2 | 0.24.3 | 0,3 / 0,9 / 1,7 | 0,3 / 2,1 / 4,9 |
| 2 | 0.24.3 | 0,4 / 1,3 / 2,4 | 0,4 / 3,8 / 5,5 |
| 2 | 0.24.2 | 0,4 / 0,9 / 2,7 | 0,3 / 5,0 / 5,3 |

- I standardläget minskade medianen i båda vyerna. I ett panelprov med 0.24.3 var däremot både 95:e percentilen och det längsta dröjsmålet högre än tidigare. Med två rapporterade kärnor stängde även 0.24.2 av färgövergången. Där var medianerna redan låga. Att rapportera två kärnor aktiverar appens enklare läge, men begränsar inte datorn till två fysiska kärnor. Upplösningen hos de två klockorna påverkar mätningar nära noll. I ett separat snabbprov utan broms blev en median −0,1 ms inom avrundningsfelet.
- Den stora fördröjningen i den inkomna granskningen varierade med belastningen och gick inte att upprepa genomgående. Mätningen säger inget om fördröjning i USB, omvandlare eller högtalare. Vid inspelning av noter i synlig pianorulle tillkommer omritning av de nya noterna.

### Riktade prov och motprov

- **N-5.** Vid direkt släpp gav Bas och Varm stråkklang tidigare noll i toppvärde i både 44,1 och 48 kHz. Nu ger de samma signal som vid 5 ms. I Lyssna försvann tidigare andra anslaget vid 545 ms när timern stod stilla mellan 390 och 640 ms. Med 400 ms framförhållning gav det samma toppvärden som utan avbrott, 0,20112 och 0,19512. Alla 60 kontroller med n5Short243 --prior godkända, även tidigare uppspelning och WAV. Vid 0,0001 slag begränsas kön till 64 kommande varv plus eventuell pågående del. Under cirka 0,55 ms per varv kan luckor förekomma.
- **Tangentbord och reglage.** Med 0.24.2 försvann klippet både efter raderad kurvpunkt och vid Backspace i mixern. Nu är klippet kvar. Efter klick på ett klipp kan båda tangenterna fortfarande radera det. En ångring återställde hela piltrycket. Skilda tryck, G i förinställningslistan, piltangenter, Skift med mus och simulerad pekskärm, pedal, två MIDI-kanaler och portbyte godkända. Se checks/v243-keys-old.log och checks/v243-editing.log.
- **Återexport.** I samma testprofil återexporterade 0.18.3 en lokal låt från 0.24.2. Den gamla filen avvisades i 0.24.2. I 0.24.3 återkom båda klippen och samma ljud, ny export använde v2 och WAV var byteidentisk. Oberoende kontroll med 19 giltiga och 54 ogiltiga fall. Inga nya format eller krav för äldre låtar.
- **Mikrofon.** Fliken stängdes under inspelning med två skrivna delar. Efter omstart utan nät kunde 1,68 s hämtas och avkodas. I 0.24.2 fanns ingen kopia. Normal sparning lämnade inga delar kvar. En annan flik såg inte pågående inspelning. Nekad andra del gav en varning och bevarade första delen. Varken avbruten transaktion eller sparning i fel projekt raderade ljudet. Provet använde syntetiskt ljud och flikstängning. En systemkrasch, fullt lagringsutrymme eller rensade webbplatsdata kan fortfarande ge ofullständigt eller saknat ljud.

### Slutprov i 0.24.3

- Typkontroll och bygge, 123 tonprofiler, 215 av 215 enhetsprov, test:offline, test:editing, test:studio, stage, stretch och tidigare jämförelser godkända. Tonartsgranskningen gav samma SHA-256 som i 0.24.2. Studiosvitens enskilda mätning med 144 klipp gav 689 ms och omspelning 89 ms.
- 851 filer inklusive sw.js och 48 550 057 byte, en ökning med 6 116 byte. SHA-256 kontrollerad för alla 850 filer i offlinelistan. Samtliga 822 ljudfiler oförändrade. Vite varnar för huvudfilens storlek på 500,30 kB efter minifiering, 181,99 kB med gzip.
- Samtliga 86 kontroller i signal221, 40 i n5Signal231 och 30 i n5Audio241 med --prior godkända. Låten Sista färjan från 0.23.0 gav oförändrad PCM i 3 417 412 byte WAV. De tolv spåren i n5Share240 gav identisk WAV i en ny profil utan favoriter. Äldre läsare 0.23.2 öppnade återställd klang och avvisade utökat Rum med besked.
- 21 uppgraderingar godkända. Samma 20 utgångsversioner som i 0.24.2 samt 0.24.2. Samma sparade projekt med 16 klipp och offlineuppspelning i samtliga fall. Delade effekter på tolv spår gav 685, 531 och 596 ms med omspelning 114, 129 och 153 ms. Blandad låt gav 654 och 149 ms.

### 144 klipp i 0.24.3

120 ordinarie och 24 extra starter i nya Chrome-processer med fyrfaldig CPU-broms. Två växelvisa serier med sex starter per rad och serie. A och B utan N-5, C–E med 24 klipp på två N-5-spår och 120 andra ljudkällor. Tid från klick till mätarutslag och omspelning i ms, JavaScript-minne i byte. Underlag i checks/start211-0.24.3.json, checks/start231-0.24.3.json, checks/start-instrument-0.24.3.json, checks/start-panel-0.24.3.json och checks/start-prior-0.24.3.json. I E byttes referensen i lokala kopior av start211 och bench till 0.24.2.

| Prov | Version | Serie 1 | Serie 2 | Median | Min–max | Omspelning | Minne | Minne igen |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 0.22.0 | 669 | 699 | 677,5 | 318–853 | 89,5 | 16 241 374 | 10 738 264 |
| A | 0.22.1 | 718,5 | 549 | 610,5 | 368–1085 | 98,5 | 16 106 298 | 10 787 962 |
| A | 0.24.3 | 655,5 | 632,5 | 640 | 352–2768 | 83 | 17 516 346 | 10 639 812 |
| B | 0.22.1 | 366,5 | 606 | 449,5 | 349–975 | 88,5 | 16 127 004 | 10 766 480 |
| B | 0.23.0 | 387 | 548,5 | 431,5 | 326–878 | 86 | 16 266 366 | 10 861 862 |
| B | 0.24.3 | 359 | 611,5 | 367,5 | 349–1340 | 93 | 16 095 262 | 10 530 058 |
| C | 0.23.0 | 441 | 973 | 594 | 345–2091 | 107,5 | 17 604 068 | 11 092 572 |
| C | 0.24.3 | 585 | 683 | 677,5 | 335–1016 | 101,5 | 16 810 972 | 11 044 934 |
| D | 0.24.0 | 350,5 | 358,5 | 353 | 341–572 | 75,5 | 15 302 976 | 10 865 198 |
| D | 0.24.3 | 359 | 356,5 | 357,5 | 346–644 | 81 | 15 117 004 | 10 652 312 |
| E | 0.24.2 | 368,5 | 358 | 359,5 | 311–512 | 74 | 16 139 170 | 10 706 432 |
| E | 0.24.3 | 347,5 | 350 | 348 | 334–628 | 74,5 | 15 168 728 | 10 686 368 |

- I A var den parvisa medianen −14 ms mot 0.22.0 och +6,5 ms mot 0.22.1. B gav −9 ms mot 0.22.1 och −5,5 ms mot 0.23.0. C gav +4,5 ms mot 0.23.0, med sex snabbare och sex långsammare starter. D gav +5,5 ms mot 0.24.0.
- E jämförde direkt med den publicerade 0.24.2. Nio av tolv starter var snabbare i 0.24.3 och tre långsammare. Både skillnaden mellan medianerna och den parvisa medianen var −11,5 ms. Längsta starten var 628 ms mot 512 ms. Ingen tydlig återkommande försämring i direktjämförelsen.
- Tre starter för 0.24.3 och fyra för tidigare versioner tog över en sekund i A–D. Längst tid i A var 2 768 ms i första gruppen för 0.24.3. Första ljudjobbet tog 61 ms och ljudmiljön 650 ms. Sista resultatet kom efter 2 126 ms och omspelning tog 342 ms. I C tog som mest en start för 0.23.0 2 091 ms, varav 658 ms för ljudmiljön. Belastningen varierade kraftigt även mellan två körningar av samma version.
- D stannade första gången före uppspelning i 0.24.3 när Redo offline uteblev inom 60 s i andra seriens tredje grupp. De 16 mätningarna är sparade separat i checks/v243-panelstart-partial.json och checks/v243-panelstart.log. Första seriens medianer var då 1 296 ms för 0.24.0 och 1 054,5 ms för 0.24.3. Full omkörning med samma tidsgräns gick igenom. Orsaken till väntetiden är oklar.
- Med 4 096 punkter på vardera av två filterkurvor gav tre körningar 857, 294 och 325 ms med omspelning 115, 81 och 79 ms. Samtliga startserier gav 8 655 360 byte aktiva buffertar och 3 421 088 byte avkodat ljud.

### Livespel, omstarter och kvarstående risk

- Tre tiominutersprov med server och nät av, 48 kHz, två rapporterade kärnor, fyrfaldig CPU-broms, två N-5-spår, chorus, fyra sekunders utsläpp och trummor. Grundprovet gav 331 femstämmiga ackord på 601,55 s, Studie med drift och rum 334 på 600,99 s och Studie med samma effekter samt aktiv filterkurva 349 på 601,08 s. Totalt 5 166 anslag inklusive 32 enskilda toner per prov och lika många släpp. I sista provet varierade det uppmätta filtervärdet med 0,597 på den normaliserade skalan. Se checks/v243-long.log, checks/v243-longpanel.log och checks/v243-longcurve.log.
- För de 32 första tonerna i respektive prov var 95:e percentilen 9,2, 13,1 och 7,4 ms i kön, 10,8, 10,7 och 8 ms i ljudklockan och 31,7, 79,9 och 25,5 ms fram till besked i fönstret. Ljudklockan kan rapportera samma tid för anslag och första signal. Provet mäter inte den fysiska ljudutgången.
- Sex omstartsprov i separata Chrome-profiler godkända. Grundprov samt --takes, --mixer, --n5, --panel och --motion. Efter femte fulla omstarten utan server eller nät kontrollerades filterrörelse, separat grundvärde, favorit, fyra diagram, toner, livespel och oförändrad PCM i WAV. Fysisk enklare Chromebook med wifi av, verklig USB-MIDI och ljudutgång, lyssning efter knaster, styrplatta, pekskärm, 125 procent zoom och ChromeVox återstår.

### Publicering av 0.24.3

- I separat Chrome-profil på Netlify sparades N-5 med Norrsken. Efter full omstart utan nät fanns 850 filer i cachen. Med fokus på förinställningen gav fem bokstavstangenter fem röster och signal. Klangvalet bestod och alla röster släpptes.
- I [första GitHub-körningen](https://github.com/elementarpartikel/najad/actions/runs/51423652902) klarades studio och offline med 214 enhetsprov. Den lokala jämförelsen av N-5 mot 0.23.2 kräver äldre källor. Redigering stannade i keys243.mjs vid första pedalprovet. Med 350 ms fördröjd upptäckt syntes samma fel lokalt på rad 102. Listan visade då Söker MIDI. N-284 rättades genom att vänta på vald ingång A. Det fördröjda och det ordinarie provet samt motprovet med 0.24.2 klarades lokalt utan ändring av appen.
