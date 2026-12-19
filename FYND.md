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
