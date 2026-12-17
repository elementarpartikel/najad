# Granskning av Najad Studio 0.10.3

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
