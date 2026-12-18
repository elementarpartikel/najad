# Så fungerar Najad

## Från redigering till fil

- `src/main.tsx` samordnar studio, transport, dialoger och projektbyte. `music.ts` beskriver låten, spåren, klippen och ljudkatalogen. Positioner i tidslinjen mäts i slag och tonernas positioner i sextondelar.
- `timeline.tsx` visar högst 96 taktnummer kring den synliga delen. Alla klipp är kvar i dokumentet så att tangentbord, fokus och flermarkering fungerar även utanför den synliga ytan. Klipp och ljudrader återanvänds när deras innehåll är oförändrat. Händelser hämtar senaste verktyg och inspelningsläge efter varje uppdatering.
- `projectState.ts` håller aktuellt tillstånd och ångra/gör om. Varje ögonblicksbild behåller de ljud den använder. Urklippet håller egna referenser för inklistring. En historikpost kan därför fortfarande behöva en borttagen inspelning.
- `projectLimits.ts` samlar resursgränser och kontroller för tidslinjen. Äldre lokala låtar kan minska stegvis. `recovery.tsx` låter användaren öppna en separat kopia av valda spår eller klippdelar.
- `projectLock.ts` håller Web Locks. Vid byte tas mållåset före läsningen och det tidigare låset behålls tills målet godkänts. Vid omladdning väljs först flikens eget projekt i sessionStorage om det fortfarande finns. Annars används den gemensamma aktiva låten från IndexedDB. Om låten redan används vid start får den nya fliken arbeta med en separat kopia. En återöppnad bakgrundsflik ändrar inte den gemensamma starten.
- `storage.ts` lagrar lokala låtar, sammanfattningar, aktiva id:n, filkopplingar och historik i IndexedDB. `versions.tsx` skapar ögonblicksbilder. `projectFiles.ts` hanterar filväljare, behörighet, ändringar på disk och alternativa hämtningar. En lokal autosparning och en vald fil har olika livscykler. Filkopplingen kan lagra SHA-256 per MiB för att upptäcka konflikter med samma storlek och ändringstid.
- `profileList.ts` läser favoriter och avklarade övningar från localStorage och uppdaterar andra flikar via storage-händelser. Det här är två profillistor, separata från låtar och inlämningar.
- En `.najad`-fil innehåller NAJ1, längd, JSON och egna ljud. Kontrollera både läsning och skrivning vid formatändring. `archive` läser tillbaka resultatet före leverans. En ofullständig läsning får inte utlösa överskrivning.

## Ljud och undervisning

`audio.ts` samordnar Web Audio, förlyssning, uppspelning och WAV. `pattern.ts` och syntesarbetaren skapar instrumentljud. `stretch.ts` anpassar tempo och `vocal.worker.ts` bearbetar sång. `effects.ts`, `amp.ts`, `master.ts` och `curves.ts` hanterar signalvägen. Använd ljudklockan för musikaliska händelser. Vid förberedelse delar kopior av samma ljud på ett jobb. Högst fyra sådana jobb körs samtidigt och filavkodning kan överlappa syntes. Klippordningen bevaras när resultatet sätts samman.

`editor.tsx`, `score.tsx` och MIDI-importen delar tondata. Ändringar ska kunna återöppnas även efter omvandling mellan vyer. `teacher.tsx`, `classPilot.tsx`, `plans.ts`, `composition.tsx` och `academy.tsx` delar projektformatet med studion. Lägg till övningar utan att flytta sparade övningsindex.

## Installation och uppdatering

Vite bygger `dist`. `tools/assets.mjs` skapar bland annat ikoner och lokala syntklanger. `tools/offline.mjs` genererar en versionsbunden service worker från `tools/worker.js` och paketets innehåll. `src/offline.tsx` visar status och erbjuder reparation. Kontrollera både rotadress och underkatalog. Från 0.11.6 heter cachen `najad-v2-<hash>` efter registreringsadressen. En väntande 0.11.5 kan därmed aktiveras utan att radera den nya installationen. Städa först när det saknas andra väntande och installerande arbetare. Cachen identifieras med hela registreringsadressen och versionsnyckeln. Cachelagrade appfiler är skilda från elevens lokala projekt. Att rensa webbplatsdata kan ta bort båda.

## Resursanvändning och samtidighet från 0.11.8

- `waveforms.ts` begränsar läsning och avkodning för att rita inspelningar till två olika Blob-objekt samtidigt. Kopior av samma inspelning kan prenumerera på samma jobb. När sista lyssnaren försvinner tas väntande arbete bort. Bibliotekets färdiga vågformer behöver ingen avkodning. Vid dragning vet studion vilket spår som äger förhandsvisningen.
- `patternQueue.ts` håller två separata köer för syntes och tempoanpassning. Varje arbetstråd tar ett jobb i taget och släpps efter 30 sekunders inaktivitet. Resultatets kanaler skickas tillbaka med överföring av minnet. En stor källa eller ett stort resultat, en blockerad arbetstråd eller en tidsgräns kan ge lokal beräkning på huvudtråden. Uppspelningen inväntar både ljudsystem och förberedda klipp.
- Vid öppning av en befintlig låt hålls projektlåset före läsningen. Ett bekräftat lokalt val uppdaterar flikens id direkt och den gemensamma startnyckeln i en egen liten transaktion. Vid första sparningen av en ny låt krävs fortfarande en lyckad skrivning innan den blir flikens startval. Den vanliga ominläsningen skriver inget nytt låtinnehåll. Den första migreringen av det äldsta formatet skapar även fortsatt sammanfattningen.
- `tools/worker.js` köar kontroll och reparation så att en kontroll som tar bort trasiga svar avslutas innan reparationen fyller luckorna. En begäran om ny kontroll under reparationen får ett nytt resultat efteråt. Uppspelningens vanliga läsningar ur offlinecachen ligger utanför denna kö.

## Tid, nivåer och verifiering från 0.11.9

- `editorTransport.noteTime` använder ljudklockans position och utgångens latens. För en tidsstämplad händelse dras även väntetiden på huvudtråden av, beräknad med `performance.now()` och händelsens `timeStamp`. Händelser utan tidsstämpel använder aktuell ljudtid med samma latensavdrag. Detta gäller toner. Mikrofonens kompensation är separat.
- `valueAt` i `curves.ts` returnerar lagrat värde vid en kurvpunkt. Mellan två punkter begränsas interpolationen till intervallet mellan nivåerna. Reglerna för giltiga projekt vid lagring är oförändrade.
- Under uppspelning identifierar `audio.ts` spår med stereomaterial i förberedda ljudbuffertar. Ett rent monospår som använder Reverb får två panoreringsvägar med gemensamma styrvärden. Vid växling tonas den ena ned och den andra upp med tidskonstant 8 ms. `effects.ts` kan behålla det borttagna reverbet förbikopplat till nästa ombyggnad eller stopp. Detta påverkar varken låtens data eller filformatet. WAV fortsätter använda den ordinarie signalvägen.
- Kombinationsproven körs bara vid utveckling. `tools/model119.test.mjs` jämför redigeringen med en separat modell av musikens ordning. `tools/sequence119.mjs` jämför vyn och IndexedDB med förväntat resultat offline.

## Beatmaker och ljud från 0.12.0

- `src/sonic.ts` bygger poster för biblioteket från `src/sonic.json`. En nyckel med prefixet `sonic:` avser en FLAC i `public/sonic/`. `tools/sonic120.mjs` jämför filuppsättning, källuppgifter, Git-objekt, SHA-256, samplingsfrekvens och längd lokalt vid bygget. Service workern hanterar förhandslagring, återanvändning och kontroll med samma regler som andra FLAC-filer. Ingen hämtning från Sonic Pi sker i appen.
- `src/beats.ts` räknar i sextondelar och behåller den ursprungliga anslagstiden, även när den syns i en avrundad ruta. Takter är halvöppna intervall. Ersättning av en hel takt behåller övriga noter. `BeatTools` går via redigerarens vanliga commit och historik. Fröet används en gång vid knapptryckning. Låten lagrar resultatet som toner.
- `Mina beats` använder en lokal post per takt i webbläsarprofilen, med namn, taktart och toner. Lästa poster valideras. Upp till 32 takter får plats. Ingen inspelning, filkoppling eller projektidentitet ingår. Låtens applicerade slag är fristående från banken.
- `Sound.drums` kan även referera till egna ljud i `Song.assets`. `soundFiles` är gemensam för städning, urklipp och återställning. Ljudmotorns nyckel tar med identiteten hos varje refererad Blob. Förlyssningen håller högst en aktuell trumkälla per rad utanför den begränsade cachen.
- `Sound.drumPan` är fem värden i intervallet −1 till 1. Ett äldre klipp saknar fältet och spelar centrerat. Ljudmotorn genererar en extra kanal först när en hörbar rad panoreras. Båda kanalerna skickas i samma Float32Array, vänster först. När enbart en sådan trummix gör ett monospår till stereo använder `trackPan` fast kanalantal och en nivåkurva som följer spårets panorering. Den vanliga stereoingången används när stereoreverb eller kompressor är aktiv. Samma signalväg används vid uppspelning och WAV-export.
