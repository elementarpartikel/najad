# Tekniska beslut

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
