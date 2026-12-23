# Tekniska beslut

## Produktinriktning efter 0.14.1

Najad ska vara en musikstudio för alla. Tidigare förslag om Musikskolan 2.0 och Lärarverktyg 2.0 (0.22.0 och 0.23.0) utgår. Utveckla inga funktioner för bedömning eller uppföljning av personer. Behåll tekniska kontroller, tillgänglighetsstöd och musikaliska verktyg oberoende av roller. Tidigare beslut nedan beskriver hur befintliga versioner fungerar.

I 0.14.1 kan `Song.lesson` följa med i sparade projekt. Separera den informationen från musiken vid en framtida övergång. Skydda äldre original och skilj uppgiftsdata från låttext och egna musikanteckningar. [Projektplanen](PROJEKTPLAN.md) beskriver föreslagen ordning. Detta är ett produktbeslut och innebär ingen utfästelse om godkännande av en viss organisation.

## 0.11.4

- **Fördelad granskning.** Ansvariga för ljud och redigering granskar också varandras ändringar. Lagringsgranskaren prövar huvudagentens ändringar i återställning och offlineflöde. Gemensam slutkontroll sker mot samma produktionsbygge.
- **Äldre stora låtar.** Avbryt vid start lämnar låten tillgänglig. Eleven kan ta bort spår stegvis eller öppna urvalet igen från Arkiv. En ny tom låt skulle göra originalet svårare att hitta. Tillåt kvarvarande överskridanden enbart när de inte förvärras. Export kräver ett giltigt projekt.
- **Filåtkomst.** En återställd filkoppling kräver ett medvetet val i appen. Klicket på Skriv över ger ett nytt användarinitiativ även efter lång lästid. Behåll kontrollen av ändringar på disk och möjligheten att spara en kopia.
- **Tidslinje.** Avvisa ändringar som flyttar en automationspunkt eller klippförskjutning utanför filformatets gränser. Att automatiskt ta bort punkterna skulle kunna ändra musiken utan förvarning. Korrigera enbart avrundningsfel kring minsta looplängd i tidigare sparade låtar.
- **Beatmaker.** Nya truminspelningar kvantiseras som standard. Det går att slå av. Vid manuell kvantisering får starkaste anslaget vinna om samma trumma träffas flera gånger på samma steg. Ångra återställer slagen. Pianorullen håller isär toner mellan rutnätssteg.
- **Ljud.** Ändra volym och klang i förlyssningen med Web Audio i stället för att syntetisera om hela klippet vid varje rörelse. Den lättare filtreringen kan ge en liten klangskillnad mot export. Kontrollera med hörlurar under piloten.
- **Kodstruktur.** Flytta ut gränskontroller och håll återställning separat. Låt transport och dialogsamspelet ligga kvar i `main.tsx` tills de kan brytas ut med riktade tester. Undvik en samtidig total omskrivning.
- **Exempelfiler.** De sex lektionsfilerna under `pilot` och `Sista-bussen.najad` hör till undervisningsmaterialet. De har uttryckliga undantag i `.gitignore`. Övriga personliga projekt ska förbli lokala.

## 0.11.5 · Andra granskningen av 0.11.4

- **Projektbyte och dragning.** Återkalla en väntande begäran när eleven lämnar dialogen eller ändrar låten. Ett gammalt pekarsläpp får inte skriva över en senare redigering med tangentbordet.
- **Kopplade filer.** Jämför innehåll före stängning av skrivströmmen och efteråt. Läs i block om 1 MiB för att hålla nere minnesbehovet. Äldre länkar utan kontrollsummor samt befintliga mål över 256 MiB plus 16 000 000 byte använder tid och storlek tills en ny verifierad koppling finns. Verifieringen innebär extra lokala läsningar och kan inte låsa andra program på enheten.
- **Äldre automation.** Undantag från beslutet i 0.11.4 vid läsning av lokala låtar och versioner. När en i övrigt giltig kurva går förbi 100 000 slag behålls dess värde exakt vid gränsen eller beräknas genom linjär interpolering. Punkter efter gränsen faller bort i den lästa kopian. Det bevarar kurvan i hela det spelbara området. Import och nya ändringar valideras fortfarande strikt.
- **Pauser.** Utgå från var tonen visas i notbilden. Korta en ton som klingar in i pausen från en tidigare notposition. Ta bort anslag som visas i pausen. Bevara nästa nots ursprungliga mikrotajming även om den börjar strax före nästa rutnätssteg.
- **Offline och flikar.** Begränsa rensning och återanvändning av cache till egna versioner i samma registrering. Läs sparade listor på nytt vid ändringar. Om skrivning misslyckas fortsätter panelen med en tillfällig lista så att den inte skriver tillbaka gammal information från en annan flik.

## 0.11.6 · Granskning av lokala 0.11.5

- **Flikar.** Spara flikens projekt-id när det finns en lokal ägare. Välj den låten vid omladdning och använd den gemensamma starten om flikens låt saknas. Öppning av ett annat projekt är fortfarande ett aktivt val. En diskfil som sparas från en tillfällig kopia knyts till projektet först vid första lokala redigeringen eller en manuellt sparad version.
- **Stora versioner.** Erbjud ett urval till en separat kopia när en historisk version är större än dagens gränser. Bekräfta först efter läsningen så att dialogen kan beskriva den verkliga åtgärden. Den nuvarande låten behålls.
- **Offline.** Vid överlappande uppdateringar kan en väntande version aktiveras under nästa installation. Byt namnrymd för att också klara en väntande 0.11.5. Läs listan över cachar innan registreringens status kontrolleras. Avstå från rensning om en annan installation pågår eller väntar. Om den misslyckas kan det därför ligga kvar äldre filer tills nästa lyckade aktivering.
- **Pekare.** Avbryt pågående dragning i stället för att jämföra enbart låtens objektidentitet. Ångra följt av Gör om kan återskapa samma objekt. Låt fokuserade automationspunkter hantera sina pilar och radering själva. Använd resten av studions kortkommandon som vanligt.
- **Delade klipp.** Utgå från klippets hörbara utsnitt vid tagning och provspelning. En tagning omfattar högst ett mönstervarv. Klipp hållna toner vid mönstergränsen. För trummor avgör anslagets position om takten kan kortas. Låt MIDI-tidpunkten vara kvar även om platshållarens minimilängd går över slutet.
- **Ljud.** Följ samma filterekvation i förlyssning och rendering. Växla mellan två filter under 8 ms vid klangändring. Ge distorsionens torra gren 64 gångers signalmarginal före fasmatchningen. Koppla bort inaktiva stereogrenar som annars påverkar panoreringen av mono. Tona under 3 ms vid ändarna för tempoanpassade loopar med ljud i slutet. Kontrollera rytmiska attacker med hörlurar i piloten.
- **Provning.** Dela GitHub Actions i två parallella jobb med var sitt bygge och 30 minuters tidsgräns. Uppgradering mot lokalt sparat äldre bygge provas separat. Endast filer som använder Node-testverktyget har ändelsen `.test.mjs`.

- **Startlås.** Vid start får webbläsaren 350 ms att släppa ett nyligen stängt dokuments lås. Om det fortfarande är upptaget öppnar Najad en skyddad kopia. Uttryckliga projektbyten eller borttagning fortsätter att ge besked direkt.
- **Export.** Vid rendering i OfflineAudioContext summeras spår parvis i fast ordning före masterbussen. Det minskar risken att kompressorn förstärker små skillnader i flyttalsavrundning. Realtidsuppspelningen behöver inga extra noder.

## 0.11.7 · Prestanda den 17 december 2026

- **Förberedelse av ljud.** Fördela högst fyra samtidiga jobb på olika ljud inom den del av låten som ska spelas. Låt syntesen arbeta samtidigt som ljudfiler läses in. Identifiera en egen inspelning med dess Blob, ett mönster med ljudinställningar och noter samt en tempoanpassad biblioteksfil med namn och önskad längd. Sammanställ resultatet i ursprunglig ordning. Behåll gränserna för avkodade ljud och låt alla klipp bli klara före start för att undvika luckor i uppspelning och export.
- **Gränssnitt.** Låt React återanvända oförändrade klipplistor, ljudrader och sökresultat. Händelser hämtar de funktioner som hör till den aktuella vyn även när raden återanvänds. Läs rullningsläget före ändringar av markör, tid och mätare. Tidslinjen behöver högst 17 takter i bild vid lägsta zoom. Visa upp till tre block om 32 taktnummer med utrymme för rullning. Behåll alla interaktiva klipp för fokus, kortkommandon och dragning.
- **Mätning.** Skilj den första uppspelningen i en ny profil från en omspelning med redan avkodade ljud. Observera appens ordinarie mätare under en låt med kontinuerligt ljud. En extra analysator skulle påverka belastningen. Ställ inga fasta krav på antalet millisekunder i ett automatiserat prov på varierande datorer. Funktionella krav omfattar bland annat att olika ljud faktiskt börjar förberedas parallellt och att tiden, signalen och knappens namn ändras.

## 0.11.8 · Första uppspelning och minne den 17 december 2026

- **Första ljudet.** Starta förberedelsen medan webbläsaren öppnar ljudenheten. Utför den korrelationsbaserade tempoanpassningen i en egen lokal arbetstråd för att hålla huvudtråden tillgänglig för instrumentjobb. Behåll samma beräkningsmetod och kontrollera båda vägarna mot kända sampel. Begränsa kopieringen till arbetstråden till 12 MiB per ingång eller resultat. För större jobb behålls huvudtråden som reservväg.
- **Vågformer.** Prioritera låg tillfällig belastning när många filer öppnas. Två samtidiga läsningar kan ta längre tid än att starta alla på en gång. Övriga klipp behöver ingen ny beräkning för varje rörelse med musen. Ingen sänkning av ljudkvaliteten eller antalet tillåtna spår.
- **Projekt.** Ett aktivt val i Mina projekt gäller även när eleven väljer samma projekt. En olåst eller misslyckad öppning ändrar inget val. En orörd flikkopia förblir tillfällig. Läsning av befintliga projekt får inte ändra redigeringsdatumet. Ångra tillbaka till den lästa versionen ska fortfarande sparas.
- **Noter.** Välj första hela steget inom ett delat klipp. Avrundning nedåt kan lägga anslaget före den hörbara delen. Finns ingen rutpunkt i ett kort avsnitt får inspelningen behålla sitt exakta anslag. Fyra takter är fortsatt startlängden i noteditorn.
- **Reverb.** Vid avstängning följer den bearbetade signalen en kort nedtoning med ljudklockan före frånkoppling. En ny aktivering avbryter frånkopplingen. Behåll befintlig panorering och WAV i denna version. Testa separat hur ett nivåsteg på centrerade monospår kan undvikas vid övergång mellan stereo och mono utan att ändra äldre mixar.

## 0.11.9 · Kvalitetsarbete den 17 december 2026

- Registrera orsaker och belägg i [FYND.md](FYND.md). Klassificera en händelse först när ett motprov skiljt ett fel i produkten från ett fel i provet. Behåll stabila id:n även vid återfall.
- Komplettera fasta exempel med reproducerbara kombinationer på två nivåer. Den snabba modellen täcker många ordningsföljder. Webbläsarprovet kontrollerar faktiska användarhandlingar, vy och lokal lagring. Båda ingår i `npm test` och tillför inga driftberoenden.
- Gör små ändringar där det finns en reproduktion. Behåll valideringen av projekt, ljudklockan och befintliga mixnivåer. Undvik en samtidig omskrivning av projektsessionen och studions huvudkomponent inför piloten. Utvärdera större förändringar när verkliga pilotresultat finns.
- Behåll en tyst plats i den aktiva effektkedjan när enbart Reverb tas bort på ett monospår. Den tillfälliga kostnaden är motiverad av att övriga effekters fördröjning och tillstånd bevaras. En större omordning bygger fortfarande om kedjan.

## 0.12.0 · 18 december 2026

- Vi tar in 39 oförändrade [ljud från Sonic Pi](public/sonic/sources.json) vid en bestämd källversion. [Licensen för ljuden](https://github.com/sonic-pi-net/sonic-pi/blob/f4ea2710e19212138a50f590373894f1341fe656/LICENSE.md#samples) är CC0 1.0. Ursprungslänkar som åldrats markeras i källförteckningen. Filerna sammanlagt är 3 268 162 byte. Vi behåller originalfilerna för verifiering och dämpar likspänning och tvära kanter vid avkodning.
- Najads fem MIDI-rader och befintliga projektmodell behålls. De åtta nya kompen kan redigeras och två nya kit använder de ordinarie spelknapparna. Ett eget trumljud väljs bland korta källor som redan finns i låten. Gränsen 1,25 sekunder motsvarar längden som motorn förbereder per trumslag.
- Elever kan låna en takt mellan låtar utan att kopiera filer eller ersätta trumsetet. Banken gäller den lokala profilen. Ett namn kan därför vara synligt även i nästa låt på delad dator. Klassrummet bör använda egna profiler och neutrala namn. Om webbläsardata rensas försvinner banken.
- Volym och panorering hör till klippet, slagstyrka till tonen. Efter uppmätta nivåhopp vid växling från mono till stereo kompenseras panoreringen på de spår där det behövs. Behåll monobuffertar i normalläget och använd ordinarie begränsning i byte för stereobuffertar.
- Versionen byggs lokalt. Uppdatera lärarens och elevernas appar till samma version före utbyte av låtar som använder nya ljud eller trummix.

### Publicering av 0.12.0

Huvudsidan i `landing/` har ett eget Netlify-projekt med basmapp `landing`, kommando `node verify.mjs` och publiceringsmapp `site`. Appen ligger kvar på https://najad-studio.netlify.app/ med rotens bygginställningar. Hemsidan behöver varken mikrofon, PWA eller ljudbibliotek. Vid domänbyte måste appadressen i huvudsidan och dess verifiering uppdateras. Behåll åtkomst till den ursprungliga appadressen så att användarna kan exportera lokala projekt innan de flyttar till den nya.

## 0.12.1 – lokal rättningsversion den 18 december 2026

- **Trummor och inspelningar på samma spår.** Välj signalväg efter spårets innehåll så att ett byte av startpunkt inte ändrar nivån. På blandade trumspår korrigeras ingången för mono och trummix före den gemensamma effektkedjan. Vanlig stereo behåller sin nivå. Separata effektkedjor skulle kosta mer och ändra hur ljuden påverkar en gemensam kompressor. En kvarstående avvägning är att spårpanoreringen på blandade spår kan påverka klangen i distorsion och förstärkare.
- **Egna slag.** Spara utsnittets start och längd i sampel. En kort ljudkälla delas mellan rader och klipp. Långa inspelningar måste beskäras i vågformseditorn först så att en rad inte behöver avkoda en hel lektion. Tidslinjetrimning är återställbar och hela originalfilen följer med vid delning. Äldre appar kan sakna stöd för nya utsnitt.
- **Redigering.** Behåll egna radval vid kitbyte. Ångra bevarar mix, instrument och toner tillsammans. Ctrl+A för noter är begränsat till pianorullen. I ett delat trumklipp får ett färdigt beat bara ersätta den valda hela takten. Den uttryckliga knappen Rensa tömmer hela mönstret.
- **MIDI.** Exportera spelade slag med radnivå och gemensamt utrymme för accenter på kanal 10. Normalisera bara om ett anslag överskrider maxvärdet. Lås avrundning av trumanslag till rätt takt. MIDI återger inte panorering per rad, ljudfiler eller effektkedjor.
- **Testmetod.** Använd `waitUntil` för asynkrona villkor i webbläsaren. Radera aldrig innan låset är ledigt. Inga undantag införs i appens låshantering. Standardprovet inkluderar även den separata huvudsidan. Webbsidan ingår inte i appens offlinepaket.

## 0.12.2 – omstartsprov inför klassrummet

- Nästa steg enligt projektplanen är prov på skolans utrustning. Därför ligger det nya provet i Pilot. Det är frivilligt och ändrar inte elevens startyta. Riktig omstart och hörsel bekräftas av den som håller i provet. En webbsida kan även ha laddats om eller öppnats i en annan flik. Vi anger därför inga automatiska slutsatser om datorns strömförsörjning eller hörlurar.
- En enda markör per profil gör att inga testprojekt samlas på enheten. En ogiltig eller för gammal markör kan ersättas eller rensas. Rapporten är en lokalt genererad textfil med fasta rubriker, version och resultat. Inga låtuppgifter, tidsstämplar, maskinidentifierare eller nätadresser följer med. Samla uppgift om utrustning separat i lärarens protokoll vid behov.
- När filen på disk är nyare än det lokala projektet efter ett lagringsfel har skydd mot överskrivning högre prioritet än bekväm återkoppling vid omstart. Ett avbrott i skrivningen ska också ge ett synligt fel. Avbruten filväljare lämnar tidigare koppling orörd.

## 0.12.3 · 18 december 2026

- En elev som redan räddat aktuell redigering till fil får byta låt när kvoten är full. Vid bytet kontrolleras storlek och innehåll mot den skrivna filen. Om filen saknas, har ändrats eller inte kan läsas krävs ett uttryckligt val att lämna osparat arbete. Nästa ändring bryter en ännu obekräftad räddningskoppling. Det kan behövas ett extra filval, men en tidigare lokal låt kan då aldrig ärva den nya kontrollsumman genom Ångra.
- Vid ett läsfel kan en fil fortfarande gå att läsa senare. Behåll filen medan ett nytt exemplar saknas. Läs om innehållet vid reparation även med alla nycklar på plats. Det kostar tid när användaren väljer Försök igen och undviker full avläsning vid varje start.
- Ett slumpvärde per dokument kompletterar tid och version i det lokala omstartsprovet. Det ingår inte i rapporten och är inte knutet till datorn. Webbläsaren kan endast bekräfta en ny sidstart och sin egen nätstatus. Läraren står för kontroll av fysisk omstart och hörlurar.
- På blandade spår ger separata effektkedjor rätt ordning mellan panorering, förstärkare och eko. En gemensam kompressor skulle reagera på summan. Nu komprimeras samtidigt ljud i respektive väg för sig och de två kedjorna kräver mer resurser. Vid vanlig mono eller stereo behövs ingen dubblering. Projektformatet och biblioteket är oförändrade.

## 0.13.0 · Klassrumsprov den 18 december 2026

- Nästa praktiska steg i projektplanen är prov på skolans utrustning. Därför fick denna version frivilliga verktyg för fil och mikrofon i den befintliga lärardialogen. Ingen ny startdialog eller behörighetsfråga läggs till när en elev öppnar studion.
- Filprovet använder en särskild kort och spelbar provlåt. Det kan göras även när en annan låt är öppen. Kontroll av exakt innehåll hindrar en äldre lyckad hämtning från att godkänna ett nytt försök. Lokal hämtning och läsning säger inget om rättigheten att skriva över en fil eller flytta den till en annan enhet.
- Mikrofonprovet mäter nivå utan uppspelning eller ljudfil. Därför ingår varken röstbedömning eller kontroll av inspelningens kvalitet. En annan ljudkälla i rummet kan ge utslag. Använd hörlurar och ett lugnt rum.
- Provresultaten gäller den aktuella lärardialogen. Vid omstart behöver användaren göra om relevanta prov. Det begränsar sparade uppgifter och minskar risken att en ny användare får ett tidigare resultat.

## 0.13.1 · Skydda räddningsfiler och gör proven möjliga att upprepa

- Vid projektbyte släpps föregående filkoppling direkt. En fil som användaren just valt får följa med. Sparad koppling återställs först efter lyckad läsning för den aktuella öppningen. Om läsningen misslyckas behöver eleven välja fil på nytt. Detta är viktigare än att spara ett klick vid full kvot.
- Jämför, ändra och läs tillbaka omstartsmarkören i en och samma transaktion. Visa resultatet när transaktionen är klar. Behåll senaste bekräftelsen vid avbrott. En senare skrivning i en annan flik upptäcks vid nästa marköråtgärd. Ingen löpande synkronisering behövs.
- Behåll snabb kontroll av filnycklar vid vanlig start. Svara negativt medan reparation pågår och efter lagringsfel. Försök spara en kontrollmarkering även när den första öppningen av cachen misslyckas. Om lagringen är helt spärrad lever varningen bara i den aktiva service workern.
- Mikrofonprov, stämapparat och inspelning ber om samma ljudinställningar. Provet mäter nivå med korta intervall bara medan det är aktivt. Det sparar inga ljud. En mätning kan inte avgöra vad som orsakade ett ljud. Låt läraren bedöma kvaliteten med en separat provtagning.
- Filprovet slutar vänta vid avbrott eller efter 15 sekunder. En redan påbörjad läsning hos en extern filleverantör kan slutföras senare. Dess resultat ignoreras. Tidsgränsen gäller enbart den lilla provfilen.
- Inga nya beroenden eller ändringar av projektformatet. 0.13.1 är ett lokalt rättningsbygge.

## 0.14.0 · Tonartsanpassning, 19 december 2026

- Bibliotekets tonartsuppgift är källa. Ingen gissning görs för omärkta ljud. Dur och moll behålls och kopplas via parallelltonarten. Det förklarar varför C-dur blir F-dur i ett D-mollprojekt. Samma skala garanterar inte samma ackordföljd.
- Det första tonartsmärkta ljudet får välja tonart om automatiken är på, användaren ännu inte valt något och övriga klipp är trummor. Infogning och tonart utgör ett ångrasteg. Inställningen för nya ljudloopar skriver aldrig om befintliga val. Äldre klipp får ett separat erbjudande om anpassning.
- En oföränderlig ljudbeskrivning per klipp behåller originalets filreferens. Auto beräknas vid uppspelning. Ett manuellt stegantal utgår alltid från originalet, även efter kopiering och upprepade byten. Gamla filer saknar fältet och spelar som tidigare. En äldre läsare kan tappa det nya valet.
- Samma lokala arbetstråd sköter tempo och tonhöjd i ett jobb. Nya varianter delar den befintliga begränsade ljudcachen. Inga nya nätberoenden, modellfiler, ljudpaket eller beständiga kopior av bearbetat ljud krävs.

## 0.14.1 · Ackordnamn och förlyssning

En transponering flyttar alla toner med samma intervall. Två loopar med samma tonart kan fortfarande ha olika harmonik. I moll erbjuds därför även i–VI–iv–V med durdominant. I D-moll är det Dm, B♭, Gm och A. Valet ersätter inga befintliga ackord. Det finns ingen automatisk omharmonisering av en inspelning.

Äldre ackordklipp har namnen och tonerna men saknar uppgift om projektets tonart när klippet skapades. Räkna bara om symboler när tonerna, inklusive eventuell baston, styrker en gemensam förskjutning för hela följden. Behåll annars det lagrade namnet. Om eleven själv ändrar ett verifierat ackord så att symbolerna inte längre stämmer, använd ett neutralt namn vid sparning. Inget nytt filformat. Ett eget namn som ser ut precis som en verifierbar följd går inte säkert att skilja från ett automatiskt namn i gamla filer.

Förlyssning i tonartsdialogen utgår från markeringen och spelar högst ett varv. Bibliotekets lyssning fortsätter att spela hela ljudet. Båda använder samma befintliga buffertar. Inga nya ljudpaket, tjänster eller driftberoenden.

## 0.15.0 · En musikstudio för alla

Den som öppnar Najad kommer direkt till musiken. Enkelt läge minskar antalet synliga verktyg med en knapp i samma låt. Behåll musikaliska funktioner, tillgänglighet och sex redigerbara musikmallar. Ta bort musikskola, undervisningspanel, uppgiftsflöden, bedömning, lektionsfiler och särskilt klassrumspaket. Enhetsprov har ett fristående syfte och finns i Arkiv. Behåll den gamla guideadressen för bokmärken och installera den nya texten i offlinepaketet.

Äldre låtar med uppgiftsdata ska kunna räddas utan att originalen skrivs om. Skapa fristående musikkopior utan äldre uppgiftsfält eller ärvd filkoppling. Behåll användarens egna ord och ljud. En musikkopia innebär ingen garanti för anonymitet. Skriv inte om äldre arkiv eller radera lokal historik i bakgrunden.

Nästa större tekniska etapp gäller spelkänsla och MIDI. Pröva först skillnaden mellan fördröjt ljud, dubbla anslag och inspelade toners placering. Utgå från mätningar med samma instrument och ljudutgång. Bearbeta sedan ackordförslag enligt projektplanen. Inga nya externa tjänster, ljudpaket eller körberoenden i denna version.

## 0.15.1 · Granskning av offline, uppgradering och tillgänglighet

Ett klartecken för offline gäller de filer som fanns vid senaste kontrollen. Verifiera därför även att alla förväntade nycklar går att hitta efter längre operationer. Ett gammalt cachehandtag kan fortsätta svara även när det inte längre hör till appens aktuella cache. Öppna på nytt via namn. Begränsa merkostnaden till nycklarna. Behåll högst tre samtidiga läsningar vid full verifiering och låt enskilda ljud kontrolleras separat.

Behåll knapparnas namn för tangentbords- och röststyrning. Lägg till aktuella värden som beskrivningar och bevara klippmarkeringen när en meny eller ett bibliotek stängs. Vid hög förstoring ska både sökfilter och resultat kunna nås.

Vid konvertering av äldre arkiv får skydd av automatiskt ärvda rubriker företräde. Flera låtar kan då få namnet Musikkopia. Ändra bara den nya kopians namn. Avsedda egna låtnamn som råkar motsvara en uppgiftsrubrik går att sätta igen. Källfiler och äldre lokal historik ska lämnas orörda.

## 0.16.0 · Spelrespons och inspelning

- Spela en färdig ton direkt i Web Audio. Avstå från en försenad ton om tangenten redan släppts när avkodningen blir klar. Inspelning följer den tidsstämplade händelsen även om det första anslaget inte hinner höras. Förbered bara de närmaste ljuden med begränsad samtidighet. Låt aldrig en kort komprimerad fil starta spekulativ avkodning av en potentiellt lång egen inspelning.
- Klassiska instrument använder oscillatorer under livespel. Vid uppspelning och export behålls den befintliga syntesen. Vi accepterar små klangskillnader för att slippa räkna fram en hel ljudfil per tangenttryckning. Vid 32 samtidiga ljud får det äldsta klinga av snabbt.
- Separera medhörning, automatisk utgångskompensation och extra korrigering av nya MIDI-inspelningar. Användarens val lagras i webbläsaren. Korrigeringen berör varken låtfilens format eller befintliga toner. Vid tidigt första anslag begränsas tidigareläggningen för hela tagningen, så att två snabba anslag inte läggs på samma tid.
- Auto gäller tomma nya melodier. Upp till åtta takter ryms inom befintliga gränser på 32 fjärdedelar och 512 toner, med sex takter i 5/4. Delade klipp, befintliga mönster och trummor behåller sina längder. Pålägg är förvalt. Ny tagning ersätter bara anslag som börjar i det hörbara området och först när spelaren har spelat in något. Tomma och avbrutna tagningar ska vara ofarliga.
- Kvantisera melodiska ackord tillsammans, även över en mittpunkt i rutnätet. Toleransen är högst 40 ms och alltid under ett halvt steg. Bevara separata omtag och snabba löpningar när de annars skulle slås ihop. För manuell kvantisering av trummor kvarstår beslutet om starkaste slaget på varje plats.

## 0.16.1 · Stabilitet under spel

- Ett projekt ska bara ta emot MIDI från den ingång användaren har valt. Första enheten kan väljas automatiskt. Om den försvinner väntar Najad på samma enhet eller ett uttryckligt val av en annan. Att lämna ingången ska stänga den även i Chrome. Pedalen följer ingång och kanal när användaren byter instrument.
- Före inspelning får ljudenhetens rapporterade fördröjning stabiliseras. Vid första anslaget nära eller efter starten används samma uppskattning för resten av tagningen. Det skyddar notlängder och inbördes rytm när Chrome justerar sitt värde. Efter byte av ljudutgång bör man starta en ny tagning. En helt avslutad provton under inräkningen ska aldrig ersätta klippet, oavsett det lokala MIDI-värdet.
- Tangentbord, pekare och tillgänglig aktivering får tillsammans hålla samma skärmtangent. Sista släppet avslutar tonen. Vid 32 samtidiga ljud prioriteras hållna toner framför avklingning. Upprepade trumslag ska kunna klinga normalt, medan ett tidigare val som fortfarande laddas förlorar sin förlyssning när användaren byter ljud.
- Riktiga musklick och tangentbord behövs båda vid offlineprov. Reservutrymme för lagringsbeskedet förhindrar att knappen flyttar sig i den centrerade dialogen under klicket på den provade skärmstorleken.

## 0.16.2 · Original, inspelning och arbetsyta

- En orörd musikkopia vid start ska inte skapa fler lokala låtar vid varje omladdning. Originalet ligger därför kvar med ett separat delat Web Lock i varje beroende flik. Radering tar ett exklusivt lås för samma källa. En lyckad lokal skrivning av aktuell ändring eller ett genomfört projektbyte släpper skyddet. Spara till fil byter inte lokal ägare. Utan Web Locks kan vi bara skydda originalet i den egna fliken.
- Vi ändrar gränsdragningen från 0.16.1 för negativ MIDI-justering. Det går inte att avgöra om en kort ton under inräkningen var ett prov eller ett avsett tidigt anslag. Vi behåller den när den justerade tiden ligger i tagningen. Ett faktiskt stopp under inräkningen lämnar ändå föregående klipp orört. Ny tagning kan ångras. Positiv justering begränsas individuellt vid start, så tidiga omtag behåller sin ordning och senare toner får tillbaka hela justeringen.
- Enkelt läge använder magnet, ett halvt fjärdedelsslag och normal zoom medan kontrollerna är dolda. Egna val finns kvar när man lämnar läget. På ett ändrat ackordklipp med osäker analys visar notbladet Redigerade ackord tills en säker rubrik finns.
- De två befintliga CI-jobben delar nu på webbläsarproven. Båda delarna körs fortfarande av `npm test` lokalt och den separata studiosviten körs som förut. Behåll 30 minuter per jobb tills det finns mätningar från GitHub.

## 0.17.0 · Förslag till komp utan nät

- Assistenten delar dialog med det manuella ackordverktyget. Den som bara vill bygga ackord kan fortsätta som tidigare. En ny låt öppnas med samma tomma tidslinje. Det går att växla mellan Bygg själv och Ackordassistent utan att tappa den manuella följden. Valen i assistenten hör till det aktuella klippet och behålls när man bläddrar mellan dess delar. Ett annat klipp startar en ny analys.
- Vi räknar ut tonprofilerna på utvecklingsdatorn och checkar in dem med koden vid nästa publicering. Vanliga byggen kontrollerar att profiler, analysfunktion och källjud hör ihop. Detta håller Chrome, ljudavkodning och spektralanalys utanför den ordinarie byggkedjan på Netlify och utanför analysen på användarens dator. Inga nya ljud eller driftsberoenden har tillkommit.
- Ett klipp får ett förslag per takt räknat från klippets start. En kort avslutning behåller sin längd på tidslinjen. Motrytm får ett anslag på slaget om hela den sista delen tar slut före eller vid första motslaget. Större klipp delas upp i högst åtta takter per val, inom projektformatets gräns på 32 fjärdedelsslag. Användaren lägger bara till den del som visas.
- När flera tolkningar ligger nära kan man prova ett alternativ direkt. På svagt underlag visar vi osäkerhet eller lämnar en paus. Antalet takter med förslag säger inget om musikalisk träffsäkerhet. Egen inspelad ljudsignal, tempoanalys och ackordbyten inom samma takt ligger utanför denna version.
- Komp sparas som vanliga noter på ett nytt spår. Originalklippet och projektformatet förblir oförändrade. Förlyssningen spelar de två klippens ljud med gemensam start. Spårens mix, effekter och övrigt arrangemang hörs vid ordinarie uppspelning.

## 0.17.1 · Jämförelse, avbrott och korta slutackord

- Egna ackord och sidval hör till respektive klipp medan dialogen är öppen. Instrument och spelsätt gäller hela verktyget. Lägg till kompspår sparar den synliga delen som tidigare. Ingen ny projektdata eller permanent historik över provlyssningar tillkommer.
- Om mindre än en sextondelsnot återstår av första motslaget får det sista ackordet börja på slaget. Vid exakt tre fjärdedels slag behålls motslaget. Detta är en musikalisk avvägning. Att förlänga klippet skulle ändra arrangemanget.
- Ett avbrutet ljudprov får avbryta sina egna hämtningar. Färdiga buffertar återanvänds. Instrumentförberedelse och vanlig uppspelning delar fortfarande väntande hämtningar. En avkodning som redan startat i webbläsaren kan slutföras i bakgrunden.
- Assistentens kod och tonprofiler laddas först när verktyget väljs. Den lilla stilmallen ingår i huvudstilen så att en separat misslyckad stilhämtning inte kan förstöra återöppning efter reparation. Ett fel vid första öppningen lämnar Bygg själv tillgängligt. Ny dialog försöker igen utan att tvinga fram omladdning eller riskera osparad musik.
- Vid en gräns stannar fokus på den nyss använda knappen. Åtgärden spärras även för upprepade tangenttryck. Flytta följer med ackordet. Vid borttagning går fokus till ett kvarvarande ackord eller första plusknappen.

## 0.18.0 · Analys där musiken redan finns

- Lägg analysen av egna ljud i Ackordassistenten. Låt användaren starta och avbryta den. Inget ljud skickas iväg och ingen analys körs vid import, start eller vanlig uppspelning. Befintliga bibliotekssvar och läsning av noter finns kvar.
- Visa en möjlig puls, första slag, tonart och ett ackord per takt. En tydlig puls får styra provlyssningen från början. Vid tveksam puls används låtens BPM. Taktarten hämtas ur projektet. Första anslaget kan vara en upptakt, så visa taktstrecken och låt användaren korrigera start och tempo.
- Najad har ett tempo för hela låten. Ett annat tempo i assistenten gäller först bara för förlyssning. Om användaren väljer det vid infogning anger knappen tempobytet och hela ändringen går att ångra tillsammans. En tonart i analysen får bara påverka förslagen. En användare ska kunna prova komp utan att transponera en pågående låt.
- Begränsa hela källfilen till 24 MiB och 90 sekunder mono eller stereo. Web Audio behöver avkoda hela filen även om ett klipp är kortare. Överför bara valt utsnitt till en tillfällig arbetstråd. Spara högst tre analysprofiler och låt användarens val överleva ny analys medan rutan är öppen. Projektformatet är oförändrat.

## 0.18.1 · Rättade tonarter med bevarad uppspelning

- Utgå från klingande ljud vid ursprungligt tempo. Jämför två mätmetoder med källnamn, tonernas fördelning, harmonik och motsvarande effektversion. En annan skala med högre träff räcker inte för att ändra en tonart. Behåll märkningen om materialet lika gärna kan vara lånade ackord, en dominant eller övertoner.
- Fyra par korrigeras i katalogen. Bell Motif har C♯, F och G♯. Slow Weight har tydlig E♭ och B♭ och behåller den ursprungliga uppgiften om dur eftersom tersen är osäker. Cathedral har A, C och E. Low Choir har D, F och A. För de två sistnämnda ändras därför dur till moll. Källnamn och ljudfiler förblir orörda.
- Befintliga Auto-klipp ska klinga likadant även om användaren byter låtens tonart senare. Ett fast antal halvtoner skulle låsa den rörliga anpassningen. Behåll därför varje äldre klipps sparade referens. Visad tonart och ackordanalys utgår från det verkliga ljudet. Ge användaren ett tydligt val i Transponera loop. Ingen tyst omskrivning av sparade låtar, versioner eller anslutna filer.
- Behåll det befintliga filformatet. Ny Auto i ett rättat klipp kräver minst 0.18.1 för likadan anpassning hos mottagaren. Äldre appar slår upp sin tidigare katalog vid läsning. WAV ger samma färdiga mix oavsett mottagarens version.
- Sökfältet accepterar samma ♯ och ♭ som visas vid ljuden. Ta bort nedärvd Am-märkning på de 24 trummönstren. Trumrader beskriver instrument och kan inte användas för att sluta sig till tonart.

## 0.18.2 · Egna val hör till en bestämd del av ljudet

- När användaren flyttar första slaget eller ändrar tempot kan samma taktnummer avse en annan ackordväxling. Spara sidläge och egna ackord per klipp, tempo och starttid inom dialogen. Då går det att jämföra och byta tillbaka. Spara högst åtta använda indelningar per klipp. Inmatning i ett fält förbrukar ingen plats i sig. Förändrad tonart behåller samma tider. Visa bara avvikande val som egna.
- Samplerns grundtangent är en hastighetsreferens. Användaren får välja ackord själv tills det finns stöd för att analysera hur ett sådant instrument faktiskt låter. Att gissa originaltonen från grundtangenten skulle även ge fel för ostämda ljud.
- Samma tidskrav i millisekunder gäller alla inspelningar oavsett tempo. Bibliotekets grövre profiler behåller sin egen halvslagsgräns. Filtret Passar direkt följer hur mönstren spelas. Det kräver inga nya källtonarter för mönster som saknar märkning.
- Vid 128 spår behåll möjligheten att lyssna och visa före redigering att inget nytt spår får plats. Ingen automatisk radering eller överskrivning. Egna val i dialogen försvinner vid stängning.
- Visa ett saknat äldre projektindex genom att läsa originalet i samma transaktion. Läsning ska varken byta startprojekt eller skriva om ett äldre original. Vi vet inte hur vanligt det kombinerade databasfallet är.

## 0.18.3 · Trumslag och tolkning av puls

- Ett trumslag spelas färdigt även vid mycket kort kontakt med paden. Släpp av vanliga toner gäller även innan avkodningen är färdig. Ett aktivt stopp, avslutad instrumentsession eller nytt radljud ska fortfarande hindra inaktuella slag.
- Temposiffran i Najad utgår från fjärdedelar även i 6/8. Bedöm två grupper med tre åttondelar och sök direkt bland möjliga projekttempon för att undvika avrundningsfel. Räkna inte okritiskt om en jämn klickpuls. När flera indelningar är rimliga ska användaren få välja och kunna behålla nuvarande tempo.
- Skydda den äldre lokala låten även när en musikkopia öppnas från projektlistan. Sätt skyddet innan läslåset på originalet släpps. Ta bort det först vid bekräftad lokal sparning, projektbyte eller stängning. Projektformatet och tidigare sparade låtar ändras inte.
- Enkelt läge behåller Redigera så att klippbordet går att använda med mus och pekskärm. Behåll samma namn på lägesknappen och förmedla tillståndet med aria-pressed.

## 0.19.0 · Från ackord till låtdelar

- Beräkna klingande ackord när användaren ber om dem. Spår och intervall är indata, vid överlapp kan man välja ett klipp. Notbilden kan verifiera en symbol. En ljudprofil kan bara ge ett förslag. Egna inspelningar går även fortsättningsvis via Ackordassistentens frivilliga analys och ett redigerbart kompspår.
- Arbeta i en tillfällig låt med vanliga notklipp. Fyra bestämda varianter per stämma gör att låsta takter kan behållas exakt utan att spara ett frö. Byten av stämma, avsnitt eller källa börjar ett nytt förslag. Låsningen påverkar rytm och toner, instrumentet gäller hela förslaget. Nytt spår är förvalt. För tydliga ackord i ett helt markerat notklipp kan användaren uttryckligen ersätta kompet där. Vid beskärning, repetition eller toner utanför mönstret får man ett separat spår.
- Skydda den sammanhängande indelningen från takt ett. En ny markering kan dela en befintlig del eller börja efter sista delen. Lägg eventuellt mellanrum i egna delar. Dela aldrig automatiskt upp fri text, behåll den i första stycket och avvisa markeringar som skulle slå ihop flera delar. Visa vad som följer med vid duplicering.
- Låt Textstudio hämta en redigerbar kopia för vald del efter granskning. Följning av låten stängs av under hämtningen. Egen text kräver ett aktivt val för att ersättas. Nya projektfält, nya ljud och externa driftstjänster behövs inte.

## 0.19.1 · Skydda musik vid gränser

- Låt ett verkligt klippsnitt, en upprepning eller ett överlapp begränsa underlaget för ackord. Ett taktstreck i vyn delar upp presentationen av ett brutet ackord. En helt tyst del ska ändå förbli tyst. Om två olika treklanger döljer sig bakom samma uppsättning toner som ett märkt septimackord har de klingande treklangerna företräde. Egna rubriker bevaras.
- Skydda även dolda toners längd när pianorullen ersätter en takt i ett beskuret mönster. Användaren kan fortfarande kopiera i hela mönster och mellan två hela takter som ryms i klippet.
- Skilj på att ändra nivå och att flytta en kurvpunkt i tid. Intill en delgräns kan två tider hamna på samma bildpunkt men styra olika delar. Behåll båda vid nivåändring. En avsiktlig flytt till exakt samma tid ersätter punkten där.
- Räkna med sista taktens verkliga längd vid packning av noter. Behåll kravet på ett helt mönster för ersättning. Klipp med en verklig förlängning får fortfarande bara ge förslag på nytt spår. Ingen ändring av NAJ1, lagrade tider, ljud, resursgränser eller offlineinstallation.

## 0.20.0 · Egna klanger utan installation av ljudpaket

- Placera **Syntstudio** i pianorullen för melodiska notklipp. Att fälla ut den eller prova en ton påverkar varken klippet eller ångrahistoriken. Första valet eller reglageändringen gör synten aktiv. Behåll befintlig tonhöjd, även för bas. Låt det vanliga instrumentvalet återgå till äldre instrument. Beatmaker och Sampler behåller sina egna reglage.
- Använd 18 lokala förinställningar i nio familjer. Vågform, filter, anslag och utsläpp ligger närmast till hands. Svävning, resonans, avklingning, hållnivå, vibrato med LFO samt FM ligger under Fördjupning. Ett heltalsförhållande mellan FM-oscillatorerna gör att en enda vågperiod kan återanvändas. Det begränsar utbudet av klanger men håller arbetet vid varje anslag litet.
- Samma värden styr ljudmotorn, de ordinarie mönsterbuffertarna och exporten. En tangent som hålls nere behåller sitt anslag och sin klang. Nästa tangent får den nya klangen. Under Lyssna förbereds ett ändrat mönster i bakgrunden och byts vid samma musikaliska position. Vid snabba ändringar får sena resultat aldrig ta över. Som tidigare avgränsar klippet hur långt toner kan klinga ut på tidslinjen.
- Behåll NAJ1 och märk egen synt som ett nytt instrument med versionsnummer. Klippet innehåller sina egna värden. Äldre läsare som 0.19.1 upptäcker att instrumentet saknas och begär uppdatering. MIDI förmedlar noter och WAV den färdiga mixen. En redigerbar klang följer med projektfilen.
- Högst 48 lokala favoriter med namn på upp till 40 tecken. Använd en separat nyckel och en transaktion i IndexedDB. Det skyddar mot samtidiga ändringar mellan flikar. Att välja en favorit för byte av namn eller radering måste vara skilt från att använda den. Låt inga projekt eller versioner vara beroende av en favorit.
- Behåll nuvarande resursgränser och de befintliga ljuden. Syntklangerna är egna parameteruppsättningar. Inga nya inspelningar, externa driftstjänster eller ljudpaket.

## 0.20.1 · Spelrespons, redigering och motprov

- Starta första lediga ljudjobbet direkt när användaren trycker Spela. Då kan arbetstråden läsa sin modul medan webbläsaren öppnar ljudenheten. Behåll högst ett aktivt jobb per arbetstråd och ordinarie reservväg. Undvik uppvärmning vid sidladdning som även skulle belasta den som bara öppnar en fil. Behåll minnesgränserna och 32 liveröster.
- Avrunda den gemensamma starttiden till en ljudram vid enhetens samplingsfrekvens. På en enhet med 44,1 kHz undviker vi då interpolering av hela klippet vid start. Fria nottider, klipp, kurvor och taktlängder behåller sina sparade värden. Låt 44,1 kHz för mönster och WAV ligga kvar. Ett andra bibliotek med buffertar vid 48 kHz skulle kosta minne och yttertoner behöver fortfarande granskas vid andra samplingsfrekvenser.
- Gruppera ett sammanhängande drag på ett reglage i Ångra. Börja ett nytt steg efter en annan redigering eller en ångring under samma pekarkontakt. Att byta kontroll med Tab får inte ta bort den första kontrollens ändring.
- Jämför både inskrivet namn och synlig etikett för lokala favoriter. Numrera alternativ och bekräftelse vid krock. Äldre namn sparas precis som användaren skrev dem tills användaren själv ändrar dem. Oförändrade projekt och versioner, inga nya ljud eller nätberoenden.

## 0.20.2 · Återgång till äldre app, takter och redigering

- En äldre app kan öppna den lokala databasen och spara om ett syntklipp utan inställningarna. Uppdateringsbeskedet i 0.19.1 skyddar läsning av projektfiler. Det skyddar inte autosparningen på samma adress. Öppna därför en lokal låt eller version med den klassiska klangen för berört notklipp och förklara vad som hänt. Skriv inget vid läsning. Gissa inte vilken förinställning användaren hade. Bevara friska klanger. En sparad version eller projektfil kan innehålla originalet. Importen förblir strikt.
- Tolka högst 1/16 fjärdedelsslag vid ett taktstreck som en rest av en längre fras i Variationer och Textstudio. Det är en fjärdedel av ett steg i pianorullen. Utan en sådan gräns skapas dubbla anslag eller ett för kort ackord. Ett verkligt kort ackord, en paus mellan två klipp och en större upptakt ska gå att skriva. Behåll källans exakta tider och pianorullens läsning. Flytta aldrig originalklippet till rutnätet.
- Låt pilarna i instrumentlistan bläddra med kvarstående fokus och ett gemensamt utgångsläge. När användaren återvänder till utgångsvalet ska egna inställningar, tonhöjder och historik vara kvar. Knappen Syntstudio leder fortfarande till Prova ton. Gruppera ett nedhållet tangenttryck på ett reglage. Enskilda tryck och mellankommande redigeringar får egna steg.
- Form behåller markeringen med klippens id. När ett klipp delas följer markeringen den del som behåller originalets id. Kopior och nya delar är egna klipp. Knappen Markerade klipp hämtar aktuella lägen när användaren trycker på den.
- Utsläpp kan vara upp till 2,5 sekunder i livespel. Vid uppspelning och i WAV får den direkta tonen klinga så länge den ryms i mönstret och klippet. Den korta uttoningen vid gränsen (omkring 3 ms) motverkar klick. Att lägga till ett helt utsläpp efter gränsen skulle ändra klippsnitt, upprepningar och redan sparade arrangemang. Behåll beteendet, förklara det vid reglaget och prova båda sidor om klippgränsen. Eko och efterklang behandlas separat.

## 0.21.0 · Ljudklipp och tagningar

- Behåll ljudkällan för snitt, trimning, klippnivå, toningar och kombinerade tagningar. Klippen kan då hänvisa till samma inspelning. En projektfil innehåller hela källan även när delar är borttrimmade eller spåret tystat. Upplys om detta i hjälpen. En färdig WAV lämpar sig för den som bara vill dela det som hörs.
- Skilj klippets inställningar från bearbetning som skapar ett nytt ljud, till exempel baklängesljud eller tonhöjdskorrigering. Erbjud ett nytt spår som behåller originalklippet. Behåll de tidigare kommandona för att uttryckligen ersätta klippet och möjligheten att ångra. Undvik dolda kopior av ersatta inspelningar. Förhandslyssning av råmaterialet i F2 och Sångstudio är före klippnivå och spåreffekter.
- Ange nivå i dB och toning i tid. Linjära, kompletterande toningar ger jämn nivå för två lika, samfasiga signaler. Tillämpa ordinarie korta klickskydd vid exponerade gränser. Vid en redan tyst ändpunkt får toningen bestämma formen själv. Övertoning är frivillig och avstängd från början. En övergång ersätter berörda kanttoningar och förkortar utkastet med överlappet. Visa längden innan användaren infogar resultatet.
- Låt ett sammanhängande avsnitt av tagningar behålla sina inbördes avstånd i sekunder vid tempobyte. Efter en lucka börjar ett nytt avsnitt på sin plats i rutnätet. Behåll tidigare beteende för äldre låtar. Under ny inspelning spelas övriga spår utan de valda källspåren och tidigare tagningar vid samma start. Det tillfälliga urvalet påverkar varken låt eller historik.
- Projektfiler med klippinställningar eller kombinerade tagningar har versionsnummer 2 i låtens filhuvud. Samma NAJ1-omslag och ljuddelar som förut. 0.20.2 ger då ett uppdateringsbesked. Vanliga låtar skrivs i version 1. Autosparning och lokala versioner använder fortsatt samma databas. Undvik att köra äldre program på samma adress eftersom de kan förbise nya inställningar.
- Ändra bara markerade sångfraser. Bearbeta i mono med mjuka kanter på 12 ms och bevara stereosignalen utanför markeringen. Ett separat körspår är tyst utanför den. Helklippsläget behåller befintlig behandling. Inga nya ljudpaket, nätkrav eller höjda resursgränser.

## 0.21.1 · 22 december 2026

- **Avbryt väntande inspelning.** Stoppa och Esc avbryter förberedelsen. Chrome kan fortfarande visa sin egen behörighetsfråga. Ett sent ja stänger det gamla mikrofonspåret direkt. När inspelningen pågår behåller Stoppa sin tidigare betydelse och sparar tagningen.
- **Behåll tagningens roll vid ersättning.** I F2 och Sångstudio får det befintliga klippet en ny fil från början av den bearbetade ljudsignalen. Behåll id, start, nivå, toningar, gruppering, inspelningsförskjutning och kategorin Tagning. Ett uttryckligt nytt spår får fortsätta att vara fristående.
- **Skilj verkliga skarvar från tillfällig kontakt.** Kopior av låtdelar får egna grupper för tagningar. Efter en lucka börjar en egen fras. Även två tidigare fristående snitt i samma fil kan landa precis intill varandra i både källfil och låt efter ett tempobyte. Bevara då den berörda följden med samma gruppfält som för tagningar. Sådana projekt behöver filformat 2 som stöds sedan 0.21.0. Övriga vanliga ljudsnitt kan fortfarande sparas i format 1. Ingen ny databas eller höjd resursgräns.
- **Tystnad gäller även det färdiga ljudet.** Vid ändring av tempo eller tonhöjd kan närliggande ljud blandas in i markeringen. Tysta därför både källintervallet och dess motsvarighet efter bearbetning, före normalisering. Respektera millisekunder i F2.
- **Bekräfta utifrån det som visas.** Kontrollera projektkort och versionslista på nytt under lås innan namnbyte, radering eller rensning genomförs. Vid konflikt får användaren ta ställning till det nya läget. Radera projekt avser fortfarande projektet inklusive hela historiken. Enbart en ny manuell version ändrar inte projektkortet. Rensa historiken gäller däremot den visade uppsättningen versioner.

## 0.22.0 · Delade effekter i mixern

- **Behåll spåreffekterna.** De sex befintliga effekterna behåller sin ordning och sina nivåer. Den som vill kan skicka en del av det färdiga spårljudet till ett gemensamt rum på 1,65 sekunder och ett gemensamt eko. En sänkning av spårvolymen sänker även det som skickas. Ljud som redan nått effekten får klinga ut. Returen styr hela den gemensamma klangen. Den kan tystas separat.
- **Liten dator.** Inga extra effektprocessorer i låtar utan sändningar. Flera spår kan dela samma rum och samma eko. Ekot har en punkterad åttondel till första upprepningen och 32 % återkoppling. Chrome lade till ett ljudblock i varje följande varv. Behåll första ekot på rätt tid och ge plats för blocken vid utklingning. Flera seriekopplade ekon skulle kräva fler ljudnoder.
- **Spelbara instrument.** Använd spårets befintliga mix under spel och inspelning. Förlyssning av råmaterial i bibliotek och ljudredigerare samt metronom behåller sina egna vägar. Slutlig toppnormalisering kräver hela vågformen och görs fortfarande bara vid WAV-export.
- **Fildelning.** Återställ samtliga sändningar till 0 % och båda returerna till 50 % för att utelämna de nya fälten. Ingen lokal omskrivning vid uppgradering. En äldre installerad app kan bortse från nya fält i samma lokala lagring. Använd separat profil för återgång och spara projektfil före versionsbyte.

## 0.22.1 · Bevara andra spår och äldre inspelningar

- **Borttagning.** Spårmenyn och borttagning av ett spår lämnar övriga ljudkällor och ljudklockan igång. En redan påbörjad loop behåller sin längd tills uppspelningen stoppas. Därmed behöver vi varken spela om pågående toner eller flytta startpunkten för redan schemalagda loopvarv. Den som raderar ett spår får fokus på närmaste kvarvarande spårmeny eller Lägg till spår.
- **Utklingning.** När ett spår tystas eller tas bort får ljud som redan har nått den gemensamma effekten klinga ut. Returreglagen styr fortfarande hela effekten. Behåll högst tio sekunders extra renderingsutrymme och WAV-tröskeln 0,00003 med 40 ms marginal. Första ekot har full sändningsnivå och räknas före återkopplingarna.
- **Samplade instrument.** Anpassa liveingången till den kanal som den befintliga notmotorn använder. Ett byte till stereouppspelning av alla äldre instrument skulle ändra deras klang och panorering. Vanliga stereoinspelningar är oförändrade. Inga ändringar i filformat, ljudbibliotek eller installationskrav.

## 0.23.0 · Najad N-5

En spårklang behövs för att ett ackord ska kunna ändras medan det klingar och för att överlappande klipp och livespel ska dela fem röster. Vi behåller klippens gamla ljud så att användaren kan välja tillbaka dem. Ett nytt spår får sparas utan toner. På ett sådant spår kräver återgång till klippklanger först ett melodiklipp. Rattrörelser under en tagning ändrar hela spårets klang. Inspelning av själva rörelserna hör till 0.24.1.

Vi väljer egen TypeScript och Web Audio med en lokal AudioWorklet. Ett prov med fem hållna tangenter och trettio filterändringar i den bromsade profilen gav 29 av 108 intervall över 20 ms i huvudtrådens 5 ms-timer. Längsta uppehållet var 211,6 ms. Det motiverar att kontinuerlig ljudsyntes sker på ljudtråden. Provet mäter schemaläggning, inte hörbar fördröjning. Inget nytt bibliotek, externt ljudpaket, WebAssembly eller nätanrop behövs. Modulen ingår i offlineinstallationen men laddas till ljudenheten först vid användning.

Efter sista klippet räknas N-5:s utsläpp in i tidslinjens stopp och WAV med efterklang. Samma tiosekundersgräns för sammanlagd extra tid som för övrig mix gäller. Vid uttryckligt stopp stängs ljudsessionen. MIDI förmedlar noter. Projektfil version 4 krävs för N-5. Vid nedgradering bör man använda en separat profil eftersom äldre appar kan tolka samma lokala låt med dess klippklanger.

## 0.23.1 · Vilka toner ska höras efter ett hopp?

Vid insteg får en ton som korsar startpunkten ett nytt anslag för sin kvarvarande längd. Fördela de fem rösterna i den ordning tonerna faktiskt började höras i klippen. Annars kan ett klipp som flyttas tidigare i låten ändå tränga undan de nyaste tonerna. Använd samma samplingsavrundning för hela kön. Insteg återberäknar inte alla tidigare filtertillstånd eller redan avslutade toner. På så sätt förblir arbetet begränsat även långt in i en upprepad låt.

Behåll tidigare regel för klippslut. N-5 släpper tonerna vid klipp- eller loopgränsen och återanvänder vid behov den svagaste släppta rösten. Med efterklang ingår volymkurvans utsläpp även efter sista klippet i WAV. Export utan efterklang slutar vid låtens slut. Övriga instrument behåller sina tidigare avslutningar. Inga ändringar av projektformat, ljudfiler eller driftberoenden.

## 0.23.2 · Volym, återgång till klippklanger och loop

- Instrumentvolym är förval för nya klipp vid skapande och när spårklangen sparas. F2 ändrar det enskilda klippets nivå. Att skriva om alla klipp på spåret skulle förstöra tidigare nivåskillnader. En hållen tangent på noll använder en röst så att den kan höjas under spelet. Även vid lyssning sker ändringen mjukt i den gemensamma ljudmotorn.
- Behåll NAJ1 v4 för N-5. 0.23.0–0.23.1 känner inte till det nya förvalet. 0.23.1 kan lämna kvar det när instrumentet tas bort. Ett giltigt värde utan instrument saknar då funktion och rensas vid läsning. Ogiltiga värden avvisas. Oförändrade äldre låtar behöver ingen migrering.
- Samplerljud behåller sin egen källa även på äldre blandade N-5-spår. Sådana klipp kan därför låta annorlunda än i 0.23.1 där synthen tog över. MIDI har en melodistämma per spår. N-5 får program 80, med oförändrade notnummer. Oscillatorernas oktavlägen hör till klangen. **Använd klippklanger** återställer klippets instrument.
- En pågående automatisk loop spelas färdigt med befintliga gränser även om ett spår tas bort. Vid ny start eller sökning beräknas slutet från den aktuella låten. Ett uttryckligt loopområde gäller fortfarande.

### Äldre redigeringsflöden i 0.23.2

- Ackordväljare använder samma verifierade namn som tidslinjen. Nytt notklipp på Syntstudio-spår ärver röst, familj, klang, nivå och tonkontroll. Rubriker och noter hör till det tidigare klippet och ligger kvar där.
- Vid MIDI-export avgör anslagets position vilken takt det tillhör före tickavrundningen. Vid numeriska rester närmare än 10⁻¹⁰ sextondelssteg från gränsen kontrolleras även den lokala positionen. Detta bevarar ett sista slag från replaceBar även vid upprepning. Projektets tider ändras inte.
- Vid klangbyte beräknas startpositionen i steg inom valt loopfönster. Web Audios avrundade playbackRate används endast för uppspelningshastigheten. En kopierad skarv har egen längd. Vid inspelning i originalbufferten används den ursprungliga steglängden.

## 0.24.0 · Tre vyer av samma N-5

- Behåll Avancerat vid öppning för att befintliga musiker ska hitta reglagen på sina vanliga platser. Enkelt ger sex direktkopplade reglage. Studie visar förklarande bilder av inställningarna. Uppdatering vid ändring och en gemensam paus räcker för dessa bilder och sparar arbete på enklare datorer.
- Behåll tidigare klanger som v1 och inför ett separat versionsnummer på den utökade klangen inom samma NAJ1 v4. Att använda ett nytt reglage eller en utökad klang ger v2 med samtliga fem fält. Äldre 0.23.2 ger besked vid import av en sådan fil. Spara alltid en komplett klang på spåret. En mottagare behöver inga privata favoriter. En okänd eller skadad favoritlista får inte skrivas över.
- Chorus och rum i klangen delas av fem röster och följer med favoriten. Mixerns övriga effekter lämnas orörda. Den som vill använda samma rum för flera spår kan fortfarande använda mixerns sändningar. Den långsamma driften följer tonens ålder för att upprepad export ska ge samma ljud. En ny start mitt i en ton följer den befintliga regeln om nytt anslag.
- Tolv egna syntinställningar, inga nya inspelningar, ljudpaket eller driftberoenden. Den första versionen av reglageinspelning ligger kvar i 0.24.1.

## 0.24.1 · Inspelning av filterfrekvens

- Inspelningen av reglaget är av från början. En aktiv tagning styr filtret manuellt. Första rörelsen påbörjar ersättningen och stopp avslutar den. En befintlig kurva utanför intervallet bevaras. En avstängd kurva aktiveras först när det finns en ny rörelse att behålla. Grundfrekvensen ligger kvar i klangen. En enda ångring återställer både rörelsen och de toner som spelades in samtidigt.
- Använd samma spårkurvor och låtslag som mixern. Begränsa tidsupplösningen under inspelning så att ett tätt svep på 32 slag ryms utan att alla pekhändelser blir separata knappar. Högst 4 096 punkter på en kurva. Om hela resultatet inte får plats behålls den tidigare kurvan med ett besked och eventuella nya toner går fortfarande att spara.
- En äldre läsare ska stoppa en ofullständig återgivning. Därför används NAJ1 v5 även för avstängda och vilande kurvor. I den lokala databasen får den befintliga klangen en markör som 0.23.0–0.24.0 upptäcker som okänd. Det kan ge ett generellt läsfel i en äldre app. Spår utan instrument får ingen sådan markör. Prova alltid äldre byggen i en separat profil, särskilt versioner före 0.23.0 som saknar stöd för spårinstrument. Vid saknad ljudmodul avbryts uppspelning och WAV, projektfilen kan fortfarande sparas.

## 0.24.2 · N-5 och notredigering

- Behåll notmarkeringen när musikern växlar panel, men låt endast synliga notverktyg flytta, duplicera eller radera den med tangentbordet. Backspace och Delete återställer det fokuserade N-5-reglaget. Textfält behåller vanlig redigering.
- Utgå från klangen när redigeraren öppnades eller det senaste aktiva valet av en klang. Ångra återställer också vilken klang rattarna ska återgå till. Ett identiskt klangval med samma återställningsvärden behöver inget historiksteg.
- En redigerad klang med alla fem tillägg neutrala kan sparas som v1. Ett enda aktivt tillägg kräver fortfarande v2. Projekt med filterautomation använder fortsatt NAJ1 v5. Att enbart öppna en redan sparad neutral v2 ska lämna den orörd.
- Ett tomt spår ska kunna behållas när N-5 kopplas bort. Namnet N-5 ersätts då av spårtypens namn och egna namn behålls. Vid ersättning i Variationer behålls valet av klippinstrument eftersom det hörs när N-5 kopplas bort. Beskriv skillnaden vid instrumentvalet. Befintliga miniatyrer uppdateras när projektet sparas igen, så att öppning av projektlistan inte behöver läsa in varje låt och dess ljud.

## 0.24.3 · Livespel, redigering och avbrutna inspelningar

- Låt MIDI och N-5 visa aktiv ton, anslagsstyrka och röster lokalt i respektive kontroll. Tagningen behöver fortfarande uppdatera noter när noterna är synliga och varna när klippet är fullt. Övergångar mellan tangentfärger tar extra arbete mitt i spelningen. Vi visar därför tillståndet direkt. Ingen ändring av ljudutgång, MIDI-justering eller automatisk kvantisering.
- Vid liveanslag som skulle sluta innan ljudtråden hunnit återge tonen får rösten minst 5 ms före utsläpp. Den får ändå lämna plats åt en ny ton. Schemalagda noter i låten och WAV behåller sina tidigare längder. Lyssna får samma tidsmarginal som tidslinjen för N-5. Vid extremt korta omtag prioriteras fungerande reglage och rätt fas framför att köa tusentals varv.
- Behåll både bokstavsspel och val med pilar i N-5-listan. I ett textfält ska bokstäver fortfarande skriva text. En nedhållen pil på en kurvpunkt utgör en redigering tills tangenten släpps eller fokus lämnar punkten. Med fokus i automation, mixer eller spårreglage får Delete och Backspace inte påverka klippvalet.
- Godta en äldre skrivares lägre filversion endast när den stämmer med vad just den skrivaren kunde ange. Validera fortfarande hela låten och ljudinnehållet. Ny export väljer den version som behövs för att återge låten.
- Spara tillfälliga mikrofondata bara i den lokala profilen. Ett avbrott kan lämna början av en inspelning, även om projektet ännu inte finns lokalt. Låt användaren hämta och placera den själv. Undvik att automatiskt lägga in den i en låt som kan ha bytts eller redigerats i en annan flik. Ta bort delarna tillsammans med en lyckad sparning av rätt projekt och inspelning. En hämtning kan avbrytas och räcker därför inte för att radera kopian.
