# Projektplan för Najad Studio

Najad är en kostnadsfri, svenskspråkig musikstudio för alla. Den som öppnar Najad ska kunna skapa, spela in, redigera och dela musik utan konto. Den ska fungera helt offline efter installation, även på enklare Chromebooks.

## Vad hör hemma i Najad?

Utgå från frågan **Vad hjälper det här användaren att göra med sin musik?** En funktion som låter någon lyssna på ett ackordförslag, byta instrument eller förenkla arbetsytan har ett tydligt musikaliskt syfte. Användaren väljer själv vad som låter bra.

Undervisning och bedömning ligger utanför Najads uppdrag. I skolor sköter läraren undervisningen och använder kommunens lärplattform för omdömen. Lägg inte till nya funktioner för uppgifter, inlämningar, individuppföljning, omdömen, bedömningsmatriser eller betyg. Det gäller även om uppgifterna bara skulle lagras lokalt.

Målet är att appen, webbplatsen, installationen, hjälpen och exemplen vänder sig till alla utan skoltermer, åldersindelning eller särskilda roller.

## Prioriteringar

1. Skydda användarens musik. Projektbyte, uppdatering, filskrivning och återställning ska bevara rätt låt och kunna hantera äldre projekt.
2. Behåll lokal lagring och offlinefunktion för redigering, inspelning, ljudbibliotek och export. Kontrollera på en fysisk Chromebook med begränsat minne, liten skärm och avstängt wifi.
3. Gör första starten enkel. Behåll den tomma tidslinjen, ett lättåtkomligt loopbibliotek, tangentbordsstöd, god läsbarhet och tydliga svenska besked.
4. Prioritera musikalisk precision i förlyssning, uppspelning och export. Använd lokala ljud med dokumenterade källor och licenser.

## Färdplan från 0.15.0

Numren anger föreslagen ordning. Behoven i verklig användning styr omfattningen. Varje version ska fungera helt offline efter installation. Publicering beslutas separat.

| Version | Etapp | Vad användaren ska kunna göra |
| --- | --- | --- |
| 0.15.0 | En musikstudio för alla | Börja direkt med en tom låt eller en musikmall. Växla till Enkelt läge i samma projekt. Kontrollera enheten och öppna äldre låtar som fristående musikkopior vid behov. |
| 0.15.1 | Oberoende granskning | Behålla låtar vid uppgradering, återställning, filbyte och omstart. Rätta fynd och kontrollera små skärmar, tangentbord och skärmläsare. |
| 0.16.0 | Instrumentrespons och MIDI | Spela snabba figurer utan försenade anslag och spela in längre tagningar. Välja ny tagning eller pålägg. Behålla anslag vid kvantisering och kunna justera MIDI-inspelning separat från mikrofonen. |
| 0.16.1 | Mätning och stabilisering | Prova första tonen, upprepningar, ackord, pedal, instrumentbyte och långa inspelningar med och utan komp. Jämför verkligt USB-keyboard på dator och enklare Chromebook. |
| 0.16.2 | Stabilisering efter granskning | Skydda äldre original vid omstart, förbättra MIDI-tajming, delade klipp och åtkomst med tangentbord och pekskärm. |
| 0.17.0 | Ackordassistenten | Höra möjliga ackord tillsammans med en loop och lägga till ett redigerbart kompspår. Visa alternativa tolkningar eller avstå vid osäkra analyser. |
| 0.17.1 | Granskning av ackordverktygen | Behålla egna val när man jämför klipp, lyssna igen efter avbrott och få rätt ackordrubriker efter redigering. Kontrollera kallstart och reparation av offlinepaketet. |
| 0.18.0 | Lokal musikanalys | På begäran uppskatta tempo, slag, tonart och ackord hos egna inspelningar och importerade ljud. Kunna avbryta analysen och rätta förslag. |
| 0.18.1 | Granskning av tonarter och analys | Söka på visade tonartsnamn, arbeta med analysen på små skärmar och använda rättade tonarter utan att ändra ljudet i äldre projekt. |
| 0.18.2 | Granskning av ackord och äldre arbetsflöden | Prova flera taktindelningar med egna ackord, hitta alla melodiska notmönster och få tydliga besked om spårgräns, sampler och ljudstart. |
| 0.18.3 | Trumslag, tempo och tangentbordsfokus | Spela snabba slag på egna trumljud, analysera 6/8 och nå Redigera även i Enkelt läge på breda skärmar. |
| 0.19.0 | Komposition och arrangering | Utveckla en låtidé till flera delar, variera bas, komp och melodier samt återanvända ackorden i pianorulle och Textstudio. |
| 0.20.0 | Syntstudio och ljudbibliotek | Forma och spara egna klanger. Prioritera syntes och kompakta förinställningar. Utvärdera valfria ljudpaket med tydliga licenser och lokal installation. |
| 0.21.0 | Ljudredigering och sångstudio | Redigera tagningar, nivåer och toningar med bevarade original. Jämföra och kombinera flera tagningar. |
| 0.22.0 | Mixer, effekter och mastering | Förfina mixen och prova gemensamma effektbussar utan att äldre låtar byter klang. |
| 0.23.0 | Förfinat gränssnitt | Få samma tydliga arbetsflöden på små och stora skärmar, med mus, pekskärm och tangentbord. |
| 0.24.0 | Teknisk konsolidering | Öppna och spela större projekt med förutsägbar minnesanvändning. Härda projektbyten, ljudcache och återställning. |
| 0.25.0 | Bred användartestning | Prova hela arbetsflöden med olika musikvanor, enheter och ljudutrustning. |
| 0.90.0 | Beta | Frysa större funktionstillägg. Verifiera kompatibilitet, integritet, licenser, installation, uppdatering och dokumentation. |
| 1.0.0 | Färdig musikstudio | Skapa, spela in, redigera, mixa och dela musik med en stabil, kostnadsfri och kontofri studio. |

## Beslut för de närmaste etapperna

- **Direkt start.** Behåll tom tidslinje och ljudbibliotek från första användningen. Ingen snabbstartspanel, startfråga eller stegvis guide. Enkelt läge väljer verktyg i samma projekt. Musikmallar är frivilliga, med redigerbara spår och tomma egna anteckningar. Arkiv → Kontrollera enheten samlar ljud, lagring, filer, mikrofon och offlineprov.
- **Äldre projekt.** Bevara källan. Uppgifter, koder, svar och återkoppling från äldre format ska inte följa med vid fortsatt arbete eller delning av musikkopian. Kontrollera öppning, direktkoppling till fil, lokal lagring, flera flikar, versionshistorik, mindre kopior och export. Egna titlar, texter, anteckningar och inspelningar måste granskas av den som delar låten.
- **Spelkänsla först.** Förbered vanliga ljud vid instrumentval inom en begränsad minnesbudget. Hantera första anslaget, redan släppta tangenter och naturlig avklingning. Mät väntan före ljudstart, ljudutgångens latens och placeringen av inspelade toner var för sig. Inga löften om noll latens. MIDI-arbetet föregår ackordassistenten.
- **Ackord.** I 0.17.0 kontrollerar bygget förberedda tonprofiler för de 123 tonartsmärkta ljudlooparna. Vanliga notklipp läses direkt. Samplerns tangenter har ingen säker koppling till den inspelade tonhöjden. Jämför förslag före och efter transponering, klippning och delning. Lyssna på annat material än referensen Rain Neon. I 0.18.0 kan användaren analysera egna ljud lokalt, avbryta och rätta förslag. Gränsen för hela ljudfilen är 90 sekunder och 24 MiB. Prova verkliga inspelningar, minnestryck och uppspelning utan wifi på en enkel Chromebook innan gränsen höjs.

## Genom hela utvecklingen

- Arbeta med användbarhet, tillgänglighet, arkitektur och prestanda i varje etapp. Dela upp större komponenter stegvis när gränssnitten täcks av tester.
- Mät paketstorlek, avkodat ljud, arbetsminne och första uppspelning. Sikta tills vidare på ett grundpaket kring 50 MB. Utvärdera kostnaden för syntes, längre klipp och förändrade ljudbuffertar innan gränser ändras.
- Prova tidigt med riktiga användare, särskilt efter ändringar i arbetsytan, instrumentspel och ljudredigering. Prova omstart utan nät, filåtkomst och export även på administrerade datorer. Kontrollera vad som händer vid utloggning och litet lagringsutrymme. Använd enbart testmaterial i automatiska prov.
- Följ [kvalitetskraven](KVALITETSKRAV.md) och [fyndregistret](FYND.md). Dokumentera aktuellt läge och öppna frågor i [STATUS.md](STATUS.md).
