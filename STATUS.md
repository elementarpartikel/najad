# Najad Studio 0.12.0

**Version för klassrumspilot.** Öppna [Najad Studio](https://najad-studio.netlify.app/) i Chrome. Kontrollera versionsnumret i installationen och vänta på **Redo offline** innan wifi stängs av.

## Klart

- 884 biblioteksval och 822 lokala ljudfiler. Sök på Sonic Pi under Alla för att hitta de 39 nya CC0-ljuden, åtta redigerbara komp och två trumset. [Källor](public/sonic/sources.json).
- Beatmaker har rytmverktyg, Mina beats och Trummix. Rytmbanken delas mellan låtar i en profil. En projektfil bevarar använda slag och egna ljud. Äldre appar kan sakna stöd för nya ljud och panorering.
- Tre underagenter arbetade med ljud, redigering och oberoende offlineprov. [Fyndregistret](FYND.md) tar upp N-010 till N-014. Se [granskningen](GRANSKNING.md), [besluten](BESLUT.md) och [kvalitetskraven](KVALITETSKRAV.md).
- Bygget, `npm test` med 29 Node-prov samt webbläsarprov och hela `npm run test:studio` är godkända. Uppgradering från 0.11.9, kallstart utan nät, scen och tidssträckning är kontrollerade lokalt i Chrome. Beatmaker klarade även `node tools/class120.mjs --slow` med två rapporterade kärnor, fyrdubblad CPU-broms och 1024 × 650 pixlar.
- `Najad-Studio-0.12.0-webb.zip` är verifierat mot `dist` (848 filer). `Najad-Studio-0.12.0-klassrum.zip` innehåller aktuell guide och sex lektionsfiler.

## Återstår inför klassrumspilot

1. Kontrollera skolans enklaste Chromebook med elevprofil, mikrofon, hörlurar och en verklig fil i appen Filer. Prova Skriv över efter minst tio sekunder, nekad behörighet och Spara som. Testerna hittills använder Chromes privata filsystem. Kontrollera Mina filer utan nät och prova även en monterad skolenhet om den används. Kontrollera att en bakgrundsflik återkommer till rätt låt när Chrome har frigjort minne.
2. Efter installation och beskedet Redo offline, stäng alla fönster, stäng av wifi och starta om enheten. Spela in, byt låt, öppna igen och exportera. Kontrollera också vad som händer vid utloggning och när lagringsutrymmet är litet.
3. Prova lång inspelning, fysiskt MIDI-instrument, hög ljudbelastning och jämför instrumentklangen vid förlyssning med WAV i hörlurar. Förlyssningen följer samma filterekvation som exporten. En liten nivåskillnad kvarstår i 48 kHz-provet. Lyssna även efter skarvar i tempoanpassade loopar.
4. Mät första spelningen och minnesbelastningen i en verklig elevprofil med många unika ljud. Gränsen 256 MiB gäller enbart egna ljud i projektet. Prova snabba ackord, fokusbyte, viloläge och sista tonen före automatiskt stopp. En händelse som levereras efter att tagningen stängts kan fortfarande utebli.
5. Lyssna på Reverb vid växling, borttagning och återinsättning. Prova särskilt spår som blandar mono och stereo samt omordning av flera effekter, eftersom de använder tidigare hantering.
6. Prova att spara ett beat i en låt och använda det i en annan. Testa ett eget trumljud, trummix och återöppning från projektfil. På 1024 × 650 kan nederdelen i trummixen kräva rullning. Kontrollera vad som händer med Mina beats när skolans profil loggas ut.

Se [GitHub Actions](https://github.com/elementarpartikel/najad/actions) för testresultat per tidigare incheckning.
