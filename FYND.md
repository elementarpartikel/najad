# Fyndregister för Najad Studio

Registret börjar med 0.11.9. Syftet är att kunna skilja återkommande fel från nya upptäckter och från problem i själva proven. Äldre rapporter finns i [GRANSKNING.md](GRANSKNING.md). Vi räknar inte om dem i efterhand utan belägg.

## Så används registret

Sök först efter samma orsak och samma konsekvens. Återanvänd id:t om felet återkommer. Lägg till en daterad rad med ny status, jämförelseversion, berörd användare, utlösande steg och provresultat. Om en ny orsak ger ett liknande symtom får den ett eget id med hänvisning till det tidigare fyndet.

| Huvudklass | Vad som krävs |
| --- | --- |
| Regression | Ett tidigare fungerande flöde fallerar i en senare version. Ange båda versionerna. |
| Följdfel | En specifik tidigare rättning orsakar ett annat problem. Visa sambandet och länka till rättningen. |
| Latent fel | Felet kan visas på en äldre version och upptäcktes först senare. Ange tidigaste påvisade version. |
| Arkitekturproblem | En gemensam konstruktion ger en konkret återkommande risk. Beskriv vilka flöden som berörs. |
| Testproblem | Mätmetod, väntan eller testdata förklarar ett felaktigt resultat. Kontrollera samma flöde med en oberoende metod. |

Välj den mest specifika styrkta klassen. Låt orsak och status stå som **under utredning** när belägg saknas. Övriga statusar är **öppet**, **rättat**, **verifierat** och **återöppnat**. Ange eventuell begränsning av verifieringen. Ett passerat omprov ensamt förklarar inte varför ett tidigare prov misslyckades.

Vid varje version redovisas nya fynd, återöppnade fynd, övertagna öppna fynd och kvarstående fynd separat. Räkna varje id en gång per grupp. Skilj produktfel från testproblem. Spara kod och frön för reproduktion. Använd aldrig elevmaterial i en felrapport.

## 0.11.9

Se [versionsgranskningen](GRANSKNING.md) för bevis, oberoende motprov och begränsningar. Id:n är beständiga även om status ändras.

### 17 december 2026

| Id | Klass | Status | Tidigaste belägg och konsekvens | Kontroll |
| --- | --- | --- | --- | --- |
| N-001 | Testproblem | Verifierat | 0.11.8. Efter inspelning räknade provet bara noter i visad takt. En tom andra takt gav falskt larm. | `record119.mjs` jämför de två takterna och projektfilen. `performance.mjs` väljer rätt takt. |
| N-002 | Latent fel | Verifierat | Påvisat i 0.11.8. När Reverb stängdes av mitt i uppspelning av ett monospår kunde en elev höra ett nivåhopp. | `reverb119.mjs` jämför nivåsteg och WAV, även med panorering och andra effekter. |
| N-003 | Latent fel | Verifierat | 0.11.8. Flytta sista delen först och kopiera andra delen i 3/4. Ett minimalt negativt värde på en volymkurva kunde stoppa en giltig redigering. | `model119.test.mjs`, frö 119, steg 11 samt två korta fasta prov. |
| N-004 | Latent fel | Verifierat | 0.11.8. Om huvudtråden var upptagen hamnade toner som väntade i kön fel och en sista ton kunde saknas. Skilt från N-001. | `record119.mjs` testar tangentbord och simulerad MIDI, inklusive inräkning, pedal och återöppning. |
| N-005 | Följdfel | Verifierat | Mellanbygge av 0.11.9 för N-004. En ton blev för lång när fönstret tappade fokus och bara starten tidskorrigerades. | `record119.mjs` testar fokusförlust. Separat jämförelse med MIDI. |
| N-006 | Följdfel | Verifierat | Mellanbygge av 0.11.9 för N-002. Att ta bort starkt Reverb gav större nivåsteg än i 0.11.8. | `reverb119.mjs` testar borttagning och återinsättning med 60 procent rumsklang samt med andra effekter. |
| N-007 | Testproblem | Verifierat | 0.11.9 efter N-004. Det äldre provet frös ljudtiden men tillät en verklig fördröjning före tangenttrycket. Det gav steg 5,2856 i stället för 5,3. | `notes118.mjs` använder samma tid för händelsen och avläsningen. Kravet på högst en miljondels stegs avvikelse kvarstår. |

N-001 och N-002 följde med som öppna frågor från 0.11.8. N-003 och N-004 upptäcktes nu i äldre kod. N-005, N-006 och testproblemet N-007 uppstod under utvecklingen. Inga återöppnade fynd. Fysisk utrustning och andra kombinationer finns beskrivna i [STATUS.md](STATUS.md).

### Vid publicering av 0.11.9

| Id | Klass | Status | Tidigaste belägg och konsekvens | Kontroll |
| --- | --- | --- | --- | --- |
| N-008 | Testproblem | Rättat | [GitHub Actions för b5c9fcd](https://github.com/elementarpartikel/najad/actions/runs/50176494855). Två prov skickade filer innan projektbytet var färdigt och mötte skyddsfrågan för den tidigare låten. | Vid 300 ms fördröjt projektlås återskapades frågan i studioprovet. Med väntan på avslutat byte öppnades filen och originalmixen kunde återställas. Fem prov använder nu `tools/newProject.mjs`. |
| N-008 | Testproblem | Rättat | [Omkörningen för e8ab7fd](https://github.com/elementarpartikel/najad/actions/runs/50177623255) klarade import och hela offlinejobbet. Vid öppning av en sparad låt kunde provet läsa den förra låtens sparstatus och ladda om före projektbytet. | `production.mjs` väntar på stängd dialog, rätt titel och klipp före omladdning. Med 300 ms fördröjt projektlås bevarades låt och identisk WAV. |
| N-009 | Testproblem | Rättat | [Pilotprovet för 9d59ac2](https://github.com/elementarpartikel/najad/actions/runs/50178564535) fick en negativ offlinekontroll. Efter omladdning saknades väntan på aktuell status. Loggen visar inte om en fil faktiskt saknades vid detta tillfälle. | `pilot.mjs` kräver nu Redo offline även efter omladdning. Lokalt godkändes både fullständig kontroll och varning vid avsiktligt borttagen guide. |

## 0.12.0 · 18 december 2026

| Id | Klass | Status | Tidigaste belägg och konsekvens | Kontroll |
| --- | --- | --- | --- | --- |
| N-010 | Latent fel | Verifierat | 0.11.9. Ett slag på steg 15,99 räknades till första takten vid kopiering men visades i nästa takt. | `beat120.test.mjs` kontrollerar 15,99, exakt taktgräns och avrundning efter kopiering. `class120.mjs` provar steg 11,99 i 6/8 och en delvis dold följande takt. |
| N-011 | Arkitekturproblem | Verifierat | Mellanbygge av 0.12.0. Bara vänster kanal användes vid inläsning av ett nytt stereoljud som trumslag. Ett ljud med signal enbart till höger blev tyst. | `ownDrums120.mjs` provar en sådan fil. `class120.mjs` jämför exporterad vågform med båda kanalerna i respektive originalfil. Äldre instruments nivåer behålls. |
| N-012 | Arkitekturproblem | Verifierat | Mellanbygge av 0.12.0. Även en tom rad kunde byta hela klippet från mono till stereo. Spårpanorering, kompressor och reverb kunde då ändra styrkan med cirka 3 dB. Besläktat med N-002 men utlöses av kanaltalet i trummixen. | `unit.test.mjs` kontrollerar tom och tyst rad. `reverb119.mjs` provar en hörbar rad vid 0, 1 och 100 procent panorering med olika spårpanorering, automation och effekter. |
| N-013 | Följdfel | Verifierat | Första rättningen av N-012 blandade mitt- och sidosignal. Vid helhöger slag och halv högerpanorering på spåret läckte signal till vänster. | En oberoende granskare mätte 176 till vänster före byte till nivåkurva och 0 efter. `reverb119.mjs` kontrollerar båda sidor. |
| N-014 | Följdfel | Verifierat | Efter N-013 återgick en panorering automatiskt till mono efter sista stereoklippet men nivåkompensationen låg kvar. Nästa monoklipp fick för låg nivå. | Fast kanaltal på berörd väg. Tre klipp i följd med samma ljud före och efter. Oberoende omprov av 18 kombinationer samt fasta kontroller i `reverb119.mjs`. |

Fem nya fynd, varav ett i tidigare version och fyra under utveckling. Inga återöppnade fynd, övertagna öppna fel eller kvarstående bekräftade fel i denna granskning. Se [STATUS.md](STATUS.md) för återstående fysiska prov.
