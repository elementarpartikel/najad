# Najad Studio 0.24.3

**Najad Studio 0.24.3, 23 december 2026.** Öppna [Najad Studio](https://najad-studio.netlify.app/) i Chrome. Kontrollera 0.24.3 i Arkiv → Installera appen och vänta på Redo offline. Vid väntande uppdatering, stäng alla fönster på samma adress och öppna igen. För lokal körning, starta med [Starta Najad Studio.bat](Starta%20Najad%20Studio.bat) och öppna http://127.0.0.1:4173/.

## Klart i 0.24.3

- **Livespel.** MIDI, tangenter och rösträknare kan uppdateras utan att hela pianorullen ritas om. Ett snabbt tryck på N-5 får minst 5 ms före utsläpp även när anslag och släpp kommer i samma ljudblock. Längderna i låtar och WAV är oförändrade. Lyssna förbereder 400 ms av N-5 i förväg och klarade provet med en paus på 250 ms.
- **Reglage.** Med fokus i N-5:s klanglista spelar bokstäver toner och pilar väljer klang. Håll Skift för att finjustera skjutreglagen. För tider ger en pixel en millisekund. Delete och Backspace på mixern eller i Automatisering tar inte längre bort markerade klipp. En hållen pil på en kurvpunkt går att ångra i ett steg.
- **Äldre projekt.** Filer som en äldre version har exporterat på nytt kan öppnas med bevarade klippnivåer, toningar och tagningar. Återexport i 0.18.3 gav identisk WAV efter öppning i 0.24.3.
- **Mikrofon.** Vid avbrott, öppna Arkiv → Avbrutna inspelningar på samma adress och i samma webbläsarprofil. Välj Hämta inspelning och därefter Arkiv → Importera ljud. Delar som ännu inte hunnit sparas kan saknas. Kontrollera ljudet innan du tar bort kopian. Andra användare av samma profil kan också nå den. Najad tar bort kopian när projektet med inspelningen har sparats.
- Tre underagenter gjorde oberoende granskningar och motprov. Se [fyndregistret](FYND.md) och [versionsgranskningen](GRANSKNING.md).

## Slutprov och kvarstående arbete i 0.24.3

- Typkontroll och bygge, 215 enhetsprov, samtliga huvudsviter, tidigare jämförelser, 21 uppgraderingar och sex omstartsprov godkända. Alla 850 filer i offlinelistan verifierade. 48 550 057 byte inklusive sw.js och 822 oförändrade ljudfiler. Vite varnar för huvudfilens storlek på 500,30 kB.
- **MIDI.** 768 simulerade anslag och lika många släpp. I notvyn med fyrfaldig CPU-broms sjönk medianen från 4,7–5,5 till 0,2–0,5 ms fram till att anslaget skickades till ljudtråden. Med två rapporterade kärnor var båda redan snabba. Längsta väntan i panelen var 49,3 ms. Detta mäter inte den fysiska ljudutgången.
- **144 klipp.** 120 ordinarie och 24 extra starter. Direktjämförelsen med två N-5-spår gav 348 ms i median mot 359,5 ms i 0.24.2, omspelning 74,5 mot 74 ms. Stor spridning i övriga prov, som mest 2 768 ms. Ett prov nådde inte Redo offline på 60 s. Hela serien gick igenom vid omkörning med samma tidsgräns.
- **Livespel.** Tre tiominutersprov offline med 5 166 anslag totalt, inklusive körning med aktiv filterkurva, chorus, rum och komp. Vid extremt korta omtag under cirka 0,55 ms kan luckor förekomma. Fysisk Chromebook med wifi av, USB-MIDI, ljudutgång, kontroll av knaster och anslagsfördröjning, styrplatta, pekskärm, 125 procent zoom och ChromeVox återstår.
- Nästa utvecklingsetapp är **0.25.0 med Najad Mono och gemensam instrumentgrund** enligt [projektplanen](PROJEKTPLAN.md).

## Klart i 0.24.2

- **N-5 och pianorullen.** Kortkommandon kan inte längre flytta, duplicera eller radera dolda toner. Markeringen finns kvar när du återgår till noterna. Fokus stannar på en aktiv kontroll när du ångrar, gör om eller rensar toner och när du tar bort punkter i Automatisering.
- **Återställning.** Ångra, Gör om och byte av panel behåller rätt referensklang. Både Backspace och Delete återställer reglaget. Upprepad återställning ger inget tomt ångrasteg.
- **Äldre projekt.** När alla tillägg återställs kan den redigerade klangen sparas som v1 och läsas av 0.23.2. Oförändrade äldre filer skrivs inte om automatiskt. Aktiva v2-tillägg kräver fortfarande 0.24.0 och filterkurvor 0.24.1 eller senare.
- **Spår.** N-5 går att koppla bort även från ett tomt spår. I Mina projekt uppdateras spårfärgen vid nästa sparning. I Variationer förklaras när det valda klippinstrumentet hörs på ett N-5-spår.
- Tre underagenter gjorde oberoende granskningar och motprov. Alla rapporterade fel samt ett följdfel rättade. Se [N-236 och N-262–N-270](FYND.md) och [versionsgranskningen](GRANSKNING.md).

## Slutprov och kvarstående arbete i 0.24.2

- Typkontroll och bygge, 212 enhetsprov, alla tre huvudsviter, tidigare jämförelser, 20 uppgraderingar och sex omstartsprov godkända. Alla 850 filer i offlinelistan verifierade. 48 543 941 byte inklusive sw.js och 822 oförändrade ljudfiler.
- **144 klipp.** 120 växelvisa starter. Med två N-5-spår gav direktjämförelsen 356 ms i median för 0.24.2 mot 345 ms för 0.24.0, omspelning 75 respektive 73 ms. Längsta starten i alla serier tog 682 ms, varav 399 ms för ljudmiljön. Två fulla filterkurvor gav 481 ms vid första starten i ett separat prov.
- **Livespel.** Tre godkända tiominutersprov offline i bromsad Chrome med 352 femstämmiga ackord vardera. Sista provet omfattade även aktiv filterkurva med chorus, rum och komp. Fysisk Chromebook med wifi av, hörlurar, USB-MIDI, kontroll av knaster och anslagsfördröjning, styrplatta, pekskärm, 125 procent zoom och ChromeVox återstår.

## Klart i 0.24.1

- **Spela in filter** är ett tillval i N-5. Tryck sedan på Spela in och ändra Ljushet eller Frekvens efter inräkningen. En rörelse kan spelas in ensam eller med nya toner. Avsluta tagning behåller resultatet. Avbryt tagning slänger nya toner och filterdata. En ångring återställer hela tagningen.
- **Automatisering → Filterfrekvens** på spåret låter dig flytta, lägga till och ta bort punkter. Kurvan följer låtdelen vid flytt med musik och återges även med stängd panel och i WAV. Grundklang, LFO och filterenvelopp hålls isär. [Lyssna på fyra takter](checks/N5-svep-0241.wav), öppna [Ljus över sundet](checks/N5-svep-0241.najad) eller [se kurvan](checks/v241-svep.png).
- **Projekt.** NAJ1 v1–v4 kan fortfarande öppnas. NAJ1 v5 används bara för projekt med filterkurvor, även avstängda eller vilande. Dessa kräver 0.24.1 eller senare. Prova äldre appar i en separat profil. Vid modulfel kan du spara projektet även om det inte går att spela eller exportera WAV.
- Tre underagenter gjorde oberoende granskningar och motprov. Sex bekräftade fel rättades, se [N-256–N-261](FYND.md) och [versionsgranskningen](GRANSKNING.md).

## Slutprov och kvarstående arbete i 0.24.1

- Typkontroll och bygge, 212 enhetsprov, alla tre huvudsviter, tidigare jämförelser, 19 uppgraderingar och sex omstartsprov godkända. Omstart med avstängd server och nätanslutning bevarade kurvan, grundvärdet och samma WAV. Offlinelistan omfattar 850 verifierade filer. 48 542 530 byte inklusive sw.js och 822 oförändrade ljudfiler.
- **144 klipp.** 120 växelvisa starter. Direktjämförelsen med två N-5-spår gav 339,5 ms för 0.24.1 mot 335,5 ms för 0.24.0, omspelning 74 ms för båda. Inga flersekundsstarter i serierna. Två fulla kurvor med 4 096 punkter vardera gav 348 ms vid första starten i ett separat prov.
- **Livespel.** Två godkända tiominutersprov med 354 femstämmiga ackord vardera i bromsad Chrome offline. Provet med Studie behövde köras om efter ett avbrott med överskriden tidsgräns. Fysisk Chromebook med wifi av, verklig anslagsfördröjning, hörlurar, styrplatta, pekskärm, 125 procent zoom, USB-MIDI och ChromeVox återstår.

## Klart i 0.24.0

- **N-5 har tre vyer.** Enkelt har sex stora reglage. Studie visar vågform, filter och två envelopper med pausbar grafik. Avancerat är kvar som startvy med finjustering och återställning per reglage. Byt vy mitt i ett ackord utan att avbryta spelet.
- **Klang och effekter.** Steglöst filter från lågpass via bandspärr till högpass, separat bandpass, valbar långsam drift, chorus och rumsklang. Tolv egna klanger i sex familjer. [Lyssna på klangerna](checks/N5-klanger-0240.wav) eller öppna [provlåten](checks/N5-klanger-0240.najad) i Najad.
- **Sparande.** Upp till 48 egna N-5-klanger per lokal profil. Hela spårklangen följer med projektet även utan favoriten. NAJ1 v1–v4 kan fortfarande läsas. Äldre N-5-klanger gav samma ljud som i 0.23.2. Projekt med det utökade klangformatet kräver 0.24.0 eller senare.
- Oberoende granskningar och motprov ledde till fyra rättade fynd i mellanbyggen. Se [N-252–N-255](FYND.md) och [granskningen](GRANSKNING.md).

## Slutprov och kvarstående arbete i 0.24.0

- Typkontroll, bygge, 206 enhetsprov, alla tre huvudsviter, tidigare jämförelser, 18 uppgraderingar och fem omstartsprov godkända. Alla 850 offlinefiler verifierade. Bygget är 48 536 250 byte inklusive sw.js. Samtliga 822 ljudfiler är oförändrade.
- **144 klipp.** Vid jämförelse med 0.23.0 var medianen 326 mot 325 ms utan N-5 och 341,5 mot 337,5 ms med två N-5-spår. Tidigare långa starter behöver följas upp på fysisk utrustning.
- **Livespel.** Bromsad Chrome offline klarade två tiominutersprov med 352 respektive 354 femstämmiga ackord. På en enklare Chromebook med wifi av återstår tiominutersprov och mätning av faktisk anslagsfördröjning mot målet 50 ms vid 95:e percentilen. Kontrollera även pekskärm, ljud i hörlurar, USB-MIDI, mikrofon och ChromeVox.

## Klart i 0.23.2

- **N-5.** Ett rattdrag kan ångras i ett steg även när andra fingrar släpper tangenter. Skift finjusterar utan hopp. Långsamma anslag hinner höras med Enter och mellanslag. Fokus behålls när knappar försvinner.
- **Volym och klang.** Instrumentvolymen sparas även utan nytt klipp och kan ändras under spel. F2 ändrar klippets egen nivå. Kompet behåller sin nivå. Noteditor och Ackordassistent använder rätt spårklang. Samplern behåller sitt ljud. N-5 har syntikon och MIDI-program 80. Automatisk loop får aktuell längd vid ny sökning.
- **Äldre flöden.** Rättade ackordrubriker i tre väljare, namn på nya Syntstudio-klipp, fokus i Form och vid inspelningsstart, MIDI precis före taktstreck samt klangbyte i trimmad loop. Se [granskningen](GRANSKNING.md) och [N-233–N-251](FYND.md). 16 bekräftade fel i 0.23.1 och tre följdfel i mellanbyggen är rättade. Inga återöppnade fynd.
- NAJ1 v1–v4 behålls. N-5 har ett nytt valfritt volymförval som äldre versioner inte använder. Återimport efter borttaget instrument i 0.23.1 är provad. Äldre blandade N-5-spår med sampler kan låta annorlunda eftersom samplingen nu hörs.

## Slutprov och kvarstående arbete i 0.23.2

- Typkontroll, bygge, 190 enhetsprov, alla tre huvudsviter, tidigare motprov, fjorton uppgraderingar och fyra omstartsprov godkända. Identisk PCM i WAV efter femte omstarten utan nät eller server. Alla 850 offlinefiler verifierade. 48 517 424 byte inklusive sw.js, varav 822 oförändrade ljudfiler.
- **144 klipp.** 96 växelvisa starter. Vid jämförelse med 0.23.0 var medianen 350,5 mot 369 ms utan N-5 och 371 mot 364 ms med två N-5-spår. I en separat serie mot 0.22.0 och 0.22.1 var alla tre byggen betydligt långsammare. 0.23.2 gav då 2 157,5 ms. Följ upp spridningen på fysisk utrustning.
- **Spelprov.** Bromsad Chrome offline klarade 317 femstämmiga ackord på drygt tio minuter. För 32 enskilda anslag var 95:e percentilen 10,8 ms i ljudklockan och 34,4 ms till besked i fönstret. Fysisk anslagsfördröjning återstår att mäta.

## Klart i 0.23.1

- **N-5 vid insteg.** När flera toner konkurrerar om fem röster vid hopp eller loopomtag avgör den hörbara anslagstiden vilka som får klinga vidare. Ett trimmat klipp räknas tidigast från sin start. Vid klippslut får volymkurvan klinga ut. Äldre instrument behåller sina tidigare avslutningar.
- **Klaviatur och inspelning.** En tangent släpps även om dess tecken har ändrats under spelet. Ångra efter automatiskt inspelningsstopp behåller separata reglageändringar. Spela med låten följer klippets nya längd redan före godkännandet. Delade klipp behåller sin längd.
- Fyra nya verifierade fynd N-229–N-232. Inga återöppnade fynd i genomgången. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Projektformatet och de 822 ljudfilerna är oförändrade.

## Slutprov och kvarstående arbete i 0.23.1

- Typkontroll, bygge, 184 enhetsprov, samtliga tre huvudsviter, tidigare motprov, tretton uppgraderingar och fyra omstartsprov godkända. Identisk PCM i WAV efter femte omstarten utan server eller nät. Även [Sista färjan](checks/Sista-farjan-N5.najad) från 0.23.0 gav samma ljud och noter. Offlinepaketet har vuxit med 25,6 KiB sedan 0.22.1.
- **144 klipp.** 96 växelvisa starter. I den direkta jämförelsen utan N-5 tog första mätarutslaget 929 ms i median mot 1 036,5 ms för 0.23.0. Med två N-5-spår 995,5 mot 1 015,5 ms. Båda byggena varierade kraftigt jämfört med förra granskningen. Ingen tydlig försämring mellan versionerna. Följ upp de långsamma starterna på fysisk utrustning.
- **Spelprov.** I bromsad Chrome utan nät fungerade två N-5, trummor, chorus, filterrörelser, fyra sekunders utsläpp och 304 femstämmiga ackord i drygt tio minuter. Intern uppskattning vid 95:e percentilen för 32 anslag inför långprovet var 34,1 ms. Rapporten tillbaka i fönstret tog 78,6 ms vid samma percentil. Fysisk tid till hörbart ljud är okänd.

## Klart i 0.23.0

- **Najad N-5.** Välj Spela instrument → N-5. Håll A, D och G nere och dra upp Frekvens. Varm stråkklang, Kort pluck och Bas finns från början. Forma två oscillatorer, sub, brus, lågpassfilter, två kurvor och LFO medan du spelar. De fem röstlamporna visar fördelningen mellan tangenter och klipp på samma spår.
- **Spela och spela in.** Öva med låten, använd datorns tangenter, pekskärm eller MIDI med pedal. Ställ in fyra takter i notvyn och spela in redigerbara noter. Spara hela klangen på spåret, även utan klipp. Duplicera spår för att ändra kopian separat. Rattrörelser under inspelning ändrar grundklangen för hela spåret. Inspelning av rörelserna planeras till 0.24.1.
- **Projekt.** Projektfiler med N-5 använder NAJ1 version 4. Övriga behåller format 1–3. Najad Synth 1 och de underliggande klippklangerna finns kvar. Vid nedgradering bör en separat profil användas. Äldre appar kan spela den lokala låten med klippens tidigare ljud. Exemplet [Sista färjan](checks/Sista-farjan-N5.najad) och [WAV-filen](checks/Sista-farjan-N5.wav) finns i det lokala provunderlaget.

## Slutprov och kvarstående arbete i 0.23.0

- Fyra verifierade fynd i mellanbyggen, inga återöppnade fynd. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Typkontroll, bygge, 184 enhetsprov, samtliga tre huvudsviter, äldre motprov, bromsade prov, tolv uppgraderingar och fyra omstartsprov godkända. Samma PCM-värden i WAV efter femte omstarten utan server eller nät. Offlinepaketet växte med 25,3 KiB. Alla 822 ljudfiler är oförändrade.
- **144 klipp utan N-5.** Vid 36 växelvisa starter blev medianen till första mätarutslag 333 ms i 0.23.0 mot 353 ms i båda 0.22-versionerna. Omspelning 74,5 ms. Oförändrad avkodning och buffertmängd.

## Klart i 0.22.1

- **Mixer under uppspelning.** Öppna spårmenyn och ta bort ett spår medan de andra spelar vidare. Det fungerar även när två spår delar samma ljudfil, under ljudförberedelsen och vid upprepning. En pågående automatisk loop behåller sin längd tills du stoppar. Fokus flyttas till närmaste spårmeny eller Lägg till spår.
- **Rum och Eko.** Redan skickat ljud får klinga ut vid tystning, solo eller nollad sändning. Även ett sent eko över trimtröskeln kommer med i WAV. Gränsen på tio extra sekunder kvarstår.
- **Samplade instrument.** Klaviatur och MIDI använder samma samplingskanal som inspelade noter. Det rättar nivåskillnader för exempelvis Elpiano. Vanliga stereoklipp behåller båda kanalerna. Projektformatet och de 822 ljudfilerna är oförändrade.

## Slutprov och kvarstående arbete i 0.22.1

- Fem nya verifierade fynd, inga återöppnade fynd. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Typkontroll, bygge, 173 enhetsprov, alla tre huvudsviter, äldre motprov, bromsade prov, elva uppgraderingar och tre omstartsprov godkända. Efter fjärde omstarten utan server eller nät gav WAV samma samplingsvärden.
- **144 klipp.** Vid 36 växelvisa starter blev medianen till första mätarutslag 349 ms för 0.22.1, 356 ms för 0.22.0 och 346 ms för 0.21.1. Omspelning tog 74,5 ms i 0.22.1. En separat start i studiosviten tog 805 ms. Inget tydligt tecken på varaktig försämring. Oförändrad avkodning och buffertmängd.
- Kontrollera hörbar start, minne, ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI på en fysisk enklare Chromebook. Kända begränsningar för ekots återkoppling i Chrome och en extrem syntklang vid 48 kHz kvarstår. Vid återgång till en äldre version bör en separat profil användas.

## Klart i 0.22.0

- **Mixer → Delade effekter.** Skicka valfri mängd från varje spår till Rum och Eko. Ställ in returerna på master och öppna mastering direkt på masterkanalen. Spårens egna effekter ligger kvar i samma ordning. Låtar utan sändningar får inga extra effektprocessorer.
- **Spela instrument.** Klaviatur, MIDI och Lyssna i instrumentpanelen följer spårets volym, panorering, tyst, solo, grupp, automation, effekter och mastering. En ny tagning släpper inte igenom ett sent trumslag från föregående lyssning. Automationen gäller redan vid inräkningen.
- **Projekt.** Låtar med sparade sändningar eller returer behöver 0.22.0 för korrekt återgivning. Vanliga projektfiler behåller version 1 och filer med klippmix version 2. De nya inställningarna ger version 3. Vid återgång kan en äldre app i samma profil spela lokala låtar utan delade effekter. Använd separat profil. Se [handboken](README.md#mixa).

## Slutprov och kvarstående arbete i 0.22.0

- Typkontroll, bygge, 173 enhetsprov, alla tre huvudsviter, jämförelseprov, bromsade prov, tio uppgraderingar och tre omstartsprov godkända. Efter fjärde omstarten utan server eller nät var de nya inställningarna och WAV-ljudet oförändrade. 822 oförändrade ljud. Fyra nya fynd inklusive ett i testkoden, inga återöppnade fynd. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).
- **144 klipp.** Vid 36 växelvisa starter blev medianen till första mätarutslag 332 ms i 0.22.0, 356,5 ms i 0.21.1 och 351,5 ms i 0.20.2. Omspelning 73,5 ms i 0.22.0. Samma avkodning och buffertmängd. Med båda effekterna på tolv spår delade de ett rum och ett eko. Mät hörbar starttid och minne även på fysisk enklare Chromebook. ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI återstår på sådan utrustning.
- Första ekot ligger på en punkterad åttondel. Vid varje efterföljande upprepning tillkom ett ljudblock i Chrome, cirka 2,7–2,9 ms. Känd skillnad för extrem syntklang vid 48 kHz kvarstår.

## Klart i 0.21.1

- **Inspelning och omtag.** Stoppa eller Esc avbryter medan Najad väntar på mikrofonen eller förbereder ljudet. Ett sent svar kan inte starta en avbruten inspelning. När du ersätter ljudet i F2 eller Sångstudio behåller tagningen sin inspelningsförskjutning och tystas fortfarande tillfälligt under omtag vid samma start.
- **Klipp och tagningar.** F2 behåller millisekundsnitt och tystade avsnitt även efter ändrad tonhöjd eller hastighet. Återställ under bearbetning hindrar att ett gammalt resultat ersätter klippet. Nollställ och Välj hela behåller tangentbordsfokus. Form-kopior och fria snitt följer avsedd start när tempot ändras fram och tillbaka.
- **Två flikar.** Mina projekt och Versionshistorik kontrollerar att bekräftelsen fortfarande gäller. En gammal lista kan inte längre rensa nytillkomna versioner efter att den andra fliken stängt projektet.
- **Äldre projekt.** Tidigare projekt går fortfarande att öppna. Inget nytt filformat. Vid ett tempobyte kan fristående snitt få en egen grupp om de råkar mötas exakt i både låt och källfil. Sådana filer behöver då 0.21.0 eller senare, precis som kombinerade tagningar.

## Slutprov och kvarstående arbete i 0.21.1

- Fjorton nya fynd, samtliga rättade och verifierade. Inga återöppnade fynd. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Typkontroll, bygge, 169 enhetsprov, alla tre huvudsviter, stage, stretch, nio uppgraderingar, bromsade prov och båda omstartsproven godkända. Efter fjärde fullständiga omstarten utan server eller nät var klippinställningar och WAV oförändrade. De 822 ljuden är oförändrade.
- **Lokalt provunderlag.** Alla 850 filer i `checks/version-0211` och de 121 filerna i `checks/src-0211` har kontrollerats mot slutbygget respektive källorna med SHA-256. Efter verifiering togs 45 dubbla webbarkiv bort. ZIP för 0.18.3 finns kvar för återställning. För 0.10, 0.10.1 och 0.10.2 finns webbarkiven kvar för uppackning vid behov i `checks/version-010`, `checks/version-0101` respektive `checks/version-0102`. Version 0.1 finns i `checks/old-version`. Följ [arkivrutinen](KVALITETSKRAV.md#jämförelsebyggen-och-arkiv) vid kommande byggen.
- **144 klipp.** Vid 36 växelvisa starter blev medianen till första mätarutslag 353,5 ms i 0.21.1, 348,5 ms i 0.21.0 och 353,5 ms i 0.20.2. Omspelning i 0.21.1 tog 74 ms. Oförändrad avkodning och buffertmängd. Enstaka starter i 0.21.1 tog upp till 2 093 ms. Ingen tydlig bestående försämring. Mät hörbar starttid och minne på en fysisk enklare Chromebook med wifi av. ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI återstår på sådan utrustning. Känd avvikelse för ett extremt syntljud vid 48 kHz kvarstår.

## Klart i 0.21.0

- **Ljudklipp.** Tryck F2 för att markera, trimma eller dela på tidslinjen med bevarad källfil. Dra i toningshandtagen eller öppna Redigera → Nivå och toningar för att ange exakta tider och nivåer. Välj Spara på nytt spår för att behålla det gamla klippet vid annan ljudbearbetning. Använd på klipp ersätter klippet som tidigare.
- **Tagningar.** Öppna Sång → Tagningar eller Redigera → Tagningar. Spela in från samma läge på separata spår, jämför A och B och kombinera valda delar på ett nytt spår. Övertoning är frivillig och förkortar utkastet med överlappets längd. Källfilerna återanvänds.
- **Sångstudio.** Markera en fras, bearbeta bara den delen och lyssna före och efter. Lägg till ett eget sångspår om originalet ska finnas kvar. Ett separat körspår är tyst utanför markeringen.
- **Filer.** Vanliga projekt behåller tidigare filformat. Projekt med nya klippinställningar eller kombinerade tagningar behöver 0.21.0 eller senare. Kör inte en äldre app på samma adress och profil. Hela inspelningar, även borttrimmade avsnitt och tystade spår, följer med i projektfilen. Dela WAV för att bara lämna ut den hörbara mixen.

## Prov och kvarstående arbete i 0.21.0

- Sju nya fynd i mellanbyggen är rättade och verifierade. Inga återöppnade fynd i [granskningen](GRANSKNING.md). Bygge, typkontroll, 163 enhetsprov, samtliga tre lokala provsviter, stage, stretch, åtta uppgraderingar och båda omstartsproven godkända. Efter fjärde omstarten utan server eller nät var klippinställningar och WAV oförändrade. Alla 850 filer i Najad-Studio-0.21.0-webb.zip stämmer med slutbygget. De 822 ljuden är oförändrade.
- För 144 klipp i bromsad Chrome var medianen till första mätarutslag 397,5 ms mot 354,5 ms i 0.20.2, tolv nya starter per version. Den andra serien gav 332,5 respektive 339 ms. Tid till hörbart ljud på verklig enhet behöver följas upp. Samma avkodade ljudmängd och aktiva buffertar. Förbehållet för yttertoner vid 48 kHz kvarstår.

## Klart i 0.20.2

- **Lokala låtar och versioner.** Om en äldre app har sparat ett syntklipp utan klangdata öppnas låten med ett besked och en klassisk ersättningsklang i just det klippet. Noterna finns kvar. För originalklangen, kontrollera Versionshistorik eller en projektfil från före ändringen. Att bara öppna låten ändrar inget i databasen. Projektfiler med saknade syntinställningar avvisas fortfarande.
- **Variationer och Textstudio.** Små förskjutningar vid taktstrecken ger inte längre extra ackord, anslag eller en tom sista takt. Bas, komp och melodi fungerar även efter fri flytt. Klippens och noternas tider behålls.
- **Tangentbord.** Bläddra förbi Syntstudio utan att tappa fokus. En tur tillbaka till samma instrument behåller klang och toner. Håll en pil på Filter och ångra hela ändringen i ett steg. Vid ändring i en annan flik återgår förlorat fokus till Välj favorit.
- **Form och ljud.** Markerade klipp finns kvar som val när du ändrar eller flyttar låtdelar. Hjälpen vid Utsläpp förklarar hur mönster och klippslut begränsar tonen i uppspelning och WAV. Ljudmotorn och projektformatet är oförändrade.

## Prov och kvarstående arbete i 0.20.2

- Åtta nya fynd rättade och verifierade. Inga återöppnade fynd i [granskningen](GRANSKNING.md). Bygge, typkontroll, 147 enhetsprov, alla tre lokala provsviter, stage, stretch och båda omstartsproven godkända. Alla 850 filer i Najad-Studio-0.20.2-webb.zip stämmer med slutbygget. De 822 ljuden är oförändrade.
- Uppgradering från sju versioner mellan 0.16.2 och 0.20.1 bevarade provlåten. Även återgång via 0.18.3 och 0.19.1 på samma adress har provats med syntetiska projekt. Undvik att redigera syntprojekt med en äldre app. Spara en projektfil före versionsbyte. Efter tredje omstarten utan server eller nät fanns klang och favorit kvar och WAV var identisk.
- Vid 144 klipp i en bromsad Chrome-profil tog det i en körning 406 ms till första utslag och 73 ms vid omspelning. Fysisk Chromebook med wifi av, ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI återstår. Det kända nivåförbehållet för yttertoner vid 48 kHz kvarstår.

## Klart i 0.20.1

- **Syntstudio och Ångra.** En ton som du matar in medan du drar i ett reglage får en egen ångrapost. Du kan också växla till ett annat reglage med Tab. Om du ångrar mitt i ett drag kan du sedan ångra resten av draget i ett steg.
- **Mina klanger.** Favoriter med tomma eller likadana synliga namn skiljs åt i äldre bibliotek. Både listan och frågan om att ta bort en klang visar nummer vid behov. Befintliga namn behålls. Vid ny eller ändrad favorit kontrolleras även den text som syns i listan.
- **Ljud.** Tidslinjen och avgränsad förlyssning börjar på en hel ljudram, vilket bevarar diskanten vid 44,1 kHz. Klippets volym börjar på noll så att första ljudprovet inte ger ett klick. En ledig arbetstråd får börja bearbeta mönster medan webbläsaren öppnar ljudenheten.
- **Kompatibilitet.** Samma projektformat, klanger, ljudbibliotek och resursgränser som i 0.20.0. Egna syntklanger kräver fortfarande minst 0.20.0 för redigering. Allt fungerar lokalt efter installation. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).

## Prov och kvarstående arbete i 0.20.1

- Sex nya bekräftade fynd rättades och verifierades. Inga återöppnade fynd i denna granskning. Bygge, typkontroll, 139 enhetsprov, samtliga tre lokala provsviter, stage, stretch och båda omstartsproven godkända. Alla 850 filer i Najad-Studio-0.20.1-webb.zip stämmer med slutbygget. De 822 ljuden är oförändrade.
- Uppgradering från sex sparade versioner mellan 0.16.2 och 0.20.0 bevarade provlåten. WAV stämde exakt vid delning till en tom profil och efter tredje omstarten utan server eller nät.
- **144 klipp.** Vid sex nya Chrome-starter per version sjönk medianen för första jobb till arbetstråden från 493 till 11 ms och för första anrop till en ljudkälla från 1 599 till 1 386 ms. Mätarens första utslag kom efter 2 068 respektive 2 135 ms. För omspelning var tiderna 145 och 113 ms. Testdatorns belastning varierade kraftigt. Den hörbara starttiden behöver fortfarande kontrolleras på en enklare Chromebook.
- Vanliga toner, ackord och omtag gav högst 0,022 dB nivåskillnad mellan livespel och förlyssning. Vid 48 kHz skiljer den högsta MIDI-tonen med provets filter 3,05 dB på grund av omsampling och filter. Fysisk Chromebook med begränsat minne, wifi av, ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI återstår. Inget har publicerats.

## Klart i 0.20.0

- **Syntstudio** finns i pianorullen. Markera till exempel ett basspår från Variationer, öppna notklippet med F2, välj Syntstudio och tryck på Lyssna. Välj bland 18 klanger i nio familjer. Ändra vågform, filter, anslag och utsläpp medan mönstret går. Under Fördjupning finns även resonans, svävning, avklingning, hållnivå, vibrato, LFO och FM. Att bara öppna panelen eller prova en ton lämnar klippet orört.
- **Mina klanger** rymmer 48 favoriter i den lokala webbläsarprofilen. Ett sparat klipp har sin egen kopia av klangen. Den följer med projektet och dess versioner även om du tar bort favoriten. Läs [arbetsgången](README.md#gör-en-egen-klang).
- **Delning** fungerar offline utan nya ljudpaket. Tidigare projekt går att öppna som förut. Den som vill redigera en låt med egen synt behöver 0.20.0 eller senare. Vid import av en sådan projektfil i 0.19.1 visas ett uppdateringsbesked. Den lokala autosparningen på samma adress saknar det skyddet. WAV innehåller den färdiga mixen, MIDI förmedlar noterna.

## Prov och kvarstående arbete i 0.20.0

- Tre bekräftade fel rättades i mellanbyggen. Två flikar kan nu spara favoriter samtidigt. Tangentsläpp under anslag, avklingning och hållnivå har kontrollerats mot mönstrets ljud. Samtliga 290 avbrott vid 44,1 och 48 kHz klarade omprovet. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).
- Typkontroll, 137 enhetsprov, samtliga tre lokala provsviter, stage, stretch och båda omstartsproven godkända. Alla 18 klanger provades i sex arrangemang. WAV överensstämde exakt efter delning till en tom profil och efter full omstart offline. Uppgradering från 0.16.2, 0.18.2, 0.18.3, 0.19.0 och 0.19.1 bevarade provlåten. Alla 850 filer i Najad-Studio-0.20.0-webb.zip stämmer med bygget, inklusive 822 oförändrade ljud.
- Följ upp första uppspelningen med 144 klipp på en enklare Chromebook. I fyra Chrome-starter per version steg mediantiden till uppmätt signal från 506 till 614 ms med stor spridning. Omspelning tog 73–76 ms i 0.20.0. Testprofilen ersätter inte prov med begränsat minne, wifi av, ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI.
- Inget har publicerats.

## Klart i 0.19.1

- **Ackord och variationer** följer en bruten figur med upptakt över taktstrecket. Helt tysta delar förblir pauser. Ett tidigare Am7 som har redigerats till C och Am ger rätt bas även efter tonartsbyte.
- **Kopiera till nästa takt** skyddar dolda toner i delade notklipp. Vid en låtdelsgräns kan du ändra nivån i kopian utan att ta bort en närliggande automationspunkt i originalet. Piltangenter flyttar punkterna i vald riktning eller stannar vid gränsen.
- **Variationer** behåller fokus vid sidbyte, visar hela knapptexterna och har läsbara låsta ackord i Mer kontrast. Även en del av en sista takt kan rymmas i ett 32 slag långt mönster. Längre förslag delas fortfarande vid taktgränser.
- **MIDI och noter** följer klippets gränser vid fri delning. Sena meloditoner hamnar i rätt takt. Samma projektformat, ljudbibliotek och offlineinstallation som i 0.19.0. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).

## Prov och kvarstående arbete i 0.19.1

- Tio nya och fyra återöppnade fynd verifierade efter rättning, inklusive ett följdfel från ett mellanbygge. Typkontroll, 134 enhetsprov, samtliga tre lokala provsviter, stage, stretch och båda omstartsproven godkända. Uppgradering från 0.16.2, 0.18.2, 0.18.3 och 0.19.0 behöll låten och fungerade offline. Tonartsgranskningens fem tidigare signaler är oförändrade.
- Förlyssning, sparade toner, MIDI och WAV kontrollerades i alla fem taktarter. I den enklare testprofilen tog förnyad förlyssning 37 ms till schemalagda ljudkällor och använd JavaScript-heap var cirka 18 MB vid avläsningen. Alla 850 filer i Najad-Studio-0.19.1-webb.zip är kontrollerade mot bygget, inklusive 822 oförändrade ljud.
- Fysisk Chromebook med begränsat minne och avstängt wifi, ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI återstår. Inget har publicerats.

## Klart i 0.19.0

- Välj **Mallar → Fyra popackord** eller skapa kompet till Rain Neon. Markera ackordklippet, gå till **Ackord → Variationer** och jämför basen med originalet. Lås två takter, prova en annan fortsättning och lägg till spåret. Komp och melodi fungerar på samma sätt. Alla noter går att redigera och hela tillägget ångras i ett steg.
- **Tonstöd** i pianorullen markerar ackordtoner och skala. Fri notinmatning finns kvar. Både Tonstöd och Variationer fungerar i Enkelt läge. Stödet följer första varvet vid upprepningar och visar sparade toner under pågående redigering.
- I **Form** kan du skapa en låtdel från markerade klipp eller ett loopområde och se vad som följer med vid duplicering. En ny markering får ligga inom en del eller efter sista delen. Delning lämnar texten i första stycket. Vill du byta komp i en refräng kan du ersätta ett helt markerat ackordklipp med tydligt underlag. Vid dolda toner eller upprepningar används ett nytt spår.
- I **Text** kan du välja en låtdel, hämta ackord, granska resultatet och infoga en fristående kopia. Ett tidigare ackordfält kan behållas, utökas eller ersättas. Låttexten ändras inte vid hämtningen.
- Läs [arbetsgången](README.md#från-vers-till-refräng) och [granskningen](GRANSKNING.md). Äldre projekt använder samma filformat. Inga nya ljud eller driftberoenden.

## Prov och kvarstående arbete i 0.19.0

- Alla tre lokala provsviter, stage, stretch, tonartsgranskning och uppdatering från 0.16.2, 0.18.2 och 0.18.3 passerade. Uppdateringarna behöll testlåtens 16 klipp. Båda omstartsproven gick igenom i separata Chrome-profiler utanför sandlådan med server och nät avstängda efter installation. Inne i sandlådan gav beständiga testprofiler ett internt CacheStorage-fel även i 0.18.3. Se [granskningen](GRANSKNING.md).
- Typkontroll och 123 enhetsprov godkända. Alla 849 filer i offlineförteckningen stämmer med bygget. De 822 ljudfilerna är byteidentiska med 0.18.3. Det lokala webbpaketet omfattar 48 423 512 byte inklusive service worker. Samtliga 850 filer i Najad-Studio-0.19.0-webb.zip har kontrollerats.
- En fysisk Chromebook med begränsat minne, wifi av, ChromeVox, mikrofon, hörlurar och USB-MIDI återstod vid den här granskningen.

## Klart i 0.18.3

- Snabba trumslag kan nu höras även om fingret hunnit lämna paden innan ljudet har laddats. Stopp och byte av trumljud avbryter fortfarande inaktuella slag.
- Ackordassistenten tar hänsyn till taktarten. I 6/8 visas åttondelar och tempot räknas i fjärdedelar. Vid osäker puls behålls låtens tempo som utgångspunkt.
- I Enkelt läge finns Redigera även på breda skärmar. Fokus stannar i effektbiblioteket efter ändringar och får en ny plats efter Delete och sista Ångra. Dockans knappnamn inkluderar den synliga texten.
- Ett äldre original som öppnas via Mina projekt skyddas även om första sparningen av musikkopian misslyckas. Skyddet gäller i flera flikar medan kopian är öppen och ännu inte har sparats lokalt.
- Testa gärna snabba anslag på egna trumljud och egna inspelningar i 6/8 efter omstart utan wifi på en fysisk Chromebook.

## Klart i 0.18.2

- Ackordassistenten minns egna ackord och pauser separat för upp till åtta indelningar per klipp medan dialogen är öppen. Prova att ändra första slaget och gå tillbaka. Korta avslut från 100 ms kan få förslag även vid långsamt tempo. Minsta valbara klipp är fortfarande 250 ms.
- Samplerljud har okänd grundton. Använd **Bygg själv** för dem. Vid 128 spår får du besked direkt och kan fortfarande provlyssna. Versionshistoriken visar när ett nytt kompspår även ändrar tempot.
- **Passar direkt** visar alla 120 melodiska notmönster när låten har en tonart. Stjärnan för äldre tempoberoende effektloopar syns även i verktygsraden och på smala klipp.
- Rättat tangentbordsfokus för effekter, ångra vid avbruten reglagejustering, felbesked vid ljudstart samt visning och namn för äldre projekt. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).
- Prova särskilt en riktig mikrofon och hörlurar, återgång från effekterna med ChromeVox samt lyssning och ackordanalys efter [omstart utan wifi](README.md#prova-utan-wifi) på en enklare Chromebook.

## Slutprov i 0.18.2

- Bygge och 100 enhetsprov godkända. Alla tre lokala provsviterna gick igenom. Efter sista hjälptextändringen gjordes ett nytt bygge och riktade omprov, bland annat uppdatering från 0.16.2 och 0.18.1, inspelning och ackordanalys efter omstart av Chrome med avstängd server och nät. Proverna kördes i Windows med syntetisk mikrofon.
- Alla 849 filer i offlineförteckningen stämde. De 822 ljudfilerna är oförändrade. Samtliga 850 filer i Najad-Studio-0.18.2-webb.zip stämmer med slutbygget.

## Klart i 0.18.1

- Bell Motif har C♯, Slow Weight E♭, Cathedral Am och Low Choir Dm. Samma ändringar gäller effektversionerna. Äldre Auto-klipp fortsätter att följa tonarten som tidigare. Välj **Transponera loop → Auto → Använd** om ett enskilt äldre klipp ska följa den nya märkningen. Vid delning med de nya inställningarna, använd minst 0.18.1 hos mottagaren.
- Sök med ♯ och ♭ eller # och b. Am är borttaget från bibliotekets 24 trummönster som hade ärvt uppgiften från melodidelarna.
- Ackordassistentens resultat syns även på smala skärmar med stor text. Om du byter fält medan analysen pågår får du behålla fokus där. Efter eget tempoval finns genvägar till både föreslaget och aktuellt låttempo när de skiljer sig från ditt val.
- Tre underagenter och huvudagenten kontrollerade alla tidigare tonartsmärkta poster. Läs om mätningar, tvetydiga resultat och bevarad uppspelning i [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).

## Slutprov i 0.18.1

- Produktion, 94 enhetsprov, samtliga delar av webbproven, test:studio och separata jämförelser godkända efter omprov av ett tidsproblem i testverktyget. Alla 822 ljud avkodades offline. Uppdatering från 0.14.1, 0.15.1, 0.16.2, 0.17.1 och 0.18.0 bevarade testprojektet och offlineuppspelningen. WAV från de äldre Auto-klippen var byteidentisk före och efter.
- Lokal Chrome utan nät efter omstart med stängd server klarade inspelning av en syntetisk Dm-treklang och analys. I profilen med CPU-broms tog analys av 90 s stereoljud cirka 0,4 s. Offlinebygget växte med 1 192 byte. Inga nya driftberoenden.
- Fysisk Chromebook, ChromeVox, verkligt minnestryck och inspelning med riktig mikrofon återstår. Nästa större planerade etapp är 0.19.0 för komposition och arrangering.

## Klart i 0.18.0

- Markera en inspelning eller importerad ljudfil. Välj **Ackord → Ackordassistent → Analysera klipp**. Kontrollera tempo, första slag och tonart. Lyssna, justera enskilda takter och lägg till det avsnitt som visas. Vid ett annat tempo visar knappen att hela låten påverkas. Tempobyte och nytt komp ångras tillsammans.
- Analysen är frivillig och lokal. Hela ljudfilen får vara högst 90 s och 24 MiB i mono eller stereo. Ett utsnitt behöver minst 250 ms ljud. Analysen körs i en egen arbetstråd. Upp till tre profiler återanvänds i samma dialog. Inga nya externa tjänster, ljudpaket eller driftberoenden.
- Tre underagenter och huvudagenten genomförde korsgranskning och motprov. Fem nya fynd och ett återöppnat rättades. Ett ytterligare fynd, märkningen av Bell Motif, är under utredning för att undvika ändrad uppspelning i äldre projekt. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).

## Slutprov i 0.18.0

- Bygge, 91 enhetsprov, webbläsarproven i npm test och test:studio, extra ljud- och omstartsprov samt uppdatering från 0.14.1, 0.15.1, 0.16.2 och 0.17.1 godkända. Ny inspelning med syntetisk mikrofon och analys av Dm fungerade utan nät efter omstart av Chrome med avstängd server.
- En 90 s stereofil gav svar på cirka 0,4 s i lokal Chrome med två rapporterade logiska processorer och CPU-broms. Offlinepaketet har 849 kontrollerade filer plus service worker. Alla 822 ljud är byteidentiska med 0.17.1. Lokala Najad-Studio-0.18.0-webb.zip stämmer med dist.
- Prova på fysisk Chromebook med avstängt wifi, ChromeVox, trångt minne och riktig mikrofon. Bedöm förslag med varierande rytm och ljudkällor. Automatisk analys kan missa pulsen, välja dubbelt tempo eller föreslå en närliggande tonart. Nästa större planerade etapp är 0.19.0 för komposition och arrangering.

## Klart i 0.17.1

- Egna ackord, pauser och vald sida finns kvar för varje klipp så länge ackordverktyget är öppet. En kort avslutning i Motrytm går att höra även när det första motslaget knappt skulle hinna börja.
- Förlyssningen kan startas om även om föregående ljud fortfarande laddas. Rubrikerna tar hänsyn till toner som fortsätter in i nästa takt och till MIDI-gränser vid transponering.
- Tangentbordsfokus följer ackordet när det flyttas. Även vid radering, återställning och sidbyte finns fokus kvar i verktyget. Större text fungerar bättre med trånga mått.
- Bygg själv fungerar även om assistentmodulen saknas. Lägg till den manuella följden och reparera offlinepaketet med nätet påslaget. Öppna sedan dialogen igen.
- Tre oberoende granskare och huvudagenten kontrollerade lokala 0.17.0. Sju nya fynd och två återöppnade rättades. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Nästa planerade funktionsetapp är 0.18.0 för lokal analys av egna ljud.

## Slutprov i 0.17.1

Produktionsbygget med typkontroll, 72 enhetsprov, hela `npm test`, `npm run test:studio`, kallstart, stage och stretch gick igenom. Uppgradering från 0.17.0, 0.16.2, 0.15.1 och 0.14.1 bevarade testlåtens 16 klipp och offlineuppspelning. Även det stora projektprovet med 256 klipp och 131 072 toner fungerade. För en annan låt med 144 klipp tog det 337 ms till utslag på Web Audio-mätaren och 78 ms vid nästa start.

I en isolerad Chrome-profil på Windows stängdes hela Chrome och testservern efter installation och sparande av Rain Neon. Efter omstart utan nät tog öppning av assistenten 192–215 ms till första bildrutan med fyra förslag och 45–48 ms vid nästa försök, med två rapporterade kärnor och fyrdubbel CPU-tid. Med Poly Pluck tog det 311–317 respektive 3–4 ms till Web Audio-anrop. Starttiderna sammanföll. Kompspåret fanns kvar efter omladdning och låten spelades offline. Detta är två prov på samma dator. Fysisk Chromebook, ChromeVox, akustisk fördröjning och faktisk minnesbelastning på enheten återstår.

## Klart i 0.17.0

- Markera Rain Neon och öppna **Ackord → Ackordassistent**. Jämför Bara klippet med Lyssna tillsammans, välj gärna Poly Pluck och Brutet ackord. Prova A7 i takt fyra. Lägg till kompspår skapar ett nytt redigerbart spår vid klippets början.
- Alla 123 tonartsmärkta ljudloopar och melodiska notklipp kan ge förslag. Analysen följer aktuell tonhöjd och det valda avsnittet. Osäkra förslag markeras och otillräckligt underlag ger en paus. Originalet lämnas kvar. Öppna Bygg själv för att göra en egen följd.
- I ett längre klipp visas upp till åtta takter åt gången, sex i 5/4. Förslagen gäller en takt i taget från klippets start. Efter infogning är kompet fristående. Förlyssningen jämför två klipp före spårmix och mastering.
- Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Nästa planerade etapp är lokal analys av egna ljud i 0.18.0. Egna inspelningar och importerade ljudfiler ingår inte i ackordanalysen i 0.17.0.

## Slutprov i 0.17.0

Produktionsbygget med typkontroll, 70 enhetsprov, hela `npm test`, `npm run test:studio`, kallstart, stage, stretch samt uppgradering från 0.16.2, 0.16.0, 0.15.1 och 0.14.1 gick igenom. Testlåten behöll 16 klipp och spelade offline efter varje uppgradering. Projektprovet med 256 klipp och 131 072 toner fungerade. I ett annat prov med 144 klipp mättes 353 ms från klick till signal vid första starten och 89 ms vid nästa.

I ett separat prov stängdes hela Chrome-profilen och den lokala servern efter installation och sparande av Rain Neon. Efter omstart utan nät öppnades assistenten för första gången. Med två rapporterade processorkärnor och 4× CPU-broms tog det cirka 585 ms från klick till bildrutan med fyra ackord, 27 ms nästa gång. Vid Lyssna tillsammans var tiden till Web Audio-anrop 308 respektive 5 ms. Båda ljuden fick samma starttid. Det nya kompspåret sparades och gick att spela efter omladdning. Detta är enskilda mätningar i Chrome på Windows. Fysisk Chromebook, akustisk fördröjning och verklig minnesbelastning på den enheten återstår. Inget har publicerats.

## Klart i 0.16.2

- Automatiskt öppnade musikkopior skyddar originalet i Mina projekt medan det är den enda lokalt sparade versionen. För skydd mellan flikar krävs Web Locks och att berörda flikar använder den nya versionen. Äldre låtar med tomt fält kan läsas och titlar hanteras varsammare.
- Tidiga MIDI-anslag flyttar inte längre resten av tagningen. Med negativ justering kan en tidigt spelad ton räknas när den justerade tiden ligger i klippet. Avbruten inräkning lämnar klippet orört. Fördröjningen låses vid första godkända anslaget.
- Manuell kvantisering håller hörbara trumslag i det delade klippet. Högerklick, två fingrar på samma trumma, yttersta pianorullsraderna och sena ljudfel har fått egna prov.
- Enkelt läge visar redigeringsknappar för markerade klipp och använder tillfälligt magnet, åttondelar och normal zoom. Textstudio, effekter och mixer har förbättrat tangentbordsstöd. Fokus, lagringsbesked med stor text och redigerade ackord i notblad och utskrift har rättats.
- [Granskningen](GRANSKNING.md) och [fyndregistret](FYND.md) beskriver tolv nya och fem återöppnade fynd. Nästa planerade funktionsetapp är 0.17.0.

## Slutprov i 0.16.2

Produktionsbygget med typkontroll, `npm test` med 60 enhetsprov, `npm run test:studio`, kallstart, stage, stretch samt uppgradering från 0.14.1, 0.15.1, 0.16.0 och 0.16.1 gick igenom. Enkelt läge, tonartsbyte och åtta takters inspelning provades även i långsammare profil. Fullständig Chrome-omstart med avstängd server och avstängt nät gav tillbaka låten och fungerande uppspelning. 847 SHA-256-värden stämde. Alla 822 ljud är byteidentiska med 0.16.1 och webbarkivets 848 filer stämmer med bygget.

Det stora offlineprovet med 256 klipp och 131 072 toner gick igenom. Vid en körning med 144 klipp tog det 358 ms från klick till signal första gången och 74 ms vid upprepning. Detta mäter uppspelningsstart i testprofilen. Fysisk Chromebook, akustisk fördröjning, riktigt MIDI-keyboard och skärmläsare återstår för denna version.

## Klart i 0.16.1

- Oberoende granskning med tre underagenter. Sex nya och fyra återöppnade fynd åtgärdades. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).
- Inspelningen behåller samma latensvärde efter första anslaget. En provton som släpps under inräkningen kan inte ersätta klippet. Pekare och bokstäver kan hålla samma ton. Pedalen följer rätt MIDI-ingång och kanal vid instrumentbyten. En annan ingång tar inte automatiskt över om ett keyboard kopplas ur.
- Hållna toner prioriteras framför avklingning när de 32 rösterna är upptagna. Sena trumljud och fel från bortvalda ljud ignoreras. Ett redan schemalagt slag kan fortfarande höras direkt efter byte. Försök igen låg kvar vid fördröjt besked om ledigt utrymme i musprovet.
- Riktigt Arturia MicroLab öppnades, stängdes och öppnades igen utan nät på Windows. Chrome frigav porten efter både frånkoppling och stängd instrumentpanel. Spelhändelserna i övriga prov var simulerade. Tre mätningar per version gav median 2,3 ms till Web Audio-anrop för första flygeltonen mot 2,7 ms i 0.16.0. Den hörbara fördröjningen på en fysisk Chromebook återstår att mäta.
- Nästa planerade funktionsetapp är ackordassistenten i 0.17.0 enligt [projektplanen](PROJEKTPLAN.md).

## Slutprov i 0.16.1

Typkontroll och produktionsbygge, `npm test` med 56 enhetsprov, `npm run test:studio`, uppgraderingar från 0.16.0, 0.15.1 och 0.14.1, kallstart, simple150 och key140 med CPU-broms, stretch och stage godkändes i Chrome på Windows. Vid uppgraderingen fanns samma låt med 16 klipp kvar. Projekt och uppspelning fungerade efter fullständig Chrome-omstart med stängd server och avstängt nät. Samtliga 822 ljud avkodades offline och var byteidentiska med 0.16.0. Alla 847 kontrollsummor för förhandscachen stämde. De 848 filerna i Najad-Studio-0.16.1-webb.zip matchade dist med SHA-256. Bygget är 48 232 493 byte.

## Klart i 0.16.0

- De närmaste instrumentljuden förbereds lokalt. Snabba omtag, ackord, pedal, flera MIDI-kanaler och återanslutning har fått egna prov. Spela med USB och datorns tangenter samtidigt. Ljudet från klassiska instrument kan skilja sig något mellan medhörning och uppspelning. En kort kall ton som släpps innan ljudet är klart kan bli tyst under spel, men antecknas ändå vid inspelning.
- I en ny melodi växer **Auto** upp till åtta takter, sex i 5/4. Välj **Pålägg** eller **Ny tagning** i klipp med toner. Tidiga anslag, snabba omtag och ackord bevaras bättre vid kvantisering. Samma projektformat, gräns på 512 toner per klipp och befintligt ljudbibliotek.
- **Spela instrument → MIDI → 0 ms** ger en separat justering för nya MIDI-tagningar. Börja på noll. Öka värdet om inspelade toner ligger för sent mot metronomen. Mikrofonen har kvar sin egen inställning. Se [handledningen](README.md).
- I tre körningar per version med simulerad MIDI och CPU-broms sjönk mediantiden för första flygeltonen från 29,7 till 2,2 ms fram till Web Audio-anropet. [Granskningen](GRANSKNING.md) beskriver mätmetod, begränsningar och [fynd](FYND.md).

## Slutprov i 0.16.0

Produktionsbygget och typkontrollen, `npm test` med 55 enhetsprov, `npm run test:studio`, uppgradering från 0.14.1 och 0.15.1, kallstart, simple150 och key140 med CPU-broms, stretch och stage godkändes i Chrome på Windows. Vid uppgradering fanns samma låt med 16 klipp kvar. Omstart med stängd server och avstängt nät gav lokal uppspelning. Alla 822 ljud avkodades utan nät och var byteidentiska med 0.15.1. Alla 847 kontrollsummor för förhandscachen stämde. De 848 filerna i Najad-Studio-0.16.0-webb.zip matchade dist med SHA-256. Bygget är 48 231 516 byte.

## Klart i 0.15.1

Tre underagenter och huvudagenten granskade 0.15.0. Sex nya fynd och ett återöppnat titelproblem är åtgärdade. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Offlinekontrollen fångar filer som försvinner under kontrollen och reagerar när Chrome skulle neka en felmärkt modul. Ljudbiblioteket går att använda även vid stor förstoring. Arkiv behåller klippmarkeringen när menyn stängs med Escape. Aktuella värden är tillgängliga för skärmläsare. Även tidigare kopior med förkortade uppgiftsrubriker får neutrala namn.

## Slutprov i 0.15.1

- Produktionsbygge och typkontroll, npm test med 47 enhetsprov, npm run test:studio, cold-start, simple150 och key140 med --slow, stretch och stage godkända. Alla 822 ljud avkodades utan nät och var byteidentiska med 0.15.0. Samtliga 847 kontrollsummor för förhandscachen stämde. Alla 848 filer i Najad-Studio-0.15.1-webb.zip matchade dist med SHA-256. Bygget är 48 220 389 byte.
- Uppgradering från både 0.14.1 och 0.15.0 bevarade testprojektet med 16 klipp och vyvalet. Kallstart med helt stängd Chrome, avstängd server och avstängt nät klarade återöppning och uppspelning. Testmiljön använde isolerade profiler, webbläsarens privata filsystem, simulerad MIDI och testmikrofon.
- Med två rapporterade processorer och CPU-bromsning med faktor fyra klarade stabilitetsprovet 256 klipp och 131 072 toner. En separat serie med 144 klipp i 1024 × 690 gav 530, 215 och 204 ms till uppmätt signal i webbläsaren vid första spelning och 85, 90 och 74 ms vid omspelning. I studiosvitens enstaka körning var motsvarande tider 350 och 76 ms. Tiderna varierar med bland annat ljudkontextens start och bildrutor. De mäter inte fysisk ljudlatens eller MIDI-respons.
- Prov på fysisk Chromebook med ChromeVox, mikrofon, keyboard och systemets filväljare återstår. Inga ändringar på GitHub eller Netlify.

## Klart i 0.15.0

- Första starten visar en tom tidslinje. Enkelt läge växlar direkt mellan sju och tretton verktyg i samma låt. Valet sparas i profilen. Inga uppgiftssteg eller extra startpaneler.
- Sex musikmallar, fristående enhetsprov, uppdaterad [offlineguide](public/pilot.html) och webbplats. Musikskola, lärarverktyg, bedömning, uppgifter och distributionspaket för undervisning har tagits bort.
- En äldre låt med uppgiftsdata får en ny musikkopia utan ärvd filkoppling, svar, kod eller återkoppling. Original, äldre historik och egna texter eller inspelningar kan fortfarande innehålla personliga uppgifter. Kontrollera innehållet och välj ett eget filnamn före delning.
- [Projektplanen](PROJEKTPLAN.md) beskriver ordningen från 0.15.0 till 1.0. Efter granskningen i 0.15.1 följer instrumentrespons, MIDI och sedan ackordförslag.
- Det lokala bygget har 848 filer om 48,22 MB, varav 847 ingår i förhandscachen. Ingen ny ljudbank eller extern tjänst.

## Slutprov i 0.15.0

- Typkontroll och produktionsbygge, npm test med 45 godkända enhetsprov, npm run test:studio samt separata prov för uppgradering, kallstart, Enkelt läge med sänkt CPU-hastighet, tonartsanpassning med sänkt CPU-hastighet, tidssträckning, noteditor och gitarr passerade i lokala testprofiler. Även presentationssidan och offlineguiden kontrollerades. Det lokala webbpaketet Najad-Studio-0.15.0-webb.zip har 848 verifierade filer.
- Efter uppdatering från 0.14.1 bevarades 16 klipp och inställningen för enkel vy. Det gick att välja hela arbetsytan och starta om offline. Ett separat prov stängde Chrome helt och öppnade projektet med avstängd testserver och avstängt nät. Uppspelningen fungerade.
- Två rapporterade logiska processorer och fyrfaldig CPU-strypning i Chrome. Arbetsytan provades vid 1024 × 650. I ett enskilt uppspelningsprov med 144 klipp vid 1024 × 690 registrerades signal i webbläsaren 471 ms efter klick och 89 ms vid omspelning. Det här mäter varken MIDI-anslag eller ljudutgångens fördröjning. Separat stabilitetsprov med 256 klipp och 131 072 toner klarade sparning utan nät.
- Prov på fysisk Chromebook, riktiga behörighetsdialoger och ljud via fysiskt MIDI-keyboard och mikrofon återstår. Filproven använde testfiler i Chromes privata filsystem. Inga fjärrkörningar eller publiceringar gjordes.

## Tidigare prov i 0.14.1

- [Prova Poly Pluck ihop med Rain Neon](README.md). I D-moll finns Dm – B♭ – Gm – A bland förslagen. Automatiska ackordnamn följer tonartsbyte när tonerna styrker namnen.
- Sju fynd i [granskningen](GRANSKNING.md) är åtgärdade. De berörde ackordnamn, sparade tonartsuppgifter, versionshistorik, förlyssning, korta klipp i elevläge och klick vid oktavtransponering.
- Bygge, `npm test` med 43 enhetstester, uppgradering från 0.14.0 med 16 klipp, full omstart offline, scen och tidssträckning godkända. Tonartsprovet passerade offline i Chrome på Windows med två rapporterade kärnor och fyrdubblad CPU-broms. Fysisk Chromebook återstår.
- `Najad-Studio-0.14.1-webb.zip` och `Najad-Studio-0.14.1-klassrum.zip` är verifierade lokalt mot 848 respektive 7 filer. Exempelprojektet och WAV i checks ingår inte i paketen.

## Tidigare prov i 0.14.0

- 123 tonartsmärkta ljudloopar kan följa projektet eller transponeras individuellt ±12 halvtoner. Första ljudloopen med tonart kan sätta tonarten. Biblioteket visar förflyttningen, spelar upp i rätt tonart och kan begränsas till loopar som passar direkt. [Prova Rain Neon och Marimba Groove](README.md).
- Äldre ljudloopar behåller sitt ljud tills användaren väljer anpassning. Tonartsvalet lagras i klippet. Samma original kan spelas i flera tonarter utan nya filer. Projekt som använder den nya funktionen bör öppnas i minst 0.14.0.
- Tre underagenter arbetade med ljudmotorn, biblioteket och verifiering. I Chrome på Windows fungerade offlineprovet med två rapporterade kärnor och fyrdubblad CPU-broms. 123 ljudloopar provades mot 24 tonarter. Se [granskningen](GRANSKNING.md) för omfattning och begränsningar.
- Webbpaketet `Najad-Studio-0.14.0-webb.zip` med 848 filer och `Najad-Studio-0.14.0-klassrum.zip` med guide och sex lektionsfiler är verifierade lokalt med SHA-256.
- `npm test`, `npm run test:studio`, scen, tidssträckning, uppgradering från 0.13.1 och kallstart offline passerade i Chrome på Windows. Vid prov med 144 klipp i 12 tonhöjdslägen gick spelklockan utan sidfel. Prova på en fysisk Chromebook före klassrumsstart.

## Tidigare prov i 0.13.1

- 0.13.1 skyddar räddningsfilen när eleven återgår till en tidigare låt efter nekad eller fördröjd läsning av filkopplingen. Vid ett misslyckat försök får eleven välja fil på nytt. Provet bekräftar att de två spåren i räddningsfilen finns kvar.
- Pilot behåller bekräftelsen vid ett misslyckat rensningsförsök. Vid en samtidig ändring av provmarkören visas en varning. Filprovet kan avbrytas. Mikrofonprovet använder inspelningens inställningar, tar hänsyn till startljud och pauser och visar mätvärden i decibel.
- Offlinekontrollen väntar med klartecken under reparation. Pilot har tydligare tangentbordsfokus och bättre stöd för hög kontrast och stor text. Om ljudenheten saknas visar bland annat pianorulle och gitarrstudio ett felmeddelande.

- 884 biblioteksval och 822 lokala ljudfiler. Sök på Sonic Pi under Alla för att hitta de 39 nya CC0-ljuden, åtta redigerbara komp och två trumset. [Källor](public/sonic/sources.json).
- Beatmaker har rytmverktyg, Mina beats och Trummix. Rytmbanken delas mellan låtar i en profil. En projektfil bevarar använda slag och egna ljud. Äldre appar kan sakna stöd för nya ljud och panorering.
- I **Arkiv → Lärarverktyg → Pilot** kan läraren nu hämta en separat provlåt och välja den igen, testa mikrofonens signal och hämta en gemensam rapport efter grundkontrollen. Mikrofonen kräver ett eget knapptryck och sparar inget ljud. Gör de frivilliga proven efter omstart utan wifi. [Instruktioner](README.md#prova-utan-wifi).
- En räddningsfil kan inte ärvas av en äldre redigering efter Ångra eller ett sent sparbesked. Vid full kvot kan en verifierad räddningsfil användas för att gå vidare till nästa projekt. Försök igen läser innehållet i offlinepaketet och ersätter skadade filer.
- Förbättrad steginmatning, kontrast, ljudkontroll och rapport i Pilot. Kompressor och Reverb växlar mjukare under uppspelning. Förstärkare, distorsion och eko på trumspår med inspelningar har fått korrigerade nivåer.
- Tre underagenter arbetade med filskydd, mikrofon, offline och oberoende granskning. [Fyndregistret](FYND.md) tar upp N-064 till N-073. Se [granskningen](GRANSKNING.md), [besluten](BESLUT.md) och [kvalitetskraven](KVALITETSKRAV.md).
- Typkontroll och bygge, uppgradering från 0.13.0, kallstart utan nät och klassrumsprov är kontrollerade i Chrome på Windows. Vid provet med full omstart stängdes både Chrome och servern innan öppning utan nät. Ljudbekräftelsen var simulerad.
- Studiosviten, scen, tidssträckning, 38 Node-prov och alla webbläsarprov är godkända. Slutet av standardsviten kördes separat efter två korrigeringar av provkoden. Med 144 klipp var medianen till första mätarutslag 1,30 s mot 1,61 s för 0.13.0 i samma simulerade profil. Spridningen var stor. Se [versionsgranskningen](GRANSKNING.md) för provresultat och begränsningar.
- `Najad-Studio-0.13.1-webb.zip` är verifierat mot `dist` (848 filer). `Najad-Studio-0.13.1-klassrum.zip` innehåller aktuell guide och sex lektionsfiler. Båda arkiven är kontrollerade med SHA-256.

## Återstående utrustningsprov på Chromebook

Öppna Ackordassistenten för första gången efter omstart med wifi avstängt. Jämför Rain Neon, Marimba Groove, ett delat notklipp och ett osäkert förslag på en fysisk Chromebook. Prova att ändra komp, spara, öppna och lyssna igen.

1. Prova på en enklare Chromebook med mikrofon, hörlurar och en verklig fil i appen Filer. Prova Skriv över efter minst tio sekunder, nekad behörighet och Spara som. Kontrollera Mina filer utan nät. Kontrollera att en bakgrundsflik återkommer till rätt låt när Chrome har frigjort minne.
2. Förbered omstartsprovet under Arkiv → Kontrollera enheten. Stäng alla fönster, stäng av wifi och starta om enheten. Kör grundkontrollen i samma profil, bekräfta omstarten och prova fil och mikrofon. Hämta rapporten, rensa markören och öppna en musikmall. Prova ChromeVox med Arkiv, ljudsökning, fokus och uppläsning av aktuella värden. Växla vy med tangentbord, spela in, spara och exportera WAV. Kontrollera utloggning och litet lagringsutrymme.
3. Prova Arturia MicroLab på dator och enklare Chromebook med wifi av och hörlurar med sladd. Jämför första ton, snabba figurer, ackord och tagning med och utan komp. Kontrollera återanslutning, positiv och negativ justering och en mikrofontagning som jämförelse. Prova även Försök igen med mus på en långsam enhet vid misslyckad offlineuppdatering. Prova lång inspelning, hög ljudbelastning och jämför instrumentklangen vid förlyssning med WAV i hörlurar. Förlyssningen följer samma filterekvation som exporten. En liten nivåskillnad kvarstår i 48 kHz-provet. Lyssna även efter skarvar i tempoanpassade loopar.
4. Mät första spelningen och minnesbelastningen i en vanlig profil med många unika ljud. Gränsen 256 MiB gäller enbart egna ljud i projektet. Prova snabba ackord, fokusbyte, viloläge och sista tonen före automatiskt stopp. En händelse som levereras efter att tagningen stängts kan fortfarande utebli.
5. Lyssna på Reverb vid växling, borttagning och återinsättning samt när flera effekter byter ordning. Kontrollera belastning och klang på spår med överlappande trummor och stereoinspelningar. De använder separata effektkedjor och komprimeras var för sig. Prova också tangentbord och skärmläsare i Beatmaker.
6. Prova att spara ett beat i en låt och använda det i en annan. Testa ett eget trumljud, trummix och återöppning från projektfil. Ett trimmat trumljud kan behålla hela originalfilen. Beskär i vågformseditorn före delning om material utanför utsnittet ska tas bort. På 1024 × 650 kan nederdelen i trummixen kräva rullning. Kontrollera vad som händer med Mina beats när profilen loggas ut.

Se [GitHub Actions](https://github.com/elementarpartikel/najad/actions) för testresultat per tidigare incheckning.
