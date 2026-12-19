# Projektplan för Najad Studio

Najad ska ge kommunens elever en kostnadsfri, svenskspråkig musikstudio. En elev ska kunna börja med ett färdigt ljud, skapa en egen låt och lämna över en spelbar fil utan konto. Lärare ska kunna dela uppgifter och ge återkoppling med lokala filer.

## Prioriteringar

1. Bevara elevarbete. Ett byte av låt, en misslyckad skrivning eller en uppgradering får aldrig tyst skriva över fel projekt.
2. Gör offline stabilt även på en enklare Chromebook. Installation, uppdatering och reparation av saknade resurser kräver tillgång till servern. Därefter ska redigering, inspelning, ljudbibliotek, övningar, sparning och export fungera utan nät.
3. Gör första lektionen enkel. Behåll den tomma tidslinjen och loopbiblioteket, elevläget, tangentbordsstöd och tydliga svenska besked. Utveckla Najads egen formgivning.
4. Behåll musikalisk precision i realtid och i exporter. Använd de lokala ljudkällorna och följ deras licenser.

## Nästa etapper

- **Tonartsanpassning i 0.14.0.** Prova Rain Neon följt av Marimba Groove utan nät på skolans enklaste Chromebook. Växla mellan Auto och originaltonart, lyssna på skarvar och kontrollera att samma inställningar finns kvar när låten öppnas på nytt. Prova även en äldre låt innan ni väljer att anpassa den.

- **Klassrumsprov i 0.13.1.** Förbered provet i Lärarverktyg → Pilot, stäng studion, stäng av wifi och prova i samma elevprofil. Prova att hämta och välja samma provfil. Prova mikrofonen om den ingår i lektionen. Hämta rapporten, rensa markören och prova separat att spara och öppna en övningsfil. Testa också efter utloggning om skolans profiler återställs.

- **Beatmaker och ljudbibliotek i 0.12.0.** Prova att en elev kan skapa en rytm, återanvända den med ett nytt trumset och lämna in en låt med ett eget trumljud utan nät. Jämför på liten skärm och med stora knappar. Se [STATUS.md](STATUS.md) för lokalt testläge.

- **Kvalitetsarbete från 0.11.9.** Följ [fyndregistret](FYND.md). Kör kombinationsproven med fasta startvärden, gör oberoende motprov och lägg till det kortaste kända exemplet på varje nytt fel enligt [kvalitetskraven](KVALITETSKRAV.md).
- **Pilot på skolans utrustning.** Följ [Pilotguiden](pilot/Pilotguide.html) i en elevprofil. Dokumentera modell, ChromeOS-version, ledigt utrymme, ljudenhet och eventuella hinder efter omstart. Använd en övningsfil utan personuppgifter.
- **Efter piloten.** Prioritera reproducerbara risker för elevens arbete och problem som hindrar lektionen. Dela upp större koddelar när tester täcker gränssnitten. Planera nya funktioner utifrån lärarnas och elevernas erfarenheter.

Aktuell version och öppna frågor finns i [STATUS.md](STATUS.md). Publicering är ett separat beslut.
