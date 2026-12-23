# Najad Studio 0.24.3

Spela in, redigera och mixa musik i Chrome. Najad fungerar offline efter installationen, utan konto. Dina låtar sparas lokalt i webbläsarprofilen.

## Börja direkt

Öppna ljudbiblioteket, spela ett instrument eller spela in på den tomma tidslinjen. **Enkelt läge** ger färre verktyg i samma låt. Tryck på samma knapp igen för att visa hela studion.

Välj **Mallar** till vänster eller **Arkiv → Musikmallar** för att börja med en av sex låtar. Du kan ändra alla spår. Välj **Arkiv → Öppna exempellåt** för att lyssna på *Midnattsljus*.

## Spela Najad N-5

För snabbast respons, använd högtalarna eller hörlurar med sladd. Med fokus på **Förinställning N-5** kan du spela med tangenterna på klaviaturen och byta klang med piltangenterna. Håll **Skift** när du drar ett reglage för att finjustera. På skjutreglagen för tid motsvarar en pixel då en millisekund.

1. Välj **Spela instrument → N-5**. Håll A, D och G samtidigt i **Varm stråkklang** och dra ratten **Frekvens** uppåt. Du kan också spela med flera fingrar på skärmen eller ansluta ett MIDI-klaviatur med hållpedal via **MIDI**.
2. Välj **Kort pluck** eller **Bas** för att prova andra ljud. Ställ in oscillatorerna, subbasen och bruset. Volymkurvan formar tonens styrka och filterkurvan styr hur ljus den är under tiden den klingar.
3. **Skapa N-5-spår** sparar klangen och instrumentvolymen även när du bara har provspelat. Klicka på spårets instrumentikon för att öppna det igen. Finns det musik i låten kan du öva med **Spela med låten** utan att skriva in noter.
4. Välj **N-5 · Visa noter** och ställ in **4 takter**. Öppna panelen igen, tryck på **Spela in** och spela efter inräkningen. Lägg till klippet i låten. Du kan ändra noterna i pianorullen med F2.
5. N-5 har fem röster per spår. Klipp och livespel delar röster och effekter. Prova **Fx → Chorus** och **Mixer → Delade effekter → Rum**. Med **Spårmeny → Duplicera spår** kan du göra en andra klang av samma noter.

### Spela in ett filtersvep

När du flyttar en punkt med nedhållen piltangent räcker en ångring för hela rörelsen. Med fokus i automationsbanan eller på ett mixerreglage kan du trycka Delete eller Backspace utan att ta bort markerade klipp i låten.

1. Öppna ett N-5-klipp med **F2**. Välj **Pålägg** om du vill spela med de befintliga tonerna. Välj **Spela in filter** och tryck sedan på **Spela in**.
2. Efter inräkningen drar du **Ljushet** i Enkelt eller **Frekvens** i Studie eller Avancerat. Du kan spela nya toner samtidigt eller låta klippet spela som det är. När funktionen är på styr du filtret för hand under tagningen.
3. Välj **Avsluta tagning** för att behålla det du spelade. Från första filterrörelsen fram till stopp ersätts den delen av kurvan och hela kurvan aktiveras. Om du aldrig rör filtret bevaras den gamla kurvan. **Avbryt tagning** kastar de nya tonerna och filterrörelserna. **Ångra N-5** återställer en avslutad tagning i ett steg.
4. Spara. Öppna **Automatisering** på spåret och välj **Filterfrekvens**. Dra punkter, eller tryck **Enter** i banan för att lägga till en punkt och flytta den med piltangenterna. **Delete** tar bort en punkt. Stäng av kurvan med **Aktivera kurva** för att höra grundklangen igen.

Kurvan följer spårets tidslinje. När du flyttar en låtdel i **Form**, markera **Flytta och duplicera även klipp och automation** så att filterrörelsen följer med. LFO och filterenvelopp fortsätter att påverka klangen. Kurvan följer med i projektfilen och hörs i WAV. Öppna projekt med en sådan kurva i **0.24.1** eller senare, även när kurvan är avstängd.

### Tre sätt att spela samma klang

Håll ett ackord och växla mellan **Enkelt**, **Studie** och **Avancerat**. Du kan fortsätta spela medan du byter vy. Panelen öppnas i Avancerat.

| Vy | Prova så här |
| --- | --- |
| Enkelt | Välj **Norrsken**. Dra upp **Ljushet** för att flytta filtrets frekvens. **Mjukhet** styr anslagstiden, **Längd** utsläppet, **Fyllighet** suboscillatorn, **Rörelse** LFO-djupet och **Rymd** rumsklangen. |
| Studie | Byt vågform på A eller B. Följ blandningen, filtrets grundkurva och de två kurvorna för anslag, avklingning, hållnivå och utsläpp. **Pausa grafiken** fryser bilderna medan du fortsätter spela. **Fortsätt grafiken** visar de nya lägena. |
| Avancerat | Dra **Filterform** från lågpass vid 0 % genom bandspärr vid 50 % till högpass vid 100 %. **Bandpass** kopplar in ett separat filterläge. Stäng av det för att få tillbaka den tidigare formen. **Drift och effekter ↓** leder till långsamma variationer i stämningen, chorus och rum. Sätt Drift till noll för stadig stämning. |

Välj bland två klanger vardera för bas, pad, lead, pluck, brass och klaviatur. Tryck på ett värde eller använd **Backspace** eller **Delete** på reglaget för att återställa det. **Återställ klang** går tillbaka till klangen som du öppnade i redigeraren eller senast hämtade eller valde. Även det valet följer med när du ångrar och gör om. Du kan växla mellan noter och panel utan att ändra återställningsvärdena.

**Mina N-5-klanger** sparar upp till 48 egna klanger i den här webbläsarprofilen. Skriv ett namn och tryck **Spara ny klang**. Välj en sparad klang och tryck **Hämta klang** för att spela den. Spåret har en egen kopia som följer med projektfilen även om du tar bort favoriten.

### Röster och inspelning

När sex toner konkurrerar om fem röster väljer N-5 i första hand den svagaste tonen som håller på att klinga ut. Om alla fem hålls nere ersätts den äldsta. Vid hopp mitt i ett ackord slår N-5 an de kvarvarande tonerna på nytt i deras ursprungliga tidsordning. Vid klippslut och loopgränser släpps tonerna. Ratten **Utsläpp** i volymkurvan avgör hur länge ljudet klingar kvar. WAV med efterklang tar med utsläppet, med högst tio sekunder extra för hela mixen.

Håll **Skift** för att finjustera under ett rattdrag. Du kan släppa en tangent med ett annat finger och ändå ångra hela rattdraget i ett steg. Med **Enter** eller **Mellanslag** på en skärmtangent hinner även långsamma klanger höras.

**Volym** påverkar det du spelar och klippet du lyssnar på i pianorullen. **Spara spårklang** lagrar volymen som förval för nya klipp. När du öppnar ett befintligt klipp med F2 ändrar du bara det klippets volym. Använd **Mixer** om du vill ändra nivån på hela spåret.

Rattarnas slutlägen gäller melodiklipp på spåret. Noteditor och Ackordassistent använder också spårets N-5-klang. Samplerklipp behåller sitt eget ljud. Inspelningen sparar noterna och anslagsstyrkan. Välj även **Spela in filter** för att spara ett filtersvep. **Använd klippklanger** återställer de enskilda klippens ljud, även Najad Synth 1. Du kan också koppla bort N-5 på ett tomt spår och välja **Spara spårklang**. Om du ersätter ett klipp via **Variationer** spelar N-5 även de nya tonerna. Det instrument du väljer i Variationer sparas i klippet och hörs när du kopplar bort N-5. Spara en projektfil eller duplicera spåret först om du vill behålla båda varianterna.

Projektfilen bevarar instrumentet, WAV återger ljudet och MIDI-filen innehåller noterna. N-5 får programnummer 80 (Synth Lead, räknat från noll). Själva syntklangen följer bara med i projektfilen. Använd 0.24.0 eller senare för projekt med utökade N-5-klanger. Tidigare klanger kan fortfarande öppnas i 0.23.0–0.23.2. Använd en separat profil om du vill prova en äldre version. En äldre app på samma adress kan spela de lokala klippen med deras tidigare klanger.

## Klipp, toningar och tagningar

1. Markera en inspelning eller ett importerat ljud. Öppna **Redigera → Nivå och toningar**. Ange nivån i dB och tiderna i millisekunder. Lyssna före ändringen. På tillräckligt breda markerade ljudklipp kan du också dra i de två toningshandtagen. Zooma in om de inte syns.
2. Tryck **F2** och markera genom att dra i vågformen eller ange start och slut i sekunder. **Trimma på tidslinjen** behåller det markerade avsnittet på sin plats. **Dela vid markeringen** behåller även delarna på båda sidor. Dra ut klippkanterna för att åter visa borttrimmat ljud. Snitten och toningarna ändrar aldrig källfilen.
3. För annan bearbetning, till exempel baklängesljud, kan du välja **Spara på nytt spår** för att behålla det gamla klippet bredvid resultatet. **Använd på klipp** ersätter det gamla klippet med en ny ljudfil. Ångra eller spara en version före ersättning om du vill kunna återgå.
4. Öppna **Sång → Tagningar** eller **Redigera → Tagningar**. Välj en inspelning som A och tryck på **Spela in ny tagning**. Utan befintlig tagning börjar du vid markören. Medan du väntar på mikrofonen eller ljudet kan du avbryta med **Stoppa** eller **Esc**. Om Chrome fortfarande frågar om tillstånd kommer ett sent svar inte att starta inspelningen. När inspelningen har börjat sparar **Stoppa** det du spelat in. Under inspelningen tystas de valda källspåren och andra tagningar vid samma start tillfälligt. Använd hörlurar.
5. Välj A och B. Markera en fras och jämför den i båda tagningarna. Tiderna räknas från början av varje klipp. Välj **Lägg till A**, sedan **Fortsätt därifrån** och **Lägg till B**. **Övertoning** lägger delarna omlott och förkortar därför utkastet. Välj Av om du behöver bevara takten exakt.
6. Välj **Lyssna på utkast**. **Lägg till som nytt spår** ger redigerbara klipp. Om du väljer att tysta källspåren tystas alla klipp på respektive spår. Du kan slå på dem igen i mixern. Spara utkastet som ett spår innan du stänger panelen.
7. I **Sångstudio** kan du markera ett avsnitt i vågformen, bearbeta rösten och jämföra **Före** och **Efter**. Spara på ett separat sångspår om du vill ha kvar originalet. Med **Eget körspår** är det tyst på körspåret utanför markeringen.

**Vid delning följer hela inspelningar med i projektfilen**, även delar som trimmats bort och tystade spår. Exportera WAV om du bara vill dela det som hörs. Projekt med klippnivåer, toningar, inspelningsförskjutning eller sammanfogade tagningar behöver 0.21.0 eller senare. Det gäller även om två separata snitt hamnar precis intill varandra vid ett tempobyte och behöver behålla sina egna startpunkter. Projektfiler med sparade nivåer för delade effekter behöver 0.22.0 eller senare. En äldre app i samma webbläsarprofil på samma adress kan spela lokalt sparade låtar utan de delade effekterna. Använd en separat profil om du behöver köra en äldre version.

## Om en äldre version har ändrat låten

Använd samma eller en senare version av Najad när du fortsätter på en dator som har egna syntklanger. En äldre installation på samma adress kan spela ett lokalt syntklipp med fel klang och förlora klanginställningarna om du redigerar det. Detta gäller även om den äldre versionen varnar när du öppnar en projektfil.

Från 0.20.2 öppnas ett sådant lokalt klipp med en klassisk ersättningsklang och ett besked. Noterna finns kvar. Kontrollera **Versionshistorik** eller en sparad projektfil från före ändringen om du vill få tillbaka originalklangen. Öppning i sig skriver inte om den lokala låten. En projektfil som saknar syntens inställningar avvisas fortfarande.

## Gör en egen klang

1. Välj **Spela instrument** eller öppna ett befintligt notklipp med F2. Prova gärna basen från **Fyra popackord** enligt avsnittet nedan. För trummor och egna samplingar används Beatmaker respektive Sampler.
2. Öppna **Syntstudio**. Att öppna panelen eller trycka på **Prova ton** lämnar klippet orört. Välj en av de 18 förinställningarna för att använda synten. Spela på tangenterna eller välj **Lyssna** om klippet redan har toner.
3. Dra **Filter** åt vänster för en mörkare klang. Höj **Anslag** för en mjukare start och **Utsläpp** för en längre avslutning. Tonen kan bara klinga ut så länge det finns plats kvar i både mönstret och klippet. Under **Fördjupning** finns bland annat svävning, resonans, hållnivå, vibrato och FM. LFO-hastigheten hörs när vibrato är över noll. FM-förhållandet påverkar klangen när FM-djupet är över noll. En tangent du redan håller kvar behåller sin klang tills du släpper den.
4. Välj **Mina klanger**, skriv ett namn och välj **Spara favorit**. Du kan spara 48 favoriter i den här webbläsarprofilen. Välj en favorit och tryck på **Använd favorit** för att lägga den i klippet. Du kan byta namn på favoriten eller ta bort den utan att ändra dina låtar eller versioner.
5. Välj **Spara ändringar** eller **Lägg till i låten** och sedan **Exportera → Najad-projekt**. Klippet innehåller hela klangen. Den som öppnar filen behöver Najad Studio 0.20.0 eller senare och kan spela den utan nät efter installation. För att dela den färdiga mixen med någon som har en äldre version kan du exportera WAV. MIDI innehåller tonerna men saknar Najads syntinställningar.

## Från vers till refräng

1. Börja med **Mallar → Fyra popackord** eller skapa kompet till Rain Neon enligt beskrivningen nedan. Markera ackordklippet och öppna **Ackord → Variationer**. Välj ett avsnitt och ett källspår. Om klipp på spåret överlappar kan du välja ett av klippen.
2. Välj **Bas**. Jämför **Original** och **Med förslag**. Tryck igen för att stoppa. Lås de två första takterna och välj **Prova igen** för en annan fortsättning. Fyra varianter finns för varje stämma. Låsen gäller det aktuella förslaget. Stäng rutan för att avbryta.
3. Välj **Lägg till basspår**. Noterna går att redigera och hela tillägget kan ångras i ett steg. Prova även **Komp** och **Melodi**. Längre förslag delas upp i klipp vid taktgränser. Streck markerar paus. Ett frågetecken efter ett ackord betyder att tolkningen är osäker. Ett ensamt frågetecken ger inga nya toner.
4. I fullständigt läge, markera fyra takter med ett klipp eller ett loopområde och välj **Form → Skapa låtdel från intervall**. Kontrollera taktnumren och skapa en vers. Duplicera med musik och döp kopian till Refräng. Markera refrängens ackordklipp, välj **Ackord → Variationer → Komp** och prova en annan rytm. För ett helt notmönster med tydliga ackord kan du välja **Ersätt bara markerat klipp**. Vid delade eller upprepade mönster får förslaget alltid ett eget spår.
5. Öppna en melodi i pianorullen och välj **Tonstöd**. Välj ackordspår och skala. Du kan fortfarande lägga in vilka toner du vill. Vid upprepningar visas stödet för första varvet. Tonstöd och Variationer fungerar också i Enkelt läge.
6. I **Text**, välj låtdel och **Hämta ackord**. Kontrollera förhandsvisningen och välj om du vill infoga, lägga till sist eller ersätta ackordfältet. Texten är en fristående kopia som du kan ändra själv.

I ett delat notklipp går **Kopiera till nästa takt** att använda när båda takterna och de berörda tonerna ryms i klippet. Det skyddar toner som kan höras igen om du förlänger klippet. I **Variationer** kan du bläddra med Föregående och Nästa. Låsta takter behåller sina toner när du byter sida och väljer **Prova igen**.

## Hitta ackord i en egen inspelning

1. Spela in eller importera ljud och markera klippet. Välj **Ackord → Ackordassistent → Analysera klipp**. Du kan avbryta. Ljudet stannar på din enhet.
2. Jämför de gula taktstrecken med anslagen i vågformen. Om inspelningen börjar med en upptakt, sätt **Första slag (ms)** där den första hela takten börjar. Tiden räknas från klippets början. Justera tempot om strecken hamnar längre och längre från slagen.
3. Prova **Tonart för förslag** om två ackord verkar lika rimliga. Välj själv ackord eller paus i varje takt. Jämför **Bara klippet** och **Lyssna tillsammans**. Du kan byta instrument utan att göra om analysen.
4. Lägg till kompet för takterna du ser. Om du valt ett annat tempo visar knappen att hela låten byter tempo. Välj i stället knappen för låtens BPM om du vill behålla det gamla tempot. Ångra tar bort det nya spåret och återställer eventuellt tempobyte i ett steg.

Analysen ändrar inget i låten. Ett tillagt komp sparas som vanliga redigerbara toner. Inspelningen behåller sin hastighet och tonhöjd. Analys och egna förslag finns bara medan rutan är öppen. Om du växlar mellan fler än tre analyserade klipp kan du behöva analysera ett klipp igen. När du ändrar tempo eller första slaget flyttas taktstrecken. Gå tillbaka till samma tempo och första slag för att få tillbaka dina egna ackord och pauser. Rutan minns upp till åtta sådana kombinationer per klipp medan den är öppen.

Vid 128 spår kan du fortfarande lyssna. Frigör ett spår innan du börjar arbeta med ett nytt komp. För instrument skapade i Sampler styr tangenterna uppspelningshastigheten. Välj ackord på gehör i **Bygg själv** eftersom tonhöjden i ditt ljud kan vara en annan än tangentens.

Välj minst en kvarts sekund ljud. En sista del av en takt kan ge ett förslag från 100 ms om det finns tillräckligt med ljud. Lyssna extra noga på korta förslag. Hela källfilen får vara högst 90 sekunder och 24 MiB i mono eller stereo. För längre filer kan du använda ljudredigeraren för att skapa ett nytt kortare ljud. Att dela på tidslinjen behåller hela källfilen.

Najad letar efter en jämn puls på 50–200 BPM och använder låtens taktart. I 6/8 räknas BPM i fjärdedelar. De tunna strecken visar åttondelar. Två betonade grupper per takt vid 120 BPM kan låta som 80 pulsslag per minut. Vid osäker puls behåller assistenten låtens tempo tills du själv väljer ett annat. Det första hörbara slaget är inte alltid ettan i takten. Dur och moll med samma toner kan vara svåra att skilja åt. Lyssna särskilt noga på musik som växlar tempo eller har flera ackord i samma takt.

## Ackordassistenten · prova Rain Neon med Poly Pluck

1. Börja med en tom låt i 4/4 och lägg till **Rain Neon**. Loopen ger låten tonarten D-moll.
2. Markera klippet. Välj **Ackord → Ackordassistent** eller **Redigera → Ackordassistent**. Du kan också byta spår och klipp i rutan.
3. Välj **Poly Pluck** och **Brutet ackord**. Växla mellan **Bara klippet** och **Lyssna tillsammans**. Förslaget är **Dm · B♭ · Gm · A**. Lyssna på en takt med dess spelknapp. Prova **A7** i sista takten och lyssna efter hur ciss leder tillbaka till D.
4. Välj ett eget ackord eller en paus i valfri takt. Dina val och den senaste sidan finns kvar per klipp så länge rutan är öppen. **Återställ** tar fram de ursprungliga förslagen för takterna du ser.
5. Välj **Lägg till kompspår**. Det nya spåret börjar där det valda avsnittet börjar och får samma längd. Dubbelklicka på klippet för att ändra tonerna. Ångra tar bort hela tillägget i ett steg.

Assistenten visar en möjlig tolkning per takt, räknat från klippets början. **Osäkert** betyder att flera ackord kan passa eller att det finns få tydliga toner. **Inget förslag** lämnar en paus tills du väljer själv. Ett ackord kan bytas mitt i en takt och övertoner kan lura analysen. Lyssna innan du bestämmer dig.

Ackordassistenten fungerar offline för alla 123 tonartsmärkta ljudloopar och vanliga melodiska notklipp. Trummönster och omärkta biblioteksloopar saknar förberedd analys. Du kan arbeta med upp till åtta takter åt gången, sex i 5/4. Bläddra med pilarna i längre klipp. Bara den visade delen läggs till när du skapar ett spår. Om mindre än en sextondelsnot skulle höras av det första anslaget i Motrytm börjar slutackordet på slaget.

Om assistenten saknas efter ett fel i offlinepaketet kan du fortsätta i **Bygg själv**. Lägg till din följd innan du stänger rutan. Anslut till nätet, välj **Kontrollera offline → Försök igen** och vänta på **Redo offline**. Öppna sedan ackordverktyget igen.

Kompet är vanliga noter som följer projektets tonart. Om du senare ändrar en enskild loops tonhöjd eller byter ut den kan du öppna assistenten igen och jämföra. Dina redan sparade noter skrivs aldrig om av en ny analys.

## Enkelt läge och äldre låtar

Öppna **Redigera** för att kopiera, klippa ut eller klistra in klipp. På smala skärmar finns menyn under de tre punkterna bredvid **Spår**.

- I Enkelt läge kan du markera ett klipp och välja **Redigera toner** eller **Redigera ljudklipp**. Rutnätet fäster vid åttondelar och zoom återgår till normal storlek. Dina egna inställningar kommer tillbaka när du lämnar läget.
- När en äldre låt öppnas som musikkopia vid start skyddas originalet i Mina projekt. Gör en ändring och vänta på **Sparat lokalt** om du vill behålla kopian i Najad. Kontrollera kopian innan du raderar originalet.

## Tonartsanpassning

1. Lägg till **Rain Neon** i en tom låt. Låten får då tonarten D-moll. Det fungerar också om du redan har lagt trummor. Du kan själv välja **Tonart** i biblioteket eller vid spelkontrollerna. Välj **Ingen tonart** om du vill förhindra det första automatiska valet.
2. Sök efter **Marimba Groove**. Med **Auto på** visas **C → F**. Förhandslyssna och klicka på namnet eller dra in loopen. Den höjs fem halvtoner med oförändrat tempo. F-dur är parallelltonart till D-moll. De delar toner, men ackord och frasering kan ändå krocka. Prova att lyssna tillsammans.
3. Välj **Passar direkt** för att se ljudloopar som redan passar i låtens tonart eller parallelltonart. Filtret visar också de 120 melodiska notmönstren som automatiskt följer låtens tonart. Stäng av filtret för att hitta andra loopar igen.
4. Klicka på tonarten i ljudklippet eller markera klippet och välj **Transponera loop** i verktygsraden. Prova **Auto**, **0 · originaltonart** eller ett eget värde mellan −12 och +12 halvtoner. **Provlyssna** spelar loopen. **Använd** sparar valet för det klippet. Ctrl+Z ångrar. Inga nya ljudfiler skapas.

Auto för nya ljudloopar ändras i projektinställningarna. Befintliga Auto-klipp fortsätter att följa låtens tonart. Manuella värden ligger kvar. Välj **Låt även äldre tonartsmärkta loopar följa låten** om du vill anpassa tidigare projekt. På vissa äldre effektloopar följer tonhöjden tempot. En stjärna vid tonarten markerar dessa klipp.

123 ljudloopar i biblioteket har tonart. Trummor, egna inspelningar och ljud utan tonartsuppgift får ingen automatisk förskjutning. Notklipp följer projektets tonart som tidigare. Stora ändringar kan påverka klangen. Versioner före 0.14.0 kan ignorera inställningen.

### Rättade tonarter i 0.18.1

| Loop och dess effektversion | Tidigare märkning | Ny märkning |
| --- | --- | --- |
| Bell Motif | C | C♯ |
| Slow Weight | D | E♭ |
| Cathedral | A | Am |
| Low Choir | D | Dm |

Du kan söka med både **C♯** och **C#**, eller **E♭** och **Eb**. Prova att lägga till Bell Motif i en tom låt med Auto på. Låten får då C♯-dur. Väljer du C-dur sänks den nya loopen en halvton.

Ett äldre Auto-klipp behåller sin tidigare transponering och fortsätter följa tonartsbyten. Tonartsnamnet på klippet visar nu vad som klingar. Klicka på det och öppna **Transponera loop**. Låt **Behåll tidigare Auto** vara valt för att behålla ljudet. Vill du byta kan du välja **Auto**, provlyssna och klicka på **Använd**. Det ändrar bara det klippet. Du kan ångra med Ctrl+Z.

När du delar en låt med de nya Auto-inställningarna bör mottagaren ha minst 0.18.1. Äldre appar utgår från sin egen katalog. Om du vill att mottagaren ska höra exakt din mix kan du också skicka en WAV-fil.

## Så arbetar du med filer och ljud

- **Öppna och spara en fil.** I Chrome kan du välja **Arkiv → Öppna projekt** (Ctrl + O) eller öppna en `.najad`-fil med den installerade appen där systemet erbjuder det. Välj en lokal mapp för offlinearbete. Chrome eller enhetens administratör kan begränsa filkoppling och skrivåtkomst.
- **Ctrl + S** sparar till den valda filen. Första gången får du välja plats om ingen fil är kopplad. Filnamnet visas under **Spara projektfil** i Arkiv. **Ctrl + Skift + S** sparar som en ny fil. Sparningen stoppas om filens storlek, ändringstid eller kontrollerade innehåll ändrats. Najad kontrollerar innehållet med SHA-256 per MiB. För äldre filkopplingar utan kontrollsummor och befintliga mål över 256 MiB plus 16 MB jämförs bara storlek och ändringstid fram till nästa verifierade sparning. Välj då en ny fil. Kopplingen sparas per lokalt projekt när Chrome tillåter det. Kontrollera filnamnet när du första gången blir ombedd att bekräfta en återställd koppling. Chrome kan fråga om skrivåtkomst på nytt. Välj **Arkiv → Koppla loss fil** om du vill ta bort kopplingen. Filen ligger kvar på disk.
- **Sparat lokalt** gäller webbläsarens autosparning. Spara även en separat projektfil om du vill kunna öppna låten på en annan dator.
- **Flera flikar.** Om samma lokala projekt redan är öppet vid start får den nya fliken en egen låt med tillägget *flikkopia*. Kopian sparas lokalt först när du redigerar den eller väljer **Spara version**. En filkoppling i en tillfällig kopia gäller bara i den fliken. Originalet ligger kvar som startprojekt. Ändringar i kopian synkas inte tillbaka. I Mina projekt skyddas en låt som är öppen i en annan flik mot att öppnas för redigering, döpas om eller raderas därifrån. Skyddet använder Web Locks i samma webbläsarprofil.
- **Mixer.** Kanal- och masterreglagen går i steg om 0,25 dB från −48 till 0 dB. Nedersta läget är helt tyst. Befintliga projektnivåer och automationskurvor behålls.
- **Inspelning.** Öppna **Inställningar** eller tryck på **Taktart**. Prova att spela in ett kort ljud mot metronomen. Om inspelningen hamnar sent, höj **Extra inspelningskompensation**. Ett positivt värde flyttar nya tagningar tidigare, ett negativt senare. Värdet sparas i profilen, kan justeras ±250 ms och gäller mikrofon och gitarr via ljudingången. Pianorullen kompenserar automatiskt för ljudutgången. MIDI har en egen extra justering i instrumentpanelen. Börja med 0 när du byter utrustning.
- **WAV.** Exporten kan låta efterklang och eko klinga ut. Avmarkera alternativet i exportfönstret för exakt längd, exempelvis när du gör en egen loop.
- **Bakgrundsarbete.** Najad beräknar noter, trummor och samplingar i en lokal arbetstråd. Ett jobb i taget och avstängning efter 30 sekunders vila begränsar minnesanvändningen. Vid mer än 12 MiB ingångsdata för ett mönster eller om arbetstråden är spärrad beräknar studion ljudet i huvudtråden.

### Öppna äldre låtar

Om Najad hittar äldre uppgiftsfält öppnas musiken som en fristående kopia. Ljud, toner, låttext och anteckningar bevaras. Koder, svar och återkoppling följer inte med. Filkopplingen till originalet följer heller inte med. Välj ett nytt filnamn när du sparar. Originalet ligger kvar och kan fortfarande innehålla de äldre uppgifterna. Kontrollera alltid egna texter, titlar och inspelningar innan du delar en låt.

## Prova på datorn

Dubbelklicka på **Starta Najad Studio.bat** i `C:\Najad` på Windows. Filen öppnar [Najad Studio](http://127.0.0.1:4173/) i standardwebbläsaren. Låt det första kommandofönstret vara öppet medan du arbetar. När du är klar kan du stänga fönstret för att stoppa servern.

Om du föredrar att starta servern manuellt kan du köra följande kommando i `C:\Najad` och sedan öppna länken ovan.

```powershell
npm.cmd run preview -- --host 127.0.0.1
```

Den lokala adressen fungerar bara på datorn som kör servern. Använd samma adress och Chrome-profil varje gång så att projekten och appens lokala data finns kvar.

## Installera på Chromebook

Kontrollera att **Arkiv → Installera appen** visar **0.24.2** och att det står **Redo offline** innan du stänger av wifi. Om du redan använder Najad, spara först en projektfil och följ anvisningarna för uppdatering nedan.

1. Öppna [Najad Studio](https://najad-studio.netlify.app/) i Chrome med nätverket på. Vid egen drift kan du i stället lägga innehållet i `dist` på en statisk HTTPS-webbserver som enheten når. Använd en stabil adress som slutar med snedstreck och behåll mappstrukturen.
2. Kontrollera att servern levererar `sw.js` som JavaScript och `manifest.webmanifest` som `application/manifest+json`. Låt webbläsaren kontrollera om `sw.js` och `index.html` har ändrats. En inloggningssida eller omdirigering som ersätter en ljudfil eller ett skript kan förstöra offlinefunktionen. Zip-filen och dubbelklick på index.html kan inte installera en PWA.
3. Välj **Arkiv → Installera appen** eller installationsknappen i Chrome.
4. Öppna appen med nät i varje profil. Vänta på **Redo offline** innan du stänger av wifi. Genvägen kan visas innan alla ljud är hämtade.

Vid fel väljer du **Kontrollera offline → Försök igen** när du har nät. När **Uppdatering klar** visas, spara arbetet och stäng alla Najad-fönster och flikar. Vid nästa start tar den nya versionen över.

### Uppdatera från tidigare versioner

Spara en projektfil. Använd samma adress och webbläsarprofil som tidigare. Lägg ut hela den nya versionen på servern och öppna appen med nätverk. Gamla versionen kan fortfarande visas medan uppdateringen hämtas. Stäng alla Najad-fönster och flikar efter nedladdningen och öppna igen. Kontrollera att installationsrutan visar **0.24.2** och att det står **Redo offline** innan nätverket kopplas bort. Rensa inte webbplatsdata, eftersom det också tar bort autosparningen.

### Prova utan wifi

Välj **Arkiv → Kontrollera enheten**. Kör kontrollen på låg volym och förbered omstartsprovet. Spara arbetet, stäng alla Najad-fönster, stäng av wifi och öppna igen i samma profil. Gå tillbaka till kontrollen och bekräfta omstarten. Prova gärna projektfil och mikrofon med hörlurar. Hämta provrapporten innan du stänger rutan. Se [guiden för offlineprov](public/pilot.html).

### Tillgänglighet

Öppna **Ljud** med Enter för att söka direkt. Tab flyttar fokus till filtren och ljuden. Escape stänger biblioteket och återgår till **Ljud**. I **Arkiv** stänger Escape menyn och behåller den aktuella klippmarkeringen. Vid stor förstoring kan du rulla filtren och resultatlistan var för sig.

Under **Arkiv → Tillgänglighet** kan du välja hög kontrast, större text och knappar i menyer eller minskad rörelse.

Använd Tab från sidans början för att hoppa till tidslinjen, uppspelning eller tillgänglighet. Enter markerar ett klipp, Skift + piltangent flyttar markeringen, F2 öppnar redigering av toner eller inspelat ljud. Vissa moment, exempelvis att rita kurvor, kräver fortfarande pekdon eller pekskärm.

## Studion

### Börja med en loop eller ett eget ljud

Välj **Arkiv → Nytt projekt → Skapa nytt**. På bredare skärmar öppnas ljudbiblioteket med **Loopar** valt. På mindre skärmar kan du välja **Hitta loopar**. Lyssna med ▶ och klicka på loopens namn eller dra den till den tomma tidslinjen. Du kan också börja med att spela synth, spela in rösten eller importera ljud. Välj **Beat** i vänsterkanten för att bygga en egen rytm i trummaskinen.

Verktygen finns längs vänsterkanten. **Ljud** visar och döljer biblioteket till höger. Längst ned hittar du uppspelning, inspelning och tempo. Första gången du öppnar Najad Studio visas ett tomt projekt. Vid nästa start öppnas ditt senast sparade lokala projekt. Du kan välja **Arkiv → Öppna exempellåt** för att utforska *Midnattsljus*.

### Körstämmor

Markera en ren inspelning av en ensam sångröst och öppna **Sång**. Välj skala och **Körstämma**. Du kan välja ters över eller under, kvint över eller oktav under. I dur och moll följer stämman skalan. Kromatiskt läge har fasta intervall. **Reaktionshastighet** styr hur snabbt korrigeringen anpassar sig vid tonbyten.

Blanda med originalstämman med **Körandel** eller kryssa för **Eget körspår** när du arbetar med ett befintligt klipp. Tryck på **Bearbeta röst**. Tonkurvorna visar den uppskattade ursprungstonen och de beräknade måltonerna. Lyssna före och efter och välj **Lägg till körspår** om du vill ha den nya stämman separat. Den placeras på samma ställe som originalet. Flera samtidiga röster, brus och stora tonsteg kan ge hörbara fel. Prova först ett kort klipp.

### Fler ljud och stilar

Öppna **Ljud → Ljudpaket** och sök exempelvis efter *house*, *lo-fi*, *jazz*, *folk* eller *afropop*. Det finns 24 nya paket med fyra redigerbara stämmor vardera. Testa också att söka på *Najad* i **Instrument** för att hitta de tolv nya klangerna.

### Versionshistorik på enheten

Öppna **Versioner** under tidslinjen eller **Arkiv → Versionshistorik**. När du lägger till eller tar bort spår och klipp, ändrar toner, bearbetar ljud eller byter tempo sparas föregående läge automatiskt. Vid små ändringar som text och volym sparas ett tidigare läge högst en gång per minut. Den vanliga autosparningen fortsätter under arbetet. **Spara version** gör en namngiven ögonblicksbild av låten precis som den ser ut nu.

- **Öppna kopia** lämnar din nuvarande låt orörd och skapar en ny låt med den valda versionen.
- **Återställ** byter innehållet i den öppna låten. Du kan ångra med Ctrl + Z.
- Nedladdningsknappen hämtar en enskild version som projektfil. Under **Mina projekt** kan du även se versionerna för andra låtar.
- **Rensa historiken** tar bort äldre versioner av den valda låten. Raderar du ett helt projekt försvinner också dess historik. Äldre versioner kan innehålla inspelningar som har tagits bort från tidslinjen.

Upp till 12 versioner per låt delar på högst 96 MiB ljud i historiken. Oförändrade inspelningar lagras en gång för dessa versioner. När utrymmet fylls kan äldre versioner försvinna, även namngivna. En enskild version med mer ljud än så ryms inte. Historiken stannar i samma webbläsarprofil och följer inte med i en exporterad projektfil. Hämta därför viktiga versioner som separata **.najad**-filer, särskilt på delade eller centralt rensade datorer.

### MIDI-filer

Välj **Arkiv → Importera MIDI-fil**. Markera önskade spår och välj **Öppna som ny låt** eller **Infoga vid spelhuvudet**. Vid infogning följer spåren projektets tempo och taktart. En ny låt använder första tempot avrundat till 50–200 BPM och första taktarten om den stöds, annars 4/4. Filer med musikalisk tidsbas (PPQ) av typ 0 och 1 stöds, upp till 2 MB, 128 spår och 30 000 toner. För att begränsa minnesåtgången kan du importera högst 30 minuters sammanlagd klipplängd åt gången.

Varje spår delas upp per kanal. Instrumentet vid första tonen matchas till ett lokalt ljud. Trummor på kanal 10 fördelas på fem trumljud. Anslag och sustainpedal läses in. Långa partier delas i klipp på högst åtta takter eller 32 fjärdedelar. En ton över en klippgräns kan få ett nytt anslag. Tempoväxlingar, pitch bend och övrig MIDI-automation följer inte med.

I **Exportera → MIDI-fil** väljer du ett eller alla notspår. Typ 1 med 480 pulser per fjärdedel. Exporten tar med klippens placering, upprepningar, trummor, anslag och låtens transponering, även på tystade spår. Högst 15 melodistämmor kan exporteras tillsammans. Trummor delar kanal 10. Enskilda trumrader på noll procent utelämnas. Övriga får anslagsstyrka efter radens nivå och accent. Om något slag överskrider MIDI-gränsen skalas trumslagen gemensamt. För att behålla exakta ljud, inspelningar och effekter, spara även ett Najad-projekt eller en färdig WAV-mix.

### Noter och utskrift

Välj **Noter** i vänsterkanten och välj ett melodiklipp eller **Ny melodi på eget spår**. Välj notvärde och klicka på tonerna. Med **Ackord** stannar markören kvar så att du kan lägga flera toner samtidigt. Gå framåt med pilen. Välj ett steg genom att klicka på en not eller paus, eller använd reglaget. Ändra ton, radera eller ångra. **Spara noter** uppdaterar samma klipp som i pianorullen. Spara före byte av klipp.

Välj G- eller F-klav och **Skriv ut noter**. I Chrome kan du även välja att spara som PDF lokalt. För kortare spår finns **Visa hela spåret** upp till 64 takter, med en gräns för täta arrangemang. Notbilden avrundar till sextondelar och visar samtidiga toner som ackord på ett notsystem. Trumspår och inspelat ljud visas inte som noter.

### Gitarrstudio

Välj **Gitarr** och ett befintligt spår eller en ny elgitarr med riff. Välj mellan fyra förstärkare, överstyrning eller fuzz och justera gain, ton, volym och eko. **Provspela klipp** spelar spårets första klipp eller ett exempel. **Utan förstärkare** kopplar förbi kedjan. Spara valet på spåret för att använda det vid uppspelning och WAV-export.

Välj ljudkort eller mikrofon som ljudingång i Chrome. **Starta stämapparat** och slå an en sträng i taget. Mittfältet visar när du är nära rätt ton. Klicka på E2, A2, D3, G3, B3 eller E4 för att höra referensen. Medhörning är av från början. Använd hörlurar och börja med låg volym. **Spela in gitarr** startar en ren tagning vid spelhuvudet på ett nytt spår med förstärkaren sparad som en redigerbar effekt. Avsluta med den röda knappen.

### Ljudredigering

Dubbelklicka på ett ljudklipp. Välj att behålla, tysta eller klippa bort markeringen. **Ljudtempo** går från 50 till 200 procent och **Tonhöjd** från −12 till +12 halvtoner. Förhandslyssna innan du väljer **Använd på klipp**. Vid stora ändringar kan särskilt slagverk och röster få hörbara artefakter. Använd korta klipp på enklare enheter.

### MIDI-keyboard och trummor

1. Anslut ett USB-keyboard. Öppna **Spela instrument**, Beatmaker eller ett befintligt notklipp. Klicka på **MIDI** längst ned i instrumentfönstret. [Chrome begär tillstånd för MIDI](https://developer.chrome.com/blog/web-midi-permission-prompt). Använd samma HTTPS-adress som vid installationen eller lokal provkörning via localhost.
2. Välj ingång om det finns flera enheter. Om du kopplar ur ditt keyboard väntar Najad på samma ingång. Du kan också välja en annan i listan. Spela fritt, använd steginmatning eller tryck på **Spela in** och vänta ut inräkningen. Vid inspelning sparas tonernas längd, anslagsstyrka och samtidiga toner. Sustainpedalen förlänger tonerna tills pedalen släpps. Om du byter instrument tystnar det gamla ljudet och nästa ton följer pedalens läge. Välj **Lägg till i låten** eller **Spara ändringar**.
3. Tryck på **0 ms** intill MIDI-ingången före inspelningen. Om tonerna hamnar sent när du lyssnar på tagningen, prova **+20 ms**. Ett minusvärde placerar dem senare. Justeringen på upp till ±250 ms sparas i webbläsaren och gäller nya MIDI-tagningar. Den ändrar varken mikrofonen eller hur fort du hör tonen när du spelar. Börja med noll när du byter utrustning. Prova trådbundna hörlurar om själva medhörningen släpar. Byter du ljudutgång mitt i en inspelning, starta en ny tagning för att använda den nya fördröjningen.
4. I Beatmaker styr noterna 35 och 36 bastrumman, 38 och 40 virveln, 39 handklapp, 42 och 44 stängd hi-hat och 46 öppen hi-hat.
5. Dra ur enheten eller tryck på urkopplingsknappen för att avsluta. Lyssningen avslutas när instrumentfönstret stängs. Om behörighet saknas kan du fortfarande spela med skärmtangenter eller bokstavstangenter. Studion kan läsa MIDI från ett keyboard och från filer samt exportera MIDI-filer. MIDI-utgång till hårdvara och SysEx stöds inte.

### Låtstruktur och textstudio

- Välj **Form** till vänster. Lägg till exempelvis Intro, Vers, Refräng och Outro. Varje del börjar efter den föregående. Välj namn, färg och antal takter. En låt kan ha upp till 64 delar med 1–64 takter i varje.
- Dra i handtaget eller använd pilarna för att flytta en del. Med **Flytta och duplicera även klipp och automation** aktiverat redigeras alla spår samtidigt. Klipp som korsar en gräns delas. Ångra med Ctrl + Z efter att du stängt fönstret. Vid enbart namnbyte, ändrad längd eller borttagning av en markering ligger ljudet kvar. Låtens ljudlängd styrs av klippen.
- Klicka på en färgad markering ovanför taktlinjalen för att gå till början av delen. Använd upprepningssymbolen för att välja delen som loopområde. Klicka sedan på Spela.
- I **Text** kan du skriva en allmän låttext eller egna rader och ackord per del. Kryssa i **Följ låten** för att visa aktuell del under uppspelning. När du börjar skriva slutar texten att växla automatiskt. Ackorden i textstudion är text. Använd **Ackord** för att skapa ett klingande ackordspår.
- **Anteckningar** gäller hela låten. **Hämta allt som textfil** sparar text, ackord, taktnummer och anteckningar. Allt ingår också i projektfilen.

### Mastering

Öppna mastering på masterkanalen i mixern, klicka på **Master** vid huvudvolymen eller välj **Exportera → Välj mastering**. Välj Balanserad, Pop, Varm, Dans eller Tal. Provlyssna på upp till åtta takter från markören. Växla mellan Före och Efter medan musiken spelar och justera styrkan. **Använd mastering** sparar profilen i låten. Stäng av mastering i samma fönster för att återgå till originalmixen.

Profilerna använder EQ, kompressor och mjuk toppbegränsning på stereomixen. **Automatisk nivå vid WAV-export** justerar den färdiga filens högsta samplingsvärde mot −1 dBFS med högst 12 dB höjning. Detta är toppnormalisering. Det garanterar inte samma upplevda ljudstyrka mellan låtar. Uppspelningen i studion inkluderar profilen, medan den slutliga nivåjusteringen sker först vid export.

### Om fliken stängs under en mikrofoninspelning

Najad försöker spara ljudet i delar lokalt under inspelning av röst, instrument och gitarr. När projektet med inspelningen har sparats lokalt försvinner den tillfälliga kopian. Om fliken stängs innan dess kan en kopia ligga kvar i samma webbläsarprofil. Den kan vara ofullständig. Om inga ljuddelar hunnit sparas eller om lagringsutrymmet tagit slut kan kopian saknas.

Välj **Arkiv → Avbrutna inspelningar**. Hämta filen, lyssna på den och lägg in den i rätt låt med **Arkiv → Importera ljud**. Kontrollera att ljudet finns där innan du väljer **Ta bort kopian**. En hämtning raderar inget. När ett helt lokalt projekt raderas tar Najad även bort dess räddningskopior. På delade datorer kan den som använder samma profil komma åt kvarvarande ljud.

### Sångstudio

1. Använd hörlurar och placera markören. Välj **Sång → Spela in sång** och tillåt mikrofonen. Klicka på fyrkanten för att avsluta tagningen. Sångstudion öppnas igen. Du kan också välja ett ljudklipp i projektet eller importera en fil.
2. Välj **Ren röst**, **Pop**, **Varm**, **Rymd** eller **Tal**. Välj rätt tonart eller **Kromatisk** för närmaste halvton. Öka tonhöjdskorrigeringen för större förändring. Ställ ned den till noll för tal. Brusgrinden dämpar svaga partier mellan orden. För hög nivå kan klippa bort svaga stavelser.
3. Klicka på **Bearbeta röst** och jämför **Före** med **Efter**. Ställ om reglagen och bearbeta igen vid behov. **Använd sång** ersätter det valda klippet eller skapar ett nytt spår om du importerade en fil direkt i sångstudion. Ångra med Ctrl + Z. Gör gärna en projektkopia om du vill behålla flera versioner.

Bearbetningen görs lokalt i mono efter inspelningen. Använd en ensam röst utan komp i mikrofonen. Vibrato, flera samtidiga toner och starkt bakgrundsljud kan ge hörbara fel. Brusgrinden separerar inte rösten från störningar medan du sjunger. Effekterna ryms inom klippets längd. Använd högst fem minuter ljud per klipp.

### Ackordverktyg

Välj **Ackord → Bygg själv**. Klicka på en ackordruta för att lyssna och på plus för att lägga till. Prova gärna **C – G – Am – F** i C-dur. Förslagen ersätter följden i verktyget. Varje ackord får en takt. Använd pilarna för att flytta och papperskorgen för att ta bort en takt. Tonart, fyrklanger och vändning gäller nya ackord. Instrument och spelsätt gäller hela följden.

Välj **Lyssna på följden** och sedan **Lägg till ackordspår**. Följden börjar vid spelhuvudet. Dubbelklicka för att redigera noterna i pianorullen. Du kan skapa flera klipp för längre följder. Ett klipp rymmer åtta takter eller sex i 5/4.

### Tidslinje och spårgrupper

- Dra en ruta från en tom yta på ett spår. Lägg till eller ta bort enskilda klipp med Skift + klick. Ctrl + A markerar alla. Esc avmarkerar.
- Dra markerade klipp tillsammans längs tidslinjen eller använd Skift + vänsterpil eller högerpil. S delar markerade klipp vid markören. Delete tar bort hela markeringen.
- Ctrl + C kopierar och Ctrl + X klipper ut. Klicka i taktlinjalen och använd Ctrl + V för att klistra in på de ursprungliga spåren med samma inbördes avstånd. Klipp kan överlappa. Urklippet är lokalt för den öppna låten. Ctrl + D duplicerar direkt efter markeringen och flyttar efterföljande klipp på berörda spår.
- Klicka på **Spår** ovanför spårnamnen eller använd Ctrl + G. Välj minst två spår, döp gruppen och klicka på **Gruppera**. Pilen fäller ihop gruppen och namnet markerar dess klipp. M, S och volymreglaget påverkar hela gruppen under uppspelning och vid WAV-export. Spårens egna reglage finns kvar. Använd **Spår → Lös upp** för att skilja spåren åt.

### På enklare Chromebooks

Studion återanvänder ljud för likadana notmönster och förbereder bara klipp som ingår i uppspelningsområdet. Biblioteksljud och beräknade mönster har 32 MiB cache. Egna inspelningar har 56 MiB på enheter som rapporterar högst 2 GB minne och annars 104 MiB. Större enskilda ljud avkodas på nytt vid behov. Uppspelning, redigering och export behöver dessutom eget arbetsminne. På enheter som rapporterar högst fyra logiska processorer eller högst 4 GB minne uppdateras spelhuvudet mer sällan. Ljudet följer fortfarande ljudklockan.

Testa datorn och webbläsarprofilen med nätverket avstängt. Öppna en mall, spela in, använd sångstudion, spara en projektfil och prova att starta om enheten och exportera WAV. Börja med korta tagningar om minnet är begränsat.

## Projekt och ljudredigering

### Mina projekt

Öppna mappen **Projekt** i överkanten eller **Arkiv → Mina projekt**. Här går det att söka, öppna, kopiera, byta namn på, hämta och radera låtar. Kortet visar upp till åtta spår och deras klipp. Den öppna låten är markerad. Byt låt innan du tar bort en tidigare låt. Raderingen kräver bekräftelse och går inte att ångra.

Varje ny låt och importerad projektfil får en egen plats. Det går att ha flera låtar med samma namn. Ge gärna låtarna olika namn. Den tidigare versionens autosparade låt läses in vid första starten och finns sedan i projektöversikten. När du byter projekt nollställs ångrahistoriken. Använd en flik per låt för att slippa separata flikkopior.

### Automatisera volym och effekter

1. Klicka på kurvikonen bredvid spårets volymreglage. Välj **Volym**, **Panorering** eller mängden av en effekt som du först lagt till med **Fx**.
2. Klicka i banan för att sätta punkter. Dra för att ändra tid och nivå. Stäng av magneten för fri placering. Markera en punkt för att justera med piltangenterna. Högerklick, Backspace eller Delete tar bort en punkt.
3. Prova att lägga en volympunkt längst ned vid start och en längst upp vid takt 3. Tryck på Spela. Kurvan går linjärt mellan punkterna. Första och sista värdet hålls utanför kurvan.
4. Volymkurvan multipliceras med spårregeln. 100 % ger den inställda volymen. Panorering går från vänster längst ned till höger längst upp. Mitten är 50 %. Aktiva kurvor för panorering och effektmängd ersätter motsvarande manuella reglage. Övriga effektinställningar är fasta.
5. Strömknappen kopplar förbi den valda kurvan. Papperskorgen rensar den. Att dölja banan stänger inte av automatiseringen. Kurvorna följer spårets tidslinje även när du flyttar ett enskilt klipp och hörs vid WAV-export.

### Redigera ljudklipp

Dubbelklicka på ett ljudklipp eller markera det och klicka på vågformen i verktygsfältet. Zooma, dra över vågformen eller finjustera start och slut i sekunder. Som standard behålls markeringen. Prova baklängesljud, normalisering, förstärkning, intoning och uttoning. Toningarna anges som andel av den valda längden. Med **Länka tonhöjd och tempo** ger en oktav upp dubbla hastigheten.

**Provlyssna** spelar resultatet före spårets mixer och effekter. **Använd på klipp** skapar en bearbetad WAV i projektet med samma startpunkt och fast längd. En bearbetad loop följer därefter inte tempot. Ångra återställer klippet under pågående redigering. Spara en projektkopia om du vill behålla originalet permanent. Redigeraren hanterar högst fem minuter ljud per klipp.

### Sampla egna ljud

Öppna **Sampler** i vänsterkanten eller under **Lägg till spår**. Välj en fil eller ett ljudklipp från projektet. För egna inspelningar använder du först mikrofonknappen i studion. Du kan också dubbelklicka på en inspelning och välja **Använd i sampler**.

Markera upp till 30 sekunder och välj **Spela som instrument**. Samplingen lagras i mono. Grundtonen är tangenten som återger ljudet i den ursprungliga hastigheten. Den är C4 från början. En oktav upp eller ned dubblar respektive halverar uppspelningshastigheten. **Loopa ljud** repeterar samplingen medan tonen hålls ned. Välj gärna gränser där ljudet är svagt för att undvika klick.

Spela in en tagning eller rita toner och välj **Lägg till i låten**. Samplingen finns då under **Mina samplingar** i den låten så länge den används av minst ett klipp. Den följer med vid export till en redigerbar projektfil.

## Spela och mixa

### Spela in ett instrument

1. Placera spelhuvudet där du vill börja. Välj **Lägg till spår → Piano** eller ett annat instrument. Klicka på instrumentikonen på ett befintligt notspår för att skapa ett klipp på samma spår. Dubbelklicka på ett notklipp för att spela fler toner i just det klippet.
2. Med **Auto** växer en ny melodi medan du spelar in. När du stoppar avrundas längden uppåt till hela takter. Välj en fast längd för en exakt loop. För trummor och när du ritar för hand börjar du med två takter. Maxlängden är åtta takter och 32 fjärdedelar, alltså sex takter i 5/4. Varje klipp rymmer 512 toner. Använd flera klipp för längre låtar.
3. Klicka på **Spela in** i instrumentpanelen. Den röda knappen längst ned i huvudfönstret används för mikrofon. Vänta en takt om **Inräkning** är på. Spela med bokstäverna på klaviaturen, exempelvis A, S och D. Pekskärm och mus fungerar också. Håll ned flera tangenter för ackord. Andra spår spelas som komp från startpunkten.
4. Avsluta med mellanslag eller låt tagningen nå slutet. **Auto-kvantisera** anpassar start och längd till rutnätet. Snabba omtag och löpningar som annars skulle slås ihop får behålla sin tajming. En tidig första ton kan hamna på ettan utan att flytta senare toner. Vid negativ MIDI-justering kan även anslag under inräkningen hamna i tagningen om deras justerade tid ligger inom klippet.
5. Spela in igen med **Pålägg** för att höra och behålla tidigare toner. Ett nytt anslag på exakt samma ton och tid ersätter det gamla. Välj **Ny tagning** för att ersätta det som hörs i klippet. Övriga spår spelar som vanligt. En tom tagning lämnar klippet orört. Om du stoppar under inräkningen behålls det gamla klippet. Ångra återställer hela tagningen i ett steg.
6. Klicka på **Lägg till i låten** eller **Spara ändringar**. Då följer klippet med i den lokala autosparningen. Ändringar inne i instrumentpanelen är ett utkast tills du har bekräftat dem.

### Redigera toner

Klicka för att rita, dra för att flytta, dra i högerkant för att ändra längd och dubbelklicka för att radera en ton. Skiftklick markerar flera toner. Ctrl + A markerar alla toner i klippet. Ändra styrka och längd, använd piltangenterna för att flytta markeringen och Ctrl + D för att duplicera. Med **Kvantisera** flyttar du anslag till närmaste steg i vald upplösning, från 1/32 till 1/4. Utan markering påverkas meloditoner som börjar inom klippets hörbara del.

### Bygg ett beat

Välj **Lägg till spår → Trummaskin**. I Beatmaker kan du börja med ett färdigt beat eller en tom takt. Klicka på **Lyssna** och dra över rutorna medan loopen går. Använd **Accent** eller skiftklick för ett starkare slag. Justera swing, byt trumljud i radens meny eller tysta raden. **Kopiera till nästa takt** ersätter nästa takt. Prova att ändra de sista slagen i kopian. Valda radljud följer med när du byter trumset. Välj **Trumset** på en rad för att återgå till det nya setets ljud.

- I **Beatmaker → Rytmverktyg** arbetar du med en hel takt. **Nytt komp** ersätter takten. **Variera** lägger till upp till sex slag. **Gör ett fill** lägger till en avslutning och **Levande anslag** varierar styrkan. Resultatet är vanliga slag som går att redigera och ångra.
- Spara upp till 32 takter under **Mina beats**. Använd dem med ett annat trumset i en låt med samma taktart. Listan hör till den lokala webbläsarprofilen och försvinner om webbplatsdata rensas. Slag i låten följer däremot med i projektfilen. Undvik personnamn i listan på delade enheter.
- I **Trummix** kan du provlyssna och justera volym och panorering för varje rad i klippet. Importera ett eget kort ljud till låten och välj det i radens meny. Gränsen 1,25 sekunder gäller hela ljudfilen. Enbart klippning på tidslinjen förkortar inte källfilen.
- Använd samma eller nyare version när du delar låtar med nya ljud eller trummix. Spara som Najad-projekt för att behålla ljuden och mixen, eller välj WAV för att lyssna på resultatet.

### Mixa

Öppna **Mixer** i vänsterkanten och spela låten. Varje spår har nivåmätare, volymregel, panorering, M för tyst och S för solo. Dubbelklicka på panoreringen för att återställa den till mitten. Master styr hela mixen. Vid många spår kan du rulla i sidled eller använda pilarna i mixerns överkant.

Välj **Fx** på en kanal och öppna **Inställningar** under effekten. Alla sex effekter har två egna reglage utöver mängden, exempelvis ekotid och återkoppling för delay, eller bas och diskant för EQ. **Flytta upp** ändrar ordningen i kedjan. Klaviaturen, MIDI och **Lyssna** i instrumentpanelen följer spårets inställningar. Om du inte hör något, kontrollera M och S på spåren och i grupperna samt volymens automation vid klippstart.

Välj **Delade effekter** i mixern. Prova att höja **Rum** på både sång och piano så att de låter som om de spelas i samma rum. Höj **Eko** på pianot för en rytmisk upprepning. Spårets volym och panorering påverkar också ljudet som går till effekterna. Ställ in den sammanlagda mängden rumsklang och eko på **Returer**. Redan utskickat ljud får klinga ut, även om du tystar eller tar bort spåret. Klicka på **Delade effekter** igen för att visa volymreglarna.

Varje spår börjar på 0 % för båda effekterna och returerna på 50 %. Återställ alla till dessa värden om du vill ta bort de delade inställningarna ur projektfilen. Spårets egna Fx behålls.

Du kan öppna spårmenyn och ta bort ett spår medan de andra spelar vidare. Om det längsta spåret försvinner under upprepning behåller loopen sin längd tills du stoppar. När du spelar igen följer den automatiska loopen den nya låtlängden. Ett loopområde som du själv har valt ligger kvar.

## Kom igång i studion

- Första gången kan du direkt välja **Hitta loopar**, **Spela synth**, **Spela in röst** eller **Importera fil**. Välj **Arkiv → Nytt projekt** när du vill börja på en ny låt.
- Öppna **Ljudpaket** i ljudbiblioteket. Lyssna på ett paket med uppspelningsknappen, klicka på namnet för att se enskilda stämmor eller på **+** för att lägga in alla fyra på varsitt spår. Ångra tar bort hela tillägget.
- Välj **Lägg till spår**. Välj ett instrument och prova att spela med mus, pekskärm eller bokstäverna på tangenterna. Du kan spela ackord. Justera volym och klang för klippet. Oktav flyttar det spelbara området. Klicka på rutorna i pianorullen för att rita toner. Rulla uppåt eller nedåt för att se fler toner.
- Slå på **Steginmatning** för att skriva in toner i tur och ordning. Välj längd i notmenyn. Den markerade kolumnen flyttar sig framåt efter varje ton. Efter sista steget börjar inmatningen om från början. Med detta läge av kan du provspela utan att lägga till toner. **Lyssna** spelar mönstret och **Lägg till i låten** skapar klippet.
- Dra det turkosa bandet ovanför taktnumren eller justera ändarna. Då aktiveras upprepning. Du kan också använda piltangenterna när ett av handtagen har fokus. Ändra steglängden vid magneten. Under **Redigera** kan du välja markerat klipp eller hela låten. Området sparas i projektet. Slå på upprepning med loopknappen när du öppnar igen. Mikrofonen spelar in i en följd och WAV-exporten omfattar hela låten.
- Under **Inställningar** kan du välja 2/4, 3/4, 4/4, 5/4 eller 6/8. Tempot räknas i fjärdedelar per minut. Befintliga klipp behåller sin längd. Tonartsvalet flyttar melodiska notklipp från C-dur eller A-moll till den valda tonarten. Det ändrar inte skalsteg mellan dur och moll. Tonartsmärkta ljudloopar i läget Auto följer låten. Trummor och egna inspelningar behåller sin tonhöjd.
- Klicka på **Fx** på ett spår. Lägg till reverb, delay, EQ, distortion, kompressor eller chorus. Effekterna läggs efter varandra i vald ordning. Prova reglagen medan låten spelas och jämför med avstängningsknappen. Effekterna sparas i projektet och hörs i WAV-exporten. Uppspelningen stannar vid sista klippet. WAV-exporten tar som standard med hörbar efterklang och eko i upp till tio extra sekunder.

## Ljudbiblioteket

Biblioteket innehåller 884 val och 36 fyrspårspaket. Samma ljudfil kan ingå i flera instrument eller mönster. De 822 lokala ljudfilerna består av 85 tidigare ljud, 39 ljud från Sonic Pi, 522 ljud från Audio Tools, 140 inspelningar för Versilians instrument och 36 egna syntetiserade toner för Najads nya instrument.

- **Loopar** innehåller 328 val. Där ingår bland annat 75 ljudloopar och 73 effektvarianter från Audio Tools samt 144 redigerbara stämmor. Angivet BPM på en inspelad loop är originaltempot. Tonarter visas där uppgift finns. Den första tonartsmärkta loopen kan ge låten dess tonart. Vill du avstå, välj Ingen tonart innan du lägger in loopen.
- **Instrument** innehåller 62 melodiska instrument och åtta trumset. Klicka på ett namn för att rita toner eller slag. Välj **Exempel** för att börja med en fras. Dra namnet direkt till tidslinjen för att sätta in exempelfrasen. Dubbelklicka på ett notklipp för att byta instrument.
- **Enstaka** innehåller 486 enskilda ljud. Sök på exempelvis *virvel*, *klocka* eller *snare*. Under **Alla kategorier** finns filter för instrumentfamilj. Hjärtat sparar en favorit i webbläsarprofilen.

### Bygg ett komp

Välj **Loopar** och sök efter *Norrsken*. Klicka på vart och ett av de fyra namnen utan att flytta spelhuvudet. Spela upp låten och tysta ett spår i taget. Försök ersätta melodin med en egen genom att dubbelklicka på klippet. Prova även *Skymning*, *Gläntan*, *Kajljus*, *Lördagsfunk*, *Drivis*, *Solregn*, *Arkadhall*, *Horisont*, *Karusell*, *Morgonbris* och *Stadspuls*.

## Skydda ditt arbete

Alla som använder samma webbläsarprofil kan se de lokala projekten. Använd separata profiler och spara en säkerhetskopia före utloggning eller datorbyte. Rensning av profilen kan ta bort både musik och offlinepaket. Även Hämtade filer kan omfattas.

En projektfil innehåller hela källfilerna för de använda inspelningarna, även om man trimmat bort en del i tidslinjen. Bibliotekets fasta ljud refereras med namn och ingår i appens offlinepaket. Om bara den färdiga mixen ska delas, välj WAV.

## Omfattning

Najad stöder 50–200 BPM. Nya melodiloopar följer tempot med tidssträckning. Vid stora tempoändringar kan ljudet bli ojämnt. Trumloopar kan ändra tonhöjd med tempot. Egna inspelningar och importerade filer behåller sin hastighet. En mikrofontagning begränsas till fem minuter och WAV-export till tio minuter. Långa ljudfiler avkodas i arbetsminnet. Inspelningsfördröjning beror på enhet och ljudutrustning. Börja med korta projekt.

## Bygge och tester

Använd Node.js 24 eller senare och Chrome. Kör följande i projektmappen.

```sh
npm ci
npm run build
npm test
node tools/cold-start.mjs
node tools/stage.mjs
node tools/stretch.mjs
npm run test:studio
```

Kör även `node tools/simple150.mjs --slow --screens` för att prova båda vyerna med stängd testserver i 1024 × 650. Se [kvalitetskraven](KVALITETSKRAV.md) för uppgraderingsprovet, testprofiler och fysisk utrustning.

### Ljudkällor och underhåll

Ljuden från [Phazite Sounds](https://github.com/august-byrne/phazite-sounds/tree/fc8450d7f43b1bebccc4c37e674318c20ae4bc19/pack), [Sonic Pi](https://github.com/sonic-pi-net/sonic-pi/blob/f4ea2710e19212138a50f590373894f1341fe656/LICENSE.md#samples), [Audio Tools](https://audiotools.com.ar/samplepack/), [Versilian Community Sample Library](https://github.com/sgossner/VCSL) och [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) har publicerats under CC0. Se `public/pack/sources.json`, `public/pack/LICENSE.txt`, `public/sonic/sources.json`, `public/sounds/sources.json` och `dist/licenses.txt`. Egna notmönster finns i `src/music.ts`, `src/bank.ts` och `src/coast.ts`. `tools/synthesize.mjs` genererar de nya WAV-filerna vid bygge utan externa ljudkällor.

Alla färdiga ljud och metadata finns i projektet. Vid vanligt bygge behövs varken extern ljudhämtning eller FFmpeg. För att kontrollera en uppgradering, packa upp version 0.8 i `checks/version-08` och kör `node tools/upgrade.mjs 0.8`. För 0.7 används `checks/version-07` och argumentet 0.7. För 0.6 används `checks/version-06` och argumentet 0.6. För 0.5 använder du `checks/version-05` och argumentet 0.5. För 0.4 använder du `checks/version-04` och argumentet 0.4. För 0.3 använder du `checks/version-03` och argumentet 0.3. För tidigare versioner används `checks/version-02` respektive `checks/old-version` med versionsargument 0.2 respektive 0.1.

Om ljudbanken behöver återskapas, använd en separat arbetskopia. Första paketet hämtas med `node tools/samples.mjs` och indexeras med `node tools/index-audio.mjs`. För 0.2-paketet används följande kommandon på Windows. Originalfilerna är cirka 810 MB och ingår inte i distributionen. Verktyget för konvertering hoppar över redan konverterade filer.

```powershell
node --use-system-ca tools/fetch-bank.mjs
npm.cmd install --prefix checks/audio --ignore-scripts @ffmpeg-installer/win32-x64@4.1.0 fflate@0.8.2
node tools/pack-audio.cjs
node tools/measure.mjs
node tools/catalog.mjs
npm.cmd run build
```
