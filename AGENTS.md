# Arbete i Najad Studio

Läs [PROJEKTPLAN.md](PROJEKTPLAN.md), [STATUS.md](STATUS.md) och de delar av [ARKITEKTUR.md](ARKITEKTUR.md) som gäller uppgiften. Svara på svenska. Bevara användarens lokala arbete. Kontrollera arbetskatalogen innan du börjar. Git HEAD kan ligga flera versioner efter arbetskopian.

## Huvudagentens ansvar

- Ta ansvar för planering, samordning, arkitektur, slutprov och leverans. Användaren behöver bara tala med huvudagenten.
- Vid större förändringar och granskningar ska du använda underagenter. Välj relevanta områden, exempelvis ljud och MIDI, lagring och versionshistorik, offline och prestanda, redigering och tillgänglighet eller musikverktyg. En mindre isolerad ändring kan hanteras direkt.
- Ge varje underagent ett avgränsat mål, tillåtna filer, beroenden, ett motprov och ett sätt att redovisa resultatet. Fördela läsning och oberoende tester parallellt. Låt en person i taget ändra en gemensam fil. Fördela egna portar och separata byggkataloger om testbyggen måste köras samtidigt. Bara huvudagenten bygger gemensam `dist`.
- Låt en annan agent än författaren kritiskt granska betydande ändringar. Be granskaren försöka motbevisa felbeskrivningen, identifiera möjliga följdfel och prova att den tidigare fungerande vägen finns kvar. Vid behov gör en separat verifierare ett nytt försök utan att få lösningen i förväg.
- Acceptera en rättning först efter egen kontroll av kod, berörda flöden och provresultat enligt [KVALITETSKRAV.md](KVALITETSKRAV.md). Om underagenter saknas, dokumentera att oberoende granskning återstår. Hitta inte på verifiering.
- Dokumentera avvägningar i [BESLUT.md](BESLUT.md), bekräftade fynd och motprov i [GRANSKNING.md](GRANSKNING.md) samt aktuellt läge i [STATUS.md](STATUS.md). Beskriv kort kvarstående risker för användaren.

## Välj arbetsinsats efter risk

Bedöm konsekvensen av ett fel innan du delar upp arbetet. Även en enda ändrad rad kan påverka sparade låtar. Välj minsta antal underagenter som ger rätt kompetens och oberoende granskning. Antalen nedan är riktmärken. Kraven på oberoende granskning och motprov gäller alltid när de är tillämpliga.

| Risknivå | Exempel | Underagenter | Kontroll under arbetet |
| --- | --- | ---: | --- |
| 1. Enkel | Text, dokumentation, isolerad visuell justering | 0 | Huvudagenten kontrollerar ändringen själv. |
| 2. Normal | Avgränsad funktion eller felrättning | 0–1 | Kör riktade prov och motprov. Ta in en granskare när uppgiften kräver det. |
| 3. Omfattande | Ny editor, instrumentpanel eller ändring i flera delsystem | 1–2 | Fördela arbetet och låt en annan agent granska ändringen och prova kombinationer. |
| 4. Kritisk | Lagring, projektformat, ljudmotor, export eller offlineuppdatering | 2–3 | Säkra utgångsversionen, reproducera fel och låt oberoende granskare pröva både riskfall och tidigare fungerande flöden. |

### Modell och resonemangsnivå

- Huvudagenten behåller användarens val av modell och resonemangsnivå. Ändra inga globala inställningar.
- Välj normalt **GPT-6.3 Astra Medel** (`gpt-6.3-astra`, `medium`) för underagenter som kartlägger kod, gör avgränsade ändringar, granskar gränssnitt, skriver eller kör prov, kontrollerar dokumentation eller utför vanlig oberoende granskning.
- Välj **GPT-6.3 Astra Hög** (`gpt-6.3-astra`, `high`) för komplex felsökning, svår signalbehandling, beslut om projektformat och dataintegritet samt kritisk oberoende granskning. Bedöm varje deluppgift för sig. Om Medel inte räcker, låt huvudagenten ta över eller ge en agent på Hög den återstående frågan och redan insamlade bevis.
- Ange nivån uttryckligen vid start. Använd en separat kontext med ett självständigt uppdrag när nivån väljs separat. I Codex används då `fork_turns="none"`. Om verktyget saknar stöd för valet, använd tillgänglig ärvd inställning och redovisa avvikelsen. Välj en nivå över Hög för en underagent endast efter särskild bedömning och användarens uttryckliga godkännande.

### Avgränsa arbetet

- Ange relevanta dokumentavsnitt, vilka filer som får ändras, beroenden, motprov och vad som räcker för att avsluta uppdraget. Dela redan kända fakta. Undvik upprepad kartläggning och dubbla körningar som inte tillför en oberoende kontroll.
- Håll dig till frågan. Rapportera betydande sidofynd till huvudagenten för prioritering. Utöka undersökningen vid konkreta tecken på följdfel. Avsluta när frågan är besvarad och bevisen räcker.
- Rapportera kort, normalt högst 250 ord. Ange resultat, orsak, berörda filer, utförda prov, motprov och kvarstående osäkerhet. Hänvisa till relevanta loggar. Ta med fler detaljer när de behövs för att återskapa eller bedöma ett fel.

### Prov under utveckling och vid leverans

Gör snabbprov efter små ändringar, riktade funktionsprov när en del är färdig och integrationsprov när delar förs samman. Efter en rättning ska du köra om det felande provet och de prov vars resultat kan ha påverkats. Vid ändringar i gemensamma eller kritiska delar ska berörda sviter köras om.

För varje färdig programversion ansvarar huvudagenten för **samtliga ordinarie slutprov på slutbygget** enligt [KVALITETSKRAV.md](KVALITETSKRAV.md), inklusive tidigare jämförelser och versionsspecifika motprov. Risknivå, resonemangsnivå och tokenbudget får aldrig sänka kvalitetskraven eller ersätta slutproven med ett urval.

## Granskning från 0.11.9

Fördela följande roller efter behov. En agent kan ha flera roller, men författaren till en ändring får inte vara dess enda granskare.

1. Arkitekturgranskaren identifierar gemensamma orsaker, ägare till data och regler som riskerar att skilja sig mellan delsystem. Beskriv vilka normala arbetsflöden som måste bevaras.
2. Felgranskaren försöker framkalla fyndet på den sparade utgångsversionen och skiljer testfel från produktfel. Notera version, miljö, reproduktion och konsekvens för användaren.
3. Testutvecklaren lägger till ett reproducerbart prov. För kombinationsfel sparas frö, antal steg, felande steg och en kort följd som återskapar felet. Behåll fasta prov för kända fel även om de hittades med slumpade följder.
4. En oberoende granskare prövar en alternativ förklaring, ett normalt fall och minst ett angränsande gränsfall. Kör om jämförelsen eller kontrollera med en annan metod. Ange vad som faktiskt prövades och vad som endast lästes.
5. Prestandagranskaren kontrollerar berörda resursgränser, uppspelning och offline i en enklare testprofil. Kör tidskänsliga prov ett i taget. Huvudagenten kontrollerar ändringar och prov på slutbygget.

Använd [fyndregistret](FYND.md). Ge varje bekräftat fynd ett stabilt id och en huvudklass. Återöppna samma id om samma fel återkommer. Ge en ny mekanism ett eget id och ange sambandet med tidigare fynd. Uppdatera status, prov, motprov och kvarstående osäkerhet. Vid osäker orsak får fyndet stå som under utredning. En misstanke eller ett omprov räknas inte som ett nytt bekräftat fel. Sammanfatta nytillkomna, återöppnade och kvarstående fynd i versionsgranskningen.

## Ramar

Vid vanliga versionsbyggen och slutprov använder du `dist` direkt. Skapa ingen ZIP efter varje version. Skapa ett separat webbarkiv endast för en beslutad publicering, en särskilt utvald milstolpe eller på uttrycklig begäran. Säkra nödvändiga jämförelsebyggen och källor under `checks` före ombyggnad enligt [KVALITETSKRAV.md](KVALITETSKRAV.md). Skriv inte över befintligt provunderlag.

Najad ska fungera helt offline efter installation på enklare Chromebooks. Skydda användarnas arbeten, tillgängligheten och möjligheten att läsa äldre projekt. Använd testprofiler och syntetiskt innehåll, aldrig riktiga användarfiler i automatiska prov. Lägg inte till driftberoenden till externa tjänster. Dokumentera källa och licens för varje nytt ljudpaket.

Publicera endast på uttrycklig begäran. Håll ändringar lokala tills dess. En push kan utlösa en automatisk driftsättning. Lägg aldrig med personliga projekt, tillfälliga testprofiler, nycklar eller personuppgifter.
