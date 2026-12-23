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
| 0.19.0 | Komposition och arrangering | Utveckla en idé till vers och refräng. Använd klingande ackord i pianorullen, skapa variationer av bas, komp och melodi och hämta ackord till Textstudio. |
| 0.19.1 | Oberoende granskning av arrangering | Kontrollera att ackord, noter och automation följer rätt låtdel när man delar, flyttar, ångrar, byter tonart och öppnar låten igen. |
| 0.20.0 | Syntstudio och egna klanger | Forma klanger, spara favoriter lokalt och dela låtar som låter likadant på en annan enhet utan nät. Prioritera syntes och kompakta förinställningar. |
| 0.20.1 | Oberoende granskning av syntstudion | Jämför livespel, tidslinje och WAV. Kontrollera spelrespons, resursåtgång, äldre låtar och delning mellan enheter. |
| 0.21.0 | Ljudredigering och sångstudio | Redigera tagningar, nivåer och toningar med bevarade original. Jämföra och kombinera flera tagningar. |
| 0.21.1 | Oberoende granskning av ljudredigering och tagningar | Kontrollera original, avbrott, toningar, ljudkvalitet, äldre projekt och resursåtgång offline. |
| 0.22.0 | Mixer, effekter och mastering | Förfina mixen och prova gemensamma effektbussar utan att äldre låtar byter klang. Förbered mixern för spelbara instrument på egna spår. |
| 0.22.1 | Oberoende granskning av mixern | Kontrollera ljudvägar, nivåer, effekter, automation, äldre låtar och WAV. |
| 0.23.0 | Najad Instruments och första N-5 | Spela en femstämmig virtuell analogsynt live, forma klangen med rattar och knappar, spela in fyra takter, spara och exportera. Börja med tre klanger. |
| 0.23.1 | Oberoende granskning av N-5 | Prova spelkänsla, röstfördelning, inspelning, export och belastning på enklare Chromebooks. |
| 0.23.2 | Rättning efter extern granskning | Säkra pekstyrning, volym, klangval, tangentbordsfokus, loopar och MIDI. Se [granskningen](GRANSKNING.md). |
| 0.24.0 | N-5 med full instrumentpanel | Växla mellan tre vyer, forma filtret steglöst, välj bland tolv klanger och spara egna ljud. |
| 0.24.1 | Automation och oberoende granskning | Spela in och redigera filterrörelser. Kontrollera ljudkvalitet, tillgänglighet, kompatibilitet och omstart offline. |
| 0.25.0 | Najad Mono och gemensam instrumentgrund | Spela bas och melodier med glidande tonhöjd. Använd Mono och N-5 i samma låt. |
| 0.26.0 | Förfinat gränssnitt | Få samma tydliga arbetsflöden på små och stora skärmar, med mus, pekskärm och tangentbord. |
| 0.27.0 | Teknisk konsolidering | Öppna och spela större projekt med förutsägbar minnesanvändning. Härda projektbyten, ljudcache och återställning. |
| 0.28.0 | Frys spår och Tina upp | Minska belastningen under uppspelning och återgå till redigerbara noter, klanger och automation. |
| 0.28.1 | Oberoende granskning av frysta spår | Jämför ljud, minne och svarstid före och efter frysning. Prova full lagring, avbrott och omstart offline. |
| 0.29.0 | Najad Rhythm | Spela Najad Drums, bygg rytmer i en stegsequencer och låt en arpeggiator spela tonföljder från hållna ackord. |
| 0.29.1 | Oberoende granskning av rytm och tajming | Prova livespel, inspelning, pedal, taktarter, loopar och export med trummor och syntar tillsammans. |
| 0.30.0 | Najad Wave | Förändra klangen i en hållen ton genom att röra sig mellan vågformer i en vågtabell. |
| 0.31.0 | Najad FM | Skapa digitala elpianon, klockor och basar genom att låta oscillatorer modulera varandra. |
| 0.32.0 | Najad Strings | Spela breda syntstråkar och forma ensemblens rörelse och bredd i realtid. |
| 0.32.1 | Oberoende granskning av Najad Synthesizers | Arrangera en synthpoplåt, spela in reglage och sång och jämför mixen före och efter frysning, delning och WAV-export. |
| 0.33.0 | Najad Orchestra | Spela en kompakt grundorkester, välj spelteknik och forma dynamik och klang under hållna toner. |
| 0.33.1 | Oberoende granskning av orkestern | Prova stämföring, speltekniker, uttryck, gemensam efterklang och stora arrangemang offline. |
| 0.34.0 | Frivilliga lokala ljudpaket | Utöka orkestern när utrymmet medger det. Kunna dela en komplett låt med en enhet som saknar paketet. |
| 0.34.1 | Oberoende granskning av ljudpaket | Kontrollera installation, återställning, versionshistorik, licenser och delning helt utan nät. |
| 0.35.0 | Bred användartestning | Prova hela arbetsflöden med olika musikvanor, enheter och ljudutrustning. |
| 0.90.0 | Beta | Frysa större funktionstillägg. Verifiera kompatibilitet, integritet, licenser, installation, uppdatering och dokumentation. |
| 1.0.0 | Färdig musikstudio | Skapa, spela in, redigera, mixa och dela musik med en stabil, kostnadsfri och kontofri studio. |

## Beslut för de närmaste etapperna

- **Direkt start.** Behåll tom tidslinje och ljudbibliotek från första användningen. Ingen snabbstartspanel, startfråga eller stegvis guide. Enkelt läge väljer verktyg i samma projekt. Musikmallar är frivilliga, med redigerbara spår och tomma egna anteckningar. Arkiv → Kontrollera enheten samlar ljud, lagring, filer, mikrofon och offlineprov.
- **Äldre projekt.** Bevara källan. Uppgifter, koder, svar och återkoppling från äldre format ska inte följa med vid fortsatt arbete eller delning av musikkopian. Kontrollera öppning, direktkoppling till fil, lokal lagring, flera flikar, versionshistorik, mindre kopior och export. Egna titlar, texter, anteckningar och inspelningar måste granskas av den som delar låten.
- **Spelkänsla först.** Förbered vanliga ljud vid instrumentval inom en begränsad minnesbudget. Hantera första anslaget, redan släppta tangenter och naturlig avklingning. Mät väntan före ljudstart, ljudutgångens latens och placeringen av inspelade toner var för sig. Inga löften om noll latens. MIDI-arbetet föregår ackordassistenten.
- **Ackord.** I 0.17.0 kontrollerar bygget förberedda tonprofiler för de 123 tonartsmärkta ljudlooparna. Vanliga notklipp läses direkt. Samplerns tangenter har ingen säker koppling till den inspelade tonhöjden. Jämför förslag före och efter transponering, klippning och delning. Lyssna på annat material än referensen Rain Neon. I 0.18.0 kan användaren analysera egna ljud lokalt, avbryta och rätta förslag. Gränsen för hela ljudfilen är 90 sekunder och 24 MiB. Prova verkliga inspelningar, minnestryck och uppspelning utan wifi på en enkel Chromebook innan gränsen höjs.

### 0.19.0 – Från fyra takter till en låt

**Målbild.** Lägg in Rain Neon och skapa kompet Dm · B♭ · Gm · A med Poly Pluck. Lyssna på en basgång, behåll två takter och prova en annan fortsättning. Kopiera de fyra takterna till en refräng, variera kompet där och skriv en melodi med stöd av pianorullen. Versen ska låta som förut.

1. **Gemensam läsning av ackord.** Utgå från ett valt källspår och ett intervall på tidslinjen. Läs de toner som faktiskt spelas med hänsyn till klippets start, längd, förskjutning, upprepning, pauser, tonart och transponering. Skilj verifierade ackord från osäkra förslag och tomma avsnitt. Vid flera möjliga källor ska användaren få välja. Använd samma beräkning i alla verktyg. Behåll NAJ1 och undvik en separat global ackordföljd som måste hållas i synk.
2. **Pianorulle och Textstudio.** Visa valfritt stöd för ackordtoner och skala i pianorullen. Användaren får fortfarande spela och placera vilka toner som helst. Ge Textstudio ett uttryckligt val att hämta ackord för aktuell låtdel. Visa resultatet före infogning och kräv ett aktivt val för att ersätta befintlig text. Den infogade texten är en redigerbar kopia. Senare ändringar i musiken får inte skriva över anteckningar.
3. **Bas, komp och melodi.** Börja med basgången och återanvänd sedan samma arbetssätt för komp och melodiförslag. Förhandslyssna tillsammans med låten, jämför med originalet, lås valda takter och prova igen. Låsningen gäller under arbetet med förslaget. Avbryt lämnar projektet orört. Godkänn skapar vanliga redigerbara noter i ett enda ångrasteg. Bevara källan och ändra enbart den del användaren valt.
4. **Låtstruktur.** Bygg vidare på befintlig hantering av låtdelar, klipp och automation. Gör det enkelt att skapa en låtdel av ett markerat intervall och fortsätta med en varierad kopia. Visa vad som kommer att kopieras. Ändringar i kopian får inte påverka originaldelen, dolda takter eller andra upprepningar av samma mönster.
5. **Gränssnitt.** Placera stödet där man arbetar med noter och ackord. Låt grundläggande variationer och ackordstöd fungera även i Enkelt läge. Behåll den lugna dockan, den direkta starten och nuvarande placering av Form och Text i fullständigt läge.

**Gränser.** Stöd 4/4, 3/4, 6/8, 2/4 och 5/4. Behåll högst 512 toner och 32 fjärdedelar per notmönster samt MIDI 0–127 för melodiska toner. Dela längre förslag vid taktgränser när det ryms. Kontrollera alla berörda spår, klipp och automationspunkter före ändringen. Visa ett begripligt besked om hela förslaget inte får plats. Kapa aldrig användarens musik för att få plats.

### 0.19.1 – Motprov för komposition och arrangering

- Dela C · G · Am · F efter två takter. Höger del ska ge Am · F även när ursprungsmönstret innehåller alla fyra ackorden. Prova även delning mitt i en takt, upptakt, paus, överlapp, upprepning och byte av tonart. Kontrollera att transponering sker en gång.
- Jämför förhandslyssning, sparade noter och export i alla fem taktarter. I 6/8 rymmer en takt sex åttondelar och tre fjärdedelar. I 5/4 ryms sex hela takter inom 32 fjärdedelar. Prova även ett längre avsnitt och en låst takt vid en klippgräns.
- Kontrollera original och kopia efter flytt, variation, avbrott, Ångra, Gör om, filbyte och omstart offline. Prova tangentbord, pekskärm, hög kontrast och Enkelt läge. Mät svarstid och minnesåtgång på en enklare testprofil.

### 0.20.0 – Syntstudio och egna klanger

**Målbild.** Öppna basen eller kompet från 0.19, välj en klang, ändra anslag och filter medan du lyssnar och spara en favorit. Dela sedan låten med en annan Chromebook som saknar dina favoriter. Den ska kunna spela och exportera låten offline med samma klang.

1. **Ljudformning.** Börja med vågform, filter, resonans, svävning och volymens attack, avklingning, hållnivå och utsläpp. Lägg till LFO, vibrato och enkel FM-syntes stegvis utifrån mätningar. Ge vanliga ljudval enkla reglage och samla fördjupningen i syntstudion.
2. **Förinställningar.** Prioritera användbara variationer av analogsynt, synthpop, FM-klockor, elpianon, pluck, digitala syntar, basar, stråkar och atmosfärer. Prova klangerna i riktiga arrangemang. Använd lokala parameteruppsättningar och mät storleken efter varje utökning.
3. **Samma klang genom hela studion.** Definiera en gemensam, versionsmärkt uppsättning parametrar för livespel, förlyssning, tidslinje och WAV. Ta med alla ljudpåverkande val i ljudcachens nyckel. Bevara äldre klangers beteende och mät första anslag, snabba omtag, avklingning och samtidiga röster.
4. **Mina klanger och delning.** Spara klangens fullständiga parametrar i klippet. Erbjud ett separat, begränsat och validerat lokalt favoritbibliotek. Att byta namn på eller radera en favorit får inte förändra sparade låtar. Välj en identifierare som äldre läsare upptäcker när de saknar stöd. Prova att de visar ett uppdateringsbesked utan att ersätta klangen eller skriva över filen.
5. **Valfria ljudpaket väntar.** Utvärdera kostnad och licenser separat. Inför ingen nedladdning som en låt behöver för att öppnas eller spelas. Innan samplingspaket blir aktuella måste delning utan installerat paket, versionshistorik, lagringsutrymme och återställning fungera på mottagarens enhet.

### 0.20.1 – Motprov för klang och spelrespons

- Spela samma ton, ackord och snabba följd med tangentbord och MIDI. Jämför tonhöjd, nivå, klang och avklingning med förlyssning, tidslinje och WAV. Ändra en parameter i taget och prova Ångra så att gammalt ljud aldrig återanvänds av misstag.
- Öppna äldre låtar i nya versionen. Öppna en ny låt med egen klang i en tom, redan offlineförberedd profil och prova även en äldre läsare. Kontrollera att redigering och radering i Mina klanger lämnar både projekt och sparade versioner orörda.
- Mät resursåtgång vid kallstart, upprepat spel och många röster. Nuvarande tak på 32 liveröster är ett skydd, ingen garanti för prestanda på varje enhet. Kontrollera verklig Chromebook, ljudutrustning och MIDI när de finns tillgängliga. Redovisa simulerade prov separat.

### Gemensam utgångspunkt för 0.19 och 0.20

Det lokala produktionsbygget av 0.18.3 omfattade 48 399 138 byte inklusive service worker, med 849 förhandscachade filer och 822 ljudfiler. Riktmärket kring 50 MB gäller grundpaketet. Mät också avkodade ljud och arbetsminne. Behåll nuvarande resursgränser tills mätningar ger skäl att ändra dem. Egna ljud har olika gränser för projekt (256 MiB) och versionshistorik (96 MiB).

### 0.21.0 – Ljudredigering och sångstudio

- Markera med vågform, zoom och precisa tidsfält. Trimma på plats och dela vid markeringen. Behåll källfilen och gör det möjligt att ändra snitten igen. Vid mer omfattande bearbetning ska resultatet kunna sparas på ett eget spår.
- Ge ljudklipp egen nivå, intoning och uttoning direkt från tidslinjen. Visa formen och låt användaren lyssna före beslut. Prova mjuk övertoning mellan inspelningar. Samma kurva ska gälla från början och mitten, i upprepning, efter delning och i WAV.
- Spela in flera tagningar från samma läge på separata spår. Jämför samma avsnitt i olika tagningar och kombinera valda delar med valfria övergångar på ett nytt redigerbart spår. Bevara originalen och återanvänd ljuddata.
- Förfina tonhöjdskorrigering i Sångstudio. Låt användaren bearbeta ett avsnitt med mjuka gränser och jämföra samma avsnitt före och efter. Behåll hel tagning och körspår.
- Behåll resursgränser och tidigare funktioner. Prova fil, lokal lagring, versioner, Ångra, liten skärm, tangentbord och omstart offline. Prova tidigt på en fysisk enklare Chromebook med wifi av, flera inspelningar och begränsat minne. Redovisa vad som har kunnat verifieras på verklig utrustning.

### 0.21.1 – Oberoende motprov för ljudredigering och tagningar

- Försök återskapa fel med fria snitt, mycket korta avsnitt, sammanfogning, övertoning, tempobyte och flytt i Form. Jämför original, klipp, lyssningsintervall, ljudnivå och WAV före och efter sparning. Kontrollera att tysta eller borttagna delar inte kommer tillbaka i mixen.
- Avbryt under inspelning, beräkning, förlyssning och projektbyte. Granska samtidiga flikar, låg lagringskvot, äldre projekt och stora ljud i versionshistoriken. Verifiera att rätt tagning och källa bevaras.
- Mät minne, paketstorlek, svarstid, avkodning och omstart offline. Använd separata testprofiler, oberoende granskare och fasta motprov. Följ upp fysisk Chromebook, pekskärm, tangentbord, ChromeVox, mikrofon och hörlurar.

### 0.22.0–0.22.1 – Mixer, effekter och mastering

- **0.22.0.** Förfina mixern och prova gemensamma effektbussar för exempelvis rumsklang och eko. Behåll tidigare låtars effektordning, nivåer och klang. Förbered en ingång för varje spårinstrument före spårets effekter. Livespel, inspelade noter och export ska följa samma väg genom volym, panorering, tystning, solo, automation och mastering.
- **0.22.1.** Låt en oberoende granskare jämföra äldre referenslåtar och nya mixar i uppspelning och WAV. Prova två spår med samma ljud, olika inställningar och en delad effekt. Tysta, sololyssna, ändra nivå och ta bort ett spår. Kontrollera att det andra fortsätter spela, att effekter bara läggs på en gång och att efterklangen får rätt längd.

### 0.23.0 – Najad Instruments och första spelbara N-5

**Målbild.** Välj N-5, slå an ett ackord med en varm stråkklang och håll kvar tangenterna. Vrid upp filterratten med den andra handen. Ackordet ska bli ljusare direkt utan att tonerna börjar om. Spela fritt med tidslinjen stoppad eller tillsammans med låten. Spela sedan in fyra takter som redigerbara noter, öppna projektet på nytt offline och exportera samma musik till WAV.

1. **Livespel i alla instrument.** Använd datorns tangenter, ett spelbart klaviatur på skärmen med mus och flerpunktsberöring samt externt MIDI-klaviatur med anslagsstyrka och hållpedal där det stöds. Anpassa spelytan efter instrumentet, exempelvis slagplattor för trummor. Spel utan inspelning ska lämna noterna orörda. Behåll möjligheten att spela utan MIDI-utrustning eller MIDI-behörighet.
2. **En egen panel för varje instrument.** Öppna instrumentet från spåret eller instrumentväljaren. Visa vilket spår som styrs. Ge N-5 en egen frontpanel med spelbara tangenter, rattar, skjutreglage, vågformsknappar och omkopplare. Låt användaren spela och skruva samtidigt. Visa aktuella värden och vilka av de fem rösterna som klingar. Börja med varm stråkklang, kort pluck och bas.
3. **Fem röster per N-5-spår.** Blanda två oberoende oscillatorer med valbar vågform, oktav, nivå och finstämning, en suboscillator och brus före varje rösts resonanta lågpassfilter. Ge filter och volym var sin ADSR-kurva för anslag, avklingning, hållnivå och utsläpp. Låt en långsam oscillator (LFO) styra tonhöjd eller filter. Dela chorus och rumsklang mellan spårets röster via mixern.
4. **Röstfördelning.** Räkna livespel och överlappande klipp på samma spår tillsammans. Använd först en ledig röst, sedan den svagaste avklingande rösten och sist den äldsta hållna rösten. Gör övergången kort och mjuk. Ge varje anslag en egen identitet så att ett sent släpp aldrig tystar en ny ton. Samma regler ska gälla i WAV.
5. **Projekt och inspelning.** Behåll Najad Synth 1 och dess klippbundna klanger oförändrade. Spara det nya instrumentets stabila id, formatversion, hela klangen och eventuellt frö för analog drift på spåret. Noterna ligger kvar i vanliga klipp. Duplicerade spår ska kunna ändras oberoende. Spara grundklangen även om en favorit raderas. Visa tydligt att notinspelning i denna etapp sparar tonerna och att rattarnas rörelser får en egen inspelningsfunktion i 0.24.1. MIDI-filen förmedlar noter, medan projektfilen bevarar instrumentet och WAV återger ljudet.
6. **Teknik och offline.** Börja med Najads ljudklocka, Web Audio och egen TypeScript-kod. Använd samma instrumentkod för livespel och offlinerendering. Förbered alla moduler vid offlineinstallationen och starta ljudmotorn för instrumentet först när den behövs. Utvärdera AudioWorklet och därefter WebAssembly bara vid ett uppmätt behov. Kontrollera licens, paketstorlek, minne och export före varje nytt beroende.

### 0.23.1 – Oberoende motprov för N-5

- Håll ett ackord på datorns tangentbord, dra filterratten och släpp tangenterna medan ratten har fokus. Prova även två fingrar på klaviaturen och ett tredje på ett reglage. Kontrollera att inga toner hänger kvar eller startar om och att ett annat spår förblir opåverkat. Prova pedal, samma ton flera gånger, tappat fokus och urkopplad MIDI-enhet under spelning.
- Lägg två överlappande treklanger på ett N-5-spår och jämför med två separata spår. Prova en sjätte ton både under avklingning och när alla fem toner hålls. Kontrollera inräkning, pålägg, kvantisering, hopp mitt i ett ackord, loopgränser, långa utsläpp och sista tonen i WAV. Dokumentera hur N-5 hanterar klippslut och bevara äldre instrument som de låter i dag.
- Prova tio minuters livespel med komp, femstämmiga ackord, chorus, långa utsläpp och filterrörelser på en enklare Chromebook med wifi av. Mät minst 30 anslag. Sikta på högst 50 ms från anslag till hörbart ljud vid 95:e percentilen. Redovisa intern tid, fysisk mätning och simulerad belastning var för sig. Upprepa jämförelsen med 144 klipp och mät även projekt utan N-5.
- Sikta på högst 250 KiB extra för första N-5. Minska först arbetet med osynliga paneler och grafiska mätare. Behåll fem röster även på långsammare datorer. Vid behov utvärdera tillfällig förrendering av andra spår med bevarade noter och inställningar.

### 0.24.0 – N-5 med full instrumentpanel

Alla tre vyer styr samma klang. Växla vy mitt i ett ackord utan att ljudet eller inställningarna ändras.

| Vy | Vad användaren ser och kan göra |
| --- | --- |
| Enkelt | Välj klang, spela och forma ljudet med sex stora reglage för Ljushet, Mjukhet, Längd, Fyllighet, Rörelse och Rymd. Återställ eller spara en egen klang. |
| Studie | Följ signalvägen från oscillator till utgång. Se vågform, filterkurva och båda ADSR-kurvorna medan ljudet ändras. Visa korta svenska förklaringar och låt användaren pausa grafiken. |
| Avancerat | Ställ in oscillatorer, brus, suboscillator, filter, resonans, de två envelopperna, modulation, drift och effekter var för sig. Finjustera och återställ enskilda värden. |

- Ge filtret en steglös övergång från lågpass via bandspärr (notch) till högpass samt ett separat bandpassläge. Prova med frekvenssvep och lyssning. Valbar långsam drift ska kunna stängas av och återskapas vid export.
- Ge N-5 tolv egna klanger, två vardera för bas, pad, lead, pluck, brass och klaviaturljud. Kontrollera upplevd nivå, tydlig variation och delning till en offlineprofil utan användarens favoriter.

### 0.24.1 – Spela in reglage och granska instrumentpanelen

- Låt användaren aktivt välja att spela in reglageändringar, först filtrets brytfrekvens. Spara rörelsen som en redigerbar automationskurva i låtens tidsformat. Håll isär grundvärde, inspelad rörelse och LFO. Ett sammanhängande rattbyte ska kunna ångras i ett steg.
- Spela in ett filtersvep över fyra takter. Stäng panelen, spela från mitten, flytta låtdelen, ångra, öppna igen offline och jämför med WAV. Prova även att spela in enbart noter och att avbryta ett pålägg. Kontrollera att ingen ton triggas dubbelt.
- Prova alla reglage med mus, styrplatta, pekskärm, tangentbord och ChromeVox. Visa fokus och läs upp namn, värde och enhet. Behåll klaviatur och aktiv sektion åtkomliga på liten skärm och vid 125 procent zoom. Förhindra att textinmatning spelar toner.
- Jämför livespel vid 44,1 och 48 kHz där utrustningen stöder det med nuvarande WAV-export vid 44,1 kHz. Prova äldre låtar, saknad instrumentmodul, nyare klangformat, full lagring och avbrutet projektbyte. Skydda originalet och ge tydliga besked före ofullständig återgivning eller export.

### 0.25.0 – Najad Mono och gemensam instrumentgrund

- Bygg Najad Mono för bas och melodi med en oscillator, ett filter, en volymenvelopp, glidande tonhöjd och två egna klanger. Spela den senast nedtryckta tonen. När den släpps ska föregående hållna ton höras igen.
- Återanvänd samma väg för livespel, panelreglage, noter, mixer, projektsparning och export. Prova Mono och N-5 i samma låt, duplicera ett av spåren och byt klang bara på kopian. Dokumentera hur ett nytt instrument registreras och vilka gemensamma prov det ska klara.

## Najad Instruments – tre instrumentfamiljer

| Familj | Instrument och verktyg | Musikaliskt mål |
| --- | --- | --- |
| **Najad Synthesizers** | N-5, Mono, Wave, FM och Strings | Forma bas, melodier, ackord, syntstråkar och atmosfärer medan musiken spelas. |
| **Najad Rhythm** | Drums, arpeggiator och stegsequencer | Spela slag, skapa rytmer och förvandla hållna ackord till rytmiska tonföljder. |
| **Najad Orchestra** | Stråkar, bleckblås, träblås, orkesterslagverk, harpa, klaviatur och kör | Arrangera stämmor och styra hur enskilda instrument och grupper fraserar och samspelar. |

Alla instrument ska kunna spelas live, ensamma och tillsammans med låten. Återanvänd kontrollerna för datorns tangentbord, skärmens klaviatur eller slagplattor och extern MIDI. Ge varje instrument en egen panel. Bygg vidare på filterautomation från 0.24.1 för att spela in, redigera och ångra rörelser även för andra klang- och uttrycksreglage. Spara hela framförandet i projektet och återge det med stängd panel och i WAV.

### 0.26.0–0.27.0 – Arbetsyta och teknisk konsolidering

- **0.26.0.** Behåll det spelbara klaviaturet och de viktigaste reglagen åtkomliga på små skärmar. Prova att öppna instrument, gå till pianorullen, justera en effekt och återvända till samma spår med tangentbord, pekskärm och skärmläsare.
- **0.27.0.** Mät minne, starttid och avkodning för både äldre projekt och låtar med flera spårinstrument. Upprepa jämförelsen vid 144 klipp. Härda projektbyten, ljudcache och återställning inför frysning. Kontrollera att ett sent ljudjobb aldrig kan hamna i fel låt.

### 0.28.0–0.28.1 – Frys spår och Tina upp

- **0.28.0.** Låt användaren frysa ett färdigspelat instrumentspår. Beräkna instrumentets ljud med noter, klang, spelteknik och instrumentautomation fram till mixerns ingång. Spela därefter det beräknade ljudet i stället för att köra instrumentet. Volym, panorering, spåreffekter, gemensamma effektbussar och mastering ska fortfarande kunna justeras och höras exakt en gång.
- Bevara originalet och visa vilka spår som är frysta. **Tina upp** återger alla redigerbara inställningar. Vid ändringar av noter, tempo, tonart, arrangemang, klang, automation, ljudkälla eller motorversion ska gammalt beräknat ljud aldrig användas av misstag. Räkna om berörda delar eller återgå till instrumentet.
- Visa beräknat utrymmesbehov och kontrollera ledig lagring innan arbetet börjar. Tillåt avbrott. Behandla det frysta ljudet som en återskapbar lokal kopia. Projekt, delning och historik ska fungera även när kopian saknas.
- **0.28.1.** Jämför tidslinje och WAV före frysning, efter frysning och efter upptining. Prova från mitten av en ton, över loopgräns och med lång avklingning. Ändra mixen, flytta en låtdel, ångra, byt projekt under beräkning och simulera kvotfel. Mät både processorbelastning och kostnaden i minne, lagring och starttid på enklare Chromebook.

### 0.29.0–0.29.1 – Najad Rhythm

- **Najad Drums.** Spela trummor live med anslagskänsliga slagplattor där enheten stöder det. Börja med elektroniska trumset och återanvänd befintliga trumljud och egna samplingar. Ge varje slag egen nivå och panorering. Låt stängd hi-hat tysta öppen hi-hat.
- **Stegsequencer.** Lägg slag eller toner i ett rutnät, ändra anslagsstyrka, längd och sväng och lyssna på ändringen medan mönstret går runt. Låt mönstret följa låtens tempo, taktart och position.
- **Arpeggiator.** Håll ett ackord på exempelvis N-5 och välj uppåt, nedåt eller fram och tillbaka. Ställ in notvärde, oktavomfång och tonlängd. Låt användaren behålla det spelade ackordet med inställningarna eller skapa en redigerbar kopia av de klingande tonerna.
- **0.29.1.** Kontrollera att varje slag och ton hörs en gång även vid pålägg, pedal, ackordbyte, paus och hopp mitt i ett varv. Jämför resultatet i alla fem taktarter, med och utan arpeggiator, i sparad låt, MIDI och WAV. Vid MIDI-export ska den spelade tonföljden kunna användas utan tillgång till Najads arpeggiator.

### 0.30.0–0.32.1 – Utbyggnad av Najad Synthesizers

- **Najad Wave i 0.30.0.** Låt en ratt och en inspelningsbar kurva styra positionen i en vågtabell. Prova långsamma förändringar i en hållen ton och snabba rörelser i höga register.
- **Najad FM i 0.31.0.** Ge användaren valbara kopplingar mellan oscillatorer och separata kurvor för hur deras styrka förändras. Behåll FM-klangerna i Najad Synth 1 oförändrade.
- **Najad Strings i 0.32.0.** Skapa syntetiska stråkklanger med ställbar svävning och ensembleeffekt. Låt användaren styra hur snabbt klangen växer, breddas och klingar av. Akustiska stråkstämmor hör till Najad Orchestra.
- **Musikprov i 0.32.1.** Skapa en egen synthpoplåt med vers och refräng. Kombinera elektroniska trummor, pulserande Mono-bas, rytmiska N-5-ackord, arpeggio, syntstråkar, en FM-slinga, en föränderlig Wave-klang och flera sångstämmor. Spela in ett filtersvep och dela rumsklang mellan spår. Kontrollera att refrängen kan ändras utan att versen påverkas. Jämför live, frysta spår och WAV efter omstart offline.

### 0.33.0–0.33.1 – Najad Orchestra

**Målbild.** Börja med ett eget tema i valthorn. Låt stråkarna svara, lägg till en rytm i celli och pukor och bygg ett crescendo. Spela sedan samma avsnitt med en låg N-5-klang under orkestern för att prova en blandning av akustiska och elektroniska ljud.

- **Kompakt grundorkester.** Börja med ett spelbart urval från befintliga lokala ljud och komplettera där det ger störst hörbar skillnad. Ge varje sektion en egen stämma, placera den i stereobilden och låt flera sektioner dela rumsklang via mixern från 0.22.0. Grundorkestern ska fungera utan tilläggspaket.
- **Instrument att täcka stegvis.** Sikta på första- och andravioliner, viola, cello, kontrabas och stråkensemble. Lägg till valthorn, trumpet, trombon, bastrombon, tuba och bleckblåsensemble samt piccolo, tvärflöjt, oboe, klarinett och fagott. Komplettera med pukor, orkesterbastrumma, virveltrumma, cymbaler, gong, triangel, klockspel, rörklockor, harpa, celesta, flygel och kör. Fördela ljuden mellan grundorkester och tillägg efter lyssningsprov, lagringsbehov och licens.
- **Spelteknik och dynamik.** Erbjud relevanta val per instrument, exempelvis legato, staccato, spiccato, pizzicato, tremolo och marcato. Låt ett uttrycksreglage påverka styrka och klangfärg under en hållen ton. Spela in crescendo och diminuendo som redigerbara kurvor. Bevara spelteknik och uttryck när stämman delas, flyttas, kopieras eller fryses.
- **0.33.1.** Prova ett kort orkesterstycke och en version med syntar. Jämför en ensam stämma, hela orkestern och WAV. Lyssna särskilt efter avbrutna fraser, fel spelteknik vid hopp, dubbla anslag och avklippt efterklang. Mät hur många stämmor som kan spelas stabilt med och utan frysning. Redovisa resultat per testad enhet.

### 0.34.0–0.34.1 – Frivilliga lokala ljudpaket

- **0.34.0.** Erbjud separata paket för exempelvis stråkar, bleckblås och slagverk. Visa storlek, innehåll, version, källa och licens före installation. Stöd lokal installation från fil. Verifiera paketet innan det tas i bruk. Alla installerade ljud ska fungera efter omstart utan nät.
- En delad projektfil ska innehålla de ljud som behövs för fortsatt redigering och uppspelning även på en annan offlineenhet. Använd bara ljud vars villkor tillåter detta. Bevara rätt ljudversion i projekt och historik även efter uppdatering eller borttagning av ett paket. Kontrollera storleksgränser innan nya ljud används. Erbjud en mindre kopia eller WAV om ett komplett projekt blir för stort och bevara originalet.
- **0.34.1.** Flytta en låt till en tom, offlineförberedd profil utan ljudpaket eller frysta kopior. Öppna utan nät, ändra noter och ångra ändringen. Frys och tina upp ett spår, starta om och jämför uppspelning och WAV med originalet. Jämför även en äldre sparad version efter paketbyte. Prova avbruten installation, skadad fil, låg kvot och borttagning av ett paket som används. Inför paketen först när dessa flöden är verifierade.

### 0.35.0 – Bred användartestning

Prova hela arbetsflöden från tom låt till delning med personer med olika musikvanor. Ta med synthpop, orkestermusik, en blandad produktion och äldre projekt utan de nya instrumenten. Kontrollera med olika ljudutrustning och en enklare Chromebook med wifi av. Följ upp vad användarna klarar med enbart tangentbord, pekskärm eller skärmläsare innan beta.

## Genom hela utvecklingen

- Arbeta med användbarhet, tillgänglighet, arkitektur och prestanda i varje etapp. Dela upp större komponenter stegvis när gränssnitten täcks av tester.
- Mät paketstorlek, avkodat ljud, arbetsminne och första uppspelning. Sikta tills vidare på ett grundpaket kring 50 MB. Utvärdera kostnaden för syntes, längre klipp och förändrade ljudbuffertar innan gränser ändras.
- Prova tidigt med riktiga användare, särskilt efter ändringar i arbetsytan, instrumentspel och ljudredigering. Prova omstart utan nät, filåtkomst och export även på administrerade datorer. Kontrollera vad som händer vid utloggning och litet lagringsutrymme. Använd enbart testmaterial i automatiska prov.
- Följ [kvalitetskraven](KVALITETSKRAV.md) och [fyndregistret](FYND.md). Dokumentera aktuellt läge och öppna frågor i [STATUS.md](STATUS.md).
