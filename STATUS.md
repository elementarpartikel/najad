# Najad Studio 0.11.9

**Version för klassrumspilot.** Denna version samlar ändringarna från 0.11.2 till 0.11.9. Öppna [Najad Studio](https://najad-studio.netlify.app/) i Chrome och kontrollera att installationsrutan visar **0.11.9** och statusen **Redo offline** innan du stänger av wifi.

## Klart

- Tre underagenter och huvudagenten använde det nya arbetssättet med reproduktion, oberoende motprov och gemensam slutkontroll. [Fyndregistret](FYND.md) skiljer äldre produktfel från följdfel och problem i testerna. Se även [granskningsrapporten](GRANSKNING.md) och [besluten](BESLUT.md).
- Rättat tidsättningen av köade instrumenthändelser, avrundningen vid punkter i automationskurvor och växlingen av Reverb på monospår. Ingen ny extern tjänst eller förändring av projektformatet.
- Två nya kombinationsprov kontrollerar låtdelar, fri delning, ångra och gör om, projektbyten, omladdning och sparat innehåll. Separata prov kontrollerar inspelning och effekter.
- Bygget, hela `npm test` med 20 Node-prov och webbläsarkontroller, uppgradering från 0.11.8, kallstart utan nät, scen och tidssträckning samt hela `npm run test:studio` godkändes. [Kvalitetskraven](KVALITETSKRAV.md) beskriver körningarna.
- `Najad-Studio-0.11.9-webb.zip` är kontrollerat mot bygget i `dist` (808 filer). `Najad-Studio-0.11.9-klassrum.zip` innehåller aktuell guide och sex lektionsfiler.

## Återstår inför klassrumspilot

1. Kontrollera skolans enklaste Chromebook med elevprofil, mikrofon, hörlurar och en verklig fil i appen Filer. Prova Skriv över efter minst tio sekunder, nekad behörighet och Spara som. Testerna hittills använder Chromes privata filsystem. Kontrollera Mina filer utan nät och prova även en monterad skolenhet om den används. Kontrollera att en bakgrundsflik återkommer till rätt låt när Chrome har frigjort minne.
2. Efter installation och beskedet Redo offline, stäng alla fönster, stäng av wifi och starta om enheten. Spela in, byt låt, öppna igen och exportera. Kontrollera också vad som händer vid utloggning och när lagringsutrymmet är litet.
3. Prova lång inspelning, fysiskt MIDI-instrument, hög ljudbelastning och jämför instrumentklangen vid förlyssning med WAV i hörlurar. Förlyssningen följer samma filterekvation som exporten. En liten nivåskillnad kvarstår i 48 kHz-provet. Lyssna även efter skarvar i tempoanpassade loopar.
4. Mät första spelningen och minnesbelastningen i en verklig elevprofil med många unika ljud. Gränsen 256 MiB gäller enbart egna ljud i projektet. Prova snabba ackord, fokusbyte, viloläge och sista tonen före automatiskt stopp. En händelse som levereras efter att tagningen stängts kan fortfarande utebli.
5. Lyssna på Reverb vid växling, borttagning och återinsättning. Prova särskilt spår som blandar mono och stereo samt omordning av flera effekter, eftersom de använder tidigare hantering.

Se [GitHub Actions](https://github.com/elementarpartikel/najad/actions) för testresultat per incheckning.
