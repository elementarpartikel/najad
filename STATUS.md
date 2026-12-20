# Najad Studio 0.18.3

**Version 0.18.3, 20 december 2026.** Öppna [Najad Studio](https://najad-studio.netlify.app/) i Chrome på Chromebook. För lokal körning i Windows, dubbelklicka på Starta Najad Studio.bat och öppna http://127.0.0.1:4173/ i Chrome. Kontrollera 0.18.3 i Arkiv → Installera appen. Vänta på Redo offline. Om en uppdatering väntar, stäng alla fönster på samma adress efter nedladdningen och öppna igen.

## Klart i 0.18.3

- Snabba trumslag kan nu höras även om fingret hunnit lämna paden innan ljudet har laddats. Stopp och byte av trumljud avbryter fortfarande inaktuella slag.
- Ackordassistenten tar hänsyn till taktarten. I 6/8 visas åttondelar och tempot räknas i fjärdedelar. Vid osäker puls behålls låtens tempo som utgångspunkt.
- I Enkelt läge finns Redigera även på breda skärmar. Fokus stannar i effektbiblioteket efter ändringar och får en ny plats efter Delete och sista Ångra. Dockans knappnamn inkluderar den synliga texten.
- Ett äldre original som öppnas via Mina projekt skyddas även om första sparningen av musikkopian misslyckas. Skyddet gäller i flera flikar medan kopian är öppen och ännu inte har sparats lokalt.
- Testa gärna snabba anslag på egna trumljud och egna inspelningar i 6/8 efter omstart utan wifi på en fysisk Chromebook.

## Klart i 0.18.2

- Ackordassistenten minns egna ackord och pauser separat för upp till åtta indelningar per klipp medan dialogen är öppen. Prova att ändra första slaget och gå tillbaka. Korta avslut från 100 ms kan få förslag även vid långsamt tempo. Minsta valbara klipp är fortfarande 250 ms.
- Samplerljud har okänd grundton. Använd **Bygg själv** för dem. Vid 128 spår får du besked direkt och kan fortfarande provlyssna. Versionshistoriken visar när ett nytt kompspår även ändrar tempot.
- **Passar direkt** visar alla 120 melodiska notmönster när låten har en tonart. Stjärnan för äldre tempoberoende effektloopar syns även i verktygsraden och på smala klipp.
- Rättat tangentbordsfokus för effekter, ångra vid avbruten reglagejustering, felbesked vid ljudstart samt visning och namn för äldre projekt. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).
- Prova särskilt en riktig mikrofon och hörlurar, återgång från effekterna med ChromeVox samt lyssning och ackordanalys efter [omstart utan wifi](README.md#prova-utan-wifi) på en enklare Chromebook.

## Slutprov i 0.18.2

- Bygge och 100 enhetsprov godkända. Alla tre lokala provsviterna gick igenom. Efter sista hjälptextändringen gjordes ett nytt bygge och riktade omprov, bland annat uppdatering från 0.16.2 och 0.18.1, inspelning och ackordanalys efter omstart av Chrome med avstängd server och nät. Proverna kördes i Windows med syntetisk mikrofon.
- Alla 849 filer i offlineförteckningen stämde. De 822 ljudfilerna är oförändrade. Samtliga 850 filer i Najad-Studio-0.18.2-webb.zip stämmer med slutbygget.

## Klart i 0.18.1

- Bell Motif har C♯, Slow Weight E♭, Cathedral Am och Low Choir Dm. Samma ändringar gäller effektversionerna. Äldre Auto-klipp fortsätter att följa tonarten som tidigare. Välj **Transponera loop → Auto → Använd** om ett enskilt äldre klipp ska följa den nya märkningen. Vid delning med de nya inställningarna, använd minst 0.18.1 hos mottagaren.
- Sök med ♯ och ♭ eller # och b. Am är borttaget från bibliotekets 24 trummönster som hade ärvt uppgiften från melodidelarna.
- Ackordassistentens resultat syns även på smala skärmar med stor text. Om du byter fält medan analysen pågår får du behålla fokus där. Efter eget tempoval finns genvägar till både föreslaget och aktuellt låttempo när de skiljer sig från ditt val.
- Tre underagenter och huvudagenten kontrollerade alla tidigare tonartsmärkta poster. Läs om mätningar, tvetydiga resultat och bevarad uppspelning i [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).

## Slutprov i 0.18.1

- Produktion, 94 enhetsprov, samtliga delar av webbproven, test:studio och separata jämförelser godkända efter omprov av ett tidsproblem i testverktyget. Alla 822 ljud avkodades offline. Uppdatering från 0.14.1, 0.15.1, 0.16.2, 0.17.1 och 0.18.0 bevarade testprojektet och offlineuppspelningen. WAV från de äldre Auto-klippen var byteidentisk före och efter.
- Lokal Chrome utan nät efter omstart med stängd server klarade inspelning av en syntetisk Dm-treklang och analys. I profilen med CPU-broms tog analys av 90 s stereoljud cirka 0,4 s. Offlinebygget växte med 1 192 byte. Inga nya driftberoenden.
- Fysisk Chromebook, ChromeVox, verkligt minnestryck och inspelning med riktig mikrofon återstår. Nästa större planerade etapp är 0.19.0 för komposition och arrangering.

## Klart i 0.18.0

- Markera en inspelning eller importerad ljudfil. Välj **Ackord → Ackordassistent → Analysera klipp**. Kontrollera tempo, första slag och tonart. Lyssna, justera enskilda takter och lägg till det avsnitt som visas. Vid ett annat tempo visar knappen att hela låten påverkas. Tempobyte och nytt komp ångras tillsammans.
- Analysen är frivillig och lokal. Hela ljudfilen får vara högst 90 s och 24 MiB i mono eller stereo. Ett utsnitt behöver minst 250 ms ljud. Analysen körs i en egen arbetstråd. Upp till tre profiler återanvänds i samma dialog. Inga nya externa tjänster, ljudpaket eller driftberoenden.
- Tre underagenter och huvudagenten genomförde korsgranskning och motprov. Fem nya fynd och ett återöppnat rättades. Ett ytterligare fynd, märkningen av Bell Motif, är under utredning för att undvika ändrad uppspelning i äldre projekt. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).

## Slutprov i 0.18.0

- Bygge, 91 enhetsprov, webbläsarproven i npm test och test:studio, extra ljud- och omstartsprov samt uppdatering från 0.14.1, 0.15.1, 0.16.2 och 0.17.1 godkända. Ny inspelning med syntetisk mikrofon och analys av Dm fungerade utan nät efter omstart av Chrome med avstängd server.
- En 90 s stereofil gav svar på cirka 0,4 s i lokal Chrome med två rapporterade logiska processorer och CPU-broms. Offlinepaketet har 849 kontrollerade filer plus service worker. Alla 822 ljud är byteidentiska med 0.17.1. Lokala Najad-Studio-0.18.0-webb.zip stämmer med dist.
- Prova på fysisk Chromebook med avstängt wifi, ChromeVox, trångt minne och riktig mikrofon. Bedöm förslag med varierande rytm och ljudkällor. Automatisk analys kan missa pulsen, välja dubbelt tempo eller föreslå en närliggande tonart. Nästa större planerade etapp är 0.19.0 för komposition och arrangering.

## Klart i 0.17.1

- Egna ackord, pauser och vald sida finns kvar för varje klipp så länge ackordverktyget är öppet. En kort avslutning i Motrytm går att höra även när det första motslaget knappt skulle hinna börja.
- Förlyssningen kan startas om även om föregående ljud fortfarande laddas. Rubrikerna tar hänsyn till toner som fortsätter in i nästa takt och till MIDI-gränser vid transponering.
- Tangentbordsfokus följer ackordet när det flyttas. Även vid radering, återställning och sidbyte finns fokus kvar i verktyget. Större text fungerar bättre med trånga mått.
- Bygg själv fungerar även om assistentmodulen saknas. Lägg till den manuella följden och reparera offlinepaketet med nätet påslaget. Öppna sedan dialogen igen.
- Tre oberoende granskare och huvudagenten kontrollerade lokala 0.17.0. Sju nya fynd och två återöppnade rättades. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Nästa planerade funktionsetapp är 0.18.0 för lokal analys av egna ljud.

## Slutprov i 0.17.1

Produktionsbygget med typkontroll, 72 enhetsprov, hela `npm test`, `npm run test:studio`, kallstart, stage och stretch gick igenom. Uppgradering från 0.17.0, 0.16.2, 0.15.1 och 0.14.1 bevarade testlåtens 16 klipp och offlineuppspelning. Även det stora projektprovet med 256 klipp och 131 072 toner fungerade. För en annan låt med 144 klipp tog det 337 ms till utslag på Web Audio-mätaren och 78 ms vid nästa start.

I en isolerad Chrome-profil på Windows stängdes hela Chrome och testservern efter installation och sparande av Rain Neon. Efter omstart utan nät tog öppning av assistenten 192–215 ms till första bildrutan med fyra förslag och 45–48 ms vid nästa försök, med två rapporterade kärnor och fyrdubbel CPU-tid. Med Poly Pluck tog det 311–317 respektive 3–4 ms till Web Audio-anrop. Starttiderna sammanföll. Kompspåret fanns kvar efter omladdning och låten spelades offline. Detta är två prov på samma dator. Fysisk Chromebook, ChromeVox, akustisk fördröjning och faktisk minnesbelastning på enheten återstår.

## Klart i 0.17.0

- Markera Rain Neon och öppna **Ackord → Ackordassistent**. Jämför Bara klippet med Lyssna tillsammans, välj gärna Poly Pluck och Brutet ackord. Prova A7 i takt fyra. Lägg till kompspår skapar ett nytt redigerbart spår vid klippets början.
- Alla 123 tonartsmärkta ljudloopar och melodiska notklipp kan ge förslag. Analysen följer aktuell tonhöjd och det valda avsnittet. Osäkra förslag markeras och otillräckligt underlag ger en paus. Originalet lämnas kvar. Öppna Bygg själv för att göra en egen följd.
- I ett längre klipp visas upp till åtta takter åt gången, sex i 5/4. Förslagen gäller en takt i taget från klippets start. Efter infogning är kompet fristående. Förlyssningen jämför två klipp före spårmix och mastering.
- Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Nästa planerade etapp är lokal analys av egna ljud i 0.18.0. Egna inspelningar och importerade ljudfiler ingår inte i ackordanalysen i 0.17.0.

## Slutprov i 0.17.0

Produktionsbygget med typkontroll, 70 enhetsprov, hela `npm test`, `npm run test:studio`, kallstart, stage, stretch samt uppgradering från 0.16.2, 0.16.0, 0.15.1 och 0.14.1 gick igenom. Testlåten behöll 16 klipp och spelade offline efter varje uppgradering. Projektprovet med 256 klipp och 131 072 toner fungerade. I ett annat prov med 144 klipp mättes 353 ms från klick till signal vid första starten och 89 ms vid nästa.

I ett separat prov stängdes hela Chrome-profilen och den lokala servern efter installation och sparande av Rain Neon. Efter omstart utan nät öppnades assistenten för första gången. Med två rapporterade processorkärnor och 4× CPU-broms tog det cirka 585 ms från klick till bildrutan med fyra ackord, 27 ms nästa gång. Vid Lyssna tillsammans var tiden till Web Audio-anrop 308 respektive 5 ms. Båda ljuden fick samma starttid. Det nya kompspåret sparades och gick att spela efter omladdning. Detta är enskilda mätningar i Chrome på Windows. Fysisk Chromebook, akustisk fördröjning och verklig minnesbelastning på den enheten återstår. Inget har publicerats.

## Klart i 0.16.2

- Automatiskt öppnade musikkopior skyddar originalet i Mina projekt medan det är den enda lokalt sparade versionen. För skydd mellan flikar krävs Web Locks och att berörda flikar använder den nya versionen. Äldre låtar med tomt fält kan läsas och titlar hanteras varsammare.
- Tidiga MIDI-anslag flyttar inte längre resten av tagningen. Med negativ justering kan en tidigt spelad ton räknas när den justerade tiden ligger i klippet. Avbruten inräkning lämnar klippet orört. Fördröjningen låses vid första godkända anslaget.
- Manuell kvantisering håller hörbara trumslag i det delade klippet. Högerklick, två fingrar på samma trumma, yttersta pianorullsraderna och sena ljudfel har fått egna prov.
- Enkelt läge visar redigeringsknappar för markerade klipp och använder tillfälligt magnet, åttondelar och normal zoom. Textstudio, effekter och mixer har förbättrat tangentbordsstöd. Fokus, lagringsbesked med stor text och redigerade ackord i notblad och utskrift har rättats.
- [Granskningen](GRANSKNING.md) och [fyndregistret](FYND.md) beskriver tolv nya och fem återöppnade fynd. Nästa planerade funktionsetapp är 0.17.0.

## Slutprov i 0.16.2

Produktionsbygget med typkontroll, `npm test` med 60 enhetsprov, `npm run test:studio`, kallstart, stage, stretch samt uppgradering från 0.14.1, 0.15.1, 0.16.0 och 0.16.1 gick igenom. Enkelt läge, tonartsbyte och åtta takters inspelning provades även i långsammare profil. Fullständig Chrome-omstart med avstängd server och avstängt nät gav tillbaka låten och fungerande uppspelning. 847 SHA-256-värden stämde. Alla 822 ljud är byteidentiska med 0.16.1 och webbarkivets 848 filer stämmer med bygget.

Det stora offlineprovet med 256 klipp och 131 072 toner gick igenom. Vid en körning med 144 klipp tog det 358 ms från klick till signal första gången och 74 ms vid upprepning. Detta mäter uppspelningsstart i testprofilen. Fysisk Chromebook, akustisk fördröjning, riktigt MIDI-keyboard och skärmläsare återstår för denna version.

## Klart i 0.16.1

- Oberoende granskning med tre underagenter. Sex nya och fyra återöppnade fynd åtgärdades. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md).
- Inspelningen behåller samma latensvärde efter första anslaget. En provton som släpps under inräkningen kan inte ersätta klippet. Pekare och bokstäver kan hålla samma ton. Pedalen följer rätt MIDI-ingång och kanal vid instrumentbyten. En annan ingång tar inte automatiskt över om ett keyboard kopplas ur.
- Hållna toner prioriteras framför avklingning när de 32 rösterna är upptagna. Sena trumljud och fel från bortvalda ljud ignoreras. Ett redan schemalagt slag kan fortfarande höras direkt efter byte. Försök igen låg kvar vid fördröjt besked om ledigt utrymme i musprovet.
- Riktigt Arturia MicroLab öppnades, stängdes och öppnades igen utan nät på Windows. Chrome frigav porten efter både frånkoppling och stängd instrumentpanel. Spelhändelserna i övriga prov var simulerade. Tre mätningar per version gav median 2,3 ms till Web Audio-anrop för första flygeltonen mot 2,7 ms i 0.16.0. Den hörbara fördröjningen på en fysisk Chromebook återstår att mäta.
- Nästa planerade funktionsetapp är ackordassistenten i 0.17.0 enligt [projektplanen](PROJEKTPLAN.md).

## Slutprov i 0.16.1

Typkontroll och produktionsbygge, `npm test` med 56 enhetsprov, `npm run test:studio`, uppgraderingar från 0.16.0, 0.15.1 och 0.14.1, kallstart, simple150 och key140 med CPU-broms, stretch och stage godkändes i Chrome på Windows. Vid uppgraderingen fanns samma låt med 16 klipp kvar. Projekt och uppspelning fungerade efter fullständig Chrome-omstart med stängd server och avstängt nät. Samtliga 822 ljud avkodades offline och var byteidentiska med 0.16.0. Alla 847 kontrollsummor för förhandscachen stämde. De 848 filerna i Najad-Studio-0.16.1-webb.zip matchade dist med SHA-256. Bygget är 48 232 493 byte.

## Klart i 0.16.0

- De närmaste instrumentljuden förbereds lokalt. Snabba omtag, ackord, pedal, flera MIDI-kanaler och återanslutning har fått egna prov. Spela med USB och datorns tangenter samtidigt. Ljudet från klassiska instrument kan skilja sig något mellan medhörning och uppspelning. En kort kall ton som släpps innan ljudet är klart kan bli tyst under spel, men antecknas ändå vid inspelning.
- I en ny melodi växer **Auto** upp till åtta takter, sex i 5/4. Välj **Pålägg** eller **Ny tagning** i klipp med toner. Tidiga anslag, snabba omtag och ackord bevaras bättre vid kvantisering. Samma projektformat, gräns på 512 toner per klipp och befintligt ljudbibliotek.
- **Spela instrument → MIDI → 0 ms** ger en separat justering för nya MIDI-tagningar. Börja på noll. Öka värdet om inspelade toner ligger för sent mot metronomen. Mikrofonen har kvar sin egen inställning. Se [handledningen](README.md).
- I tre körningar per version med simulerad MIDI och CPU-broms sjönk mediantiden för första flygeltonen från 29,7 till 2,2 ms fram till Web Audio-anropet. [Granskningen](GRANSKNING.md) beskriver mätmetod, begränsningar och [fynd](FYND.md).

## Slutprov i 0.16.0

Produktionsbygget och typkontrollen, `npm test` med 55 enhetsprov, `npm run test:studio`, uppgradering från 0.14.1 och 0.15.1, kallstart, simple150 och key140 med CPU-broms, stretch och stage godkändes i Chrome på Windows. Vid uppgradering fanns samma låt med 16 klipp kvar. Omstart med stängd server och avstängt nät gav lokal uppspelning. Alla 822 ljud avkodades utan nät och var byteidentiska med 0.15.1. Alla 847 kontrollsummor för förhandscachen stämde. De 848 filerna i Najad-Studio-0.16.0-webb.zip matchade dist med SHA-256. Bygget är 48 231 516 byte.

## Klart i 0.15.1

Tre underagenter och huvudagenten granskade 0.15.0. Sex nya fynd och ett återöppnat titelproblem är åtgärdade. Se [granskningen](GRANSKNING.md) och [fyndregistret](FYND.md). Offlinekontrollen fångar filer som försvinner under kontrollen och reagerar när Chrome skulle neka en felmärkt modul. Ljudbiblioteket går att använda även vid stor förstoring. Arkiv behåller klippmarkeringen när menyn stängs med Escape. Aktuella värden är tillgängliga för skärmläsare. Även tidigare kopior med förkortade uppgiftsrubriker får neutrala namn.

## Slutprov i 0.15.1

- Produktionsbygge och typkontroll, npm test med 47 enhetsprov, npm run test:studio, cold-start, simple150 och key140 med --slow, stretch och stage godkända. Alla 822 ljud avkodades utan nät och var byteidentiska med 0.15.0. Samtliga 847 kontrollsummor för förhandscachen stämde. Alla 848 filer i Najad-Studio-0.15.1-webb.zip matchade dist med SHA-256. Bygget är 48 220 389 byte.
- Uppgradering från både 0.14.1 och 0.15.0 bevarade testprojektet med 16 klipp och vyvalet. Kallstart med helt stängd Chrome, avstängd server och avstängt nät klarade återöppning och uppspelning. Testmiljön använde isolerade profiler, webbläsarens privata filsystem, simulerad MIDI och testmikrofon.
- Med två rapporterade processorer och CPU-bromsning med faktor fyra klarade stabilitetsprovet 256 klipp och 131 072 toner. En separat serie med 144 klipp i 1024 × 690 gav 530, 215 och 204 ms till uppmätt signal i webbläsaren vid första spelning och 85, 90 och 74 ms vid omspelning. I studiosvitens enstaka körning var motsvarande tider 350 och 76 ms. Tiderna varierar med bland annat ljudkontextens start och bildrutor. De mäter inte fysisk ljudlatens eller MIDI-respons.
- Prov på fysisk Chromebook med ChromeVox, mikrofon, keyboard och systemets filväljare återstår. Inga ändringar på GitHub eller Netlify.

## Klart i 0.15.0

- Första starten visar en tom tidslinje. Enkelt läge växlar direkt mellan sju och tretton verktyg i samma låt. Valet sparas i profilen. Inga uppgiftssteg eller extra startpaneler.
- Sex musikmallar, fristående enhetsprov, uppdaterad [offlineguide](public/pilot.html) och webbplats. Musikskola, lärarverktyg, bedömning, uppgifter och distributionspaket för undervisning har tagits bort.
- En äldre låt med uppgiftsdata får en ny musikkopia utan ärvd filkoppling, svar, kod eller återkoppling. Original, äldre historik och egna texter eller inspelningar kan fortfarande innehålla personliga uppgifter. Kontrollera innehållet och välj ett eget filnamn före delning.
- [Projektplanen](PROJEKTPLAN.md) beskriver ordningen från 0.15.0 till 1.0. Efter granskningen i 0.15.1 följer instrumentrespons, MIDI och sedan ackordförslag.
- Det lokala bygget har 848 filer om 48,22 MB, varav 847 ingår i förhandscachen. Ingen ny ljudbank eller extern tjänst.

## Slutprov i 0.15.0

- Typkontroll och produktionsbygge, npm test med 45 godkända enhetsprov, npm run test:studio samt separata prov för uppgradering, kallstart, Enkelt läge med sänkt CPU-hastighet, tonartsanpassning med sänkt CPU-hastighet, tidssträckning, noteditor och gitarr passerade i lokala testprofiler. Även presentationssidan och offlineguiden kontrollerades. Det lokala webbpaketet Najad-Studio-0.15.0-webb.zip har 848 verifierade filer.
- Efter uppdatering från 0.14.1 bevarades 16 klipp och inställningen för enkel vy. Det gick att välja hela arbetsytan och starta om offline. Ett separat prov stängde Chrome helt och öppnade projektet med avstängd testserver och avstängt nät. Uppspelningen fungerade.
- Två rapporterade logiska processorer och fyrfaldig CPU-strypning i Chrome. Arbetsytan provades vid 1024 × 650. I ett enskilt uppspelningsprov med 144 klipp vid 1024 × 690 registrerades signal i webbläsaren 471 ms efter klick och 89 ms vid omspelning. Det här mäter varken MIDI-anslag eller ljudutgångens fördröjning. Separat stabilitetsprov med 256 klipp och 131 072 toner klarade sparning utan nät.
- Prov på fysisk Chromebook, riktiga behörighetsdialoger och ljud via fysiskt MIDI-keyboard och mikrofon återstår. Filproven använde testfiler i Chromes privata filsystem. Inga fjärrkörningar eller publiceringar gjordes.

## Tidigare prov i 0.14.1

- [Prova Poly Pluck ihop med Rain Neon](README.md). I D-moll finns Dm – B♭ – Gm – A bland förslagen. Automatiska ackordnamn följer tonartsbyte när tonerna styrker namnen.
- Sju fynd i [granskningen](GRANSKNING.md) är åtgärdade. De berörde ackordnamn, sparade tonartsuppgifter, versionshistorik, förlyssning, korta klipp i elevläge och klick vid oktavtransponering.
- Bygge, `npm test` med 43 enhetstester, uppgradering från 0.14.0 med 16 klipp, full omstart offline, scen och tidssträckning godkända. Tonartsprovet passerade offline i Chrome på Windows med två rapporterade kärnor och fyrdubblad CPU-broms. Fysisk Chromebook återstår.
- `Najad-Studio-0.14.1-webb.zip` och `Najad-Studio-0.14.1-klassrum.zip` är verifierade lokalt mot 848 respektive 7 filer. Exempelprojektet och WAV i checks ingår inte i paketen.

## Tidigare prov i 0.14.0

- 123 tonartsmärkta ljudloopar kan följa projektet eller transponeras individuellt ±12 halvtoner. Första ljudloopen med tonart kan sätta tonarten. Biblioteket visar förflyttningen, spelar upp i rätt tonart och kan begränsas till loopar som passar direkt. [Prova Rain Neon och Marimba Groove](README.md).
- Äldre ljudloopar behåller sitt ljud tills användaren väljer anpassning. Tonartsvalet lagras i klippet. Samma original kan spelas i flera tonarter utan nya filer. Projekt som använder den nya funktionen bör öppnas i minst 0.14.0.
- Tre underagenter arbetade med ljudmotorn, biblioteket och verifiering. I Chrome på Windows fungerade offlineprovet med två rapporterade kärnor och fyrdubblad CPU-broms. 123 ljudloopar provades mot 24 tonarter. Se [granskningen](GRANSKNING.md) för omfattning och begränsningar.
- Webbpaketet `Najad-Studio-0.14.0-webb.zip` med 848 filer och `Najad-Studio-0.14.0-klassrum.zip` med guide och sex lektionsfiler är verifierade lokalt med SHA-256.
- `npm test`, `npm run test:studio`, scen, tidssträckning, uppgradering från 0.13.1 och kallstart offline passerade i Chrome på Windows. Vid prov med 144 klipp i 12 tonhöjdslägen gick spelklockan utan sidfel. Prova på en fysisk Chromebook före klassrumsstart.

## Tidigare prov i 0.13.1

- 0.13.1 skyddar räddningsfilen när eleven återgår till en tidigare låt efter nekad eller fördröjd läsning av filkopplingen. Vid ett misslyckat försök får eleven välja fil på nytt. Provet bekräftar att de två spåren i räddningsfilen finns kvar.
- Pilot behåller bekräftelsen vid ett misslyckat rensningsförsök. Vid en samtidig ändring av provmarkören visas en varning. Filprovet kan avbrytas. Mikrofonprovet använder inspelningens inställningar, tar hänsyn till startljud och pauser och visar mätvärden i decibel.
- Offlinekontrollen väntar med klartecken under reparation. Pilot har tydligare tangentbordsfokus och bättre stöd för hög kontrast och stor text. Om ljudenheten saknas visar bland annat pianorulle och gitarrstudio ett felmeddelande.

- 884 biblioteksval och 822 lokala ljudfiler. Sök på Sonic Pi under Alla för att hitta de 39 nya CC0-ljuden, åtta redigerbara komp och två trumset. [Källor](public/sonic/sources.json).
- Beatmaker har rytmverktyg, Mina beats och Trummix. Rytmbanken delas mellan låtar i en profil. En projektfil bevarar använda slag och egna ljud. Äldre appar kan sakna stöd för nya ljud och panorering.
- I **Arkiv → Lärarverktyg → Pilot** kan läraren nu hämta en separat provlåt och välja den igen, testa mikrofonens signal och hämta en gemensam rapport efter grundkontrollen. Mikrofonen kräver ett eget knapptryck och sparar inget ljud. Gör de frivilliga proven efter omstart utan wifi. [Instruktioner](README.md#prova-utan-wifi).
- En räddningsfil kan inte ärvas av en äldre redigering efter Ångra eller ett sent sparbesked. Vid full kvot kan en verifierad räddningsfil användas för att gå vidare till nästa projekt. Försök igen läser innehållet i offlinepaketet och ersätter skadade filer.
- Förbättrad steginmatning, kontrast, ljudkontroll och rapport i Pilot. Kompressor och Reverb växlar mjukare under uppspelning. Förstärkare, distorsion och eko på trumspår med inspelningar har fått korrigerade nivåer.
- Tre underagenter arbetade med filskydd, mikrofon, offline och oberoende granskning. [Fyndregistret](FYND.md) tar upp N-064 till N-073. Se [granskningen](GRANSKNING.md), [besluten](BESLUT.md) och [kvalitetskraven](KVALITETSKRAV.md).
- Typkontroll och bygge, uppgradering från 0.13.0, kallstart utan nät och klassrumsprov är kontrollerade i Chrome på Windows. Vid provet med full omstart stängdes både Chrome och servern innan öppning utan nät. Ljudbekräftelsen var simulerad.
- Studiosviten, scen, tidssträckning, 38 Node-prov och alla webbläsarprov är godkända. Slutet av standardsviten kördes separat efter två korrigeringar av provkoden. Med 144 klipp var medianen till första mätarutslag 1,30 s mot 1,61 s för 0.13.0 i samma simulerade profil. Spridningen var stor. Se [versionsgranskningen](GRANSKNING.md) för provresultat och begränsningar.
- `Najad-Studio-0.13.1-webb.zip` är verifierat mot `dist` (848 filer). `Najad-Studio-0.13.1-klassrum.zip` innehåller aktuell guide och sex lektionsfiler. Båda arkiven är kontrollerade med SHA-256.

## Återstående utrustningsprov på Chromebook

Öppna Ackordassistenten för första gången efter omstart med wifi avstängt. Jämför Rain Neon, Marimba Groove, ett delat notklipp och ett osäkert förslag på en fysisk Chromebook. Prova att ändra komp, spara, öppna och lyssna igen.

1. Prova på en enklare Chromebook med mikrofon, hörlurar och en verklig fil i appen Filer. Prova Skriv över efter minst tio sekunder, nekad behörighet och Spara som. Kontrollera Mina filer utan nät. Kontrollera att en bakgrundsflik återkommer till rätt låt när Chrome har frigjort minne.
2. Förbered omstartsprovet under Arkiv → Kontrollera enheten. Stäng alla fönster, stäng av wifi och starta om enheten. Kör grundkontrollen i samma profil, bekräfta omstarten och prova fil och mikrofon. Hämta rapporten, rensa markören och öppna en musikmall. Prova ChromeVox med Arkiv, ljudsökning, fokus och uppläsning av aktuella värden. Växla vy med tangentbord, spela in, spara och exportera WAV. Kontrollera utloggning och litet lagringsutrymme.
3. Prova Arturia MicroLab på dator och enklare Chromebook med wifi av och hörlurar med sladd. Jämför första ton, snabba figurer, ackord och tagning med och utan komp. Kontrollera återanslutning, positiv och negativ justering och en mikrofontagning som jämförelse. Prova även Försök igen med mus på en långsam enhet vid misslyckad offlineuppdatering. Prova lång inspelning, hög ljudbelastning och jämför instrumentklangen vid förlyssning med WAV i hörlurar. Förlyssningen följer samma filterekvation som exporten. En liten nivåskillnad kvarstår i 48 kHz-provet. Lyssna även efter skarvar i tempoanpassade loopar.
4. Mät första spelningen och minnesbelastningen i en vanlig profil med många unika ljud. Gränsen 256 MiB gäller enbart egna ljud i projektet. Prova snabba ackord, fokusbyte, viloläge och sista tonen före automatiskt stopp. En händelse som levereras efter att tagningen stängts kan fortfarande utebli.
5. Lyssna på Reverb vid växling, borttagning och återinsättning samt när flera effekter byter ordning. Kontrollera belastning och klang på spår med överlappande trummor och stereoinspelningar. De använder separata effektkedjor och komprimeras var för sig. Prova också tangentbord och skärmläsare i Beatmaker.
6. Prova att spara ett beat i en låt och använda det i en annan. Testa ett eget trumljud, trummix och återöppning från projektfil. Ett trimmat trumljud kan behålla hela originalfilen. Beskär i vågformseditorn före delning om material utanför utsnittet ska tas bort. På 1024 × 650 kan nederdelen i trummixen kräva rullning. Kontrollera vad som händer med Mina beats när profilen loggas ut.

Se [GitHub Actions](https://github.com/elementarpartikel/najad/actions) för testresultat per tidigare incheckning.
