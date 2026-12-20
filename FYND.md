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

Vid varje version redovisas nya fynd, återöppnade fynd, övertagna öppna fynd och kvarstående fynd separat. Räkna varje id en gång per grupp. Skilj produktfel från testproblem. Spara kod och frön för reproduktion. Använd bara syntetiska projekt och testdata i felrapporter.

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

## 0.12.1 – lokal granskning av 0.12.0 den 18 december 2026

Utgångspunkt `53dedd0`. Varje rad nedan avser 0.12.0 om inget annat anges. Ett rapportavsnitt kan innehålla flera oberoende orsaker. Verifierat avser angivet prov eller kodkontroll, inte alla enheter.

| Id | Huvudklass | Status | Utlösare och följd | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-015 | Följdfel | Verifierat | N-012–014 lade nivåkurvan efter hela trumspåret. När även en inspelning fanns på spåret fick stereo fel nivå utifrån vilka klipp som ingick i uppspelningen. Även trummor utan radpanorering berördes. | `reverb119.mjs` jämför WAV, uppspelning från mitten, överlapp och olika panoreringar. Se även N-034. |
| N-016 | Arkitekturproblem | Verifierat | N-002 och N-006 skyddade monovägen. På panorerade trummor och vanliga stereospår kunde tillägg eller borttagning av Reverb bygga om kedjan och kapa Delay. | `reverb119.mjs` jämför mono, stereo, blandat och trummor med och utan andra effekter. Omordning av effekter kräver fortfarande lyssningsprov. |
| N-017 | Arkitekturproblem | Verifierat | MIDI använde anslag utan radnivå och klippte accenter. En tyst rad gav 127. | `projects.test.mjs` läser exporterade MIDI-byte, inklusive accent, dämpning och ett befintligt anslag på 91. |
| N-018 | Latent fel | Verifierat | En träff vid 15,999 avrundades till tick 1920, vilket kunde skapa en extra takt. | `projects.test.mjs` kontrollerar sista tillåtna tick och samtidiga slag. Separat från N-010 som gäller visning. |
| N-019 | Latent fel | Verifierat | Beskärning till exakt 1,25 s kunde ge 55 126 sampel. Ljudet gick då inte att välja. | `ownDrums120.mjs` provar exakt gräns samt för lång fil. Två sampels tolerans för äldre beskärningar. |
| N-020 | Arkitekturproblem | Verifierat | Radvalet använde hela källan även när eleven klippt bort början och slutet på tidslinjen. | `ownDrums120.mjs` tar bort källklippet och öppnar projektfilen igen. `projects.test.mjs` kontrollerar referenser och gränser. Långa källor kräver fortfarande Wave. |
| N-021 | Latent fel | Verifierat | Dold åttondelslängd styrde steginmatning och kunde låsa pekaren i korta klipp. | `editor121.mjs` provar sextondel, för kort region, delat klipp och pianorulle. |
| N-022 | Arkitekturproblem | Verifierat | Kitbyte raderade radval. Ångra efter en mixändring tog i stället bort föregående slag. | `editor121.mjs` provar kitbyte, återställning, ångra och gör om. Se N-035. |
| N-023 | Latent fel | Verifierat | Ctrl+A följt av Delete kunde ta bort slag i andra takter utan synlig markering. | `editor121.mjs` provar tangenterna i Beatmaker. Pianorullens markering kvarstår. |
| N-024 | Arkitekturproblem | Verifierat | Färdiga beats kapade en 4/4-fras i 6/8 och skrev över dolda takter i delade klipp. | `editor121.mjs` kontrollerar virvel på steg sju, bevarad andra takt, ofullständig takt och blockerad kopiering. |
| N-025 | Arkitekturproblem | Verifierat | Efter N-010 räknade swing fortfarande över hela klippet. Samma slag fick olika fördröjning före inre och sista taktstrecket. | `projects.test.mjs` provar fem taktarter. Separat ljudprov 4/4 → 3/4 → 4/4 gav samma start vid återgång. |
| N-026 | Latent fel | Verifierat | Fokus försvann vid radering, sparande eller mixåterställning. Även borttagning av sista beatet från annan flik kunde ta bort kontrollen med fokus. Panelknappar gav dubbel status. | `class120.mjs` provar Enter, Behåll, bekräftelse, annan flik, ångra och knappstatus. Fysisk skärmläsare återstår. |
| N-027 | Latent fel | Verifierat | Förvalt beat kunde ha fel taktart trots en användbar träff. Taktart saknades i listan. Mellanslag kunde kringgå namnkontrollen i lagringsfunktionen. | `class120.mjs` och `beat120.test.mjs` jämför matchande och avvikande taktarter samt dubbletter. |
| N-028 | Latent fel | Verifierat | Kompaktläget föll bort vid 768 × 600. Stora knappar och hög kontrast täckte inte hela Beatmaker. | `class120.mjs` provar liten skärm, stor text och hög kontrast. Vertikal rullning behövs ibland. |
| N-029 | Arkitekturproblem | Verifierat | Ljud i återställningsrutan kunde få samma namn och tappa källnamnet när trumspåret låg först. | `projects.test.mjs` provar namn, flera utsnitt och borttaget källspår. |
| N-030 | Latent fel | Verifierat | Okänt biblioteksval i trumraden gav generellt filfel. | `projects.test.mjs` jämför saknat biblioteksljud med trasig referens till eget ljud. |
| N-031 | Latent fel | Verifierat | Exemplet på huvudsidan väntade på bildrutor för att stänga ljudenheten. | `landing121.mjs` stoppar bildrutor, provar nekad enhet samt start, stopp och omstart. |
| N-032 | Arkitekturproblem | Verifierat | Huvudsidans kontroll låg utanför standardprovet. En utebliven träff vid sökning efter typsnitt kunde passera obemärkt. | `npm test` kör `landing/verify.mjs` och webbläsarprovet lokalt. Ingen ny CI-körning. |
| N-033 | Latent fel | Verifierat | Huvudsidans genväg till innehållet gav inget tydligt fokusmål. Dekorativ grafik saknade konsekvent avgränsning. | Kontroll av markup och tangentbord vid 360 px i `landing121.mjs`. |
| N-034 | Följdfel | Verifierat | Mellanbygge för N-015 i 0.12.1 påverkade även spår med två vanliga monofiler och distorsion. Nivån ändrades från 4844 till 5689. | `reverb119.mjs` jämför med och utan andra filen. Specialvägen kräver både trummönster och fil. |
| N-035 | Följdfel | Verifierat | Mellanbygge för N-022. När fokus flyttades från panorering till volym under dragning delades en ändring i flera ångraposter. | `editor121.mjs` flyttar fokus och drar genom tio lägen. Ett ångra återgår till 33 procent. |
| N-036 | Latent fel | Verifierat | Två slag före nästa React-uppdatering skrevs på samma steg. Bara ett slag blev kvar. | `editor121.mjs` provar tät följd och separata tangenttryck. |
| N-037 | Testproblem | Verifierat | I provsviten för 0.12.0 utvärderades löftet i stället för svaret i tolv asynkrona väntvillkor. Flikkopian var fortfarande låst när provet försökte radera den. | `waitUntil.mjs` inväntar svaret. `projects.test.mjs` testar falskt, sant och tidsgräns. Separat Chromeprov samt omprov i fyra testfiler. Appens fliklås kvarstår. |
| N-038 | Testproblem | Verifierat | De parallella Vite-proven för projekt och tillstånd försökte starta varsin WebSocket-server på port 24678 trots avstängd HMR. | Båda använder nu `ws: false`, liksom beatprovet. 33 Node-prov utan portfel. |
| N-039 | Arkitekturproblem | Verifierat | Gitarrstudion saknade nivåfaktorn för panorerade trummor före förstärkaren. Besläktat med N-015, men gäller egen förlyssningsväg. | `editor121.mjs` jämför ingångsnivån i 0.12.0 och 0.12.1 för helt och kortat klipp. Piano behåller förstärkning 1. Separat lyssning med förstärkare återstår. |

25 nya id, varav två testproblem och två följdfel i mellanbyggen. Inga återöppnade eller övertagna öppna id. Inga kvarstående bekräftade fel i de undersökta fallen. Begränsningar och kvarvarande manuella prov finns i [STATUS.md](STATUS.md).

## 0.12.2 – 18 december 2026

Baslinjen är den lokala versionen 0.12.1, sparad före ändringarna i `checks/version-0121`. Senaste incheckningen är äldre. Testerna använder isolerade profiler och syntetiska projekt.

| Id | Huvudklass | Status | Utlösare och följd | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-040 | Latent fel | Verifierat | 0.12.1. En nyare räddningsfil fick sin kontrollsumma kopplad till en äldre lokal låt efter nekad autosparning. Efter omstart och godkänt Skriv över kunde två spår bli ett på disk. | `save122.mjs --old` reproducerar. I 0.12.2 är tvåspårsfilen kvar. Vid en fördröjd lyckad transaktion återkommer filkopplingen som vanligt. |
| N-041 | Latent fel | Verifierat | 0.12.1 behandlade AbortError mitt i själva skrivningen som ett frivilligt avbrott i filväljaren. Eleven kunde fortfarande se det förra sparbeskedet. | `save122.mjs` framkallar både avbruten skrivning och avbruten Spara som. Bara skrivfelet ska varna. |
| N-042 | Latent fel | Verifierat | 0.12.1. Om pilotguiden försvann efter start stod Redo offline kvar även efter att hämtningen misslyckats. | `offline122.mjs` provar känd fil, okänd sökväg, reparation och återöppning. Fullständig kontroll vid start behövs inte för varningen. |
| N-043 | Arkitekturproblem | Verifierat | 0.12.1. En JS-modul med rätt SHA-256 men innehållstyp text/html fick godkänt i Pilot trots att Chrome vägrade ladda den. | `offline122.mjs` jämför faktisk modulimport med verifieringen före och efter rättning. Rätt typ och rätt byte godkänns efter reparation. |
| N-044 | Latent fel | Verifierat | 0.12.1. Efter godkänd grundkontroll kunde Pilot visa klart trots att en ny kontroll redan hade signalerat fel till studion. Skilt från N-042 som gäller själva upptäckten. | `offline122.mjs --old` kontrollerar att felet fanns efter separat verifiering. `pilot122.mjs` provar att det gamla resultatet dras tillbaka och att en ny rapport kan visa felet. |
| N-045 | Arkitekturproblem | Verifierat | Kodgranskning av första utkastet till 0.12.2. Omstartens historiska resultat berodde på aktuell nätstatus. Återanslutning före hämtningen skulle ändra rapporten. | `pilot122.mjs` jämför hela rapporten före och efter återanslutning. Wifi som bryts först efter start ger ingen möjlighet till bekräftelse. |
| N-046 | Arkitekturproblem | Verifierat | Kodgranskning av första utkastet till 0.12.2. En utgången markör doldes tillsammans med rensningsknappen. | `pilot122.mjs` provar ett dygn plus en timme. Markören går att rensa och kan inte användas för bekräftelse. |

Sju nya id varav fem påvisade i 0.12.1 och två i utkastet till 0.12.2. Inga återöppnade, övertagna öppna eller kvarstående bekräftade fel i de undersökta fallen. Se [granskningen](GRANSKNING.md) för begränsningar.

## 0.12.3 – 18 december 2026

Utgångsläge är lokal 0.12.2, sparad i `checks/version-0122` och `checks/base123`. Nedan avser provnamn filer i `tools/`. En simulerad ljudenhet provar webbläsarlogiken. Verklig hörbarhet kontrolleras separat.

| Id | Huvudklass | Status | Utlösare och följd | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-047 | Följdfel | Verifierat | N-040 skyddade direkt omstart men kunde överföra en väntande räddningskoppling till ett mindre projekt efter Ångra. Byte med full kvot blockerades även med aktuell fil. | `save123.mjs` jämför filens antal spår efter omladdning och Ctrl+S. En verifierad fil medger byte. Ändrat innehåll av samma storlek gör det möjligt att neka bytet. |
| N-048 | Arkitekturproblem | Verifierat | En fördröjd första manuell version i flikkopia kunde godkänna en nyare osparad ändring. N-040 förlitade sig på det beskedet. | `save123.mjs` stänger Versionshistorik, ändrar och nekar lokal skrivning. Kontroll av stängningsskydd och filinnehåll. |
| N-049 | Arkitekturproblem | Verifierat | Avbrutet projektbyte under väntan på textsparning kunde bekräfta en äldre skrivning för en nyare låt. Samma konsekvens som N-048 via annan kodväg. | `save123.mjs` fördröjer transaktionen och avbryter med Escape. `save122.mjs` provar en lyckad sen skrivning av samma redigering. |
| N-050 | Arkitekturproblem | Verifierat | En oläsbar fil stoppade fortsatt verifiering i sin kö. Filnamnen kunde fortfarande ge grönt och hindra reparation. Besläktat med N-042. | `maintenance118.test.mjs` simulerar fel i flera läsningar, ny worker, försök utan nät och återanslutning. Friska filer bevaras. |
| N-051 | Latent fel | Verifierat | SVG med fel innehållstyp föll utanför kontrollen i N-043. | `offline122.mjs --before` och ordinarie prov jämför samma byte serverade som HTML respektive SVG. |
| N-052 | Latent fel | Verifierat | Borttagning av Reverb och återinsättning efter Delay gav ett nivåsprång och raderade ett väntande eko. | `reverb119.mjs` mäter eko och nivåsteg, även vid 10 ms mellan ändringarna. |
| N-053 | Följdfel | Verifierat | N-015 gav trummor med inspelning nivåkompensation före distorsion och förstärkare även om filen var mono. Annat fall än två vanliga monofiler i N-034. | `reverb119.mjs` jämför ensam trumma med samma trumma följd av mono respektive stereo, med och utan radpanorering. |
| N-054 | Följdfel | Verifierat | N-015 kompenserade före Delay utifrån en annan tidpunkt än ekots panorering. Även Reverb-bypass påverkade ekots nivå. | `reverb119.mjs` mäter ekot vid automatiserad panorering och urkoppling mot separat referens. |
| N-055 | Latent fel | Verifierat | Kompressor på monospår växlade kanalantal tvärt vid förbikoppling och borttagning. | `reverb119.mjs` mäter både mittläge och vänsterläge, återaktivering och torr nivå mot WAV. |
| N-056 | Arkitekturproblem | Verifierat | Pilot kunde godkänna pausat ljud. Även enhet som pausas under förberedelse kunde ge startbesked. | `review123.mjs` provar nekad, hängande och verkningslös återstart, ny fungerande förlyssning och avbruten inspelningsstart. `reverb119.mjs` pausar under avkodning. |
| N-057 | Latent fel | Verifierat | Klocka som ställts tillbaka i 0.12.2 medgav omstartsbekräftelse i samma dokument. Framtida markör gav fel förklaring. | `review123.mjs` flyttar tiden en timme bakåt och öppnar dialogen igen. `pilot122.mjs` provar annan start, framtid, utgången tid och nätkontakt. |
| N-058 | Latent fel | Verifierat | Ett byte till Lektionsbank raderade rapporten från Pilot i 0.12.2. | `pilot122.mjs` jämför hämtade rapporter före och efter flikbyte. Ändrad offlinestatus drar fortsatt tillbaka godkänt resultat. |
| N-059 | Latent fel | Verifierat | N-036 gällde trummor. Pianorullens separata villkor lät flera snabba toner dela plats och korta utsnitt fastna på första steget. | `review123.mjs` kontrollerar exporterade tonstarter och växlar från för långt till kortare notvärde. |
| N-060 | Följdfel | Verifierat | N-026 behöll tangentbordsfokus men Mer kontrast gav en inaktiv Återställ mix samma utseende som en aktiv knapp. | `class120.mjs` jämför beräknad stil i båda lägena och tangentbordsfokus. |
| N-061 | Arkitekturproblem | Verifierat | Ett sent fel från föregående förlyssning kunde nollställa en ny markering. | `reverb119.mjs` byter från saknad sampling till giltig fil direkt och kontrollerar returvärdena för båda försöken. |

15 nya id. Inga återöppnade eller övertagna öppna id. De tidigare direkta fallen i N-040, N-042, N-043 och N-036 har egna prov kvar. Inga kvarstående bekräftade fel i ovanstående flöden efter omproven. Fysiska prov återstår enligt [STATUS.md](STATUS.md).

## 0.13.0 – 18 december 2026

Utgångsversionen är lokal 0.12.3 i `checks/version-0123`. Båda fallen nedan gäller lärarens tillfälliga provmarkör, inga låtar eller elevarbeten.

| Id | Huvudklass | Status | Utlösare och följd | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-062 | Latent fel | Verifierat | I 0.12.3 läste två flikar samma markör. Den ena förberedde ett nytt prov. Rensa från den andra raderade även den nya markören. | `pilot130.mjs --old` visar förlusten i IndexedDB. I 0.13.0 behålls den nyare markören och fliken varnar. Ett nytt rensningsval med aktuell markör fungerar. |
| N-063 | Följdfel | Verifierat | Första rättningen av N-062 nekade en konkurrerande förberedelse men uppdaterade endast det internt lästa värdet. Knappen Förbered fanns kvar och ett andra tryck kunde ersätta den andra flikens prov. | `pilot130.mjs` i mellanbygget fann en knapp där noll väntades. Efter rättning kontrolleras att markören överlever, att Förbered försvinner och att den redan öppna fliken inte får bekräfta omstart. |

Två nya id, inga återöppnade, övertagna öppna eller kvarstående bekräftade fel i de undersökta fallen. Skolans verkliga enheter återstår att kontrollera.

## 0.13.1 · Granskning av lokala 0.13.0, 18 december 2026

| Id | Huvudklass | Status | Utlösare och följd i 0.13.0 | Prov och motprov i 0.13.1 |
| --- | --- | --- | --- | --- |
| N-064 | Följdfel | Verifierat | N-047 tillät projektbyte med verifierad räddningsfil. Vid full kvot och nekad eller sen läsning av B:s filkoppling ärvde en äldre A räddningsfilen vid A → B → A. Ctrl+S ersatte två spår med ett. | `save131.mjs` med och utan `--old`. Två spår kvar i båda fallen, separat fil med ett. Återställd normal koppling kräver bekräftelse. Val av öppet projekt behåller redigeringen utan bytesfråga. |
| N-065 | Följdfel | Verifierat | Efter N-062 och N-063 kunde ett läsfel vid bekräftelse lämna markören känd internt men dölja den i Pilot. Ett nytt prov kunde ersätta den. | `pilot131.mjs` med och utan `--old`. Bekräfta finns kvar, ett nytt försök lyckas. Rapporten behåller bekräftelsen vid misslyckad rensning. |
| N-066 | Följdfel | Verifierat | Efter N-062 kunde en annan flik skriva mellan rensning och återläsning. Pilot visade att den rensade markören var sparad. | `pilot131.mjs` köar skrivning direkt efter rensning. Rätt besked om rensning, konflikt vid nästa försök, den andra flikens prov bevaras. |
| N-067 | Latent fel | Verifierat | Snabbkontroll under reparation av fel innehållstyp gav grönt trots skadad fil. Angränsar till N-051. | `maintenance118.test.mjs` håller reparation öppen. Snabbkontroll nekas även om den hunnit starta före reparation. Ny kontroll fungerar efteråt. |
| N-068 | Latent fel | Verifierat | Fel vid listning eller öppning av cache före reparationsloopen passerade utanför felskyddet i N-050. | `maintenance118.test.mjs` provar båda felen, bestående varning där lagringen svarar igen och ny reparation. Helt spärrad lagring kan inte bevara en varning över omstart. |
| N-069 | Arkitekturproblem | Verifierat | Mikrofonprov och inspelning begärde olika ljudbehandling. Startklick och tal med pauser kunde underkännas. | `mic130.mjs` jämför inställningar, startklick och glesa signaler med tystnad. Simulerad ingång. |
| N-070 | Latent fel | Verifierat | Tystad ingång eller fel vid start av ljudklockan gav råd om rumsljud eller mikrofonbehörighet. | `mic130.mjs` provar tystad mikrofon, nekad och sen åtkomst, uteblivet svar från ljudenheten, saknad ljudingång, stoppad klocka, avbrott och fungerande signal. |
| N-071 | Latent fel | Verifierat | Grundkontrollen tappade tangentbordsfokus. För liten rapporttext, ojämna flikar, vita statusbesked och avvikande rapportknapp i Pilot. | `pilot131.mjs` kontrollerar Enter, färger, höjder, guide och 16 px vid 768 px. Fysisk ChromeVox återstår. |
| N-072 | Latent fel | Verifierat | En läsning som aldrig avslutades blockerade Pilot tills läraren lämnade fliken. Enbart React-tillstånd skyddade mot samtidiga anrop. | `file130.mjs` håller kvar läsning, avbryter och släpper det sena svaret. Manuellt avbrott, flikbyte, utlöst tidsgräns, nytt försök och två klick i samma körning passerade. Fördubblad filväljare var en risk vid kodläsning, inget separat reproducerat fel. |
| N-073 | Latent fel | Verifierat | Tangenttryck och gitarrens referenston kunde kasta synkront när ljudenheten saknades. Annan anropsväg än N-056. | `review123.mjs` och `pilot131.mjs` simulerar en saknad ljudenhet, fångar sidfel och återställer ljudet. Gitarr och pianorulle kan användas igen. |

Tio nya id, varav tre följdfel. Inga återöppnade id. Dataskyddet i provrapporten och de tidigare rättningarna för blandade ljudspår har inte krävt ändringar.

## 0.14.0 · 19 december 2026

| Id | Huvudklass | Status | Orsak och konsekvens | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-074 | Arkitekturproblem | Verifierat | I den första lokala 0.14.0-koden behandlades en ännu inte vald tonart och uttryckligt vald Ingen tonart lika när projektinställningar sparades. En elev som sparat inställningarna före första loopen kunde förlora automatvalet. | Två oberoende kodgranskare identifierade detta. Separata fältvärden bevarar avsikten. `key140.mjs` sparar, lägger in Rain Neon och drar in Marimba. `keys140.test.mjs` kontrollerar uttryckligt val och redan insatta toner. Den första varianten prövades genom kodläsning. |
| N-075 | Testproblem | Verifierat | Det nya provet väntade på ett importerat projekt utan att besvara bekräftelsen vid byte från en låt med spår. | Väntan löpte ut vid titeln. Efter klick på Öppna kontrolleras titeln, originaltonhöjden och elevens aktiva val att anpassa tidigare klipp. Ingen bekräftelse togs bort ur produkten. |

## 0.14.1 · 20 december 2026

Sju nya fynd, inga återöppnade. Samtliga påvisades i 0.14.0. Ett namn som överlever en för hand ändrad ters är ett motprov inom N-076.

| Id | Huvudklass | Status | Orsak och konsekvens | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-076 | Latent fel | Verifierat | Ackordverktyget lagrade namnen i skapandets tonart. Efter C-dur → D-moll stod C kvar fast F, A och C spelades. | `chords141.mjs --old` och omprov. Kontrollera tonerna mot symbolerna, inklusive bas i omvändningar. Eget namn, ändrad ters och återgång i `keys140.test.mjs`. |
| N-077 | Arkitekturproblem | Verifierat | Pianorullen byggde om ett biblioteksljud utan tonart och paket. Noteditorn kopierade uppgifter även efter ändring. | `data141.mjs --old` och omprov med Strandlinje · Melodi. Gemensam sparregel, tonerna får ligga i annan ordning men en ändrad ton släpper tonartsuppgiften. |
| N-078 | Latent fel | Verifierat | Ett första byte av tonart kunde se ut som ett taktbyte när 4/4 var implicit. Snabba nya byten saknade egen version. | `data141.mjs` jämför 0.14.0 och slutbygget. Tre tonartsbyten och separat ändring av Auto för nya loopar inom en minut. |
| N-079 | Latent fel | Verifierat | Sökning kunde dölja stoppknappen medan ljudet fortsatte. | `ui141.mjs` visar skillnaden för en loop och ett paket. Förlyssningen fortsätter om träffen är kvar. |
| N-080 | Arkitekturproblem | Verifierat | Korta klipp saknar utrymme för tonartsknapp. Elevläget gömde samtidigt verktygsradens alternativ i 0.14.0. | `ui141.mjs` delar vid första slaget. Öppna med tangentbordet i elevläge och jämför med normalt läge. |
| N-081 | Arkitekturproblem | Verifierat | Klippdialogen använde bibliotekets förlyssning av hela ljudet utan klippets start och längd. | `ui141.mjs` mäter Web Audio-anrop för 1 och 15 slag och ett förlängt klipp med förskjuten start. Bibliotekets hela loop finns kvar. |
| N-082 | Latent fel | Verifierat | Vid ett oktavsteg och exakt motsvarande tempokvot kunde en snabbare väg förbi tidssträckningen hoppa över kanttoningen och ge ett klick. | `audio140.mjs` mäter övergången i WAV och kontrollerar att noll halvtoner lämnar originalet i fred. |

## Publicering av 0.14.1 · 20 december 2026

| Id | Huvudklass | Status | Orsak och konsekvens | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-008 | Testproblem | Återöppnat och rättat | [GitHub Actions](https://github.com/elementarpartikel/najad/actions/runs/50552298360) väntade förgäves på Rain Neon. Det nya ackordprovet kunde fylla i sökfältet i det gamla biblioteket före avslutat projektbyte. | Vid 450 ms fördröjt projektlås var dialogen öppen och den nya sökrutan tom. Med befintliga `newProject(page)` var dialogen stängd och sökningen kvar. Samma prov utan fördröjning och de två efterföljande proven passerade lokalt. |

## 0.15.0 · 20 december 2026

| Id | Huvudklass | Status | Orsak och konsekvens | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-083 | Testproblem | Rättat | Det första kompatibilitetsprovet försökte skapa en andra flik i den enskilda sidans automatiska Playwright-profil. Körningen avbröts innan den kunde kontrollera delad lokal lagring. | `tools/legacy150.mjs` öppnar nu båda flikarna i samma explicita BrowserContext. Separat kontroll av två starter från samma äldre låt gav egna id:n och lämnade originalet kvar. |
| N-084 | Arkitekturproblem | Verifierat | I den första lokala musikkopian kunde en äldre uppgiftsrubrik följa med i det vanliga titelfältet även när lesson tagits bort. Det påverkar även filnamnet vid export. | `tools/legacy150.test.mjs` provar exakt uppgiftsrubrik, kod och återkoppling i titel, oförändrat original och en egen låttitel. Kända automatiska titlar ger Musikkopia. Granska alltid egna texter och inspelningar. |

## 0.15.1 · 20 december 2026

| Id | Huvudklass | Status | Orsak och konsekvens | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-084 | Arkitekturproblem | Återöppnat och verifierat | Titelskyddet i 0.15.0 missade kopior, återställda låtar och urval när tidigare versioner lagt till flera suffix eller förkortat en titel. | `legacy150.test.mjs` föll på den tidigare funktionen. Jämför automatisk titel i flera led, egen titel med liknande suffix, original och återläst fil. |
| N-085 | Arkitekturproblem | Verifierat | I 0.15.0 kunde en fil försvinna efter att den kontrollerats, medan resten av kontrollerna fortsatte. En reparation kunde också rapportera framgång med en saknad fil. Ett gammalt cachehandtag kunde ge en inaktuell bild. | `offline151.mjs` tar bort ett läst ljud och behåller en extra nyckel. `maintenance118.test.mjs` simulerar förlust vid reparation och ett gammalt handtag. Kontrollera efter ny öppning, lyckad reparation och enstaka ljud utan extra inventering. |
| N-086 | Latent fel | Verifierat | I 0.15.0 kunde en vanlig hämtning ur cachen returnera en modul med fel innehållstyp efter godkänd kontroll. Chrome avvisade den men appen visade grönt. Angränsar till N-043 och N-051 som gällde själva kontrollen. | `offline151.mjs` ändrar enbart innehållstyp, försöker importera modulen och kontrollerar varning, reparation och omstart. |
| N-087 | Latent fel | Verifierat | I 0.15.0 tog filtren hela det tillgängliga utrymmet vid stor förstoring. Ljudträffarna gick inte att nå på skärmen. | `access151.mjs` jämför 683 × 384 och 512 × 325 med 1024 × 650, kontrollerar synlighet och lägger till ett ljud med tangentbord. |
| N-088 | Latent fel | Verifierat | I 0.15.0 tappade tangentbordsanvändaren platsen vid öppning och stängning av biblioteket. | `access151.mjs` provar sökfält, namngivet område, Escape, stängningsknapp och automatisk stängning. Prova även mallar och fokus tillbaka till Mallar. |
| N-089 | Latent fel | Verifierat | I 0.15.0 avmarkerade Escape ett valt klipp inifrån Arkiv och fokus föll bort. Tab ut lämnade menyn öppen framför studion. | `navigation151.mjs` provar båda vägarna och vanlig öppning av Mina projekt med Enter. |
| N-090 | Arkitekturproblem | Verifierat | I 0.15.0 upprepade flera knappar sitt fasta namn som beskrivning i Chromes tillgänglighetsträd. Den som fokuserade en knapp fick ingen beskrivning av aktuellt värde. | `navigation151.mjs` läser tillgänglighetsträdet för projektnamn, offlinestatus, tonart, tempo och taktart. Även efter mallbyte kontrolleras projektnamn, tempo och tonart. Fysisk ChromeVox återstår. |

Sex nya fynd och ett återöppnat. Samtliga verifierade i de redovisade fallen. Inga övertagna öppna eller kvarstående bekräftade fel i de undersökta flödena. Fysisk utrustning återstår enligt [STATUS.md](STATUS.md).

## 0.16.0 · Instrumentrespons och MIDI

| Id | Huvudklass | Status | Orsak och konsekvens | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-091 | Latent fel | Verifierat | I 0.15.1 kunde en kall sampling starta efter tangentsläpp. Ljudet kom då för sent trots riktig inspelningstid. | `live160.mjs --old` pausar avkodning. Ett sent anslag i 0.15.1, noll i 0.16.0. Tre varma omtag ska alla starta direkt. En mycket kort kall ton kan utebli i medhörningen. |
| N-092 | Arkitekturproblem | Verifierat | I 0.15.1 fick första anslaget vänta på instrumentets laddning eller beräkning av en hel syntton. | `response160.mjs` jämför första flygelton, åtta korta toner och ett ackord. `live160signal.mjs` jämför även tonhöjd, nivå, avklingning och trummornas filter. Separat hårdvaruprov återstår. |
| N-093 | Latent fel | Verifierat | I 0.15.1 klippte två kanaler med samma ton av varandra. CC120 och CC123 på en kanal tystade även andra kanaler och CC121 kunde lämna pedaltoner kvar. | `midi160.mjs` med och utan --old. Jämför samma ton på två kanaler, olika toner, omtag med pedal och full återställning. |
| N-094 | Latent fel | Verifierat | I 0.15.1 kunde direkt återanslutning lämna tonen kvar eller byta MIDI-ingång när en andra enhet fanns. | `midi160.mjs` med och utan --old. Prova snabb återanslutning, manuellt byte, gammal ingång, urkoppling och fokusförlust. |
| N-095 | Arkitekturproblem | Verifierat | Individuell avrundning kan radera omtag, flytta en attack utanför ett fritt delat klipp eller dela upp ett ackord som ligger kring en mittpunkt. | `take160.test.mjs` provar bruten klippgräns, upprepningar, ackord, löpningar och omslag. `take160.mjs` kontrollerar exporterade positioner och styrkor. Manuell sammanslagning av trumslag är avsiktlig. |
| N-096 | Följdfel | Verifierat | Mellanbygge av 0.16.0. Ångra återställde antal takter men tappade Auto. | `take160.mjs` växlar Auto och fast längd åt båda håll med Ångra och Gör om. |
| N-097 | Följdfel | Verifierat | Mellanbygge av 0.16.0. En stor positiv MIDI-justering kunde stapla flera anslag på första steget. | `take160.test.mjs` provar +250 ms med två anslag 60 ms isär. Jämför med normal justering och sista tonen i `take160.mjs`. |
| N-098 | Följdfel | Verifierat | Ny tagning kunde ersätta klippet med enbart provtoner när inräkningen avbröts. | `take160.mjs` föll på mellanbygget. Efter rättningen lämnas föregående tagning kvar. `record119.mjs` behåller en tidig ton som hålls in på slag ett. |
| N-099 | Följdfel | Verifierat | Den första ackordstoleransen i N-095 var längre än en trettiotvådel vid högt tempo. Två korrekt placerade toner blev ett ackord. | `take160.test.mjs` jämför 180, 188 och 200 BPM med 1/32 och ett tätt ackord på 1/16. |
| N-100 | Arkitekturproblem | Verifierat | Automatisk oktavförflyttning vid MIDI-spel kunde släppa datorns tangenter under blandat spel. | `take160.mjs` håller A nere medan MIDI spelar utanför oktaven. Kontrollera i projektfilen att hela notlängden är kvar. |
| N-101 | Testproblem | Verifierat | Ett äldre prov injicerade ett fel när pianorullen skapade en ny sträng av hela utkastet för varje omritning. Den beräkningen har tagits bort. | `regression.mjs` utlöser i stället felet när klaviaturen ritas efter inspelningsstart. Kontrollera att felrutan kan stängas och att projektet kan redigeras. |
| N-102 | Följdfel | Verifierat | Mellanbygge av 0.16.0. Separat uppdatering av anslagsvärdet ökade antalet layoutberäkningar vid MIDI-spel. | `response160.mjs` jämför samma 13 anslag. `midi160.mjs` kontrollerar visat värde och att återställning rensar det. |
| N-103 | Testproblem | Verifierat | I offlineprovet kunde testservern byta fil före aktivering. Under hög belastning försvann knappen ibland innan det automatiska musklicket nådde den. Orsaken till förflyttningen är inte fastställd. | `offline-test.mjs` väntar med filbytet tills Försök igen aktiveras med Enter och räknar aktiveringar. Separat omprov och fullständig körning passerade reparationssteget. Prova även med mus på långsam enhet. |

Tretton nya fynd, varav två testproblem. Inget tidigare fynd återöppnat. N-004 gäller tidsstämplade händelser i inspelningen och dess prov kvarstår. Utrustningsproven är öppna enligt [STATUS.md](STATUS.md).

## 0.16.1 · 20 december 2026

| Id | Huvudklass | Status | Orsak och konsekvens | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-093 | Latent fel | Återöppnat och verifierat | I 0.16.0 tappade kanal ett en pedalhållen ton när kanal två spelade och släppte samma ton. | `midi161.mjs` jämför två kanaler med en respektive två nedtryckta pedaler. `midi160.mjs` kontrollerar vanligt omtag och CC120/121/123. |
| N-094 | Latent fel | Återöppnat och verifierat | I 0.16.0 tog en annan ingång över när den valda enheten drogs ur. Anslag kunde hamna i fel tagning. | `midi161.mjs` provar automatisk första anslutning, urkoppling, återanslutning och manuellt val av en annan enhet. Den andra porten förblir tyst tills den valts. |
| N-098 | Följdfel | Återöppnat och verifierat | Vid −150 ms i 0.16.0 kunde en helt avslutad provton under inräkningen ersätta klippet om användaren stoppade först efter slag ett. | `take161.mjs` jämför Ny tagning före och efter rättning med återläst fil. `take160.test.mjs` jämför med en tidig ton som hålls in på slag ett. |
| N-103 | Latent fel | Återöppnat och verifierat | En fördröjd uppgift om 74 MiB ledigt flyttade Försök igen uppåt 10,72 px i 0.16.0. Ett riktigt musklick nära nederkanten kunde utebli. | `offline161.mjs` håller pekaren stilla mellan nedtryckning och släpp vid 1024 × 650. Noll respektive ett klick. Omstart utan nät och enbart ny cache. `offline-test.mjs` provar Enter. Alla äldre tidsgränsfel har inte samma styrkta orsak. |
| N-104 | Latent fel | Verifierat | I 0.16.0 förkortade en ändring på 48 ms i Chromes uppgift om utgångslatens en redan hållen ton och flyttade efterföljande anslag. | `take161.mjs` varierar uppskattningen mitt i en ton och kontrollerar exporterade positioner, längder och nästa tagning. `record119.mjs` kontrollerar fortfarande köade händelser. |
| N-105 | Latent fel | Verifierat | I 0.16.0 nollställdes nedtryckt pedal vid instrumentbyte trots samma port. | `midi161.mjs` kontrollerar att föregående ton stoppas, nästa hålls kvar och uppsläppt pedal tystar den. |
| N-106 | Latent fel | Verifierat | I 0.16.0 räckte en släppt pekare för att tysta en ton vars bokstavstangent fortfarande hölls. Annan mekanism än N-100. | `take161.mjs` provar samtidig A och skärmtangent C3. Kontrollerar tryckt knapp och tre hela steg i projektfilen. `take160.mjs` provar bokstav plus MIDI. |
| N-107 | Latent fel | Verifierat | I 0.16.0 var det fysiska MicroLab fortfarande öppet i Chrome efter avslutad lyssning. | `keyboard161.mjs` kontrollerar faktisk port efter frånkoppling, återanslutning och stängd panel. `midi161.mjs` kontrollerar att byte av instrument behåller porten. |
| N-108 | Latent fel | Verifierat | Sena svar från bortvald trumma i 0.16.0 kunde avbryta lyssningen eller ge extra slag. Jämförelse av bara ljudnamn missade återgång till första ljudet i ett mellanbygge. | `sound161.mjs` styr avkodning, fel och byten. A → B → A ger ett anslag och A → A ger två. Ett aktuellt fel ska fortfarande nå användaren. Redan schemalagda slag kan höras. |
| N-109 | Latent fel | Verifierat | I 0.16.0 kapades den äldsta hållna tonen vid 33:e rösten även när släppta röster klingade av. | `sound161.mjs` håller en 440 Hz-ton och upprepar 880 Hz. Hålltonen skyddas. Om alla 32 är hållna får den äldsta fortfarande lämna plats. |

Sex nya och fyra återöppnade fynd, verifierade för de beskrivna fallen. N-103 har fått ändrad huvudklass eftersom faktisk påverkan på musklick nu kunnat visas. Inga kvarstående bekräftade fel i de undersökta fallen. Utrustningsprov och avgränsningar finns i [STATUS.md](STATUS.md).

## 0.16.2 · Extern granskning och motprov

| Id | Huvudklass | Status | Orsak och konsekvens | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-080 | Arkitekturproblem | Återöppnat och verifierat | Samma verktygsfilter som dolde tonartsknappen dolde knapparna för ljud och noter i Enkelt läge. | `review162.mjs` jämför 0.16.1 med öppning av redigerarna för Fyra popackord och Rain Neon i 1024 × 650. |
| N-084 | Arkitekturproblem | Återöppnat och verifierat | Titelskyddet missade gemener men tog bort vanliga titlar vid tomma svar och korta delsträngar. | `legacy150.test.mjs` jämför B150 med b150, blanksteg, korta koder och äldre namnsuffix. |
| N-095 | Arkitekturproblem | Återöppnat och verifierat | Manuell trumkvantisering rundade utanför det hörbara klippet. | `spel162.mjs` visar 2,0 och 2,0 före rättningen. Vid klippstart 2,6 ligger det dolda slaget nu kvar på 1,3 och det hörbara hamnar på 4. |
| N-103 | Latent fel | Återöppnat och verifierat | Tre reserverade rader räckte inte för lagringsbesked med stor text. | `panel162.mjs` jämför höjden före och efter ett fördröjt besked i en 200 px bred spalt. Även det vanliga musprovet i `offline161.mjs` kvarstår. |
| N-104 | Latent fel | Återöppnat och verifierat | När N-113 rättades i mellanbygget gällde transportens gamla startgräns fortfarande. Chrome kunde flytta tonerna efter ett redan godkänt anslag. | `clock162.mjs` ändrar fördröjningen 48 ms efter ett anslag vid −150 ms. `take161.mjs` kontrollerar vanligt anslag och blandad inmatning. |
| N-110 | Följdfel | Verifierat | Vid automatisk musikkopia kunde det enda sparade originalet raderas medan kopian bara fanns i minnet. | `review162.mjs` återskapar förlust efter F5 och provar radering i två flikar, avbruten skrivning och lyckad sparning med låttext kvar efter omladdning. Separat trefliksprov. |
| N-111 | Latent fel | Verifierat | Läsaren försökte läsa egenskaper på null när en äldre projektfil innehöll ett tomt fält. | `legacy150.test.mjs` läser musiken med `lesson: null` och frikopplar den. Övrig validering behålls. |
| N-112 | Följdfel | Verifierat | Skyddet mot staplade anslag i N-097 minskade positiv justering för resten av tagningen. | `take160.test.mjs` jämför tidiga omtag med senare anslag som ska hamna på 3 och 15,75. |
| N-113 | Följdfel | Verifierat | Rå inräkningstid i N-098 tog bort även toner som negativ justering placerat i klippet. | `take160.test.mjs` behåller både ettan och ett kort anslag vid −250 ms och 150 BPM. `take161.mjs` jämför med en ton helt före justerad start och kontrollerar Ångra. Stopp under inräkning avbryter fortfarande. |
| N-114 | Latent fel | Verifierat | Dolda reglage lämnade användaren utan magnet och med egen zoom. | `review162.mjs` stänger av magneten, zoomar, växlar läge och jämför rutnät och återställda inställningar. |
| N-115 | Följdfel | Verifierat | Efter N-091 tystade tangentsläpp även felbesked från ljudenheten. | `spel162.mjs` fördröjer ett simulerat fel till efter släpp och jämför med instrumentbyte. `live160.mjs` skyddar mot försenade ljudstarter. |
| N-116 | Latent fel | Verifierat | Textstudio, effekter och mixer tappade fokus och Escape nådde tidslinjen. Samma symtom som N-088 och N-089 i andra komponenter. | `panel162.mjs` provar alla tre öppnare, markerat klipp, dialog ovanpå och listval. |
| N-117 | Latent fel | Verifierat | Den inre fokuslinjen syntes dåligt på de ljusa knapparna. | `panel162.mjs` kontrollerar mörk inre kontur på Exportera och aktivt Enkelt läge. |
| N-118 | Latent fel | Verifierat | Efter redigering hämtade notbladet råa ackord från ursprunglig tonart. | `panel162.mjs` provar D-moll, paus, utskriftskopia och Ångra. |
| N-119 | Latent fel | Verifierat | Högerklick gav ett anslag. På reglage kunde uteblivet pekarsläpp slå ihop senare ändringar. | `spel162.mjs` jämför steginmatning och två piltangenter följda av Ångra. Vanligt högerklick med släpp på reglaget räckte inte för att visa ångrafelet. |
| N-120 | Följdfel | Verifierat | Ägarskyddet för hållna tangenter i N-106 hindrade omtag med andra fingret på samma trumma. | `spel162.mjs` jämför två samtidiga pekare. `take161.mjs` kontrollerar fortsatt hållen meloditon vid blandad inmatning. |
| N-121 | Arkitekturproblem | Verifierat | Pianorullen kunde skapa toner utanför MIDI efter transponering. | `spel162.mjs` jämför högsta tillåtna nya ton i D-dur med synlig äldre ton utanför intervallet. Gränser vid uppspelning och export även kodgranskade. |

Tolv nya och fem återöppnade fynd. Inga kvarstående bekräftade fel i de provade fallen. Ändringen av adressen i service workern, fördelningen av CI-proven och förtydliganden i dokumentationen är förebyggande. De räknas inte som nya produktfel.

## 0.17.0 · Ackordassistenten

| Id | Huvudklass | Status | Orsak och konsekvens | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-122 | Följdfel | Verifierat | I mellanbygget räckte halva energin för ett osäkert förslag. C och C♯ gav C och Cm trots att bara en ton passade. | Två granskare hittade detta oberoende. `harmony170.test.mjs` kräver avstående för dissonanta par utan gemensam treklang. C och G får fortfarande C och Cm som osäkra alternativ. |
| N-123 | Följdfel | Verifierat | Motrytm hade sitt första anslag efter ett halvt slag. I en kortare avslutning kunde det enda valda ackordet hamna efter klippets slut. | Två läsgranskningar och jämförelse med första anslagets position. `assistant170.mjs` verifierar en paus följd av A7 i en avslutning på 0,25 slag. Anslaget finns på steg 16 och klippet är 4,25 slag. Normal fyrtakt och andra spelsätt provas separat. |
| N-124 | Arkitekturproblem | Verifierat | Sidräkningen i mellanbygget kunde erbjuda en sista sida på 0,0000004 slag som inte gick att spara enligt projektets minimilängd. | Kodgranskning och jämförelse med `projectLimits.ts`. `harmony170.test.mjs` och `assistant170.mjs` provar 32,0000004 slag utan extra sida. Vid 32,25 slag finns nästa takt kvar. |

Tre nya fynd under utvecklingen, inga återöppnade fynd och inga kvarstående bekräftade fel i de undersökta fallen. Musikalisk tolkning, upplevd väntetid och faktisk belastning på Chromebook kräver fortsatt utvärdering.

## 0.17.1 · 20 december 2026

Jämförelse med sparad arbetskopia 0.17.0. Sju nya fynd, två återöppnade, inga övertagna öppna fynd. Alla nio är verifierade i de undersökta fallen. Inga kvarstående bekräftade fel i dessa prov. Enskilda mätvärden och tester av följder som redan ingår i ett fynd räknas inte som nya fynd.

| Id | Huvudklass | Status | Konsekvens och orsak | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-026 | Latent fel | Återöppnat och verifierat | Enter kunde åter lämna fokus på dokumentet när kontrollen försvann eller spärrades, nu i båda ackordverktygen. | `assistant170.mjs` provar bläddring, återställning, flytt åt båda håll, radering, full följd och Rensa. Tab och upprepat Enter får inte starta en spärrad åtgärd. ChromeVox återstår. |
| N-123 | Följdfel | Återöppnat och verifierat | Motrytm vid en sluttakt på 0,50001 slag placerade anslaget inom klippet men lämnade mindre än en samplingsperiod. Hela kompet kunde bli tyst. | `flow171.mjs --old` gav noll i WAV med tyst källspår. Nytt prov gav topp 6 489. Vid 0,5 slag ligger anslaget kvar på slaget, vid 0,75 och 1 på motslaget. |
| N-125 | Latent fel | Verifierat | Rubrikkontrollen räknade bara anslag. Ett förlängt ackord i en paus kunde lämna kvar paustecknet efter redigering. Berör samma rubrik som N-076. | `harmony170.test.mjs` förlänger sista pulsen från steg 12 till steg 20. Slut exakt på steg 16, upprepat ackord och egna namn kontrolleras. |
| N-126 | Latent fel | Verifierat | Rubriken transponerade även förbi MIDI-gränserna trots att spelade toner begränsades till 0 eller 127. Annan orsak än N-076. | `harmony170.test.mjs` testar övre och undre gräns, angränsande giltiga toner, sparat namn och återgång till C. |
| N-127 | Arkitekturproblem | Verifierat | Ett väntande ljud från en avbruten förlyssning kunde blockera eller fälla nästa försök med samma ljud. N-061 gällde en gammal markering. | `preview170.mjs` fördröjer loop och flygel. Bara det nya försöket startar. Uppvärmning och vanlig uppspelning delar ännu pågående elpianohämtningar. |
| N-128 | Latent fel | Verifierat | Byte från ett klipp till ett annat och tillbaka raderade manuella ackord och visad sida när delen av dialogen ersattes. | `assistant170.mjs` jämför två klipp med samma ljud, eget A7, paus, återställning av annan sida och byte till Bygg själv. |
| N-129 | Latent fel | Verifierat | Större text krympte ackordnamn från 24 till 16 px och lämnade delar av informationen vid 12–13 px. | `assistant170.mjs` mäter symboler och stödtext med hög kontrast vid 320, 426 och 512 px. Inget vågrätt spill i dialogen. |
| N-130 | Latent fel | Verifierat | Fast höjd i Bygg själv klippte nederkanten och fokuslinjen med större text. | Separat jämförelse vid åtta bredder 320–1 024 px. `assistant170.mjs` kontrollerar åtta fyllda takter med större text i hög kontrast. |
| N-131 | Arkitekturproblem | Verifierat | En saknad assistentmodul ersatte hela ackorddialogen med felsidan och samma importfel återkom efter reparation. Offlinevarningen fungerade redan. | `flow171.mjs` tar bort just modulen i en testprofil. Följden i Bygg själv kan läggas till. Efter reparation och avstängd server ger nytt försök C utan omladdning. Normal start utan nät provas separat. |

## 0.18.0 · 20 december 2026

| Id | Huvudklass | Status | Konsekvens och orsak | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-124 | Arkitekturproblem | Återöppnat och verifierat | Avrundning till ljudrutor kunde åter ge en tom sluttakt eller sida, nu för inspelningar. Efter en hel takt bortses från rester under 20 ms i kompets längd. | `queue180.test.mjs` provar 32 slag vid fem tempon och behåller ett extra avslut på 25 ms. `analysis180.mjs` ger fyra takter vid 250 ms upptakt. |
| N-132 | Arkitekturproblem | Verifierat | Förlyssningen för biblioteket spelade hela det egna ljudet när den återanvändes för ett utsnitt. Det interna anropet fanns före den nya användarvägen. | `preview170.mjs --old` jämför 11 025 ljudrutor med önskade 2 205. Samma start som kompet, slut vid filslut och vanliga loopar provas. |
| N-133 | Arkitekturproblem | Verifierat | Snabba avbrott kunde starta sex samtidiga ljudavkodningar trots att bara sista resultatet behövdes. | `queue180.test.mjs` med simulerad avkodare. Första och sista anropet körs i turordning. Bara sista skapar en arbetstråd. |
| N-134 | Arkitekturproblem | Verifierat | Flyttalsavrundning kunde neka exakt 250 ms ljud och första slaget exakt 100 ms före slutet. | `queue180.test.mjs` testar 122–124 BPM, en ljudruta kortare och 199, 200 respektive 201 ms i 300 ms ljud. |
| N-135 | Arkitekturproblem | Verifierat | En försumbar överlappning med föregående tonprofil gav ett säkert C i en tyst takt. | `chroma180.test.mjs` provar båda sidor om 300 ms, längre tystnad och kort klingande ackord. Kräver minst 100 ms underlag. |
| N-136 | Arkitekturproblem | Verifierat | Det första förslaget utgick från projektets 100 BPM trots en tydlig puls på 120. Tredje ackordet blev F i stället för Am. | `analysis180.mjs` ger C, G, Am, F i 120 BPM. Låtens 100 BPM kan väljas och analysens tempo återställas. Osäker puls utgår från låtens tempo. |
| N-137 | Latent fel | Under utredning | Bell Motif och Cathedral-varianten är märkta C i katalog och källnamn. De klingande tonerna stämmer bättre med C♯. Automatisk anpassning till C kan därför låta en halvton för högt. | Import som egen fil och separat mätning av originalets tonstyrkor. Båda förberedda profilerna har stor vikt på C♯, F och G♯. Kontrollera övriga loopar och bevara gamla Auto-klipps klingande tonhöjd vid återimport före eventuell korrigering. |

## 0.18.1 · 20 december 2026

| Id | Huvudklass | Status | Konsekvens och orsak | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-137 | Latent fel | Verifierat | I 0.18.0 styrde felaktiga tonarter från källnamnen både sökning, låtens första tonart och Auto. Samma mekanism i Bell Motif, Slow Weight, Cathedral och Low Choir med effektversioner. | `auditKeys181.mjs` jämför två versioner och mäter originalen. `keys181.test.mjs` och `legacy181.mjs --compare` provar ny och tidigare Auto, manuell förskjutning, byte av tonart och WAV. Slow Weights dur är en bibehållen uppgift, en kvint räcker inte för att bevisa dur. |
| N-138 | Latent fel | Verifierat | I 0.18.0 skrev biblioteket B♭ men sökning efter B♭ missade Brass Fanfare som hittades med Bb. Samma skillnad för C♯ och E♭ i mellanbygget. | `legacy181.mjs --compare` provar båda stavningarna och exakt ljudnamn. Sökte också med och utan svenska diakritiska tecken i separat kontroll. |
| N-139 | Latent fel | Verifierat | 24 trummönster i 0.18.0 fick Am från samma mall som melodidelarna. Uppgiften hamnade i sökindex trots att trummor saknar tonartsvisning. | `auditKeys181.mjs` räknar 24 före och noll efter. Alla 72 märkta melodiska mönster behåller märkning och toner inom A-moll/C-dur. |
| N-140 | Latent fel | Verifierat | I 0.18.0 fick rubriken efter analys fokus utan att rullas in i bilden. Vid stor text på smal skärm hamnade den helt eller delvis utanför dialogen. | `analysis181.mjs --old` och nytt bygge, 320 × 460 och 512 × 300 mot 1 024 × 650. Tangentbordsfokus och rubrikens läge kontrollerades. |
| N-141 | Latent fel | Verifierat | I 0.18.0 tog en fördröjd analys fokus från ett nytt fält användaren valt medan beräkningen pågick. | `analysis181.mjs` fördröjer arbetstråden och flyttar fokus till Klipp. Kontroll med fokus kvar på startknappen går till resultatet. |
| N-142 | Latent fel | Verifierat | I 0.18.0 delade två olika tempoval en knapp. Upprepat Enter bytte tillbaka från 120 till 100 BPM. Vid eget tempo 115 saknades direktval av låtens tempo. | `analysis181.mjs` prövar 115, förslaget 120, extra Enter och val av 100 på tre skärmstorlekar. Fokus går till tempofältet. |
| N-007 | Testproblem | Återöppnat och verifierat | I 0.18.1 använde stoppklicket fortfarande verklig kötid i provet med fryst ljudklocka. Den sista tonen kunde då försvinna helt vid simulerat stopp under inräkning. | I jämförelse med 25 ms kötid och fryst respektive framflyttad ljudklocka saknades tonen bara vid fryst klocka. `notes118.mjs` synkroniserar nu också stoppet. Prov med samma tolerans för steg 5,3 och separat `record119.mjs` godkända. |

## 0.18.2 · 20 december 2026

Utgångsläge för samtliga jämförelser nedan är den lokala 0.18.1. N-143 bygger på en konstruerad kombination av äldre uppgifter.

| Id | Huvudklass | Status | Konsekvens och orsak | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-056 | Arkitekturproblem | Återöppnat och verifierat | Förlyssning i ljudredigering, sång och gitarr kunde starta mot en stillastående ljudklocka. | `device182.mjs` provar utebliven ljudstart, nytt försök, sent svar efter stängning samt gitarr med simulerad mikrofon. |
| N-084 | Arkitekturproblem | Återöppnat och verifierat | Äldre mallnamn kunde följa med till en musikkopia när lesson.task saknades. | `migrate182.test.mjs` jämför de sex historiska mallarna, egna namn och oförändrat original. |
| N-116 | Latent fel | Återöppnat och verifierat | Effektbiblioteket förutsatte att öppnaren var dockans knapp. Den saknas i Enkelt läge. | `focus182.mjs` provar spår, mixer, docka, Lägg till spår, byte av spår och borttagen öppnare. |
| N-143 | Latent fel | Verifierat | En orörd musikkopias original utan info:legacy försvann ur listan efter projektbyte. | `migrate182.mjs` öppnar igen offline, kontrollerar att originalet är orört, tar bort det och provar även en skadad post. |
| N-144 | Latent fel | Verifierat | Förlorat fönsterfokus mitt i ett drag kunde slå ihop nästa reglageändring med den förra i Ångra. Annan händelse än N-035. | `focus182.mjs` provar fönsterbyte och ångra. `editor121.mjs` provar vanligt fokusbyte under drag. |
| N-145 | Latent fel | Verifierat | Ackordassistenten tolkade samplertangenter som kända tonhöjder. | `harmony182.test.mjs` jämför fyra grundtangenter och samma tre noter med vanligt instrument. |
| N-146 | Latent fel | Verifierat | Inspelningar tappade korta ackord när bibliotekets halvslagsgräns tillämpades även på inspelade ljud. | `harmony182.test.mjs` provar 99–600 ms vid fem tempon och 0,49 respektive 0,5 slag i Rain Neon. |
| N-147 | Latent fel | Verifierat | Egna val följde taktnumret till ett annat ljudavsnitt vid ny taktindelning. | `analysis180.mjs` växlar första slag mellan 250 och 2 250 ms och tempo mellan 100 och 120 BPM. Tidigare val kommer tillbaka på rätt avsnitt. |
| N-148 | Latent fel | Verifierat | Eget val och Återställ kunde visas för samma ackord som analysen föreslog. | `analysis180.mjs` ändrar tonart tills ett eget Cm är förslaget. Jämför avvikande val och identiskt val. Samma jämförelse används för paus. |
| N-149 | Latent fel | Verifierat | Vid fullt projekt fick användaren besked först efter arbetet med kompet. | `analysis180.mjs` jämför 127 och 128 spår, varning och infogningsknappar. Förlyssning är fortsatt möjlig. |
| N-150 | Arkitekturproblem | Verifierat | Passar direkt och ackordanalys förlitade sig på ojämn källmärkning av automatiskt transponerade melodimönster. | `harmony182.test.mjs` provar alla 120 mönster med och utan Am-märkning och i alla valbara tonarter. |
| N-151 | Latent fel | Verifierat | Äldre effektloopar visade olika tonartsbesked vid olika klippbredder och i verktygsraden. | `analysis180.mjs` kontrollerar smalt klipp och verktygsrad. `harmony182.test.mjs` jämför originaltempo, ändrat tempo och fast tonhöjd. |
| N-152 | Latent fel | Verifierat | Assistenten följde insättningsordningen fast klipplistan var i tidsordning. | `analysis180.mjs` provar omvänd klippordning. Aktiv markering får fortsatt företräde. |
| N-153 | Latent fel | Verifierat | Första slag hade missvisande decimalfel, ogiltiga värden saknade maskinläsbar markering och tonartslistan saknade förstärkt kontrast. | `analysis180.mjs` provar decimaler, ogiltigt tempo, rättning och kontrast i rullistan. ChromeVox på fysisk enhet återstår. |
| N-154 | Latent fel | Verifierat | Versionsnamnet dolde att ett nytt kompspår även ändrade låtens tempo. | `analysis180.mjs` granskar versionsnamn, sparat tempo och Ångra. Gemensam ögonblicksbild behålls. |

## 0.18.3 · 20 december 2026

Utgångsversion för omproven är 0.18.2. Samtliga webbläsarprov använder syntetiskt innehåll.

| Id | Huvudklass | Status | Konsekvens och orsak | Prov och motprov |
| --- | --- | --- | --- | --- |
| N-110 | Följdfel | Återöppnat och verifierat | Skyddet vid appstart saknades vid öppning via Mina projekt. Om första sparningen misslyckades gick originalet att radera. | `commands183.mjs` simulerar avbruten skrivning och radering från två flikar. Radering går igen efter bekräftad sparning. `review162.mjs` täcker startvägen. |
| N-155 | Följdfel | Verifierat | N-091 hindrade även trummor som släpptes innan ljudet avkodats. Bekräftat i 0.16.0 och 0.18.2. | `sound161.mjs` fördröjer avkodning. Ett snabbt slag ska höras, släppt sampler och uttryckligt stopp ska vara tysta. N-108 provas med A → B → A och A → A. |
| N-156 | Arkitekturproblem | Verifierat | Pulsen saknade taktart och projekttempo. Betoning på 1 och 4 i 6/8 gav 80 i stället för 120 BPM. Snabb 3/4 kunde tolkas i tredjedelstempo. | `pulse180.test.mjs` prövar betonade och jämna serier, svag evidens, olika projekt, normal 4/4 och långsam 3/4. `pulse183.mjs` jämför antal takter och knappen för kompspår före och efter. Verkliga inspelningar kan behöva manuell justering. |
| N-157 | Latent fel | Verifierat | N-116 gällde öppning och stängning. Här försvann eller spärrades den aktiva kontrollen medan panelen var öppen och Escape gick till tidslinjen. | `focus183.mjs` ändrar effektkedjan, rensar sökning, provar ångra och gör om samt filtrering. Escape stänger panelen med bevarad klippmarkering efter effektändring. |
| N-158 | Latent fel | Verifierat | När ett fokuserat klipp försvann eller sista historiksteget spärrade knappen förlorade sidan tangentbordsfokus. | `commands183.mjs` provar Delete med och utan kvarvarande klipp samt sista Ångra och Gör om. |
| N-159 | Latent fel | Verifierat | Vid ett enskilt markerat klipp i Enkelt läge över 990 px saknades Redigera. Flermarkering hade en separat länk. | `commands183.mjs` provar 990, 991, 1 024 och 1 366 px samt kopiering och inklistring med pekskärm. |
| N-160 | Latent fel | Verifierat | Knappnamnen för Beat, Noter och Form saknade synlig text. Enkelt läge bytte namn och angav tillstånd samtidigt. | `focus183.mjs` jämför synlig text och tillgängliga namn och kontrollerar båda lägen. ChromeVox på fysisk Chromebook återstår. |
