# Najad Studio 0.13.1

**Pilotversion 0.13.1, 18 december 2026.** [Öppna Najad Studio](https://najad-studio.netlify.app/) i Chrome. Kontrollera versionen under Arkiv → Installera appen. Vänta på **Redo offline** innan wifi stängs av. Om en uppdatering väntar, spara arbetet, stäng alla Najad-fönster och öppna studion igen.

## Klart

- 0.13.1 skyddar räddningsfilen när eleven återgår till en tidigare låt efter nekad eller fördröjd läsning av filkopplingen. Vid ett misslyckat försök får eleven välja fil på nytt. Provet bekräftar att de två spåren i räddningsfilen finns kvar.
- Pilot behåller bekräftelsen vid ett misslyckat rensningsförsök. Vid en samtidig ändring av provmarkören visas en varning. Filprovet kan avbrytas. Mikrofonprovet använder inspelningens inställningar, tar hänsyn till startljud och pauser och visar mätvärden i decibel.
- Offlinekontrollen väntar med klartecken under reparation. Pilot har tydligare tangentbordsfokus och bättre stöd för hög kontrast och stor text. Om ljudenheten saknas visar bland annat pianorulle och gitarrstudio ett felmeddelande.

- 884 biblioteksval och 822 lokala ljudfiler. Sök på Sonic Pi under Alla för att hitta de 39 nya CC0-ljuden, åtta redigerbara komp och två trumset. [Källor](public/sonic/sources.json).
- Beatmaker har rytmverktyg, Mina beats och Trummix. Rytmbanken delas mellan låtar i en profil. En projektfil bevarar använda slag och egna ljud. Äldre appar kan sakna stöd för nya ljud och panorering.
- I **Arkiv → Lärarverktyg → Pilot** kan läraren nu hämta en separat provlåt och välja den igen, testa mikrofonens signal och hämta en gemensam rapport efter grundkontrollen. Mikrofonen kräver ett eget knapptryck och sparar inget ljud. Gör de frivilliga proven efter omstart utan wifi. [Instruktioner](README.md#omstartsprov-på-chromebook).
- En räddningsfil kan inte ärvas av en äldre redigering efter Ångra eller ett sent sparbesked. Vid full kvot kan en verifierad räddningsfil användas för att gå vidare till nästa projekt. Försök igen läser innehållet i offlinepaketet och ersätter skadade filer.
- Förbättrad steginmatning, kontrast, ljudkontroll och rapport i Pilot. Kompressor och Reverb växlar mjukare under uppspelning. Förstärkare, distorsion och eko på trumspår med inspelningar har fått korrigerade nivåer.
- Tre underagenter arbetade med filskydd, mikrofon, offline och oberoende granskning. [Fyndregistret](FYND.md) tar upp N-064 till N-073. Se [granskningen](GRANSKNING.md), [besluten](BESLUT.md) och [kvalitetskraven](KVALITETSKRAV.md).
- Typkontroll och bygge, uppgradering från 0.13.0, kallstart utan nät och klassrumsprov är kontrollerade i Chrome på Windows. Vid provet med full omstart stängdes både Chrome och servern innan öppning utan nät. Ljudbekräftelsen var simulerad.
- Studiosviten, scen, tidssträckning, 38 Node-prov och alla webbläsarprov är godkända. Slutet av standardsviten kördes separat efter två korrigeringar av provkoden. Med 144 klipp var medianen till första mätarutslag 1,30 s mot 1,61 s för 0.13.0 i samma simulerade profil. Spridningen var stor. Se [versionsgranskningen](GRANSKNING.md) för provresultat och begränsningar.
- `Najad-Studio-0.13.1-webb.zip` är verifierat mot `dist` (848 filer). `Najad-Studio-0.13.1-klassrum.zip` innehåller aktuell guide och sex lektionsfiler. Båda arkiven är kontrollerade med SHA-256.

## Återstår inför klassrumspilot

1. Kontrollera skolans enklaste Chromebook med elevprofil, mikrofon, hörlurar och en verklig fil i appen Filer. Prova Skriv över efter minst tio sekunder, nekad behörighet och Spara som. Testerna hittills använder Chromes privata filsystem. Kontrollera Mina filer utan nät och prova även en monterad skolenhet om den används. Kontrollera att en bakgrundsflik återkommer till rätt låt när Chrome har frigjort minne.
2. Förbered omstartsprovet. Stäng alla fönster, stäng av wifi och starta om enheten. Öppna Pilot i samma profil. Kör grundkontrollen, bekräfta omstarten och prova fil och mikrofon. Hämta rapporten innan du stänger lärarverktygen. Rensa markören. Spela sedan in med testmaterial, byt låt, öppna igen och exportera. Kontrollera också vad som händer vid utloggning och när lagringsutrymmet är litet.
3. Prova lång inspelning, fysiskt MIDI-instrument, hög ljudbelastning och jämför instrumentklangen vid förlyssning med WAV i hörlurar. Förlyssningen följer samma filterekvation som exporten. En liten nivåskillnad kvarstår i 48 kHz-provet. Lyssna även efter skarvar i tempoanpassade loopar.
4. Mät första spelningen och minnesbelastningen i en verklig elevprofil med många unika ljud. Gränsen 256 MiB gäller enbart egna ljud i projektet. Prova snabba ackord, fokusbyte, viloläge och sista tonen före automatiskt stopp. En händelse som levereras efter att tagningen stängts kan fortfarande utebli.
5. Lyssna på Reverb vid växling, borttagning och återinsättning samt när flera effekter byter ordning. Kontrollera belastning och klang på spår med överlappande trummor och stereoinspelningar. De använder separata effektkedjor och komprimeras var för sig. Prova också tangentbord och skärmläsare i Beatmaker.
6. Prova att spara ett beat i en låt och använda det i en annan. Testa ett eget trumljud, trummix och återöppning från projektfil. Ett trimmat trumljud kan behålla hela originalfilen. Beskär i vågformseditorn före delning om material utanför utsnittet ska tas bort. På 1024 × 650 kan nederdelen i trummixen kräva rullning. Kontrollera vad som händer med Mina beats när skolans profil loggas ut.

Se [GitHub Actions](https://github.com/elementarpartikel/najad/actions) för testresultat per tidigare incheckning.
