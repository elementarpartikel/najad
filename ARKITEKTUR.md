# Så fungerar Najad

## Från redigering till fil

- `src/main.tsx` samordnar studio, transport, dialoger och projektbyte. `music.ts` beskriver låten, spåren, klippen och ljudkatalogen. Positioner i tidslinjen mäts i slag och tonernas positioner i sextondelar.
- `timeline.tsx` visar högst 96 taktnummer kring den synliga delen. Alla klipp är kvar i dokumentet så att tangentbord, fokus och flermarkering fungerar även utanför den synliga ytan. Klipp och ljudrader återanvänds när deras innehåll är oförändrat. Händelser hämtar senaste verktyg och inspelningsläge efter varje uppdatering.
- `projectState.ts` håller aktuellt tillstånd och ångra/gör om. Varje ögonblicksbild behåller de ljud den använder. Urklippet håller egna referenser för inklistring. En historikpost kan därför fortfarande behöva en borttagen inspelning.
- `projectLimits.ts` samlar resursgränser och kontroller för tidslinjen. Äldre lokala låtar kan minska stegvis. `recovery.tsx` låter användaren öppna en separat kopia av valda spår eller klippdelar.
- `projectLock.ts` håller Web Locks. Vid byte tas mållåset före läsningen och det tidigare låset behålls tills målet godkänts. Vid omladdning väljs först flikens eget projekt i sessionStorage om det fortfarande finns. Annars används den gemensamma aktiva låten från IndexedDB. Om låten redan används vid start får den nya fliken arbeta med en separat kopia. En återöppnad bakgrundsflik ändrar inte den gemensamma starten.
- `storage.ts` lagrar lokala låtar, sammanfattningar, aktiva id:n, filkopplingar och historik i IndexedDB. `versions.tsx` skapar ögonblicksbilder. `projectFiles.ts` hanterar filväljare, behörighet, ändringar på disk och alternativa hämtningar. En lokal autosparning och en vald fil har olika livscykler. Filkopplingen kan lagra SHA-256 per MiB för att upptäcka konflikter med samma storlek och ändringstid.
- `profileList.ts` läser favoriter från localStorage och uppdaterar andra flikar via storage-händelser. Favoriter ingår inte i projektfilen.
- En `.najad`-fil innehåller NAJ1, längd, JSON och egna ljud. Kontrollera både läsning och skrivning vid formatändring. `archive` läser tillbaka resultatet före leverans. En ofullständig läsning får inte utlösa överskrivning.

## Ljud och redigering

### Tonart för loopar i 0.14.0

`src/loopKey.ts` tolkar bibliotekets metadata. Automatiken väljer minsta förskjutning till projektets skala med bevarat dur eller moll. Vid sex halvtoner väljs nedåt. `Song.tonality` utan värde tillåter ett första automatiskt val i en tom låt eller med enbart trummor. Det uttryckliga valet `Ingen tonart` hindrar detta. `Song.autoLoops` styr nya ljudloopar och bibliotekets förhandslyssning. `Sound.loopPitch` kan vara `auto`, ett heltal från −12 till +12 eller saknas på äldre ljud. Vid ändring byts ljudbeskrivningen endast i det valda klippet. Import hämtar originalet från katalogen och bevarar det validerade valet.

`loopPlan` i `audio.ts` ger förhandslyssning, uppspelning, redigering och export samma ljudkälla. Originalfil, mållängd och halvtoner styr återanvändning i förberedelser och ljudcache. `stretch.worker.ts` sköter omsampling och tidsanpassning i samma kö. Huvudtråden kan använda samma beräkning om arbetstråden inte är tillgänglig. Äldre effektloopar utan val följer tidigare uppspelningshastighet. Märkta effektloopar med ett nytt val håller tonhöjd och tempo åtskilda.

`audio.ts` samordnar Web Audio, förlyssning, uppspelning och WAV. `pattern.ts` och syntesarbetaren skapar instrumentljud. `stretch.ts` anpassar tempo och `vocal.worker.ts` bearbetar sång. `effects.ts`, `amp.ts`, `master.ts` och `curves.ts` hanterar signalvägen. Använd ljudklockan för musikaliska händelser. Vid förberedelse delar kopior av samma ljud på ett jobb. Högst fyra sådana jobb körs samtidigt och filavkodning kan överlappa syntes. Klippordningen bevaras när resultatet sätts samman.

`editor.tsx`, `score.tsx` och MIDI-importen delar tondata. Ändringar ska kunna återöppnas även efter omvandling mellan vyer.

## Installation och uppdatering

Vite bygger `dist`. `tools/assets.mjs` skapar bland annat ikoner och lokala syntklanger. `tools/offline.mjs` genererar en versionsbunden service worker från `tools/worker.js` och paketets innehåll. `src/offline.tsx` visar status och erbjuder reparation. Kontrollera både rotadress och underkatalog. Från 0.11.6 heter cachen `najad-v2-<hash>` efter registreringsadressen. En väntande 0.11.5 kan därmed aktiveras utan att radera den nya installationen. Städa först när det saknas andra väntande och installerande arbetare. Cachen identifieras med hela registreringsadressen och versionsnyckeln. Cachelagrade appfiler är skilda från användarens lokala projekt. Att rensa webbplatsdata kan ta bort båda.

## Resursanvändning och samtidighet från 0.11.8

- `waveforms.ts` begränsar läsning och avkodning för att rita inspelningar till två olika Blob-objekt samtidigt. Kopior av samma inspelning kan prenumerera på samma jobb. När sista lyssnaren försvinner tas väntande arbete bort. Bibliotekets färdiga vågformer behöver ingen avkodning. Vid dragning vet studion vilket spår som äger förhandsvisningen.
- `patternQueue.ts` håller två separata köer för syntes och tempoanpassning. Varje arbetstråd tar ett jobb i taget och släpps efter 30 sekunders inaktivitet. Resultatets kanaler skickas tillbaka med överföring av minnet. En stor källa eller ett stort resultat, en blockerad arbetstråd eller en tidsgräns kan ge lokal beräkning på huvudtråden. Uppspelningen inväntar både ljudsystem och förberedda klipp.
- Vid öppning av en befintlig låt hålls projektlåset före läsningen. Ett bekräftat lokalt val uppdaterar flikens id direkt och den gemensamma startnyckeln i en egen liten transaktion. Vid första sparningen av en ny låt krävs fortfarande en lyckad skrivning innan den blir flikens startval. Den vanliga ominläsningen skriver inget nytt låtinnehåll. Den första migreringen av det äldsta formatet skapar även fortsatt sammanfattningen.
- `tools/worker.js` köar kontroll och reparation så att en kontroll som tar bort trasiga svar avslutas innan reparationen fyller luckorna. En begäran om ny kontroll under reparationen får ett nytt resultat efteråt. Uppspelningens vanliga läsningar ur offlinecachen ligger utanför denna kö.

## Tid, nivåer och verifiering från 0.11.9

- `editorTransport.noteTime` använder ljudklockans position och utgångens latens. För en tidsstämplad händelse dras även väntetiden på huvudtråden av, beräknad med `performance.now()` och händelsens `timeStamp`. Händelser utan tidsstämpel använder aktuell ljudtid med samma latensavdrag. Detta gäller toner. Mikrofonens kompensation är separat.
- `valueAt` i `curves.ts` returnerar lagrat värde vid en kurvpunkt. Mellan två punkter begränsas interpolationen till intervallet mellan nivåerna. Reglerna för giltiga projekt vid lagring är oförändrade.
- Under uppspelning identifierar `audio.ts` spår med stereomaterial i förberedda ljudbuffertar. Ett rent monospår som använder Reverb eller Kompressor får två panoreringsvägar med gemensamma styrvärden. Vid växling tonas den ena ned och den andra upp med tidskonstant 8 ms. `effects.ts` kan behålla det borttagna reverbet förbikopplat till nästa ombyggnad eller stopp. Detta påverkar varken låtens data eller filformatet. WAV fortsätter använda den ordinarie signalvägen.
- Kombinationsproven körs bara vid utveckling. `tools/model119.test.mjs` jämför redigeringen med en separat modell av musikens ordning. `tools/sequence119.mjs` jämför vyn och IndexedDB med förväntat resultat offline.

## Beatmaker och ljud från 0.12.0

- `src/sonic.ts` bygger poster för biblioteket från `src/sonic.json`. En nyckel med prefixet `sonic:` avser en FLAC i `public/sonic/`. `tools/sonic120.mjs` jämför filuppsättning, källuppgifter, Git-objekt, SHA-256, samplingsfrekvens och längd lokalt vid bygget. Service workern hanterar förhandslagring, återanvändning och kontroll med samma regler som andra FLAC-filer. Ingen hämtning från Sonic Pi sker i appen.
- `src/beats.ts` räknar i sextondelar och behåller den ursprungliga anslagstiden, även när den syns i en avrundad ruta. Takter är halvöppna intervall. Ersättning av en hel takt behåller övriga noter. `BeatTools` går via redigerarens vanliga commit och historik. Fröet används en gång vid knapptryckning. Låten lagrar resultatet som toner.
- `Mina beats` använder en lokal post per takt i webbläsarprofilen, med namn, taktart och toner. Lästa poster valideras. Upp till 32 takter får plats. Ingen inspelning, filkoppling eller projektidentitet ingår. Låtens applicerade slag är fristående från banken.
- `Sound.drums` kan även referera till egna ljud i `Song.assets`. `soundFiles` är gemensam för städning, urklipp och återställning. Ljudmotorns nyckel tar med identiteten hos varje refererad Blob. Förlyssningen håller högst en aktuell trumkälla per rad utanför den begränsade cachen.
- `Sound.drumPan` är fem värden i intervallet −1 till 1. Ett äldre klipp saknar fältet och spelar centrerat. Ljudmotorn genererar en extra kanal först när en hörbar rad panoreras. Båda kanalerna skickas i samma Float32Array, vänster först. När enbart en sådan trummix gör ett monospår till stereo använder `trackPan` fast kanalantal och en nivåkurva som följer spårets panorering. Den vanliga stereoingången används när stereoreverb eller kompressor är aktiv. Samma signalväg används vid uppspelning och WAV-export.

## Tillägg i 0.12.1

- `drumColumn` i `pattern.ts` används för visning och swing före det lokala taktstrecket. Taktlängden i sextondelar följer med i ljudjobbet och cachenyckeln. `timelineNotes` använder samma tid och radnivå. MIDI konverterar till 480 tick per fjärdedel först vid skrivning.
- `drumSources.ts` tolkar referenser av formen `user-<uuid>@<start>:<längd>` i 44,1 kHz. `drumFile` ger den ursprungliga tillgångens nyckel till urklipp, versionshantering och urval. Ljudcachen skiljer på olika utsnitt. En äldre ren filnyckel fungerar som förut. Själva ljudet begränsas till 55 125 sampel.
- `clipGain` används för trummix på tidslinjen och vid gitarrförlyssning. Den gemensamma effektkedjan för blandade spår i 0.12.1 ersattes i 0.12.3 enligt nedan. Vid liveändring av Reverb kan den övriga effektkedjan fortsätta arbeta.
- Beatmakers lokala historik sparar referenser till toner, radljud och mixvärden, utan kopior av ljudfiler. Ett sammanhängande reglagetag utgör ett ångrasteg. Steginmatningen för trummor går minst en ruta per tangenttryckning, även när två händelser kommer före nästa rendering.

## Omstart och filskydd i 0.12.2

- `deviceCheck.tsx` kör en aktiv kontroll av ljud, lagring och service worker. En tidigare godkänd kontroll blir ogiltig när offlinestatusen lämnar redo. Den snabba kontrollen jämför nycklar. Full kontroll läser och verifierar innehållet med högst tre samtidiga läsningar. Webbläsarens krav på innehållstyp för skript, CSS, SVG och HTML kontrolleras även om byten stämmer. En saknad paketfil vid hämtning varnar styrda fönster även när nätet kan ersätta filen.
- `pilotCheck.tsx` laddas vid appstart. Om webbläsaren signalerat nät under sidans livstid kan samma sida inte bekräfta en ny offlinestart. Markören `pilot:restart` i IndexedDB innehåller appversion, tid och från 0.12.3 ett slumpvärde från det dokument där provet förbereddes. Samma dokument underkänns oavsett klockjustering. Vid bekräftelse läses markören igen, jämförs med tidigare värde och måste vara yngre än 24 timmar samt äldre än dokumentets tidsursprung. En markör delas av profilens flikar. Inga projekt eller ljud används som provdata. Bekräftelsen hör till en grundkontroll och lagras bara i den öppna enhetskontrollen.
- `useProjectFiles` får bekräftelse från samma flöde som markerar den aktuella låten som lokalt sparad. Vid fördröjd eller nekad lokal skrivning ligger den nya filkopplingen kvar i fönstret. Först när låten finns lokalt kan den nya kontrollsumman sparas med den. Att avbryta filväljaren respektive skrivningen är olika händelser.

## Sparning och ljud i 0.12.3

- `useProjectFiles` skapar en ny identitet per redigering, även när Ångra återvänder till ett tidigare objekt. `persisted` kontrollerar identitet och projekt innan en avslutad skrivning kan ge sparbesked, uppdatera flikens projekt eller spara en väntande filkoppling. Samma regel styr skyddet när fönstret stängs. En ny räddningsfil vid kvotfel hör till just den redigeringen. Vanliga öppnade filer och orörda flikkopior behåller sin koppling till första lokala sparningen.
- `tools/worker.js` lämnar en lokal varningsmarkör i aktuell cache vid läsfel. Försök igen läser högst tre filer samtidigt, hämtar ersättningar vid behov och läser tillbaka dem. Lyckad reparation tar bort markören. Den ingår aldrig i förteckningen över appfiler.
- `audio.ts` startar beredning innan ljudenheten skapas i samma användarhändelse. `runningDevice` kräver aktiv enhet och ger återstarten högst sex sekunder. Efter beredningen kontrolleras enheten igen. Äldre förlyssningar kan varken starta eller avbryta ett nytt val.
- Mixern bygger en signalväg för mono och trummor och en för inspelad stereo när båda förekommer i de ljud som ska spelas. Varje väg bearbetar ljudet före spårets panorering. Nivå, kurvor och effekter styrs från samma spår och utgångarna summeras före mätning. Ingen extra avkodning krävs för att identifiera kanalerna. Spår med bara en kategori har en väg.
- `effects.ts` behåller processorer per effekttyp. Projektläsaren tillåter en av varje typ. Vid snabba flyttar kan den tidigare processorn ligga kvar under uttoningen i högst 80 ms på ljudklockan. Återstående förbikopplingar städas vid omkoppling eller stopp. Därmed kan Delay behålla sitt tillstånd när en annan effekt byter plats.

## Frivilliga enhetsprov från 0.13.0

- Arkiv → Kontrollera enheten öppnar en egen dialog. `deviceCheck.tsx` samordnar grundkontroll och de två frivilliga proven. Varje frivilligt prov har fyra lägen, ej genomfört, pågår, lyckat eller misslyckat. Medan ett prov pågår är övriga prov och hämtning av rapport spärrade. När enheten börjar mäta mikrofonen stoppas eventuell kvarvarande bas från grundkontrollen.
- `pilotFile.tsx` skapar en separat låt med tre toner och använder `archive` och `openArchive`. Den förväntade filen ligger tillfälligt i komponenten. Filstorleken jämförs före läsning och alla byte före tolkning. Nya klipp-id och spår-id skiljer provomgångarna åt. En annan lokal kopia av samma fil accepteras. Den normala vägen som aktiverar, kopplar och sparar ett projekt används aldrig. Ett sekvensnummer ogiltigförklarar sena läsningar vid avbrott, flikbyte eller efter 15 sekunder.
- `pilotMic.tsx` begär åtkomst först vid knapptryckning. Den använder en egen AudioContext och en analysnod utan koppling till högtalare. Sedan 0.13.1 använder provet samma mikrofoninställningar som inspelning och stämapparat. Efter 300 ms uppvärmning används medianen av 20 bakgrundsmätningar. Fyra mätningar inom en sekund måste överstiga både dubbla medianen och 0,008. Nivån visas i decibel. Åtkomst har 15 sekunders tidsgräns. Efter beviljad åtkomst får ljudet fyra sekunder att starta. Taltiden är tio sekunder från uppmaningen. Vid döljning, avbrott, avslut eller byte av webbläsarflik stoppas spåren och ljudkontexten stängs. Om åtkomst beviljas senare stoppas även den strömmen.
- `pilotCheck.tsx` skapar rapporten av fasta textval och appversion. Enbart grundkontrollen krävs för att kunna dokumentera även ett misslyckat prov. De frivilliga proven lagras aldrig i IndexedDB. I `storage.ts` jämförs markörens tid, start-id och version med det senast lästa värdet före rensning eller ersättning i samma skrivtransaktion. Även återläsningen ingår i samma transaktion. Vid konflikt visas det aktuella värdet. Om transaktionen avbryts behålls det senast kända läget. Andra flikar uppdateras när de själva gör ett provsteg.

## Ackord och tonartsinformation i 0.14.1

`composition.tsx` subtraherar projektets transponering när en följd skapas. `patternTitle.ts` jämför de lagrade symbolernas intervall och bastoner med noterna per takt och visar dem i den klingande tonarten. Tidslinje, klipprubrik, pianorulle och noteditor använder samma beräkning. Vid sparning använder de båda editorerna `editedPattern`. En ändrad ordning på samma toner tar inte bort en tonartsuppgift.

`audio.preview` kan ta klippets längd och förskjutning i slag. Källans start och längd beräknas i buffertsekunder, nivåkurvan i uppspelad tid. `stretch.ts` tonar även kanterna när tonhöjdsändringen i sig ger exakt begärd längd. Råbufferten förblir orörd.

## Arbetsyta och kompatibilitet i 0.15.0

- `toolDock.tsx` definierar namn och synlighet på verktygen. Enkelt läge ändrar arbetsytan i samma projektsession. Inställningen najad-simple har företräde framför det tidigare profilvalet najad-student. Inga steg eller resultat förs över. Musikmallarna i `composition.tsx` skapar vanliga spår i nya projekt.
- `legacy.ts` känner igen fältet lesson även om det inte längre finns i typen Song. Behåll markören vid läsning tills projektets identitet, filkoppling och namn har hanterats. musicCopy tar bort hela fältet och väljer ett nytt namn. En vanlig låt behåller sin identitet. Läsare av äldre historik, projektlistan och återställning måste följa samma regel. Filformatet NAJ1 är oförändrat.
- Användarens eget innehåll bevaras. Automatisk radering av äldre lokala låtar och profiluppgifter ingår inte. Nya projektfiler ska sakna det äldre fältet även vid export från versionshistoriken.
- Guidens adress pilot.html och provmarkörens lagringsnyckel är bakåtkompatibla. Offlinepaketet innehåller den nya guiden. App och presentationssida byggs separat.

## Offline och tangentbordsstöd i 0.15.1

- I `tools/worker.js` öppnar complete cachen via dess namn och jämför varje förväntad adress med inventeringen. Samma kontroll används vid snabbstart och som sista steg efter installation, reparation och fullständig verifiering. När en enskild ljudfil kontrolleras behövs ingen inventering. Innehållstyp kontrolleras även när skript och andra typkänsliga resurser hämtas ur cachen.
- `src/components.tsx` hanterar sökfält, stängning och återgång till knappen Ljud när fokus är inne i biblioteket. `src/libraryKey.css` ger resultatlistan utrymme även när filtren behöver rullas. `src/main.tsx` skiljer Escape i Arkiv från Escape på tidslinjen. Reglagens värden och projektets namn anges i tillgängliga beskrivningar för knappar med fasta namn.
- `src/legacy.ts` jämför titeln med äldre automatiska kopieringsnamn i flera led, inklusive avkortning vid 84 och 90 tecken. Användarens egna titlar kan också råka motsvara något av dessa namn. Originalets titel är oförändrad.

## Instrument och MIDI i 0.16.0

- `audio.ts` förbereder högst fem närliggande samplingsfiler eller fem trumslag med två samtidiga jobb via ordinarie cache. Vid byte rensas den väntande kön. Egna ljud förbereds bara för WAV upp till 2 MiB. Övriga egna ljud hämtas lokalt vid behov. `press` startar varma röster direkt och kontrollerar tangentsläpp och session efter väntan. `live.ts` skapar tre oscillatorer per klassisk ton. Klang för trummor läggs på vid uppspelning i editorn, vilket gör att reglaget kan dela samma grundljud.
- `midi.tsx` skiljer fysisk tangent och kanal från klingande ton. Två kanaler kan hålla en ton, varje kanal har egen pedal. Frånkoppling, dolt fönster och fokusförlust släpper röster. Tangentmarkeringar samlas per bildruta. `midiAdjustment.ts` håller den lokala inställningen. `editor.tsx` läser den vid start med ansluten ingång.
- Ljudklocka och händelsens tidsstämpel ger tiden i sextondelar. `take.ts` hanterar nedtryckning och avslut per ton och inmatningssätt, klippgränser, sammanfogning och kvantisering. Samma flyttalstid används före och efter ett varv i ett klippt mönster. Bara de visuella uppdateringarna väntar på bildrutan. `editor.tsx` sparar en historikpost för hela tagningen, inklusive föregående längdval. Mönstret förblir ett lokalt utkast tills det godkänns i panelen.

## Gränser mellan inmatning, medhörning och tagning i 0.16.1

- `useMidi` håller den valda portens id även när den saknas. Lyssnare och klingande toner byts med instrumentet. Portens livslängd och pedalstatus per kanal hanteras separat. Vid avslut anropas portens `close()`. En annan kanals pedal kan fortfarande äga en omspelad ton. `Keyboard` i `components.tsx` bokför vilka fingrar, bokstavstangenter och knappaktiveringar som håller en tangent.
- `editorTransport.noteTime` använder en gemensam uppskattning av ljudutgångens fördröjning från första anslaget inom starttoleransen. Väntan på huvudtråden räknas fortfarande av per händelse. `Take` jämför den automatiskt kompenserade tiden med inräkningens slut innan extra MIDI-justering får flytta en ton. En tidig ton som hålls in på slag ett räknas fortfarande inom den sista halva sextondelen.
- `audio.ts` använder ett valobjekt per trumrad så att A → B → A ger en ny identitet. Avkodningens sena förlyssning hör till den gamla identiteten. Transporten jämför aktuellt ljud innan den schemalägger ett sent slag eller rapporterar ett läsfel. Ett redan schemalagt slag inom den korta framförhållningen kan fortfarande höras. Avklingande och aktiva röster delar samma kapacitet.

## 0.16.2 · Ägande av original och inspelningstid

- `protectSource` i `projectLock.ts` tar ett delat lås under startläsningen. Vid automatisk musikkopia följer det med till Studio medan redigeringslåset flyttas till kopians nya id. `deleteClosedProject` kräver båda låsen exklusivt i samma ordning. `files.persisted` kontrollerar att både projekt och ändring fortfarande är aktuella innan skyddet släpps. En manuell filhämtning räcker inte.
- `editorTransport.startNote` räknar fram tidpunkten och låser ljudutgångens fördröjning först när `Take.down` godkänt anslaget. Det ersätter den separata startgränsen i transporten. Händelsens kötid räknas av vid varje anslag och släpp. Varje hållen ton bär sin egen justering. Stopp under inräkningen bedöms före extra MIDI-justering.
- `usePanelFocus` håller Escape och återgång till öppningsknappen inom rätt panel. Vid ljudprov avgör instrumentets identitet om ett sent fel fortfarande är relevant. Tangentsläpp spärrar själva ljudstarten.

## 0.17.0 · Ackordassistenten

- `tools/harmonyData.mjs --generate` läser lokala OGG-filer i en isolerad Chrome-profil utan nät. Två Hann-fönster per fjärdedelsslag, Goertzel vid 8 kHz och toppar för enskilda halvtoner ger 12 tonklasser och 12 basvikter per slag. Kanalernas energier summeras före viktning. `src/harmonyData.json` innehåller 1 968 rader grupperade efter fil-id. `--check` verifierar dessa värden, ljud, kataloguppgifter och analysfunktion mot `tools/harmonyData.sha256`. Vid ändrad katalog eller analysfunktion, granska nya profiler och uppdatera testerna.
- `composition.tsx` laddar `HarmonyAssistant.tsx` först när vyn väljs. Vite delar av koden, profilerna och stilen. `tools/offline.mjs` tar med dem även om användaren aldrig öppnat assistenten online. Inga analysresultat eller profiler skrivs i användarens projekt.
- `harmony.ts` väger de delar av slagen respektive tonernas längd och anslag som överlappar klippets aktuella takt. Vid varv delas intervallet vid mönstrets gräns. `loopShift` och `transpose` ger den klingande tonhöjden. En exakt notbild kan stödja tre- och fyrklanger, brutna figurer bedöms försiktigare. För inspelade loopar vägs tonernas täckning, bas, svagaste ackordton, tonart och avståndet till nästa kandidat in. Samma intervalltabell används av rubrikkontrollen i `patternTitle.ts`, där ett streck motsvarar en tom takt.
- `previewHarmony` och övrig förlyssning använder samma avbrytbara ljudjobb. De förberedda källorna schemaläggs samtidigt utan separat renderad stereomix. Källklippet har sin egen förskjutning, kompet börjar på noll. Längden anges i projektets slag och omvandlas separat för varje ljudbuffert. Tillägget via `add` behåller avsnittets start och längd. `makeChords` tar bort projektets transponering en gång vid notgenerering för både lyssning och sparning.

## 0.17.1 · Tillstånd och livslängd

- `Chords` läser assistentmodulen med dynamisk import. En effekt släpper sena svar vid byte eller stängning. Modulen kan användas igen i en ny dialog efter ett hämtningsfel. Förslagen och användarens val lagras separat. `HarmonyAssistant` har en Map med klippet som nyckel, sidans start och bara de manuella avvikelserna. Tom sträng är en vald paus.
- `source` skickar förlyssningens signal vidare till bibliotekshämtningar och trumljud. Väntande förfrågningar från samma prov delas i den befintliga jobbtabellen. Kontroller före och efter avkodning håller avbrutna ljud utanför cachen och skiljer avbrott från fel som bör kontrolleras av service workern.
- `verifiedChords` tar med varje takt som tonen överlappar. Om tonhöjden måste begränsas till MIDI-området skiljs visningstexten från namnet som sparas. När en tonart inom området väljs igen kan den ursprungliga symbolen verifieras på nytt.

## Lokal ljudanalys från 0.18.0

- `HarmonyAssistant.tsx` skiljer egna ljud med tillhörande projektfil från notmönster och förberedda biblioteksprofiler. `AnalysisPanel.tsx` håller aktivt jobb och visar resultat. `recordingAnalysis.ts` räknar om klippets position i ursprungligt låttempo till ett utsnitt i 44,1 kHz. Den använder samma avkodare som uppspelningen. Analysjobb väntar i turordning på avkodning. Ett påbörjat `decodeAudioData` måste bli klart även vid avbrott. Avbrutna köposter hoppas över.
- Gränser kontrolleras före avkodning med projektets längduppgift och filens storlek. Efteråt kontrolleras verklig längd, antal kanaler och antal rutor. Felaktiga längduppgifter kan därför belasta avkodaren. Utsnittet kräver högst 31 752 000 byte för överföring av två kanaler. Avkodad buffert, arbetsminne och övrigt projekt tillkommer. `copyFromChannel` skyddar uppspelningens buffert när utsnittet överförs till `analysis.worker.ts`. Tråden avslutas vid svar, fel, avbrott eller efter 30 s. Tidsgränsen gäller arbetstråden.
- `pulse.ts` mäter anslag i tre frekvensområden, jämför perioder och bedömer hur väl de följer en fast puls. `chroma.ts` samlar tonstyrka och bas per tiondels sekund ur ett fönstrat spektrum. Kanalerna behandlas så att motfas inte släcker tonerna. 24 dur- och molltonarter jämförs. `recordedBar` i `harmony.ts` väger profilrader efter överlapp med takten och använder assistentens ackordstolkning. Ändringar i slag, tempo och tonart återanvänder profilen.
- I förlyssningen motsvarar ett slag i en egen ljudfil 60 delat med valt BPM sekunder. Hastigheten förblir 1. Vid infogning används `tempo` på låten först om tempot ändrats. Kompets start räknas från källklippets nya position med tillägg för första slaget och sidans takter. En enda projektändring sparas.

## 0.18.1 · Ljudets tonart och sparad Auto-referens

- `src/loopCorrections.json` anger tidigare och rättad tonart per fil-id. `tools/catalog.mjs` jämför mot källnamnet när katalogen skapas. I `src/collection.json` ligger den nya tonarten. Ändringar i ljudkatalogens tonarter kräver även kontroll av tonprofilerna med `node tools/harmonyData.mjs --generate`. I 0.18.1 ändrades bara kontrollsumman, själva tonprofilerna är identiska.
- `loopKey.ts` slår upp rättad tonart för original, tonartsfilter, första loopens tonart och klippets hörbara tonartsnamn. `loopShift` utgår i äldre Auto-klipp från den tidigare referensen. För åtta kända fil-id:n skiljer sparat `sound.key` äldre Auto från nytt. Vid saknad tonartsuppgift och Auto antas tidigare referens. `restoreLoop` i filinläsningen använder endast katalogens kända värden. Lokala låtar och versioner går genom samma beräkning direkt på lagrade klipp.
- `withLoopPitch` används för nya loopar, uttrycklig anpassning av äldre klipp och byte i dialogen. **Behåll tidigare Auto** behåller samma ljudobjekt. Nytt val av **Auto** lagrar rättad referens. Manuella halvtoner räknas alltid från själva ljudfilen. Tidiga effektloopar utan val följer fortfarande äldre hastighetsregler.
- Vid en eventuell ytterligare rättning av samma fil måste varje tidigare referens fortfarande kunna identifieras. En enkel ersättning av det första paret vore inte tillräcklig.
- Vid avslutad analys får resultatrubriken fokus om startknappen fortfarande har fokus när den försvinner. Webbläsaren kan då rulla in rubriken i bild. Om användaren redan har valt ett annat fält behåller det fokus. Efter val av tempo flyttas fokus till tempofältet.

## 0.18.2 · Gränser mellan analys, redigering och ljudstart

- `harmonySource` avgränsar stöd för notklipp, `ownRecording` för ljudfiler i projektet. Samplerklipp har ingen känd relation mellan MIDI-ton och klingande ton. `analyzeHarmony` tillämpar halvslagsgränsen enbart på biblioteksljud. `recordedBar` kräver minst 100 ms underlag. För vanliga notmönster styr låtens tonart vid likvärdiga förslag.
- `HarmonyAssistant` håller högst tre analysprofiler. Sidläge och explicita val ligger separat per klipp och numeriskt par av tempo och första slag. Högst åtta indelningar med ändringar eller sidläge sparas per klipp i dialogen. Samma jämförelse mot aktuellt förslag styr visning, förlyssning och infogning. Det sparade projektformatet är oförändrat.
- `clipKeyLabel` samlar tidslinjens och verktygsradens märkning. `compatibleLoop` skiljer automatiskt transponerade melodimönster från ljud med fast källtonart. `maxTracks` tillämpas vid redigering och slutlig infogning.
- `runningDevice` kontrollerar att ljudklockan har startat. Ljudredigering, sång och gitarr måste dessutom kontrollera att begäran ännu är aktuell efter väntan. `usePanelFocus` sparar verklig öppnare vid varje ny effektbegäran. Avbruten dragning i noteditorn fångas på fönsternivå så ett vanligt fokusbyte mellan reglage kan ske inom samma ångrasteg.
- `overview` kompletterar listan vid saknat info:legacy med en tillfällig sammanfattning av posten song. Tidsstämpeln 0 visas som Äldre projekt. Ursprungsposten och active lämnas ifred.

## 0.18.3 · Anslag, tempo och kopior

- `press` i audio.ts skiljer tangentsläpp från avbrott. Engångsslag kontrollerar fortfarande instrumentets och trumradens identitet efter avkodning. Äldre oschemalagda slag ogiltigförklaras av explicit stopp.
- `recordingAnalysis.ts` skickar bara tempo och taktart som extra projektuppgifter till analysens befintliga arbetstråd. `detectPulse` använder 90/BPM sekunder mellan huvudbetoningar i 6/8, annars 60/BPM. Svag rytmisk evidens och möjliga alternativa indelningar ger osäkert förslag. `BeatStrip` visar sex åttondelar per takt i 6/8. Befintlig modell för komp och inspelning räknar fortsatt tre fjärdedelar per sådan takt.
- Vid öppning av äldre lokalt projekt via `switchProject` tas det delade raderingsskyddet inne i `lockProject` före byte till kopians id. Vid avbrott frigörs det tillfälliga skyddet i finally. Efter byte följer skyddet samma livscykel som vid start. `persisted` kontrollerar både projekt och aktuell ändring.
- Effektpanelen följer den berörda effekten om en fokuserad kontroll tas bort eller spärras. När det saknas ett synligt alternativ används sökfältet. På tidslinjen flyttas förlorat fokus till ett klipp på samma spår eller Lägg till spår. I historiken används kvarvarande tillgänglig knapp.
