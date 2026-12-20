# Arbete i Najad Studio

Läs [PROJEKTPLAN.md](PROJEKTPLAN.md), [STATUS.md](STATUS.md) och de delar av [ARKITEKTUR.md](ARKITEKTUR.md) som gäller uppgiften. Svara på svenska. Bevara användarens lokala arbete. Kontrollera arbetskatalogen innan du börjar. Git HEAD kan ligga flera versioner efter arbetskopian.

## Huvudagentens ansvar

- Ta ansvar för planering, samordning, arkitektur, slutprov och leverans. Användaren behöver bara tala med huvudagenten.
- Vid större förändringar och granskningar ska du använda underagenter. Välj relevanta områden, exempelvis ljud och MIDI, lagring och versionshistorik, offline och prestanda, redigering och tillgänglighet eller musikverktyg. En mindre isolerad ändring kan hanteras direkt.
- Ge varje underagent ett avgränsat mål, tillåtna filer, beroenden, ett motprov och ett sätt att redovisa resultatet. Fördela läsning och oberoende tester parallellt. Låt en person i taget ändra en gemensam fil. Fördela egna portar och separata byggkataloger om testbyggen måste köras samtidigt. Bara huvudagenten bygger gemensam `dist`.
- Låt en annan agent än författaren kritiskt granska betydande ändringar. Be granskaren försöka motbevisa felbeskrivningen, identifiera möjliga följdfel och prova att den tidigare fungerande vägen finns kvar. Vid behov gör en separat verifierare ett nytt försök utan att få lösningen i förväg.
- Acceptera en rättning först efter egen kontroll av kod, berörda flöden och provresultat enligt [KVALITETSKRAV.md](KVALITETSKRAV.md). Om underagenter saknas, dokumentera att oberoende granskning återstår. Hitta inte på verifiering.
- Dokumentera avvägningar i [BESLUT.md](BESLUT.md), bekräftade fynd och motprov i [GRANSKNING.md](GRANSKNING.md) samt aktuellt läge i [STATUS.md](STATUS.md). Beskriv kort kvarstående risker för användaren.

## Granskning från 0.11.9

Fördela följande roller efter behov. En agent kan ha flera roller, men författaren till en ändring får inte vara dess enda granskare.

1. Arkitekturgranskaren identifierar gemensamma orsaker, ägare till data och regler som riskerar att skilja sig mellan delsystem. Beskriv vilka normala arbetsflöden som måste bevaras.
2. Felgranskaren försöker framkalla fyndet på den sparade utgångsversionen och skiljer testfel från produktfel. Notera version, miljö, reproduktion och konsekvens för användaren.
3. Testutvecklaren lägger till ett reproducerbart prov. För kombinationsfel sparas frö, antal steg, felande steg och en kort följd som återskapar felet. Behåll fasta prov för kända fel även om de hittades med slumpade följder.
4. En oberoende granskare prövar en alternativ förklaring, ett normalt fall och minst ett angränsande gränsfall. Kör om jämförelsen eller kontrollera med en annan metod. Ange vad som faktiskt prövades och vad som endast lästes.
5. Prestandagranskaren kontrollerar berörda resursgränser, uppspelning och offline i en enklare testprofil. Kör tidskänsliga prov ett i taget. Huvudagenten kontrollerar ändringar och prov på slutbygget.

Använd [fyndregistret](FYND.md). Ge varje bekräftat fynd ett stabilt id och en huvudklass. Återöppna samma id om samma fel återkommer. Ge en ny mekanism ett eget id och ange sambandet med tidigare fynd. Uppdatera status, prov, motprov och kvarstående osäkerhet. Vid osäker orsak får fyndet stå som under utredning. En misstanke eller ett omprov räknas inte som ett nytt bekräftat fel. Sammanfatta nytillkomna, återöppnade och kvarstående fynd i versionsgranskningen.

## Ramar

Najad ska fungera helt offline efter installation på enklare Chromebooks. Skydda användarnas arbeten, tillgängligheten och möjligheten att läsa äldre projekt. Använd testprofiler och syntetiskt innehåll, aldrig riktiga användarfiler i automatiska prov. Lägg inte till driftberoenden till externa tjänster. Dokumentera källa och licens för varje nytt ljudpaket.

Publicera endast på uttrycklig begäran. Håll ändringar lokala tills dess. En push kan utlösa en automatisk driftsättning. Lägg aldrig med personliga projekt, tillfälliga testprofiler, nycklar eller personuppgifter.
