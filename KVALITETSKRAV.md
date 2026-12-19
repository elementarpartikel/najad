# Kvalitetskrav för Najad Studio

## Vid en rättning

1. Beskriv elevens eller lärarens förväntade resultat. Försök framkalla felet på den berörda versionen i en isolerad profil. Skilj mätning, kodgranskning och antaganden åt.
2. Gör ett motprov med normal användning. Vid fördröjda operationer, stäng dialogen, byt låt eller öppna en andra flik. Kontrollera vilket projekt och vilken fil som faktiskt ändrats.
3. Lägg till ett automatiskt prov där det går. Spara och öppna igen. Kontrollera ljud, toner, längd och bevarade kommentarer när de berörs. Vid betydande förändringar ska någon annan granska lösningen innan huvudagentens slutkontroll.
4. Redovisa eventuella kvarstående fel och vilken utrustning som faktiskt användes. Ett simulerat mikrofonprov säger inget om drivrutiner eller rundgång i ett klassrum.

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
- I 0.13.0 provar `tools/pilot130.mjs` samtidiga lärarflikar, rapport med frivilliga moment överhoppade, tangentbordsfokus och visning i 1024, 768 och 480 pixlars bredd. Kör med `--old` för att visa felet med rensning i `checks/version-0130`. `tools/file130.mjs` jämför nedladdad fil, äldre prov, ändrade byte, olämplig filstorlek och lokala projekt före och efter. `tools/mic130.mjs` använder en syntetisk ljudström och provar nekad och sen åtkomst, tystnad, ton och avbrott. Alla tre ingår i `npm test`.

## Vid ett nytt webbpaket

I 0.14.0 ingår `tools/keys140.test.mjs`, `tools/audio140.mjs` och `tools/key140.mjs` i `npm test`. Kör även `node tools/key140.mjs --slow --screens` mot slutbygget. Provet mäter tonhöjd i ljuddata, jämför med originalet och kontrollerar både ett manuellt och ett automatiskt exemplar av samma ljud. Prova uppgradering med `node tools/upgrade.mjs 0.13.1` efter uppackning av 0.13.1 i `checks/version-0131`.

Utgå från projektroten med Node 24 eller senare, installerade beroenden och lokal Chrome. Kör mot det färdiga bygget. Använd separata testprofiler. Stäng en testserver före ett nytt prov på samma port.

| Prov | Godkänt resultat |
| --- | --- |
| `npm run build` och `npm test` | Typkontroll och byggsteg passerar. Enhetsprov, ljud och projekt, redigering, fel vid installation, fliklås och sparning fungerar. Testa även samtidig reparation, återanvändning av filkoppling, delade notklipp och vågformer. Vid 32 olika inspelningar får högst två avkodningsanrop överlappa vid ritning av vågformer. Kontrollera att alla laddas. |
| `node tools/cold-start.mjs` | När Chrome och servern stängts kan Chrome starta med nätet avstängt, läsa provmarkören, öppna en gammal låt, lägga till ljud och spela. Bekräfta ljudet i hörlurar separat. |
| `node tools/upgrade.mjs 0.13.0` | Ett befintligt projekt bevaras efter byte från 0.13.0. Packa först upp den versionen i `checks/version-0130`. Anpassa version och katalog vid nästa uppgradering. |
| `node tools/stability.mjs --slow` och `node tools/bench.mjs --large --production` | Två rapporterade kärnor, fyrdubblad CPU-bromsning. Spelklocka, mätare och filhantering fungerar. Använd `--runs=3` för upprepade prov. Jämför första startanropet, första uppmätta signalen och knappens namnbyte separat för både första spelning och omspelning. Avläsningarna väntar på webbläsarens bildruta och kan missa korta attacker. Ljudlatensen i hörlurarna kräver en egen mätning. Använd `--baseline` tillsammans med `--large --production` för den sparade 0.13.0 i `checks/version-0130`. Lägg till `--mixed` för trumklipp och stereo i varje spår med Delay och Kompressor. Provet räknar även antalet aktiva kompressorer. |
| `node tools/pilot.mjs`, `node tools/classroom.mjs`, `node tools/school.mjs` | Mallar, uppgifter, elevsvar, återkoppling och tillgänglighet fungerar offline. |
| `node tools/stage.mjs`, `node tools/stretch.mjs`, `node tools/studio.mjs`, `node tools/performance.mjs`, `node tools/production.mjs`, `node tools/harbour.mjs` | MIDI, noter, inspelning, ljudbearbetning, automation och lokala projekt klarar respektive kontroll. |

Kör `npm run test:studio` för belastnings- och klassrumsproven samt studioproven utom `stage.mjs` och `stretch.mjs` som körs separat. Bekräfta att klassrumspaketet innehåller precis samma sex lektionsfiler och guide som `pilot/` och att guideversionen stämmer med `dist/pilot.html`. Kontrollera före en framtida incheckning att alla nya källfiler och prov finns med. Bygg och kör testerna i en ren kopia före publicering.

Kontrollera att testprofilen inte använder användarens projekt. Kontrollera webbpaketets sökvägar och SHA-256 mot det byggda innehållet. Skilj på lokal verifiering, fjärrkörning och fysisk pilot. Använd [Pilotguiden](pilot/Pilotguide.html) för den sista delen.

Från 0.14.1 ingår `tools/chords141.mjs`, `tools/data141.mjs` och `tools/ui141.mjs` i `npm test`. De kan jämföra med ett sparat bygge i `checks/version-0140` via `--old`. `node tools/chords141.mjs --example` sparar även projekt och WAV i checks. Prova uppgradering med `node tools/upgrade.mjs 0.14.0`. På Chromebook, lyssna på Rain Neon och Poly Pluck tillsammans, dela en takt, kontrollera start och stopp i elevläge och öppna projektet igen utan nät.
