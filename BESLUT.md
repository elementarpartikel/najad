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
