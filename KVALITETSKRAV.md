# Kvalitetskrav för Najad Studio

## Vid en rättning

1. Beskriv användarens förväntade resultat. Försök framkalla felet på den berörda versionen i en isolerad profil. Skilj mätning, kodgranskning och antaganden åt.
2. Gör ett motprov med normal användning. Vid fördröjda operationer, stäng dialogen, byt låt eller öppna en andra flik. Kontrollera vilket projekt och vilken fil som faktiskt ändrats.
3. Lägg till ett automatiskt prov där det går. Spara och öppna igen. Kontrollera ljud, toner, längd och bevarade kommentarer när de berörs. Vid betydande förändringar ska någon annan granska lösningen innan huvudagentens slutkontroll.
4. Redovisa eventuella kvarstående fel och vilken utrustning som faktiskt användes. Ett simulerat mikrofonprov säger inget om drivrutiner eller rundgång på den aktuella enheten.

Följ [FYND.md](FYND.md). Låt en annan granskare pröva en alternativ förklaring med en kontroll som kan avslöja ett fel i själva provet. Vid ett misslyckat kombinationsprov sparar du startvärde, steg och kortaste kända följd. Lägg till ett fast prov och behåll kombinationsprovet.

### Upprepa ett kombinationsprov

- `node --test tools/model119.test.mjs` provar 128 startvärden med 64 steg vardera. Sätt miljövariabeln `NAJAD_SEED` till exempelvis `119` för ett enda startvärde. Ta bort variabeln före en fullständig körning.
- `node tools/sequence119.mjs --seed=119 --steps=100` kör i Chrome med nätet avstängt. Kontrollera att det öppna projektet, klippen, sparade data och vyn stämmer efter varje steg.
- `node tools/record119.mjs` kontrollerar inspelning under belastning och fördröjda händelser. `node tools/reverb119.mjs` mäter ändringar i ljudet när effekten växlas. Samtliga ingår i `npm test`.

- `node --test tools/beat120.test.mjs`, `node tools/class120.mjs` och `node tools/ownDrums120.mjs` ingår i `npm test`. Kontrollera sena slag, delad takt, taktartsbyte, sparade beats, hörbar kanal och återläsning efter att originalklippet raderats. Kör även `node tools/class120.mjs --slow` för liten skärm och CPU-broms. `tools/reverb119.mjs` jämför mono före och efter panorerade trummor med olika spårpanorering, effekter och automation.

- `node tools/editor121.mjs` provar tät steginmatning, kitbyte, mixhistorik, Ctrl+A, delade takter, pianorulle och ingångsnivå vid gitarrförlyssning. Jämför med sparad 0.12.0 via `--old`. `node tools/landing121.mjs` provar huvudsidan utan bildrutor och vid omstart av ljudet. Båda ingår i `npm test` tillsammans med `node landing/verify.mjs`.
- Använd `waitUntil` från `tools/waitUntil.mjs` för asynkrona villkor som Web Locks eller IndexedDB i Chrome. Playwrights `waitForFunction` kan fortsätta på ett löfte som senare ger falskt. Prova att ett falskt svar faktiskt stoppar testet.

- I 0.12.2 ingår `tools/offline122.mjs`, `tools/save122.mjs` och `tools/pilot122.mjs` i standardprovet. Jämför de två första mot sparad 0.12.1 med `--old`. Prova också en avbruten filväljare, en lyckad sen skrivning, en ändrad provmarkör, oförändrade projektdata, felrapport och återanslutning efter godkänd omstart.

- Från 0.12.3 kontrollerar `tools/save123.mjs` både projektets innehåll och filen efter ångra, sena sparbesked och avbrutet byte. `tools/review123.mjs` provar ljudstart, klockjustering och snabba tonföljder. Båda använder `--old` för jämförelse mot 0.12.2 i `checks/version-0122`. `tools/offline122.mjs --before` använder samma webbpaket. För `tools/reverb119.mjs --old123` behövs motsvarande källor i `checks/base123/src` och versionens package.json i `checks/base123`. Kör utan flaggor för nuvarande version.

- I 0.13.1 provar `tools/save131.mjs` ett projektbyte fram och tillbaka med försenad respektive nekad filkoppling. `tools/pilot131.mjs` provar fokus, kontrast, gitarr utan ljudenhet, avbrutna markörtransaktioner och konkurrerande rensning. Använd `--old` med en sparad 0.13.0 i `checks/version-0130` för motprov.
- I 0.13.0 provar `tools/pilot130.mjs` samtidiga enhetsprov i olika flikar, rapport med frivilliga moment överhoppade, tangentbordsfokus och visning i 1024, 768 och 480 pixlars bredd. Kör med `--old` för att visa felet med rensning i `checks/version-0130`. `tools/file130.mjs` jämför nedladdad fil, äldre prov, ändrade byte, olämplig filstorlek och lokala projekt före och efter. `tools/mic130.mjs` använder en syntetisk ljudström och provar nekad och sen åtkomst, tystnad, ton och avbrott. Alla tre ingår i `npm test`.

## Jämförelsebyggen och arkiv

- Med webbpaket menas det färdiga innehållet i `dist`. Vanliga byggen och slutprov kräver ingen ZIP. Skapa ett ZIP-arkiv endast vid beslutad publicering, för en särskilt utvald milstolpe eller på uttrycklig begäran. Arkivering ger inget tillstånd att publicera.
- Innan `dist` byggs om, kontrollera utgångsversionen och vilka jämförelser som ska köras. Använd befintligt verifierat underlag. Om det saknas, kopiera föregående färdiga bygge direkt till en ledig mapp, exempelvis `checks/version-0211` för 0.21.1. Lägg `index.html` och `sw.js` direkt i mappen. Spara även de källor, paketfiler och bygginställningar som föreproven behöver, exempelvis i `checks/src-0211`. Behåll äldre provs särskilda sökvägar.
- Jämför sökvägar och SHA-256 med originalet innan du bygger om. Skriv inte över tidigare provunderlag vid avvikelser. Om en äldre version bara finns i ett arkiv, bevara det tills motsvarande kopia har verifierats. När ett separat ZIP-arkiv beställts, kontrollera dess innehåll mot `dist` på samma sätt.

## Vid ett nytt webbpaket

I 0.14.0 ingår `tools/keys140.test.mjs`, `tools/audio140.mjs` och `tools/key140.mjs` i `npm test`. Kör även `node tools/key140.mjs --slow --screens` mot slutbygget. Provet mäter tonhöjd i ljuddata, jämför med originalet och kontrollerar både ett manuellt och ett automatiskt exemplar av samma ljud. Prova uppgradering med `node tools/upgrade.mjs 0.13.1` från bygget i `checks/version-0131`.

Utgå från projektroten med Node 24 eller senare, installerade beroenden och lokal Chrome. Kör mot det färdiga bygget. Använd separata testprofiler. Stäng en testserver före ett nytt prov på samma port.

| Prov | Godkänt resultat |
| --- | --- |
| `npm run build` och `npm test` | Typkontroll och byggsteg passerar. Enhetsprov, ljud och projekt, redigering, fel vid installation, fliklås och sparning fungerar. Testa även samtidig reparation, återanvändning av filkoppling, delade notklipp och vågformer. Vid 32 olika inspelningar får högst två avkodningsanrop överlappa vid ritning av vågformer. Kontrollera att alla laddas. |
| `node tools/cold-start.mjs` | När Chrome och servern stängts kan Chrome starta med nätet avstängt, läsa provmarkören, öppna en gammal låt, lägga till ljud och spela. Bekräfta ljudet i hörlurar separat. |
| `node tools/upgrade.mjs 0.16.2` och `node tools/upgrade.mjs 0.18.2` | Använd byggena i `checks/version-0162` respektive `checks/version-0182`. Kontrollera projekt, vyval, guide och uppspelning efter uppdatering och omstart offline. |
| `node tools/stability.mjs --slow` och `node tools/bench.mjs --large --production` | Två rapporterade kärnor, fyrdubblad CPU-bromsning. Spelklocka, mätare och filhantering fungerar. Använd `--runs=3` för upprepade prov. Jämför första startanropet, första uppmätta signalen och knappens namnbyte separat för både första spelning och omspelning. Avläsningarna väntar på webbläsarens bildruta och kan missa korta attacker. Ljudlatensen i hörlurarna kräver en egen mätning. Använd `--baseline` tillsammans med `--large --production` för den sparade 0.13.0 i `checks/version-0130`. Lägg till `--mixed` för trumklipp och stereo i varje spår med Delay och Kompressor. Provet räknar även antalet aktiva kompressorer. |
| `node tools/device.mjs`, `node tools/templates.mjs`, `node tools/arrangement.mjs` | Enhetsprov, tillgänglighet, musikmallar, MIDI, låtdelar, text och mastering fungerar offline. |
| `node tools/stage.mjs`, `node tools/stretch.mjs`, `node tools/studio.mjs`, `node tools/performance.mjs`, `node tools/production.mjs`, `node tools/harbour.mjs` | MIDI, noter, inspelning, ljudbearbetning, automation och lokala projekt klarar respektive kontroll. |

Kör `npm run test:studio` för belastnings- och enhetsproven samt studioproven utom `stage.mjs` och `stretch.mjs` som körs separat. Jämför guiden i public/pilot.html med dist/pilot.html. Kontrollera före en framtida incheckning att alla nya källfiler och prov finns med. Bygg och kör testerna i en ren kopia före publicering.

Kontrollera att testprofilen inte använder användarens projekt. Kontrollera webbpaketets sökvägar och SHA-256 mot det byggda innehållet. Skilj på lokal verifiering, fjärrkörning och prov på fysisk enhet. Använd [offlineguiden](public/pilot.html) för den sista delen.

Från 0.14.1 ingår `tools/chords141.mjs`, `tools/data141.mjs` och `tools/ui141.mjs` i `npm test`. De kan jämföra med ett sparat bygge i `checks/version-0140` via `--old`. `node tools/chords141.mjs --example` sparar även projekt och WAV i checks. Prova uppgradering med `node tools/upgrade.mjs 0.14.0`. På Chromebook, lyssna på Rain Neon och Poly Pluck tillsammans, dela en takt, kontrollera start och stopp i Enkelt läge och öppna projektet igen utan nät.

## Musikprojekt och arbetsyta från 0.15.0

- Kör `tools/legacy150.test.mjs`, `tools/legacy150.mjs` och `tools/simple150.mjs` via npm test. Kontrollera separat filnamn, id, koppling, originalets byte, bevarat musikmaterial och frånvaro av äldre fält. Prova att avbryta och att spara ett vanligt projekt till den kopplade filen.
- Kör `node tools/simple150.mjs --slow --screens`. Prova tom tidslinje, byte av vy utan projektbyte, musikmall, uppspelning och export med servern avstängd. Kontrollera bilderna och tangentbordsfokus. Kör om på en enklare Chromebook med wifi avstängt.

## Motprov för 0.15.1

Spara 0.15.0 under checks/version-0150. Kör följande prov med --old mot det bygget och utan flagga på den aktuella versionen via npm test.

- `tools/access151.mjs` provar sökning, Tab, fokus vid stängning och minst en användbar träff även vid 512 × 325 med stor text och hög kontrast.
- `tools/navigation151.mjs` provar Arkiv, Escape och markering samt beskrivningarna i Chromes tillgänglighetsträd före och efter låtbyte. Prova också med ChromeVox på en fysisk enhet.
- `tools/offline151.mjs` tar bort ett redan läst ljud mitt under kontrollen och byter innehållstyp på en modul i en isolerad testprofil. Kontrollera varning, reparation, omstart utan nät och en väntande uppdatering.
- `tools/legacy150.test.mjs` ska även klara äldre titlar med flera kopieringssuffix. `tools/maintenance118.test.mjs` simulerar förlorade cacheposter vid reparation och byte av cache under kontroll.

## Motprov för 0.16.0

- Kör `node --test tools/take160.test.mjs` och `node tools/take160.mjs --screens`. Kontrollera ångring av längd, automatisk längd, negativ och positiv justering, tangentbord och MIDI samtidigt, hörbart område i delade klipp, tom ersättning, inräkning, pålägg och sista ton. Jämför inspelade toner och anslagsstyrkor efter export. Kontrollera ackord över rutnätets mittpunkt och två intilliggande trettiotvådelar vid 200 BPM.
- Kör `node tools/live160.mjs` med pausad avkodning, `node tools/live160signal.mjs` för klassiska instrument och trummor och `node tools/midi160.mjs` för MIDI-ingångar, kanal, pedal, frånkoppling och återanslutning. Alla dessa och tagningstesterna ingår i `npm test`.
- Kör `node tools/response160.mjs --old` och `node tools/response160.mjs` växelvis tre gånger utan annan testlast. Lägg föregående bygge i `checks/version-0151`. Jämför första anslaget efter instrumentval och MIDI-anslutning, korta toner och ett ackord. Just den här mätningen slutar vid anrop till Web Audio. Separera den från ljudenhetens rapporterade fördröjning och från ett faktiskt lyssningsprov.
- Utan nät på enkel Chromebook, anslut ett fysiskt keyboard och prova med trådbundna hörlurar. Lyssna på direktanslag, omtag, snabba passager, långa toner, pedal och återanslutning. Prova åtta takter med och utan komp. Jämför sparad rytm mot metronom vid 0 ms och ändra bara ett värde i taget. Kontrollera separat att mikrofoninspelningens placering är oförändrad.

## Motprov för 0.16.1

- Spara det byggda utgångsläget i `checks/version-0160` och dess källkod i `checks/src-0160` för jämförelser. `tools/take161.mjs`, `tools/midi161.mjs`, `tools/sound161.mjs` och `tools/offline161.mjs` kan köras med `node` och `--old` för att visa felen där. Utan flaggan ska rättningarna hålla. Dessa fyra prov ingår i `npm test`.
- Kör `node tools/take161.mjs --slow` för åtta takter med och utan komp, fulla 512 toner, blandad inmatning, ändrad utgångslatens, negativ MIDI-justering, återöppning och filexport. Den styrda klockan simulerar förloppet. Kör även `node tools/response160.mjs --160` och `node tools/response160.mjs` växelvis tre gånger utan annan testlast.
- Vid anslutet MicroLab körs `node tools/keyboard161.mjs` separat. Kontrollera vald port i Chrome efter offlineomstart och stängning både via Koppla från MIDI och Stäng. `--old` provar om porten ligger kvar i 0.16.0. Webbläsarens MIDI-behörigheter gäller den isolerade testadressen. Verifiera att appen använder vanlig MIDI utan SysEx. För ett frivilligt manuellt spelprov ger `--play` 30 sekunder att spela och släppa toner efter andra anslutningen. Endast antal anslag, släpp och ljudstarter redovisas.
- På enkel Chromebook behövs fortfarande prov med riktig pedal, instrumentbyte, sladdanslutna hörlurar och avstängt wifi. Lyssna även efter ett sent trumslag när man snabbt byter ljud. Upprepa Försök igen med mus, pekskärm och Enter under en fördröjd uppgift om ledigt utrymme.

## Motprov för 0.16.2

- Spara 0.16.1 i `checks/version-0161`. Kör `node tools/review162.mjs --old`, `node tools/spel162.mjs --old` och `node tools/panel162.mjs --old` i isolerade profiler och jämför med samma kommandon utan flaggan. Kontrollera även att varje flik som fortfarande behöver originalet blockerar radering och att lokalt sparande eller stängning av sista beroende fliken frigör det.
- Kör `node tools/clock162.mjs` med simulering av en ändring på 48 ms efter ett tidigt anslag vid −150 ms. Återläs tonerna ur exporterad projektfil. Kontrollera tillsammans med `take161.mjs --slow` att hela tagningen får samma automatiska fördröjning. Separera detta från den manuella justeringen av tidiga anslag.
- De fyra nya proven ingår i `npm run test:editing`. Lokalt kör `npm test` först `test:offline` och därefter `test:editing`. GitHub Actions delar dem mellan två jobb och behåller den separata studiosviten samt kallstart, stage och stretch.
- Efter uppdatering från 0.16.1, prova Enkelt läge, fritt delat beat och stor text i Chrome på enkel Chromebook med avstängt wifi. Kontrollera även två samtidiga fingrar på samma trumma och fokus med skärmläsare.

## Motprov för 0.17.0

- Kör `node tools/harmonyData.mjs --check` och `node --test tools/harmonyData.test.mjs tools/harmony170.test.mjs`. Kontrollera stereokanaler var för sig, motfas, tystnad, enskilda toner, dissonanta par och tydliga ackord. Jämför alla tonartsmärkta loopar genom tolv transponeringar. En kontroll av antal förslag mäter inte träffsäkerhet.
- `node tools/preview170.mjs` provar motorn separat med syntetiska ljud. Kontrollera gemensam start, hörbar längd över varvgräns, avbrott, sena fel, ny lyssning och vanliga ljudpaket.
- Kör `node tools/assistant170.mjs --slow --screens` efter produktionsbygge. Testservern stängs före första användning. Prova Enkelt läge, Bygg själv, alternativ, Paus, taktlyssning, nytt kompspår, ångra och gör om, återöppning, byte av tonart, mycket kort Motrytm, otillräckliga toner och trummor. Provbilder och WAV sparas bara i `checks`. Utan flaggor ingår proven i `npm test`.
- Kör `node tools/upgrade.mjs 0.16.2`, `node tools/cold-start.mjs` och `npm run test:studio`. På en enkel Chromebook, öppna med nät, vänta på Redo offline och stäng alla fönster. Öppna för första gången Ackordassistent utan nät. Jämför Rain Neon, Marimba Groove och minst en annan loop med och utan komp. Lyssna även över loopgränsen och kontrollera att A7 är ett val, att klippet inte flyttas och att den sparade stämman går att ändra.

## Motprov för 0.17.1

- Kör `node tools/flow171.mjs` på produktionsbygget. Med `--old` och sparad 0.17.0 i `checks/version-0170` förväntas två avvikelser. Jämför en saknad modul före och efter reparation samt ljudnivån med tyst källspår vid 0,50001 slags avslutning. Kontrollera även gränserna 0,5, 0,75 och 1. I det nya bygget prövas pianorulle, export och återimport.
- Kör `node tools/assistant170.mjs --slow --screens`. Växla mellan två klipp med samma ljud, bläddra fram och tillbaka och kontrollera egna val, fokus, stor text och paus. Kontrollera även upprepade Enter på spärrade knappar i Bygg själv.
- Kör `node tools/preview170.mjs` och `node --test tools/harmony170.test.mjs`. Håll en hämtning öppen vid avbrott och kontrollera att den nya provlyssningen startar. Förläng en ton över taktgränsen och jämför med slut precis vid gränsen. Växla tonart över och tillbaka från båda MIDI-gränserna.
- Kör `node tools/cold-start.mjs --harmony` separat. Det stänger Chrome och testservern, öppnar den sparade låten utan nät och använder två rapporterade kärnor och fyrdubbel CPU-tid för ackordprovet. Jämför första och andra öppningen. Kontrollera lika starttid, automatisk sparning och uppspelning. Standardprovet utan flagga behåller Boom Bap, Night Drive och Flygel.
- Gör uppgraderingsprovet från den senast publicerade versionen och från 0.17.0. På fysisk Chromebook, prova samma avsnitt med wifi av, tangentbord och ChromeVox. Lyssna på det korta avslutet även i hörlurar.

## Motprov för 0.18.0

- Kör `node --test tools/pulse180.test.mjs tools/chroma180.test.mjs tools/queue180.test.mjs`. Kontrollera även tystnad, ojämn puls, motfas, gränsvärden och avbruten avkodning.
- Kör `node tools/analysis180.mjs --slow --screens` efter bygge. Stäng servern och blockera nätet före importen. Verifiera att analysen bara startar på begäran och avbryts med knapp, stängning och lägesbyte. Jämför kompets tid med förlyssning, exporterad projektfil och originalbytes. Prova delad tagning, byte från andra sidan, fyra analyser i samma dialog och fil strax över gränsen.
- Kör `node tools/cold-start.mjs --harmony`. Avsluta Chrome och servern före omstart utan nät. Testa både förberedd loop och ny syntetisk inspelning via MediaRecorder. Kontrollera även `node tools/assistant170.mjs --slow` och uppdatering från 0.17.1.
- På en enkel Chromebook med wifi avstängt, spela in jämna ackord med en upptakt, prova ett klipp med tempovariation och importera ett nära filgränsen. Lyssna på synk, avbryt, upprepa analysen, lägg till komp, ångra och starta om. Kontrollera minne, tangentbord och ChromeVox. Detta kräver en fysisk enhet.

## Motprov för 0.18.1

- Spara utgångslägets bygge som `checks/version-0180` och dess källkod som `checks/src-0180` före ändringar. De behövs bara vid jämförelse med 0.18.0. Kör `node tools/auditKeys181.mjs --old` och `node tools/auditKeys181.mjs --details`. Jämför ljudens grundtoner, terser och effektversioner med oförändrade Rain Neon, Marimba Groove och Sonic Pi-basens G. Bedöm avvikelser manuellt.
- Kör `node --test tools/keys181.test.mjs tools/keys140.test.mjs tools/harmony170.test.mjs`. Prova samtliga 24 tonarter, Ingen tonart och tomt projekt med tidigare och ny Auto. Kontrollera hörbara symboler, egna halvtoner, äldre loopar utan tonhöjdsval och två filutbyten.
- Kör `node tools/legacy181.mjs --compare` mot 0.18.0 och slutbygget. Utan flagga körs den nya versionen i ordinarie prov. Jämför WAV i F♯-dur mot fasta intervall, blandade gamla och nya klipp, byte av bara ett klipp, ångra och tidigare sparad fil. Jämför även sökning på B♭ och Bb.
- Kör `node tools/analysis181.mjs --old` följt av `node tools/analysis181.mjs`. Kontrollera att rubriken är synlig, att sena svar inte tar över fokus och att två Enter inte återtar ett annat tempo vid 320 × 460, 512 × 300 och 1 024 × 650. Kontrollera båda genvägarna efter egen inmatning.
- Kör `node tools/upgrade.mjs 0.18.0` och provet från 0.16.2. Omstart efter avstängd server och Chrome med `node tools/cold-start.mjs --harmony`. Kör även ordinarie omstart och `node tools/analysis180.mjs --slow` för inspelningar. På fysisk Chromebook, kontrollera tangentbord, ChromeVox, wifi av, verklig mikrofon, uppspelning över loopgräns och begränsat minne.

## Motprov för 0.18.2

- Kör produktion, `npm run test:offline`, `npm run test:editing` och `npm run test:studio`. GitHub Actions delar upp dem på tre jobb. Kör även `node tools/auditKeys181.mjs`, `node tools/cold-start.mjs --harmony`, vanlig kallstart, stage och stretch mot lokalt bygge.
- Jämför med sparad 0.18.1 i `checks/version-0181` med `node tools/analysis180.mjs --before182` och med `--old` för focus182, device182 och migrate182. För källjämförelsen med `tools/harmony182.test.mjs` behövs `checks/src-0181` och miljövariabeln NAJAD_COMPARE_0181=1 endast under det gamla provet. Ordinarie prov ska gå utan sparade kopior.
- Kör `node tools/analysis180.mjs --slow --screens`. Kontrollera särskilt förslag i korta sluttakter, byte tillbaka till tidigare första slag och eget tempo samt arbete vid 127 respektive 128 spår. Kontrollera återgång från effekterna med tangentbord i Enkelt läge. Prova ljudstart efter avbrott och en verklig mikrofon på Chromebook utan wifi.

## Motprov för 0.18.3

- Kör `node tools/sound161.mjs --before183` med sparade källor i `checks/src-0182`. Bekräfta fördröjt anslag, snabba omtag, avslutade toner och avbrott genom att köra om utan flaggan.
- Kör `node tools/commands183.mjs --old`, `node tools/focus183.mjs --old` och `node tools/pulse183.mjs --old` med sparad 0.18.2 i `checks/version-0182`. Kör sedan alla tre mot nya bygget utan flaggor. Kontrollera särskilt förlorat tangentbordsfokus, skydd mot radering i två flikar och fyra takter i 6/8 med 120 BPM.
- Kör ordinarie provsviter och omstart offline. Prova snabba anslag efter kallstart på en enklare Chromebook och jämför egna inspelningar med olika starka betoningar.

## Motprov för 0.19.0

- `node --test tools/sounding190.test.mjs tools/variations190.test.mjs tools/arrange190.test.mjs` ingår i test:offline. Kontrollera delning mitt i takt, förskjutning 8 i C · G · Am · F, tonartsbyte, överlapp, Motrytm i 6/8 och lås över klippgränsen. För att visa de tre tidigare formfelen, sätt NAJAD_COMPARE_0183=1 endast för arrange190.test med 0.18.3 i checks/src-0183/src.
- `node tools/compose190.mjs --slow --screens` provar Enkelt läge, Rain Neon, jämförelse, låsning, avbrott, infogning, Ångra, Gör om, WAV och NAJ1, variationsbyte i en kopierad refräng och alla fem taktarter. Jämför schemalagda källor och deras ljuddata med WAV-renderingen. Mätvärdena gäller webbläsaren. Lyssna även i hörlurar på en fysisk Chromebook.
- `node tools/piano190.mjs --slow` och `node tools/form190.mjs` provar delade klipp, skala, fri ton, tangentbord, hög kontrast, kopiering och egna texter utan nät. Dessa och compose190 körs utan flaggor i test:editing. Vid manuell kontroll, prova samma avsnitt i alla tre verktyg och följ det efter tonartsbyte och omstart. Säkerställ att ett tidigare infogat ackordfält är orört.
- Kör `node tools/upgrade.mjs 0.18.3` med föregående webbpaket i checks/version-0183. `node tools/cold-start.mjs --harmony` provar även första basförslaget från ett brutet komp efter full omstart utan server och nät. Kontrollera hörbarhet och ChromeVox separat.

## Motprov för 0.19.1

- Spara föregående webbpaket i `checks/version-0190` och källorna i `checks/src-0190/src`. Kör `node --test tools/export191.test.mjs tools/harmony191.test.mjs tools/variations191.test.mjs` med miljövariabeln NAJAD_COMPARE_0190=1 för att kontrollera 0.19.0. Ta bort variabeln inför det vanliga provet. Båda körningarna har uttryckliga förväntningar.
- Kör `node tools/copy191.mjs --old`, `node tools/arrange191.mjs --old` och `node tools/variations191.mjs --old`. Jämför med samma prov utan flaggan i test:editing. Kontrollera dolda toners början och slut, punkter tätt intill en kurvskarv, riktningen på piltangenter, avbrott och en enda ändrad kopia efter filbyte. Kontrollera sidbyte åt båda håll med Enter och Tab, stor text och kontrast i Enkelt läge.
- Kör `node tools/compose190.mjs --slow --screens`. Jämför förlyssning, sparade toner, MIDI och WAV för fem taktarter. I 5/4 ska låsningen av takt 6–8 bevara basen i takt 6 och 8 samt pausen i takt 7 när takt 5 ändras. I 6/8 ska fyra takter i 120 BPM ge sex sekunder.
- Kör `node tools/upgrade.mjs 0.19.0` och båda omstartsproven. `node tools/cold-start.mjs --harmony` använder nu även `return191.mjs` för att jämföra en flyttad, varierad kopia i 5/4 efter projektbyte och ytterligare en full omstart utan nät och server. Använd separata tillfälliga Chrome-profiler. Prova fysisk enhet, hörlurar och ChromeVox separat.

## Motprov för 0.20.0

- Bevara 0.19.1 i `checks/version-0191` och motsvarande källor i `checks/src-0191/src`. Kör `node tools/upgrade.mjs 0.19.1`. I test:offline ingår `tools/synthFiles200.test.mjs` för giltiga klanger, täta delade mönster, ogiltiga värden och gamla projekt.
- I test:editing ingår syntproven utan flaggor. Kör dessutom `node tools/synthFiles200.mjs --old` för den verkliga 0.19.1-läsaren. Bekräfta att Ctrl+S efter en nekad öppning bara ändrar den tidigare filen. Kontrollera samtidigt tillägg av två favoriter, namnbyte, full lista, kvotfel, trasiga värden och oberoende projekt och versioner.
- `node tools/synthEngine200.mjs --slow` jämför nivå, tonhöjd, klangbyte över en loopskarv, parameterändring, återgång till cachad klang, WAV, 32 röster och snabba omtag. `node tools/synthFiles200Signals.mjs --old` avbryter pågående anslag vid 44,1 och 48 kHz och jämför klassisk bas och klaviatur med sparade källor. Behåll även provet med en verkligt påbörjad ljudrendering. Ett simulerat tidsvärde före rendering missade N-180.
- `node tools/synthPanel200.mjs --slow --screens` provar tangentbord, pekning, fokus, stor text, hög kontrast, Enkelt läge, ångra/gör om och två flikar. `node tools/synthPlay200.mjs --slow` jämför tangentbord med simulerad MIDI, 16 omtag, ett ackord med 32 toner och en sparad treklang i produktionsbygget. Kör tidsmätningarna var för sig.
- `node tools/synth200.mjs --slow --legacy` skapar Fyra popackord med ett extra basspår i 0.19.1. Jämför samma låt i nya versionen, forma basen, spara en favorit och en version, byt namn på favoriten och ta bort den. Öppna den sparade versionen i en tom offlineprofil och jämför ljudet från WAV. `node tools/synthMix200.mjs --slow` provar alla 18 klangerna i sex arrangemang.
- Kör `node tools/cold-start.mjs` och `node tools/cold-start.mjs --synth`. Den senare omfattar även --harmony och provar en tredje full omstart med egen klang, favorit och WAV. Kontrollera därefter separat på en enklare Chromebook med wifi av, ChromeVox, hörlurar, pekskärm och USB-MIDI.

## Motprov för 0.20.1

- Spara 0.20.0 i `checks/version-0200` och dess källor i `checks/src-0200/src`. För prov av den tidigare rapporten om 144 klipp behövs även `checks/version-0191`. Installation och versioner provas på en lokal adress med separata tillfälliga profiler.
- Kör `node tools/start201.mjs --initial` för 0.19.1 mot 0.20.0. Kör `node tools/start201.mjs` för 0.20.0 mot aktuellt bygge. Sex nya Chrome-processer per version, omväxlande ordning, förstaspelning och omspelning, två rapporterade kärnor, fyrdubbel CPU-broms. Läs av första arbetstrådsjobb, öppnad ljudenhet, första startanrop, första signal på mätaren, avkodade byte, unika aktiva buffertar och JavaScript-heap. Värden från olika datorlaster bör inte jämföras direkt. En körning med `node tools/bench.mjs --production --large --from=0.20.0` använder det sparade bygget.
- `tools/queue201.test.mjs` ingår i test:offline och testar första jobbet, seriell ordning, avbrott och reservväg. I PowerShell kan föreprovet köras i en separat process med miljövariabeln NAJAD_QUEUE_BASELINE satt till 1.
- I test:editing ingår `node tools/signal201.mjs`, `node tools/anslag201.mjs`, `node tools/reglage201.mjs` och `node tools/delning201.mjs`. Jämför med sparad utgångsversion genom att lägga till --baseline för signal201 och --old för övriga. Lyssningsproven använder syntetiska Web Audio-signaler. Jämför tangentbord och simulerad MIDI med samma noter och anslagstid, nivåer under hållen ton och utsläpp, klang, tonhöjd, mönster, tidslinje och WAV. Kontrollera även 48 kHz och redovisa den högsta MIDI-tonen separat.
- Prova Ångra med steginmatning under pågående drag, Tab till ett annat reglage samt Ctrl+Z mitt i ett drag. Kontrollera alla tolv klangparametrar vid Ångra och Gör om. Äldre tvetydiga favoriter ska gå att välja och särskilja vid radering. Kontrollera att två flikar ser ändringar och att varken låt eller version ändras. Kör dessutom motproven för 0.20.0, omstart med --synth och uppgradering från 0.20.0.

## Motprov för 0.20.2

- Spara utgångsbygget i `checks/version-0201` och ursprungliga källor i `checks/src-0201/src`. För återgång behövs även `checks/version-0191` och `checks/version-0183`. Kör `node tools/retur202.mjs --old` och sedan `node tools/retur202.mjs`. Använd samma lokala adress inom varje tillfällig profil. Kontrollera faktisk autosparning efter F2 i äldre app, oförändrad databas vid öppning, ljud, båda sparade versionerna, Mina projekt, avbrutet namnbyte, filimport och omstart. Kör även `node tools/upgrade.mjs 0.20.1` och tidigare uppgraderingar.
- `tools/takt202.test.mjs` och `tools/synthFiles200.test.mjs` körs i test:offline. För föreprov av taktgränser, kör `node --test tools/takt202.test.mjs` med NAJAD_COMPARE_0201 satt till 1 endast för den processen. Prova åt båda håll i fem taktarter, klippsnitt, upprepning, verkliga korta toner och pauser. Jämför både insatta toner och vad som faktiskt visas i Textstudio.
- `node tools/form202.mjs` och `node tools/fokus202.mjs` ingår i test:editing. Lägg till --old för 0.20.1. Kontrollera intervall före och efter flytt, välj med pilar och knapp, håll en pil längre än 40 ändringar, ångra ändring och ton, gör om och jämför med två separata tryck. Byt namn på en favorit i en annan flik med fokus först på bekräftelsen och sedan på ett fristående reglage.
- `tools/signal201.mjs` jämför nu även 2,5 sekunders utsläpp i livespel, tidslinje och WAV med kort och långt klipp. Kör de tidigare omstartsproven och de bromsade proven i följd.

## Motprov för 0.21.0

- Bevara `checks/version-0202` samt `checks/src-0202/src` och dess package.json. Kör `node tools/upgrade.mjs 0.20.2` och tidigare uppgraderingar. För ett särskilt prov med den äldre filläsaren, kör `node --test tools/clipEdit210.test.mjs` med NAJAD_COMPARE_0202 satt till 1 bara för den processen.
- I test:offline ingår `clipMix210.test.mjs`, `comp210.test.mjs` och `clipEdit210.test.mjs`. Kontrollera upprepade snitt och utökning, kurvor i Form, olika tempo, glapp, mycket korta skarvar, felaktiga fält och delad ljudkälla. Testa även omtag med Solo och korrigering av ingångsfördröjning.
- I test:editing ingår `node tools/signal210.mjs`, `node tools/rost210.mjs`, `node tools/studio210.mjs` och `node tools/klistra210.mjs`. Kör signalprovet med --old som jämförelse. Mät ljud även från mitten, i upprepning, klippförlyssning och WAV samt vid 1 ms övertoning. Jämför kanaler och tonhöjd innanför och utanför sångmarkeringen. Prova helklipp, kör, separat spår och avbrott.
- Kör `node tools/studio210.mjs --slow --screens` för redigering i 320, 512 och 1 024 pixlars bredd, bromsad CPU, två rapporterade kärnor och negativ inspelningsjustering. Kontrollera tagning A och B, fokus efter Ångra, tystning, projektexport, versionshistorik, omladdning offline, återimport och upprepad inspelning med testmikrofon. Kopiera ett kombinerat spår, byt från 60 till 120 BPM och klistra in. Övertoningen på 100 ms ska vara oförändrad även i den sparade kopian.
- Kör `node tools/cold-start.mjs` samt `node tools/cold-start.mjs --takes`. Den senare innefattar --synth och --harmony och provar dessutom klippnivå, toningar, kombinerade tagningar samt WAV över en fjärde fullständig omstart av Chrome utan server eller nät. Komplettera med verklig Chromebook, wifi av, ChromeVox, pekskärm, mikrofon, hörlurar och USB-MIDI.

### Starttid vid 144 klipp i 0.21.0

Kör `node tools/start201.mjs --takes` för tolv nya Chrome-processer med växlande ordning mellan sparad 0.20.2 och aktuellt bygge. Vid stor spridning, spara första seriens JSON under eget namn och upprepa. Redovisa båda serierna. Håll isär första ljudjobb, start av ljudenhet, första anrop till ljudkällan, första mätarutslag och omspelning.

## Motprov för 0.21.1

- Spara det orörda webbpaketet i `checks/version-0210` och källorna under `checks/src-0210/src`. Kör uppgraderingen med `node tools/upgrade.mjs 0.21.0` och upprepa äldre uppgraderingar, bromsade prov och båda omstartsproven från 0.21.0.
- I test:offline ingår `tools/skarv211.test.mjs`. Kör även med NAJAD_COMPARE_0210 satt till 1 bara för den processen mot den tidigare källan. Kontrollera kopior i Form, luckor, överlappande kopior och tillfällig kontakt när tempot ändras fram och tillbaka med sparning emellan. Kontrollera filformat för vanliga klipp.
- I test:editing ingår `node tools/skarv211.mjs`, `node tools/avbrott211.mjs`, `node tools/mikrofon211.mjs` och `node tools/lagring211.mjs`. Kör samtliga även med --old på 0.21.0. Mät signal i skarv, förlyssning, tidslinje och WAV. Prova tystnad vid tonhöjdsbyte och baklängesljud, millisekundsnitt, tangentbordsfokus samt stopp och återställning under fördröjd bearbetning.
- Besvara en gammal mikrofonfråga under en ny inspelning och efter projektbyte. Stoppa även efter behörighet men före ljudstart och kontrollera att inga felaktiga ljudfiler tillkommer. Jämför omtag före och efter F2, Ångra och Sångstudio med negativ ingångsjustering.
- Ändra projekt och historik från en annan flik, prova både upptaget och frigivet projektlås. Kontrollera filens byte, återläsning, delad källa, kvotfel och avbruten transaktion. Använd separata testprofiler.
- Kör `node tools/start211.mjs` utan parallella prov. Jämför 0.20.2, 0.21.0 och slutbygget i två serier med alla sex startordningar per serie. Behåll alla 36 mätningar. Redovisa medianer, spridning, omspelning, minne och avkodning samt skillnader inom samma grupp om tre. Skilj mätarutslag i testprofilen från hörbart ljud på faktisk Chromebook.

## Prov för 0.22.0

- Före ombyggnad ska `checks/version-0211` och `checks/src-0211` innehålla verifierat jämförelseunderlag. Kör hela ordinarie slutprovet. I test:offline ingår `tools/busFiles220.test.mjs`. Kör även en separat gång med NAJAD_COMPARE_0211 satt till 1 mot den äldre läsaren och skrivaren. Kontrollera återgången till version 1 och 2 samt felaktiga nivåer och versionsnummer.
- I test:editing ingår `node tools/mixer220.mjs`, `node tools/busSignal220.mjs` och `node tools/instrument220.mjs`. Kontrollera tangentbord, fokus, ångra, låst inspelning, sparning, omstart, tyst och solo samt klaviatur och MIDI vid ett annat automationsvärde än spårets grundvärde. Gör även ett försök med ett sent laddat trumslag vid sessionsbyte och kontrollera nivån under inräkning.
- Kör `node tools/busSignal220.mjs --old` för att jämföra båda kanalerna före och efter ändringen i tidslinje och WAV. Kontrollera antalet gemensamma ljudnoder, efterklang, återkoppling, spårgrupp, ändringar under spel, mastering och upprepad export. Kör `node tools/upgrade.mjs 0.21.1` och tidigare uppgraderingar. Kör även `node tools/cold-start.mjs --mixer` med beständig tillfällig profil och stängd server för att återläsa mix och jämföra WAV.
- Kör `node tools/start211.mjs --mixer` separat för 144 klipp i 0.20.2, 0.21.1 och slutbygget med samma 36 starter och redovisning som för 0.21.1. Utan flaggan finns den äldre jämförelsen kvar.
- Prova dessutom alla tolv spår med gemensamma effekter med `node tools/bench.mjs --large --production --buses --runs=3` och `node tools/bench.mjs --large --production --buses --mixed`. Räkna delade och egna effektprocessorer vid start och omspelning.

## Motprov för 0.22.1

- Säkra `checks/version-0220` och `checks/src-0220` före ombyggnad. Kör samtliga tidigare slutprov inklusive uppgradering från 0.22.0, alla tre omstartsproven och de två belastningsproven med delade effekter.
- I test:editing ingår `tools/mixer221.mjs`, `tools/drop221.mjs`, `tools/spel221.mjs` och `tools/signal221.mjs`. Kör dem även med `--old` för tidigare beteende i 0.22.0. Kör signalprovet med `--compare` i båda fallen mot 0.21.1. Jämför kanalerna i tidslinje och WAV med en självständigt beräknad mix. Kontrollera efterklangen med tyst förlängning av referensen, tyst, solo, ändrad sändning, borttaget spår och en regeländring under pågående utklingning.
- I mixerprovet ska ljud från kvarvarande spår fortsätta utan nytt anslag. Kontrollera fokus, ångra, omladdning, solo, upprepning och sista spåret. Kör även `node tools/mixer221.mjs --whole` med automatisk loop och olika långa spår. I drop221 ska det gå att ta bort ett spår medan ljudet förbereds och när nästa varv redan ligger i ljudkön.
- Jämför klaviatur och simulerad MIDI-inspelning med Lyssna, tidslinje och WAV för mono, stereosampling, egen sampler och panorering. Kontrollera samma ljudkälla som vanligt stereoklipp.
- Kör `node tools/start211.mjs --review` utan parallella prov. Jämför 0.21.1, 0.22.0 och slutbygget vid 144 klipp i 36 nya Chrome-processer. Behåll båda serierna med samtliga mätningar. Redovisa medianer, spridning, omspelning, parvisa skillnader, minne och avkodning.

## Prov för 0.23.0

- Bevara 0.22.1 i `checks/version-0221` och `checks/src-0221`. Kör tidigare slutprov, även `node tools/upgrade.mjs 0.22.1`. Sätt NAJAD_COMPARE_0221 till 1 för jämförelsen i `node --test tools/n5Files230.test.mjs`. Kontrollera även att äldre projekt utan N-5 behåller sitt format.
- I test:offline ingår `n5Files230.test.mjs` och `n5Core230.test.mjs`. I test:editing ingår `n5Panel230.mjs`, `n5Signal230.mjs` och `n5Studio230.mjs`. Kör panelen även med --screens och studioprovet med --slow. Pröva två fingrar och en ratt, energi över 3 kHz vid hållet ackord, samma tangent efter stopp, pedal och anslagsstyrka, fyra takter, projekt, MIDI, kopia och återgång till klippklanger. Kontrollera ljudsignal mot separat tidsplan vid 137 BPM och samma röstgräns för livespel och klipp. Jämför samma toner på två spår, med och utan effekter.
- Kör `node tools/cold-start.mjs --n5` i separat beständig Chrome-profil även efter övriga omstartsprov. Verifiera den tidigare låten och nya N-5-noter, ändrad klang, livespel och WAV efter femte fulla omstarten med avstängd server och nät. Kör `node tools/start211.mjs --n5` separat för 36 starter vid 144 klipp utan N-5 i 0.22.0, 0.22.1 och slutbygget. Särredovisa prov på fysisk Chromebook i 0.23.1.

## Motprov för 0.23.1

- Säkra `checks/version-0230` och `checks/src-0230` före ombyggnad. Kör alla ordinarie slutprov inklusive uppgradering från 0.23.0, samtliga fyra omstartsprov och jämförelserna för 0.23.0. Behåll de syntetiska 0.23.0-filerna Sista-farjan-N5.najad och Sista-farjan-N5.wav i checks. Kör `node tools/n5Return231.mjs` för återimport, omladdning utan nät och ny WAV.
- I test:editing ingår `tools/n5Spel231.mjs`, `tools/n5Tagning231.mjs` och `tools/n5Signal231.mjs`. Kör även alla tre med --old mot 0.23.0. För signalprovet kör även --compare med och utan --old för kontroll mot 0.22.1. Kontrollera felmekanismerna i FYND.md. Behåll normalfallen för äldre instrument, delade klipp, två spår, omtag, pedal och återanslutning.
- Kör `node tools/start211.mjs --review231` för två balanserade serier med totalt 36 starter vid 144 klipp i 0.22.1, 0.23.0 och slutbygget. Kör också `node tools/start211.mjs --instrument` för 24 växelvisa starter i 0.23.0 och slutbygget. I den senare varianten spelas 24 av 144 klipp på två N-5-spår. Verifiera båda ljudsignalerna och övriga 120 källor även vid omspelning. Jämför tider inom respektive låt.
- Kör `node tools/n5Live231.mjs` samt `node tools/n5Live231.mjs --slow --long` separat. Vid behov ger --repeat en separat resultatfil. Mät 32 enskilda anslag före ackorden med kompet igång. Registrera tid i ljudklockan och tid till besked i fönstret var för sig. Långprovet kräver minst 600 sekunder både på ljudklockan och i verklig tid med server och nät avstängda, två rapporterade kärnor och fyrfaldig CPU-broms. Kontrollera fem röster, utsläpp på fyra sekunder, chorus, filter, medspelande N-5, trummor och antal anslag respektive släpp.
- På en fysisk enklare Chromebook med wifi av krävs även tio minuters spelprov och minst 30 fysiska anslag. Mät tid från anslag till ljudutgång. Sikta på högst 50 ms vid 95:e percentilen. Redovisa hårdvara, ljudväg och faktisk mätmetod. Ange särskilt om enbart mjukvaran har provats.

## Motprov för 0.23.2

- Säkra 0.23.1 i `checks/version-0231` och `checks/src-0231`. Kör tidigare slutprov och uppgradering från 0.23.1. Kör `node tools/n5Retur232.mjs` separat för projekt via den äldre versionen. Bekräfta att volymförvalet rensas efter borttaget instrument, att gamla klipp behåller sin nivå och att giltiga projekt bevaras vid omladdning.
- I test:editing ingår `n5Peka232.mjs`, `n5Niva232.mjs`, `n5Preview232.mjs` och `n5Type232.mjs`. Kör även med --old mot 0.23.1. Prova ångring efter flerpunktspekning, byte av Skift, fokus, långsamma anslag, livevolym och samtidigt komp. Jämför noter, klangkälla, ikon och MIDI före och efter återgång till klippklanger. Kontrollera avbruten laddning, sampler och gemensam ljudram vid förlyssning.
- Kör `node tools/mixer221.mjs --seek --whole --prior231` mot äldre version. I test:editing ingår --seek med och utan --whole på aktuellt bygge. Kontrollera ny start med annan position än noll efter spårborttagning. Ett vanligt loopomtag får inte räknas som sökning.

- `namn232.mjs` och `fokus232.mjs` ingår i test:editing. Kör även med --old mot 0.23.1. Jämför samtliga tre ackordväljare och ny synt med F2, sparad klang, namn och instrumentbyte. Pröva yttersta låtdelen, den 64:e delen samt start och stopp av inspelning från Filter.
- Kör `node --test tools/midi232.test.mjs` och `node tools/loop232.mjs` även med NAJAD_COMPARE_0231 satt till 1 mot sparade källor. Ordinarie prov ingår i test:offline respektive test:editing. Kontrollera sena anslag och flytt över taktstreck, klangbyte i en trimmad loop, inspelning och skarv. Kontrollera både ljud och position.

## Prov för 0.24.0

- Bevara checks/version-0232 och checks/src-0232. Kör tidigare slutprov med motprov, uppgradering från 0.23.2 och `node tools/n5Return231.mjs` för den äldre provlåten. Verifiera att ursprungliga klanger är oförändrade även vid 48 kHz.
- I test:offline ingår `n5Filter240.test.mjs` och `n5Tones240.test.mjs`. Mät filterkurvan i flera lägen, drift, styrbyte under spel, tolv klanger i två samplingsfrekvenser, effektstart direkt och efter tystnad. Jämför neutral v2 och v1 med sparade 0.23.2. I `n5Signal230.mjs` jämförs även utökad klang med drift i tidslinje och WAV.
- I test:editing ingår `n5Panel240.mjs`, `n5Favorites240.mjs` och `n5Share240.mjs`. Kör även panelen med --screens och delningen med --prior. Kontrollera vybyten under hållet ackord utan extra ljudmeddelanden, pausade diagram, återställning, tangentbordsfokus, flera flikar, kvotfel och återöppning i profil utan egna klanger. Kör `node tools/n5Listen240.mjs` för export av syntetiskt lyssningsprov och viktade nivåer inom varje klangpar. Behåll utgångsfilerna för jämförelse.
- Kör även `node tools/cold-start.mjs --panel` och `node tools/n5Live231.mjs --slow --long --panel`. Kontrollera favorit, diagram, ändrad utökad klang och WAV efter femte fulla omstarten utan nät. Långprovet håller Studie öppen med chorus, rum och drift. Lyssning i hörlurar, fysiska anslag och ChromeVox på enklare Chromebook redovisas separat.

## Motprov för 0.24.1

- Bevara `checks/version-0240` och `checks/src-0240` med tidigare referenser. Kör de tidigare slutproven och uppgraderingen från 0.24.0. Jämför tolv klanger i `node tools/n5Listen240.mjs` mot den sparade låten och ljudet, med hänsyn till versionsnumret i filhuvudet.
- I test:offline ingår `n5Take241.test.mjs` och `n5Format241.test.mjs`. Kör även det senare med NAJAD_COMPARE_0240 satt till 1 för faktisk återläsning med föregående kod, avbrutet projektbyte, historik och kvotfel. Kontrollera gamla format, tomma spår, avstängda och vilande kurvor, överfulla kurvor, okända data och delning.
- I test:editing ingår `n5Access241.mjs`, `n5Audio241.mjs`, `n5Review241.mjs` och `n5Motion241.mjs`. Kör även åtkomstprovet med --old och ljudprovet med --prior. Kontrollera styrning i alla tre vyer, textinmatning, fokus, insteg och loop vid 44,1 och 48 kHz, LFO, förskjutet klipp, enbart noter, ångra, avbruten tagning samt kvarhållet rattgrepp över automatstopp. Kör ett fyratakters svep i Chrome offline, lyssna från mitten, flytta låtdelen med klipp och automation, ångra, ändra en punkt, stäng av och slå på kurvan, öppna igen och jämför WAV. Saknad ljudmodul ska blockera ofullständig återgivning och WAV men tillåta projektexport.
- Behåll `checks/N5-svep-0241.najad` och motsvarande WAV från `node tools/n5Motion241.mjs --demo` på 0.24.1. Kör `node tools/n5Guard241.mjs` med dessa referenser och med de tolv klangerna från 0.24.0. Prova gammal och ny läsare, okänd lokal klang, modulfel och att originalet är oförändrat. Kör `node tools/cold-start.mjs --motion` efter de tidigare omstartsproven. Kontrollera grundvärde, filterkurva och samma WAV efter femte fulla omstarten.
- Behåll de tidigare startserierna vid 144 klipp och kör också `node tools/start211.mjs --instrument --panel` för 24 växelvisa starter i 0.24.0 och slutbygget. Kör `node tools/bench.mjs --production --large --sweep --runs=3` med två fulla filterkurvor separat. Behåll båda tiominutersproven. Redovisa fysisk styrplatta, pekskärm, 125 % zoom, ChromeVox, hörlurar och faktisk anslagsfördröjning separat från simuleringen.

## Motprov för 0.24.2

- Bevara `checks/version-0241`, `checks/src-0241` och tidigare referenser. Kör tidigare slutprov samt `node tools/upgrade.mjs 0.24.1`. I test:editing ingår `fokus242.mjs`, `klang242.mjs` och `spar242.mjs`. Kör vart och ett även med --old mot det sparade bygget. Kör också `node tools/klang242.mjs --prior` för jämförelsen mellan slutbygget och den lokalt arkiverade läsaren 0.23.2.
- Prova pilar, Ctrl+A, Ctrl+D, Backspace och Delete med dold respektive synlig markering. Prova ångra och gör om i båda vyerna, Rensa samt borttagning mitt i och sist i volym- och filterkurvor. Kontrollera faktiskt fokus efter omritning.
- Prova förinställning, favorit, byte till notvy, enskild och upprepad återställning samt en importerad neutral v2. Testa de fyra v1-klangerna med fem tillägg, jämför varningen för osparade ändringar och läs tillbaka projektfilen i 0.23.2. Ett aktivt tillägg ska fortfarande stoppa den äldre läsaren. Prova även tomt spår efter omladdning, spårfärg i Mina projekt och ersättning med respektive utan N-5 i Variationer.
- Kör också `node tools/n5Live231.mjs --slow --long --curve` separat. Kontrollera att spårets filterfrekvens verkligen varierar under femstämmigt spel med chorus, rum och komp. Komplettera på en fysisk enklare Chromebook med wifi av, verklig ljudutgång och USB-MIDI. Lyssna särskilt efter knaster och avbrott.

## Motprov för 0.24.3

- Bevara checks/version-0242 och checks/src-0242. Kör tidigare slutprov inklusive `node tools/klang242.mjs --prior` och uppgradering från 0.24.2. I test:offline ingår legacy243.test.mjs. Kör även `node tools/legacy243.mjs` mot de riktiga byggena 0.24.2, 0.18.3 och slutbygget. Jämför projekt, ljud och WAV. Behåll avslag för okända skrivare med fel filversion, saknade ljud, ogiltiga värden och överstigna gränser.
- I test:editing ingår keys243, n5Short243, midi243, mic243 och micStorage243. Kör de fyra första med --old som motprov. Kör dessutom n5Short243 med --prior. Prova snabba släpp i samma ljudblock, röststöld, pedal, byte av MIDI-port, klanglista, Skift-drag, hållna pilar, Delete och Backspace. Kontrollera Lyssna med en simulerad lucka på 250 ms, mycket korta omtag, normal uppspelning och PCM från tidigare version.
- Kör midi243 med --slow växelvis på tidigare och aktuellt bygge, även med --lean. Redovisa antalet anslag, median, 95:e percentil och längst kötid från simulerad inmatning till meddelandet till ljudtråden. Skilj den tiden från fördröjning i ljudutgången.
- Stäng en testflik utan att stoppa MediaRecorder efter två sparade ljuddelar. Öppna utan nät och avkoda den hämtade inspelningen. Prova nekad och godkänd radering, vanlig sparning och omladdning, två flikar, nekad delskrivning och avbruten projekttransaktion. Använd syntetiska ljud.
