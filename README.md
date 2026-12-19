# Najad Studio 0.14.1

En svenskspråkig musikstudio för Chrome. Inga elevkonton, externa typsnitt, analysverktyg eller molntjänster behövs. Inspelat och importerat ljud stannar på enheten när du arbetar i studion.

## Prova Poly Pluck med Rain Neon

1. Börja med en tom låt i 4/4 och lägg till **Rain Neon**. Kontrollera att låten står i **D moll** och att klippet visar **Dm**.
2. Öppna **Ackordverktyg** och välj **D moll**, **Poly Pluck**, **Brutet ackord** och **Grundläge**. Låt **Fyrklanger** vara av.
3. Välj **Dm – B♭ – Gm – A** under **Prova en följd** och tryck på **Lägg till ackordspår**. Lägg båda klippens början vid samma taktstreck. Spela de fyra takterna i en slinga.

Lyssna efter ciss i sista takten. Den tonen i A-dur leder vidare till D i början. I andra takten innehåller G-dur ett B som ligger en halvton från B♭ i loopen. Prova att jämföra. Tonartsanpassningen flyttar hela ljudet lika många halvtoner. Den kan därför inte byta ett enskilt ackord i en ljudinspelning.

Vid tonartsbyte följer automatiska ackordnamn de klingande tonerna. Om du redigerar tonerna så att namnet inte längre stämmer kan du ge klippet ett eget namn.

## Tonartsanpassning i 0.14.0

1. Lägg till **Rain Neon** i en tom låt. Låten får då tonarten D-moll. Det fungerar också om du redan har lagt trummor. Du kan själv välja **Tonart** i biblioteket eller vid spelkontrollerna. Välj **Ingen tonart** om du vill förhindra det första automatiska valet.
2. Sök efter **Marimba Groove**. Med **Auto på** visas **C → F**. Förhandslyssna och klicka på namnet eller dra in loopen. Den höjs fem halvtoner med oförändrat tempo. F-dur är parallelltonart till D-moll. De delar toner, men ackord och frasering kan ändå krocka. Prova att lyssna tillsammans.
3. Välj **Passar direkt** för att bara se märkta loopar vars ursprungliga tonart eller parallelltonart passar utan anpassning. Stäng av filtret för att hitta andra loopar igen.
4. Klicka på tonarten i ljudklippet eller markera klippet och välj **Transponera loop** i verktygsraden. Prova **Auto**, **0 · originaltonart** eller ett eget värde mellan −12 och +12 halvtoner. **Provlyssna** spelar loopen. **Använd** sparar valet för det klippet. Ctrl+Z ångrar. Inga nya ljudfiler skapas.

Auto för nya ljudloopar ändras i projektinställningarna. Befintliga Auto-klipp fortsätter att följa låtens tonart. Manuella värden ligger kvar. Välj **Låt även äldre tonartsmärkta loopar följa låten** om du vill anpassa tidigare projekt. På vissa äldre effektloopar följer tonhöjden tempot. En stjärna vid tonarten markerar dessa klipp.

123 ljudloopar i biblioteket har tonart. Trummor, egna inspelningar och ljud utan tonartsuppgift får ingen automatisk förskjutning. Notklipp följer projektets tonart som tidigare. Stora ändringar kan påverka klangen. Använd 0.14.0 eller senare när du delar låtar med anpassade loopar. Äldre appar kan ignorera inställningen.

## Nytt i 0.13.1

- När du byter låt och återvänder till en äldre lokal version skyddas din räddningsfil även om läsningen av filkopplingen dröjer eller misslyckas.
- Pilot behåller provresultatet vid tillfälliga lagringsfel. Filprovet kan avbrytas. Mikrofonprovet använder inspelningens inställningar och ger mer tid för tal med pauser.
- Grundkontrollen behåller tangentbordsfokus. Rapporten är lättare att läsa med stor text och hög kontrast. Snabbkontrollen visar inte grönt under reparation av offlinepaketet.

## Nytt i 0.13.0

- I **Arkiv → Lärarverktyg → Pilot** kan du prova en lokal projektfil och mikrofonen. Båda proven är frivilliga. Du kan göra dem utan nät och utan att byta ut den öppna låten.
- **Provrapport** visar vilka moment du har gjort. Hämta textfilen innan du stänger lärarverktygen. Den innehåller inga låtnamn, filnamn, ljud, elevuppgifter eller enhetskoder.
- Om två flikar använder Pilot samtidigt varnar studion när den andra fliken har ändrat omstartsprovet. Den senast sparade provmarkören finns kvar.

## Nytt i 0.12.3

- **Vid full lagring** kan du spara en projektfil och byta låt. Öppna den sparade filen för att fortsätta efter omstart. Om du ändrar eller ångrar något innan den lokala sparningen hunnit ikapp släpper studion kopplingen till räddningsfilen.
- **Försök igen** kontrollerar nu innehållet i offlinepaketet. Ha nätet på om en skadad fil behöver hämtas på nytt. I Pilot finns provrapporten kvar när du växlar till Lektionsbank och tillbaka i samma dialog.
- **Ljud och redigering** har fått mjukare effektbyten och korrigerade nivåer på spår med både trummor och inspelningar. Snabba tangenttryck i pianorullens steginmatning får egna steg. Välj kortare notlängd om klippet är för kort.

## Nytt i 0.12.2

- **Arkiv → Lärarverktyg → Pilot** har ett frivilligt omstartsprov för elevdatorer och en lokal provrapport. Ingen elev behöver skapa ett konto.
- Om en ljudfil eller annan del av offlinepaketet försvinner under arbetet kan studion nu varna direkt när den behövs. Pilot upptäcker även felaktiga innehållstyper för skript, stilmallar och HTML.
- Om det står **Ej sparat** men du lyckas spara i en projektfil är filen din säkerhetskopia. Öppna den via **Arkiv** efter omstart. Studion skyddar den nyare filen från att kopplas till en äldre lokal låt. Avbruten skrivning visar ett felmeddelande.

## Nytt i 0.12.1

- **Steginmatning** i Beatmaker följer kvantiseringen ner till en sextondel. Välj ett finare rutnät eller förläng klippet om två steg inte får plats. I ett delat klipp gäller **Färdiga beats** den valda hela takten. **Rensa** gäller fortfarande hela mönstret.
- Du kan ångra ett byte av trumset, ett ljudval och ändringar i Trummix. **Mina beats** visar taktarten och föreslår ett beat som passar låten.
- **Egna trumljud** kan använda den del du klippt fram på tidslinjen ur en kort ljudfil. Hela originalfilen följer med i projektet. Om ljud utanför utsnittet ska tas bort före delning, dubbelklicka och beskär ljudet innan du väljer det i Trummix. Ta bort eventuella andra klipp som använder originalet. Öppna projekt med sådana utsnitt i 0.12.1 eller senare.
- Trummor och inspelat ljud på samma spår håller jämnare nivå vid spolning, loopar och export. Swing vid taktstreck följer samma steg som visas i Beatmaker.

## Nytt i 0.12.0

- Välj **Alla** i ljudbiblioteket och sök på **Sonic Pi**. Prova **Tabla · Gryning** eller **Glitch · Kretskort**. Dubbelklicka på klippet för att ändra slagen. De åtta nya kompen är redigerbara. **Tabla · Fyra takter** är en inspelad loop.
- I **Beatmaker → Rytmverktyg** arbetar du med en hel takt. **Nytt komp** ersätter takten. **Variera** lägger till upp till sex slag. **Gör ett fill** lägger till en avslutning och **Levande anslag** varierar styrkan. Resultatet är vanliga slag som går att redigera och ångra.
- Spara upp till 32 takter under **Mina beats**. Använd dem med ett annat trumset i en låt med samma taktart. Listan hör till den lokala webbläsarprofilen och försvinner om webbplatsdata rensas. Slag i låten följer däremot med i projektfilen. Undvik elevnamn i listan på delade enheter.
- I **Trummix** kan du provlyssna och justera volym och panorering för varje rad i klippet. Importera ett eget kort ljud till låten och välj det i radens meny. Gränsen 1,25 sekunder gäller hela ljudfilen. Enbart klippning på tidslinjen förkortar inte källfilen.
- Använd samma eller nyare version när du delar låtar med nya ljud eller trummix. Spara som Najad-projekt för att behålla ljuden och mixen, eller välj WAV för att lyssna på resultatet.
- De 39 nya ljudfilerna ingår i offlineinstallationen. Se [källor och kontrollsummor](public/sonic/sources.json) och [Sonic Pis CC0-villkor för ljuden](https://github.com/sonic-pi-net/sonic-pi/blob/f4ea2710e19212138a50f590373894f1341fe656/LICENSE.md#samples).

## Nytt i 0.11.9

- När datorn är upptagen utgår inspelningen av instrument från när du tryckte ned och släppte tangenterna. Det gäller även skärmens klaviatur och MIDI.
- Det går att flytta och kopiera låtdelar med en volymkurva som når noll utan att avrundningsfel stoppar ändringen.
- På monospår växlar Reverb mjukare när du slår av och på effekten eller tar bort den under uppspelning.
- Nya automatiska prov kombinerar redigering, ångra, projektbyte och omladdning offline. [Fyndregistret](FYND.md) visar vilka fel som fanns tidigare och vad som upptäcktes under arbetet.

## Nytt i 0.11.8

- Vid första uppspelningen kan studion förbereda instrument och tempoanpassade loopar samtidigt som webbläsarens ljudsystem startar. All bearbetning görs lokalt.
- När du öppnar en låt med många inspelningar läser studion in högst två inspelningar åt gången för vågformerna. Ångra visar rätt vågform efter redigering.
- Varje flik kommer ihåg sitt projekt. När du själv väljer en sparad låt blir den startprojekt även om den redan är öppen i fliken. En omladdning ändrar inte datumet för senaste redigering.
- Steginmatning och kvantisering fungerar även om du delat ett klipp mellan två steg. Noteditorn behåller rätt instrumentkategori. Reverb tonas ned när du stänger av det under uppspelning.
- En kontroll av offlinefiler och en reparation får avslutas i turordning. Ett äldre stort projekt kan öppnas som ett mindre urval.

## Nytt i 0.11.7

- När du trycker på Spela kan studion läsa in flera olika ljud samtidigt, även om låten börjar med många kopior av samma loop.
- Metronom, uppspelning och favoriter kräver mindre arbete av webbläsaren när du har många ljud eller klipp framme.
- I långa låtar visas taktnumren kring den del du tittar på. Du kan fortfarande nå varje klipp med tangentbordet.

## Nytt i 0.11.6

- Inspelning i ett delat notklipp börjar i den del du hör på tidslinjen. Du kan ångra ändrad klipplängd och får besked om Beatmaker når 512 toner.
- Ångra, Gör om och mellanslag fungerar även när en automationspunkt är markerad. Noteditorn kontrollerar låtens storlek med dina senaste ändringar innan du visar hela spåret.
- Varje flik minns sin låt efter omladdning. En stor tidigare version kan öppnas som en mindre kopia där du väljer spår eller klipp.
- Färre knäpp vid tempoändring, jämnare nivå vid avstängda effekter och mer likartad klang mellan förlyssning och WAV.
- Vid täta uppdateringar skyddas offlinefiler som håller på att hämtas.

## Nytt i 0.11.5

- När du stänger ett projektbyte medan studion väntar på en annan flik stannar du kvar i låten. När du sparar till en kopplad fil kontrollerar Najad även om filens innehåll har ändrats.
- Kortkommandon som används under en dragning i tidslinjen eller pianorullen får företräde. Taktkopiering, pauser och korta MIDI-toner vid taktstreck är rättade.
- Gitarrstudion provspelar det valda klippet. Vågformen visar båda stereokanalerna och avstängd distorsion lämnar signalen opåverkad.
- Öppna flikar följer ändringar av favoriter och avklarade övningar i samma profil. Om lagringen är full gäller fortsatta ändringar i listan bara medan panelen är öppen.
- Uppdateringen rättar en risk för andra installationers offlinefiler i underkataloger vars namn börjar med `najad-`. Projekt och profilinställningar kan fortfarande delas mellan adresser på samma webbplats.

## Nytt i 0.11.4

- **Stora äldre projekt.** Ta bort spår stegvis även när låten fortfarande är för stor. För att behålla originalet, välj **Arkiv → Öppna en mindre kopia**. Spår med fler än 2 000 klipp kan hämtas i delar. Spara varje urval under eget namn.
- **Sparning.** När en kopplad fil återfinns efter omstart kan du välja **Skriv över**, **Spara som** eller **Avbryt**. Om Chrome nekar skrivning behöver du kontrollera den hämtade kopian. Projektbyte, versionshistorik och fördröjda hämtningar har fått fler kontroller.
- **Beatmaker och pianorulle.** Automatisk kvantisering är förvald för trummor och kan stängas av. När flera slag på samma trumma kvantiseras till samma steg behålls det starkaste. Använd **Ångra toner** för att få tillbaka ursprunget. Pianorullen kan visa hela MIDI-omfånget.
- **Ljud och noter.** Förbättrad körstämma en oktav ned, loopskarvar, stämapparat, automationskurvor och notbindningar. Volym och klang kan ändras under förlyssning. Instrumentets klang kan skilja sig något från WAV-filen.
- **Lärarverktyg.** Lektionsfiler och elevsvar som öppnas från lärarverktygen går direkt till studion. Välj **Lektionsuppgift** för att visa elevens instruktioner.

För utveckling, se [projektplan](PROJEKTPLAN.md), [arkitektur](ARKITEKTUR.md), [kvalitetskrav](KVALITETSKRAV.md), [beslut](BESLUT.md), [granskningar](GRANSKNING.md) och [aktuell status](STATUS.md).

## Nytt i 0.11.3

- **Lärarverktyg.** Om du stänger rutan medan studion kontrollerar en elevkopia avbryts hämtningen. Det skyddar nästa låt mot ändringar från den förra.
- **Sparning.** Versioner och filkopplingar kräver en sparad lokal låt. Om det står **Ej sparat** kan du fortfarande hämta en separat projektfil via **Exportera → Najad-projekt**.
- **Pianorulle.** En grupp toner stannar vid klippkanten. Om flytt, kopiering eller kvantisering skulle lägga flera toner på samma plats får du ett meddelande och kan välja ett annat steg.
- **WAV och inspelning.** Vid solo läser exporten bara in ljud från de spår som ska höras. Låtens längd behålls. Mikrofonen kontrollerar femminutersgränsen även när fliken inte ritas om.

## Nytt i 0.11.2

- **Elevsvar och projekt.** Studion läser tillbaka alla projektfiler före hämtning och direkt sparning. Stora låtar kan dela upprepade notmönster i filen. Använd 0.11.2 eller senare hos både lärare och elev för dessa filer. Gränsen för projektets inledande data är 16 000 000 byte inklusive filhuvudet. Egna ljud räknas separat.
- **Inspelning.** När spåren är fulla får du veta det före inspelning. Om en ny mikrofontagning ändå inte går att lägga till kan du välja **Hämta tagning**. Vid öppning av äldre projekt med mer än 256 MiB egna ljud kan du välja spår till en mindre kopia eller hämta ljuden separat.
- **Pianorulle och Beatmaker.** Ctrl + Enter lägger in klippet. Stäng rutan innan du sparar projektfilen med Ctrl + S. Flytt i sidled behåller tonhöjden. Swing kan flytta ett sent trumslag över taktstrecket utan att ljudsvansen läggs på första slaget. På ett fokuserat klipp markerar både Enter och mellanslag klippet.
- **Kontroll inför lektionen.** Under **Lärarverktyg → Pilot** kontrollerar ljudprovet innehållet i hela offlinepaketet. Låt det arbeta klart. Vid skadat ljud, anslut till nätet och välj **Kontrollera offline → Försök igen**. Prova sedan igen utan nät.

## Nytt i 0.11.1

- **Offlinekontroll.** Efter en hård omladdning kan fliken sakna tillgång till offlinepaketet. Om du ser **Ladda om för offline**, spara låten, tryck Ctrl + R och vänta på **Redo offline**. Kontrollera gärna med wifi avstängt.
- **Säkrare projektfiler.** Studion kontrollerar att projektets struktur kan läsas tillbaka innan du skriver över en fil. En låt kan ha upp till 128 spår, högst 2 000 klipp per spår och upp till 256 MiB egna ljud som används av klippen. Bibliotekets ljud räknas separat.
- **Redigering.** I en automationsbana skapar Enter en punkt på första lediga steg. Flytta den med piltangenterna. Mixerns reglage visar nivå i dB. Skift + pil ändrar med 1 dB och dubbelklick återställer grundnivån.
- **Inspelning.** Du kan ändra förstärkarens reglage medan gitarrloopen spelar. Varm bas ger referenstonerna E1, A1, D2 och G2. I elevläge hittar du inspelningskompensationen under **Arkiv → Projektinställningar**.

## Så arbetar du med filer och ljud

- **Öppna och spara en fil.** I Chrome kan du välja **Arkiv → Öppna projekt** (Ctrl + O) eller öppna en `.najad`-fil med den installerade appen där systemet erbjuder det. Välj en lokal mapp för offlinearbete. Chrome eller skolan kan begränsa filkoppling och skrivåtkomst.
- **Ctrl + S** sparar till den valda filen. Första gången får du välja plats om ingen fil är kopplad. Filnamnet visas under **Spara projektfil** i Arkiv. **Ctrl + Skift + S** sparar som en ny fil. Sparningen stoppas om filens storlek, ändringstid eller kontrollerade innehåll ändrats. Najad kontrollerar innehållet med SHA-256 per MiB. För äldre filkopplingar utan kontrollsummor och befintliga mål över 256 MiB plus 16 MB jämförs bara storlek och ändringstid fram till nästa verifierade sparning. Välj då en ny fil. Kopplingen sparas per lokalt projekt när Chrome tillåter det. Kontrollera filnamnet när du första gången blir ombedd att bekräfta en återställd koppling. Chrome kan fråga om skrivåtkomst på nytt. Välj **Arkiv → Koppla loss fil** om du vill ta bort kopplingen. Filen ligger kvar på disk.
- **Sparat lokalt** gäller alltid webbläsarens autosparning. Lärarens lektionsfil på disk ändras först när du själv sparar dit. Även **Mina projekt → Importera projekt** kan koppla den valda filen till låten. Använd **Exportera → Najad-projekt** för att hämta en fristående kopia. Om skolans policy blockerar filväljaren försöker studion hämta en kopia. Kontrollera att den hamnat i Hämtade filer.
- **Flera flikar.** Om samma lokala projekt redan är öppet vid start får den nya fliken en egen låt med tillägget *flikkopia*. Kopian sparas lokalt först när du redigerar den eller väljer **Spara version**. En filkoppling i en tillfällig kopia gäller bara i den fliken. Originalet ligger kvar som startprojekt. Ändringar i kopian synkas inte tillbaka. I Mina projekt skyddas en låt som är öppen i en annan flik mot att öppnas för redigering, döpas om eller raderas därifrån. Skyddet använder Web Locks i samma webbläsarprofil.
- **Mixer.** Kanal- och masterreglagen går i steg om 0,25 dB från −48 till 0 dB. Nedersta läget är helt tyst. Befintliga projektnivåer och automationskurvor behålls.
- **Inspelning.** Öppna **Inställningar** eller tryck på **Taktart**. Prova att spela in ett kort ljud mot metronomen. Om inspelningen hamnar sent, höj **Extra inspelningskompensation**. Ett positivt värde flyttar nya tagningar tidigare, ett negativt senare. Värdet sparas i profilen, kan justeras ±250 ms och gäller mikrofon och gitarr via ljudingången. Pianorullen och MIDI använder enbart automatisk kompensation för ljudutgången. Börja med 0 när du byter utrustning.
- **WAV.** Exporten kan låta efterklang och eko klinga ut. Avmarkera alternativet i exportfönstret för exakt längd, exempelvis när du gör en egen loop.
- **Bakgrundsarbete.** Najad beräknar noter, trummor och samplingar i en lokal arbetstråd. Ett jobb i taget och avstängning efter 30 sekunders vila begränsar minnesanvändningen. Vid mer än 12 MiB ingångsdata för ett mönster eller om arbetstråden är spärrad beräknar studion ljudet i huvudtråden.

## Prova på datorn

Dubbelklicka på **Starta Najad Studio.bat** i `C:\Najad` på Windows. Filen öppnar [Najad Studio](http://127.0.0.1:4173/) i standardwebbläsaren. Låt det första kommandofönstret vara öppet medan du arbetar. När du är klar kan du stänga fönstret för att stoppa servern.

Om du föredrar att starta servern manuellt kan du köra följande kommando i `C:\Najad` och sedan öppna länken ovan.

```powershell
npm.cmd run preview -- --host 127.0.0.1
```

Den lokala adressen fungerar bara på datorn som kör servern. Använd samma adress och Chrome-profil varje gång så att projekten och appens lokala data finns kvar.

## Installera på Chromebook

1. Öppna [Najad Studio](https://najad-studio.netlify.app/) i Chrome med nätverket på. Vid egen drift kan du i stället lägga innehållet i `dist` på en statisk HTTPS-webbserver som enheten når. Använd en stabil adress som slutar med snedstreck och behåll mappstrukturen.
2. Kontrollera att servern levererar `sw.js` som JavaScript och `manifest.webmanifest` som `application/manifest+json`. Låt webbläsaren kontrollera om `sw.js` och `index.html` har ändrats. En inloggningssida eller omdirigering som ersätter en ljudfil eller ett skript kan förstöra offlinefunktionen. Zip-filen och dubbelklick på index.html kan inte installera en PWA.
3. Öppna adressen i Chrome i elevens vanliga profil med nätverk. Välj **Arkiv → Installera appen** eller installationsknappen i Chrome. Skolans IT-administratör kan även lägga till webbappen via dess URL i Google Admin.
4. Starta appen en gång med uppkoppling i varje elevprofil och vänta på **Redo offline**. Programmet och biblioteket är tillsammans cirka 48 MB. En genväg i startmenyn innebär inte i sig att alla ljud hunnit laddas ned.
5. Om eleverna ska spela in, tillåt mikrofonen och gör en kort provtagning med hörlurar. Pilotlektionerna fungerar utan mikrofon. Kontrollera att kommunens policy tillåter mikrofon, fillagring, hämtning av projektfiler och användning av webbappen offline.

Sedan 0.10.3 kontrolleras varje fils innehåll vid installationen. Vid fel väljer du **Kontrollera offline → Försök igen** när du har nät. När **Uppdatering klar** visas, spara arbetet och stäng alla Najad-fönster och flikar. Vid nästa start tar den nya versionen över. Äldre versioner visar ännu inte det beskedet. Installationsrutan och lärarens pilotkontroll visar också om Chrome har beviljat beständig lagring. Skolans profilhantering kan fortfarande radera lokala data.

### Uppdatera från tidigare versioner

Spara en projektfil. Använd samma adress och webbläsarprofil som tidigare. Lägg ut hela den nya versionen på servern och öppna appen med nätverk. Gamla versionen kan fortfarande visas medan uppdateringen hämtas. Stäng alla Najad-fönster och flikar efter nedladdningen och öppna igen. Kontrollera att installationsrutan visar **0.14.1** och att det står **Redo offline** innan nätverket kopplas bort. Rensa inte webbplatsdata, eftersom det också tar bort autosparningen.

## Klassrumspilot

Packa upp **Najad-Studio-0.14.1-klassrum.zip** separat. Öppna **Pilotguide.html** i Chrome eller skriv ut på A4. Guiden innehåller förberedelser, tre tidssatta förslag, ett elevblad och ett protokoll för gruppen. Samma guide finns i appen under **Arkiv → Lärarverktyg → Pilot**. Här går det också att prova offlinepaket, lokal skrivning och läsning samt ljud. Bekräfta själv att ljudet hörs. Kör detta med wifi avstängt efter omstart i varje elevprofil.

### Omstartsprov på Chromebook

1. Vänta på **Redo offline**. Kör kontrollen i **Pilot** på låg volym. Bekräfta basen om du hör den. Välj **Förbered omstartsprov** och invänta beskedet att markören sparats.
2. Spara arbetet, stäng alla Najad-fönster och stäng av wifi. Öppna studion igen i samma profil inom 24 timmar. Gå tillbaka till Pilot och kör kontrollen igen.
3. Bekräfta att du själv startade om utan wifi. Chrome måste också ha rapporterat frånkopplat läge sedan sidan öppnades. En omladdning räcker för att skapa en ny sida, så det är du som intygar att fönstren verkligen stängdes.
4. Gör de frivilliga proven nedan om du behöver dem för lektionen.
5. Välj **Hämta provrapport** före **Rensa provmarkör**. Rapporten är en textfil med appversion och kontrollresultat, även vid fel. Den innehåller inga låtnamn eller inspelningar. Markören innehåller version, tid och ett slumpvärde för sidstarten. Värdet stannar i profilen och ingår aldrig i rapporten. Efter ett dygn behöver provet förberedas på nytt.
6. Prova separat att en lektionsfil kan hämtas, öppnas och lämnas tillbaka utan nät. Omstartsprovet ersätter inte filbytet.

### Prova en fil och mikrofonen utan nät

**Projektfil**. Välj **Hämta provfil**. Spara filen på datorn. Tryck på **Välj provfil** och leta upp filen med samma kod som visas i Pilot. Den innehåller en ny liten melodi med tre toner. Najad kontrollerar att innehållet stämmer och att filen går att läsa som ett projekt. Den öppna låten ligger kvar. Om läsningen dröjer kan du välja **Avbryt filprov**. Efter 15 sekunder avbryts läsprovet automatiskt. Om du stänger dialogen behöver du hämta en ny provfil. Du kan ta bort provfilen efteråt. Prova separat att skriva över en fil och överföra en uppgift till en annan enhet.

**Mikrofon**. Sätt på hörlurar och välj **Testa mikrofon**. Tillåt åtkomst om Chrome frågar. Var först tyst och räkna sedan till tre när du får uppmaningen. Provet känner av en ökning i ljudnivån. Även annat ljud i rummet kan ge utslag. Provet bedömer varken tal eller ljudkvalitet. Inget ljud spelas in, sparas eller skickas vidare. Mätningen stannar automatiskt. Du kan också avbryta med knappen eller stänga lärarverktygen.

**Rapport**. Kör grundkontrollen även om du bara vill rapportera ett fil- eller mikrofonprov. Ett avbrutet frivilligt prov står som ej genomfört. En misslyckad kontroll går också att dokumentera. Resultaten finns kvar när du tittar i Lektionsbank och går tillbaka till Pilot i samma dialog. Hämta rapporten innan du rensar omstartsmarkören eller stänger lärarverktygen. När du stänger dialogen försvinner provresultaten.

### Sex lektionsfiler

| Nivå | Lektionsfil | Tid | Övning |
| --- | --- | --- | --- |
| Åk 1–3 | Min första rytm | 20 min | Två klappar |
| Åk 1–3 | Fågel och björn | 25 min | Ljust eller mörkt? |
| Åk 4–6 | Pausen som hörs | 30 min | Hitta pausen |
| Åk 4–6 | Basen som återkommer | 30 min | Ett ostinato |
| Åk 7–9 | Forma en refräng | 40 min | Hör formen |
| Åk 7–9 | Byt tonläge | 40 min | Transponera |

1. Välj **Lärarverktyg → Lektionsbank**. Läs stöd, utmaning och lyssningsfråga. Hämta filen direkt eller öppna som ett nytt projekt och anpassa under **Skapa uppgift**. Valfri övning kan kopplas även till en egen uppgift.
2. Dela en lokal .najad-fil per elev. Eleven öppnar den via **Arkiv → Öppna projekt**, väljer **Öva** i uppgiften och provar övningen. Efter rätt svar kan eleven välja **Använd i låten**. Återgå till **Lektionsuppgift** för att markera steg, fylla i frivillig kod och hämta ett elevsvar.
3. I **Lärarverktyg → Elevsvar** kan du välja upp till 40 uppgiftsfiler. Översikten visar uppgift, egenmarkerade steg och reflektion. Dubbla koder markeras. Välj ett svar för att lyssna på början, skriva och hämta en kommentar. Öppna en lokal kopia för hela låten. Listan stängs då. Hämta kommentarer innan du lämnar listan eller väljer nya filer. CSV innehåller radnummer, eventuell kod och status. Fritext och ljud följer bara med projektfilerna.
4. Lämna tillbaka rätt projektfil och låt eleven öppna den i studion. Ordet **Klar** visar att den kopplade övningen fått rätt svar i den här projektkopian. Elever kan själva ändra filer och steg. Använd uppgifterna som stöd för samtal.

Använd olika webbläsarprofiler för lärare och elever. Uppgifter, lokala kopior, historik, framsteg och inställningar kan vara åtkomliga för andra i samma profil. Elevkoder kan gå att koppla till en person. Undvik namn och röster i försöket. Hämta viktiga projektfiler före utloggning, särskilt på enheter där profiler rensas. Kontrollera skolans lösning för filbyte utan nätverk före passet.

### Tillgänglighet

Öppna **Arkiv → Tillgänglighet**. Välj hög kontrast, större text och knappar i menyer och lektioner, minskad rörelse eller bildstöd. Bildstöd visar tonerna, anslagen och deras placering i tid. Det kan ge ledtrådar till rätt svar och kan slås av för enskilda övningar. Inställningarna stannar i profilen.

Använd Tab från sidans början för att hoppa till tidslinjen, uppspelning eller tillgänglighet. Enter markerar ett klipp, Skift + piltangent flyttar markeringen, F2 öppnar redigering av toner eller inspelat ljud. Vissa moment, exempelvis att rita kurvor, kräver fortfarande pekdon eller pekskärm. Prova relevanta hjälpmedel och de faktiska elevdatorerna inför start.

## Studio och musikskola

### Börja med en loop eller ett eget ljud

Välj **Arkiv → Nytt projekt → Skapa nytt**. På bredare skärmar öppnas ljudbiblioteket med **Loopar** valt. På mindre skärmar eller när steg-för-steg-guiden är öppen kan du välja **Hitta loopar**. Lyssna med ▶ och klicka på loopens namn eller dra den till den tomma tidslinjen. Du kan också börja med att spela synth, spela in rösten eller importera ljud. Välj **Beat** i vänsterkanten för att bygga en egen rytm i trummaskinen.

Verktygen finns längs vänsterkanten. **Ljud** visar och döljer biblioteket till höger. Längst ned hittar du uppspelning, inspelning och tempo. Första gången du öppnar Najad Studio visas ett tomt projekt. Vid nästa start öppnas ditt senast sparade lokala projekt. Du kan välja **Arkiv → Öppna exempellåt** för att utforska *Midnattsljus*.

### Musikskola

Välj **Skola** till vänster. Välj årskurs eller **Alla**. Varje årskursgrupp har åtta övningar. De 24 övningarna går från puls, melodi och klang till motakt, ackord, intervall och synkoper. Lyssna på förebilden. Markera rytmsteg eller välj ett svar och tryck på **Kontrollera svar**. Vid fel får du en ledtråd och kan försöka igen. Efter ett rätt svar kan du lägga in exemplet i låten vid spelhuvudet.

Avklarade övningar sparas för den lokala webbläsarprofilen och är gemensamma för alla som delar den profilen. **Börja om** nollställer framstegen. De två guidade låtbyggena i elevläget finns kvar under **Öva**.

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

Upp till 12 versioner per låt delar på högst 96 MiB ljud i historiken. Oförändrade inspelningar lagras en gång för dessa versioner. När utrymmet fylls kan äldre versioner försvinna, även namngivna. En enskild version med mer ljud än så ryms inte. Historiken stannar i samma webbläsarprofil och följer inte med i en exporterad projektfil. Hämta därför viktiga versioner som separata **.najad**-filer, särskilt på delade eller centralt rensade skoldatorer.

## Verktyg från 0.8

### Förenklat elevläge

Klicka på ryggsäcken **Elevläge** uppe till höger. Om det redan finns musik på tidslinjen kan du välja **Börja i ett nytt projekt**. Den tidigare låten finns kvar i Mina projekt. I **Öva** bygger du först en låt med beat, bas och melodi. Lyssna på delen för att låsa upp nästa övning, där du bygger en refräng med piano, melodi och beat. Övningarna lägger till riktiga spår vid slag 1 respektive 9. Befintliga spår ligger kvar. Välj **Ångra** om du råkar lägga till fel ljud.

Byt mellan övningarna med listan högst upp. **Avsluta elevläge** visar hela verktygsuppsättningen igen. Valet sparas i webbläsarprofilen och påverkar inte projektfilen. Eleven kan själv byta läge.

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

## Verktyg från 0.7

### Prova lektionsuppgiften Sista bussen

Öppna **Arkiv → Öppna projekt** och välj `Sista-bussen.najad`. Exempelfilen distribueras separat från webbpaketet. Eleverna får åtta takter med trummor, piano och bas. Uppgiften är att ge refrängen en egen karaktär trots att ackorden är samma som i versen. Den går att genomföra med enbart Chromebookens tangentbord och hörlurar.

### MIDI-keyboard och trummor

1. Anslut ett USB-keyboard. Öppna **Spela instrument**, Beatmaker eller ett befintligt notklipp. Klicka på **MIDI** längst ned i instrumentfönstret. [Chrome begär tillstånd för MIDI](https://developer.chrome.com/blog/web-midi-permission-prompt). Använd samma HTTPS-adress som vid installationen eller lokal provkörning via localhost.
2. Välj ingång om det finns flera enheter. Spela fritt, använd steginmatning eller tryck på **Spela in** och vänta ut inräkningen. Vid inspelning sparas tonernas längd, anslagsstyrka och samtidiga toner. Sustainpedalen förlänger tonerna tills pedalen släpps. Välj **Lägg till i låten** eller **Spara ändringar**.
3. I Beatmaker styr noterna 35 och 36 bastrumman, 38 och 40 virveln, 39 handklapp, 42 och 44 stängd hi-hat och 46 öppen hi-hat.
4. Dra ur enheten eller tryck på urkopplingsknappen för att avsluta. Lyssningen avslutas när instrumentfönstret stängs. Om behörighet saknas kan du fortfarande spela med skärmtangenter eller bokstavstangenter. Studion kan läsa MIDI från ett keyboard och från filer samt exportera MIDI-filer. MIDI-utgång till hårdvara och SysEx stöds inte.

### Låtstruktur och textstudio

- Välj **Form** till vänster. Lägg till exempelvis Intro, Vers, Refräng och Outro. Varje del börjar efter den föregående. Välj namn, färg och antal takter. En låt kan ha upp till 64 delar med 1–64 takter i varje.
- Dra i handtaget eller använd pilarna för att flytta en del. Med **Flytta och duplicera även klipp och automation** aktiverat redigeras alla spår samtidigt. Klipp som korsar en gräns delas. Ångra med Ctrl + Z efter att du stängt fönstret. Vid enbart namnbyte, ändrad längd eller borttagning av en markering ligger ljudet kvar. Låtens ljudlängd styrs av klippen.
- Klicka på en färgad markering ovanför taktlinjalen för att gå till början av delen. Använd upprepningssymbolen för att välja delen som loopområde. Klicka sedan på Spela.
- I **Text** kan du skriva en allmän låttext eller egna rader och ackord per del. Kryssa i **Följ låten** för att visa aktuell del under uppspelning. När du börjar skriva slutar texten att växla automatiskt. Ackorden i textstudion är text. Använd **Ackord** för att skapa ett klingande ackordspår.
- **Anteckningar** gäller hela låten. **Hämta allt som textfil** sparar text, ackord, taktnummer och anteckningar. Allt ingår också i projektfilen.

### Mastering

Klicka på **Master** vid huvudvolymen eller välj **Exportera → Välj mastering**. Välj Balanserad, Pop, Varm, Dans eller Tal. Provlyssna på upp till åtta takter från markören. Växla mellan Före och Efter medan musiken spelar och justera styrkan. **Använd mastering** sparar profilen i låten. Stäng av mastering i samma fönster för att återgå till originalmixen.

Profilerna använder EQ, kompressor och mjuk toppbegränsning på stereomixen. **Automatisk nivå vid WAV-export** justerar den färdiga filens högsta samplingsvärde mot −1 dBFS med högst 12 dB höjning. Detta är toppnormalisering. Det garanterar inte samma upplevda ljudstyrka mellan låtar. Uppspelningen i studion inkluderar profilen, medan den slutliga nivåjusteringen sker först vid export.

### Skapa, lämna in och kommentera en egen uppgift

1. **Läraren** öppnar en befintlig låt, en projektmall eller ett nytt tomt projekt. Välj **Arkiv → Lärarverktyg**. Fyll i namn, mål, tid och upp till tolv steg. Med **Spara uppgift** kan du öppna Uppgift och prova elevvyn.
2. Välj **Spara och hämta elevkopia**. Filen innehåller alla använda spår, inspelningar, låttexter och anteckningar. Kontrollera innehållet innan du delar den. Elevens reflektion, tidigare återkoppling och avbockningar tas bort i elevkopian. Utgå från din egen förlaga för att undvika att en elevs musik eller röst delas med andra.
3. **Eleven** öppnar filen via **Arkiv → Öppna projekt**. En ny lokal låt skapas vid varje import. Fortsätt arbetet från **Projekt** nästa gång. Under **Uppgift** kan eleven bocka av steg, skriva en reflektion och välja **Hämta elevsvar**. Ge filen ett särskiljande namn innan den lämnas in.
4. **Läraren** öppnar elevsvaret, lyssnar på låten och väljer **Lärarverktyg → Återkoppling**. Skriv en kommentar och välj **Spara och hämta med återkoppling**. När eleven öppnar den returnerade filen visas kommentaren i uppgiften.

Alla steg fungerar med lokala filer. Överför filerna med kommunens valda metod, exempelvis ett USB-minne där det är tillåtet. Inga filer skickas automatiskt. Lärarverktygen är tillgängliga för alla användare och har ingen inloggning eller behörighetskontroll.

## Verktyg från 0.6

### Börja med en projektmall

Klicka på **Mallar** till vänster eller **Arkiv → Projektmallar**. Varje val skapar en ny lokal låt med färdiga spår och tre steg. Klicka på ett steg för att bocka av det. Välj **Till studion** och öppna listan igen med **Uppgift** längst ned i tidslinjen. Avbockningarna sparas med låten och följer med i projektfilen.

| Övning | Tid | Mål |
| --- | --- | --- |
| Bygg ett beat | 15 min | Skilj på puls och rytm i Beatmaker. |
| Fyra popackord | 20 min | Jämför två sätt att spela samma följd. |
| Sjung en refräng | 25 min | Spela in en egen sång över ett komp. |
| Berätta med ljud | 20 min | Mixa berättarröst, musik och miljöljud. |
| Vers och refräng | 30 min | Skapa kontrast mellan två låtdelar. |
| Mixa en ensemble | 30 min | Arbeta med grupper, panorering och reverb. |

### Sångstudio

1. Använd hörlurar och placera markören. Välj **Sång → Spela in sång** och tillåt mikrofonen. Klicka på fyrkanten för att avsluta tagningen. Sångstudion öppnas igen. Du kan också välja ett ljudklipp i projektet eller importera en fil.
2. Välj **Ren röst**, **Pop**, **Varm**, **Rymd** eller **Tal**. Välj rätt tonart eller **Kromatisk** för närmaste halvton. Öka tonhöjdskorrigeringen för större förändring. Ställ ned den till noll för tal. Brusgrinden dämpar svaga partier mellan orden. För hög nivå kan klippa bort svaga stavelser.
3. Klicka på **Bearbeta röst** och jämför **Före** med **Efter**. Ställ om reglagen och bearbeta igen vid behov. **Använd sång** ersätter det valda klippet eller skapar ett nytt spår om du importerade en fil direkt i sångstudion. Ångra med Ctrl + Z. Gör gärna en projektkopia om du vill behålla flera versioner.

Bearbetningen görs lokalt i mono efter inspelningen. Använd en ensam röst utan komp i mikrofonen. Vibrato, flera samtidiga toner och starkt bakgrundsljud kan ge hörbara fel. Brusgrinden separerar inte rösten från störningar medan du sjunger. Effekterna ryms inom klippets längd. Använd högst fem minuter ljud per klipp.

### Ackordverktyg

Välj **Ackord**. Klicka på en ackordruta för att lyssna och på plus för att lägga till. Prova gärna **C – G – Am – F** i C-dur. Förslagen ersätter följden i verktyget. Varje ackord får en takt. Använd pilarna för att flytta och papperskorgen för att ta bort en takt. Tonart, fyrklanger och vändning gäller nya ackord. Instrument och spelsätt gäller hela följden.

Välj **Lyssna på följden** och sedan **Lägg till ackordspår**. Följden börjar vid spelhuvudet. Dubbelklicka för att redigera noterna i pianorullen. Du kan skapa flera klipp för längre följder. Ett klipp rymmer åtta takter eller sex i 5/4.

### Tidslinje och spårgrupper

- Dra en ruta från en tom yta på ett spår. Lägg till eller ta bort enskilda klipp med Skift + klick. Ctrl + A markerar alla. Esc avmarkerar.
- Dra markerade klipp tillsammans längs tidslinjen eller använd Skift + vänsterpil eller högerpil. S delar markerade klipp vid markören. Delete tar bort hela markeringen.
- Ctrl + C kopierar och Ctrl + X klipper ut. Klicka i taktlinjalen och använd Ctrl + V för att klistra in på de ursprungliga spåren med samma inbördes avstånd. Klipp kan överlappa. Urklippet är lokalt för den öppna låten. Ctrl + D duplicerar direkt efter markeringen och flyttar efterföljande klipp på berörda spår.
- Klicka på **Spår** ovanför spårnamnen eller använd Ctrl + G. Välj minst två spår, döp gruppen och klicka på **Gruppera**. Pilen fäller ihop gruppen och namnet markerar dess klipp. M, S och volymreglaget påverkar hela gruppen under uppspelning och vid WAV-export. Spårens egna reglage finns kvar. Använd **Spår → Lös upp** för att skilja spåren åt.

### På enklare Chromebooks

Studion återanvänder ljud för likadana notmönster och förbereder bara klipp som ingår i uppspelningsområdet. Biblioteksljud och beräknade mönster har 32 MiB cache. Egna inspelningar har 56 MiB på enheter som rapporterar högst 2 GB minne och annars 104 MiB. Större enskilda ljud avkodas på nytt vid behov. Uppspelning, redigering och export behöver dessutom eget arbetsminne. På enheter som rapporterar högst fyra logiska processorer eller högst 4 GB minne uppdateras spelhuvudet mer sällan. Ljudet följer fortfarande ljudklockan.

Testa den avsedda skolmodellen och elevprofilen med nätverket avstängt. Öppna en mall, spela in, använd sångstudion, spara en projektfil och prova att starta om enheten och exportera WAV. Börja med korta tagningar om minnet är begränsat.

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
2. Välj längd i taktmenyn. Nya klipp är två takter långa från början. Maxlängden är åtta takter och 32 fjärdedelar, alltså sex takter i 5/4. Varje klipp rymmer 512 toner. Använd flera klipp för längre låtar.
3. Klicka på **Spela in** i instrumentpanelen. Den röda knappen längst ned i huvudfönstret används för mikrofon. Vänta en takt om **Inräkning** är på. Spela med bokstäverna på klaviaturen, exempelvis A, S och D. Pekskärm och mus fungerar också. Håll ned flera tangenter för ackord. Andra spår spelas som komp från startpunkten.
4. Avsluta med mellanslag eller låt tagningen nå slutet. **Auto-kvantisera** anpassar både start och längd till rutnätet. Annars behålls din tajming. Tagningen läggs ovanpå tidigare toner och kan ångras i ett steg.
5. Klicka på **Lägg till i låten** eller **Spara ändringar**. Då följer klippet med i den lokala autosparningen. Ändringar inne i instrumentpanelen är ett utkast tills du har bekräftat dem.

### Redigera toner

Klicka för att rita, dra för att flytta, dra i högerkant för att ändra längd och dubbelklicka för att radera en ton. Skiftklick markerar flera toner. Ctrl + A markerar alla toner i klippet. Ändra styrka och längd, använd piltangenterna för att flytta markeringen och Ctrl + D för att duplicera. Med **Kvantisera** flyttar du anslag till närmaste steg i vald upplösning, från 1/32 till 1/4. Utan markering påverkas alla toner.

### Bygg ett beat

Välj **Lägg till spår → Trummaskin**. I Beatmaker kan du börja med ett färdigt beat eller en tom takt. Klicka på **Lyssna** och dra över rutorna medan loopen går. Använd **Accent** eller skiftklick för ett starkare slag. Justera swing, byt trumljud i radens meny eller tysta raden. **Kopiera till nästa takt** ersätter nästa takt. Prova att ändra de sista slagen i kopian. Valda radljud följer med när du byter trumset. Välj **Trumset** på en rad för att återgå till det nya setets ljud.

### Mixa

Öppna **Mixer** i vänsterkanten och spela låten. Varje spår har nivåmätare, volymregel, panorering, M för tyst och S för solo. Dubbelklicka på panoreringen för att återställa den till mitten. Master styr hela mixen. Vid många spår kan du rulla i sidled eller använda pilarna i mixerns överkant.

Välj **Fx** på en kanal och öppna **Inställningar** under effekten. Alla sex effekter har två egna reglage utöver mängden, exempelvis ekotid och återkoppling för delay, eller bas och diskant för EQ. **Flytta upp** ändrar ordningen i kedjan. Lyssna på spåreffekterna från huvudfönstret. Klaviatur och förlyssning i instrumentpanelen spelar själva instrumentet.

## Kom igång i studion

- Första gången kan du direkt välja **Hitta loopar**, **Spela synth**, **Spela in röst** eller **Importera fil**. Välj **Arkiv → Nytt projekt** när du vill börja på en ny låt.
- Öppna **Ljudpaket** i ljudbiblioteket. Lyssna på ett paket med uppspelningsknappen, klicka på namnet för att se enskilda stämmor eller på **+** för att lägga in alla fyra på varsitt spår. Ångra tar bort hela tillägget.
- Välj **Lägg till spår**. Välj ett instrument och prova att spela med mus, pekskärm eller bokstäverna på tangenterna. Du kan spela ackord. Justera volym och klang för klippet. Oktav flyttar det spelbara området. Klicka på rutorna i pianorullen för att rita toner. Rulla uppåt eller nedåt för att se fler toner.
- Slå på **Steginmatning** för att skriva in toner i tur och ordning. Välj längd i notmenyn. Den markerade kolumnen flyttar sig framåt efter varje ton. Efter sista steget börjar inmatningen om från början. Med detta läge av kan du provspela utan att lägga till toner. **Lyssna** spelar mönstret och **Lägg till i låten** skapar klippet.
- Dra det turkosa bandet ovanför taktnumren eller justera ändarna. Då aktiveras upprepning. Du kan också använda piltangenterna när ett av handtagen har fokus. Ändra steglängden vid magneten. Under **Redigera** kan du välja markerat klipp eller hela låten. Området sparas i projektet. Slå på upprepning med loopknappen när du öppnar igen. Mikrofonen spelar in i en följd och WAV-exporten omfattar hela låten.
- Under **Inställningar** kan du välja 2/4, 3/4, 4/4, 5/4 eller 6/8. Tempot räknas i fjärdedelar per minut. Befintliga klipp behåller sin längd. Tonartsvalet flyttar melodiska notklipp från C-dur eller A-moll till den valda tonarten. Det ändrar inte skalsteg mellan dur och moll. Trummor, inspelningar och färdiga ljudfiler transponeras inte.
- Klicka på **Fx** på ett spår. Lägg till reverb, delay, EQ, distortion, kompressor eller chorus. Effekterna läggs efter varandra i vald ordning. Prova reglagen medan låten spelas och jämför med avstängningsknappen. Effekterna sparas i projektet och hörs i WAV-exporten. Uppspelningen stannar vid sista klippet. WAV-exporten tar som standard med hörbar efterklang och eko i upp till tio extra sekunder.

## Ljudbiblioteket

Biblioteket innehåller 884 val och 36 fyrspårspaket. Samma ljudfil kan ingå i flera instrument eller mönster. De 822 lokala ljudfilerna består av 85 tidigare ljud, 39 ljud från Sonic Pi, 522 ljud från Audio Tools, 140 inspelningar för Versilians instrument och 36 egna syntetiserade toner för Najads nya instrument.

- **Loopar** innehåller 328 val. Där ingår bland annat 75 ljudloopar och 73 effektvarianter från Audio Tools samt 144 redigerbara stämmor. Angivet BPM på en inspelad loop är originaltempot. Tonarter visas där uppgift finns. Låten byter inte automatiskt tonart för att passa en loop.
- **Instrument** innehåller 62 melodiska instrument och åtta trumset. Klicka på ett namn för att rita toner eller slag. Välj **Exempel** för att börja med en fras. Dra namnet direkt till tidslinjen för att sätta in exempelfrasen. Dubbelklicka på ett notklipp för att byta instrument.
- **Enstaka** innehåller 486 enskilda ljud. Sök på exempelvis *virvel*, *klocka* eller *snare*. Under **Alla kategorier** finns filter för instrumentfamilj. Hjärtat sparar en favorit i webbläsarprofilen.

### Bygg ett komp

Välj **Loopar** och sök efter *Norrsken*. Klicka på vart och ett av de fyra namnen utan att flytta spelhuvudet. Spela upp låten och tysta ett spår i taget. Försök ersätta melodin med en egen genom att dubbelklicka på klippet. Prova även *Skymning*, *Gläntan*, *Kajljus*, *Lördagsfunk*, *Drivis*, *Solregn*, *Arkadhall*, *Horisont*, *Karusell*, *Morgonbris* och *Stadspuls*.

## Första övningen

- Välj **Arkiv → Öppna exempellåt → Öppna** och tryck på **Spela** eller mellanslag för att lyssna på *Midnattsljus*. Använd **M** för att tysta ett spår eller **S** för att lyssna enbart på det spåret.
- Klicka på tidslinjens linjal för att välja startpunkt. Dra ett ljud till ett spår, eller klicka på ljudnamnet för att lägga det på ett nytt spår.
- Dubbelklicka på ett notklipp eller välj **Lägg till spår** för att skapa en egen melodi eller ett trumkomp. Välj takt 1 eller 2 och klicka på rutorna. Klicka på tangenterna till vänster för att provlyssna.
- Flytta ett klipp genom att dra det. Trimma i kanterna, dra en loops högerkant för att upprepa den eller dela med saxen. Stäng av magneten för fri placering.
- Klicka på den röda inspelningsknappen. När mikrofonen har tillåtits spelas kompet samtidigt. Najad tar hänsyn till uppspelningens schemaläggning och webbläsarens rapporterade utgångsfördröjning. Mikrofon, ljudkort och headset kan ge ytterligare fördröjning. Stoppa med fyrkanten. Ett mikrofonspår skapas automatiskt om du inte redan markerat ett sådant.
- **Arkiv → Spara projektfil** ger en redigerbar `.najad`-fil. **Exportera → WAV** ger en färdig ljudfil med spårens volym, panorering, tystning och solo.

## Skydda elevernas arbete

Låtarna autosparas var för sig i IndexedDB i aktuell webbläsarprofil. Elever som delar samma profil kan se varandras projekt. Använd separata elevprofiler. Spara alltid en separat projektfil före datorbyte eller utloggning. Om kommunen rensar profildata kan både projekt och offlinelagring försvinna. Även Hämtade filer kan omfattas av rensning. Använd därför skolans godkända lagringsplats för säkerhetskopior.

En projektfil innehåller hela källfilerna för de använda inspelningarna, även om man trimmat bort en del i tidslinjen. Bibliotekets fasta ljud refereras med namn och ingår i appens offlinepaket. Om bara den färdiga mixen ska delas, välj WAV.

## Kontrollera på skolans enklaste Chromebook

- Koppla från nätverket, stäng appen och starta den från appmenyn. Kontrollera att ett tidigare projekt öppnas och att även ljud som aldrig använts kan spelas.
- Spela minst åtta spår, spela in med skolans headset och bedöm synk mot metronomen. Kontrollera prestanda med en hel lektionsuppgift.
- Exportera en WAV och en projektfil. Öppna projektfilen på ytterligare en enhet med samma appversion. Kontrollera att elevens inspelning finns med.
- Kontrollera vad som händer vid utloggning och omstart. Testa först med ett övningsprojekt utan elevuppgifter.

## Omfattning

Version 0.11 stöder 50–200 BPM. Nya melodiloopar följer tempot med tidssträckning. Vid stora tempoändringar kan ljudet bli ojämnt. Trumloopar kan ändra tonhöjd med tempot. Egna inspelningar och importerade filer behåller sin hastighet. En mikrofontagning begränsas till fem minuter och WAV-export till tio minuter. Långa ljudfiler avkodas i arbetsminnet. Inspelningsfördröjning beror på enhet och ljudutrustning. Börja med korta projekt.

Realtidssamarbete och central lärarportal ingår inte i denna version.

## Bygge och tester

Använd Node 24 eller senare. Kör `npm run dev` för utvecklingsservern. Ikoner, syntljud, licenstext och ljudmodulen för tidssträckning skapas vid utvecklingsstart och vid bygge. Projektet har byggts med Node 24, npm, Vite, TypeScript och React. Web Audio API sköter mix och uppspelning. Tonberäkningarna finns i `src/pattern.ts` och Waveform Playlist Core används för vågformer. Gränssnitt, projektmodell och mönstereditor är egna.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
node tools/cold-start.mjs
node tools/studio.mjs
node tools/performance.mjs
node tools/production.mjs
node tools/classroom.mjs
node tools/school.mjs
node tools/stage.mjs
node tools/stretch.mjs
node tools/harbour.mjs
node tools/pilot.mjs
node tools/bench.mjs
node tools/bench.mjs --large
node tools/bench.mjs --large --production
```

GitHub Actions är konfigurerat för två parallella jobb vid push till main och pull requests. Båda bygger med Node 24. Lokalt används Chrome med tillfälliga testprofiler. Kör mot det färdiga bygget.

- `npm test` kör de Node- och Chromeprov som anges i [package.json](package.json). Där finns hela listan i körordning. Bland de senare proven finns `beat120.test.mjs`, `pilot122.mjs`, `review123.mjs`, `file130.mjs`, `mic130.mjs`, `pilot130.mjs`, `save131.mjs` och `pilot131.mjs`. Det första jobbet kör även `cold-start.mjs`, `stage.mjs` och `stretch.mjs`.
- `npm run test:studio` kör det andra jobbets klassrums-, studio- och belastningsprov. Se [kvalitetskraven](KVALITETSKRAV.md) för alla delprov. Uppgradering från tidigare version provas lokalt med det äldre bygget.

Testet i `stage.mjs` provar MIDI-filer, notredigering och utskriftsvy, stämning med en testton, inspelning, förstärkare och elevläge. Testet i `stretch.mjs` mäter både tonhöjd och längd i WAV-filer och kontrollerar bortklippning och tystnad. Biblioteken midi-file, abcjs och Signalsmith Stretch distribueras lokalt. Licenser finns i `dist/licenses.txt`.

Testet i `harbour.mjs` stänger av nätverket och testservern, öppnar studion igen och provar direktstart med loopar, de tio ursprungliga övningarna, de nya ljudpaketen, separat körspår och versionshistoriken. Det jämför återställda projekt inklusive ljud byte för byte. En simulerad testton används för körstämman.

Testet i `pilot.mjs` använder två rapporterade processorer och ett fönster på 1024 × 650. Efter avstängning av nät och server provar det hjälpinställningar, pilotkontroll, guide, sex lektionsfiler, de 14 nya övningarna, elevsvar och återkoppling. Provfilerna hamnar i `checks/pilot`. Kör `node tools/pilot.mjs --publish` för att avsiktligt återskapa filerna i `pilot`. För uppdateringstestet, packa upp den gamla webbversionen i `checks/version-0117` och kör `node tools/upgrade.mjs 0.11.7`.

Skoltestet kontrollerar simulerad MIDI, låtdelar, text, mastering, elevsvar och återkoppling. Det skapar även uppgiften i `checks/Sista-bussen.najad`. Med `--production` provar belastningstestet dessutom aktiverad mastering, låtdelar och följande text med två rapporterade logiska processorer.

Klassrumstestet kontrollerar sångbearbetning med en testton, mikrofon, ackord, alla sex mallar, flermarkering, gruppmix, sparande och återöppning offline. Belastningstestet använder upprepade mönster i en importerad låt med 64 eller 144 klipp i Chrome med fyrdubblad CPU-bromsning. Kör ett test i taget. Använd `node tools/bench.mjs --large --production --runs=3` för att mäta första uppspelningen och omspelning från början i tre separata profiler. Lägg till `--baseline` för att jämföra med 0.13.0 i `checks/version-0130`. För en äldre jämförelse med 0.5 i `checks/version-05` finns `--old`.

`clickToStartMs` mäter från klick till att ljudmotorn ber den första ljudkällan starta. `clickToSignalMs` mäter till den första avläsningen med signal i studions stereomätare. `clickToPauseMs` mäter till att knappen byter namn. `playMs` inkluderar även testverktygets väntan. Ingen av tiderna mäter ljudfördröjningen fram till hörlurarna. Prova biblioteket separat med `node tools/library117.mjs --measure` och lägg till `--old` för samma prov på 0.11.6. För att jämföra vågformer och klippredigering med 0.11.7 kör du `node tools/memory118.mjs` med och utan `--old`.

### Ljudkällor och underhåll

Ljuden från [Phazite Sounds](https://github.com/august-byrne/phazite-sounds/tree/fc8450d7f43b1bebccc4c37e674318c20ae4bc19/pack), [Audio Tools](https://audiotools.com.ar/samplepack/), [Versilian Community Sample Library](https://github.com/sgossner/VCSL) och [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) har publicerats under CC0. Se `public/pack/sources.json`, `public/pack/LICENSE.txt`, `public/sounds/sources.json` och `dist/licenses.txt`. Egna notmönster finns i `src/music.ts`, `src/bank.ts` och `src/coast.ts`. `tools/synthesize.mjs` genererar de nya WAV-filerna vid bygge utan externa ljudkällor.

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
