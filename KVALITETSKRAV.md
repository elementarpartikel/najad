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

## Vid ett nytt webbpaket

Utgå från projektroten med Node 24 eller senare, installerade beroenden och lokal Chrome. Kör mot det färdiga bygget. Använd separata testprofiler. Stäng en testserver före ett nytt prov på samma port.

| Prov | Godkänt resultat |
| --- | --- |
| `npm run build` och `npm test` | Typkontroll och byggsteg passerar. Enhetsprov, ljud och projekt, redigering, fel vid installation, fliklås och sparning fungerar. Testa även samtidig reparation, återanvändning av filkoppling, delade notklipp och vågformer. Vid 32 olika inspelningar får högst två avkodningsanrop överlappa vid ritning av vågformer. Kontrollera att alla laddas. |
| `node tools/cold-start.mjs` | När Chrome och servern stängts kan Chrome starta med nätet avstängt, öppna en gammal låt, lägga till ljud och spela. |
| `node tools/upgrade.mjs 0.11.9` | Ett befintligt projekt bevaras efter byte från 0.11.9. Packa först upp den versionen i `checks/version-0119`. Anpassa version och katalog vid nästa uppgradering. |
| `node tools/stability.mjs --slow` och `node tools/bench.mjs --large --production` | Två rapporterade kärnor, fyrdubblad CPU-bromsning. Spelklocka, mätare och filhantering fungerar. Använd `--runs=3` för upprepade prov. Jämför första startanropet, första uppmätta signalen och knappens namnbyte separat för både första spelning och omspelning. Avläsningarna väntar på webbläsarens bildruta och kan missa korta attacker. Ljudlatensen i hörlurarna kräver en egen mätning. Använd `--baseline` tillsammans med `--large --production` för den sparade 0.11.9 i `checks/version-0119`. |
| `node tools/pilot.mjs`, `node tools/classroom.mjs`, `node tools/school.mjs` | Mallar, uppgifter, elevsvar, återkoppling och tillgänglighet fungerar offline. |
| `node tools/stage.mjs`, `node tools/stretch.mjs`, `node tools/studio.mjs`, `node tools/performance.mjs`, `node tools/production.mjs`, `node tools/harbour.mjs` | MIDI, noter, inspelning, ljudbearbetning, automation och lokala projekt klarar respektive kontroll. |

Kör `npm run test:studio` för belastnings- och klassrumsproven samt studioproven utom `stage.mjs` och `stretch.mjs` som körs separat. Bekräfta att klassrumspaketet innehåller precis samma sex lektionsfiler och guide som `pilot/` och att guideversionen stämmer med `dist/pilot.html`. Kontrollera före en framtida incheckning att alla nya källfiler och prov finns med. Bygg och kör testerna i en ren kopia före publicering.

Kontrollera att testprofilen inte använder användarens projekt. Kontrollera webbpaketets sökvägar och SHA-256 mot det byggda innehållet. Skilj på lokal verifiering, fjärrkörning och fysisk pilot. Använd [Pilotguiden](pilot/Pilotguide.html) för den sista delen.
