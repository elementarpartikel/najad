import { clip, track, fresh, find, type Song, type Assignment } from './music'

export type Plan = Assignment & {
  exercise: number
  pack: string
  parts: string[]
  bpm: number
  support: string
  extension: string
  listen: string
}
export const plans: Plan[] = [
  {
    title: 'Min första rytm',
    exercise: 10,
    minutes: 20,
    pack: 'Norrsken',
    parts: ['Bas'],
    bpm: 88,
    focus: 'Gör en rytm som passar till basen. Testa först två klappar i musikskolan.',
    steps: [
      'Öppna övningen Två klappar. Härma slagen. Välj Använd i låten när du är klar.',
      'Tryck på Spela. Klappa med till basen.',
      'Stoppa. Öppna Uppgift igen. Säg eller skriv vilka slag du klappade på.',
    ],
    listen: 'Kan eleven hålla en jämn puls och hitta tillbaka efter pausen?',
    support: 'Visa bildstödet. Räkna till fyra tillsammans och peka på steg 1 och 5.',
    extension: 'Öppna Beat. Lägg ett eget slag mellan två klappar.',
  },
  {
    title: 'Fågel och björn',
    exercise: 11,
    minutes: 25,
    pack: 'Gläntan',
    parts: ['Komp'],
    bpm: 84,
    focus: 'Gör en liten berättelse med ljusa och mörka toner.',
    steps: [
      'Gör övningen Ljust eller mörkt? och välj Använd i låten.',
      'Lyssna. Vilket djur kommer först?',
      'Välj Spela. Prova två egna toner och lägg till dem i låten.',
      'Berätta för en kompis hur fågeln låter.',
    ],
    listen: 'Kan eleven känna igen och skapa en skillnad i tonhöjd?',
    support: 'Visa högt och lågt med händerna. Lägg bara in övningens två toner om det räcker.',
    extension: 'Låt djuren byta plats genom att ändra tonerna i pianorullen.',
  },
  {
    title: 'Pausen som hörs',
    exercise: 14,
    minutes: 30,
    pack: 'Skymning',
    parts: ['Beat', 'Bas'],
    bpm: 92,
    focus: 'Skapa en melodi med en hörbar paus över ett komp. Räkna vidare när melodin blir tyst.',
    steps: [
      'Gör övningen Hitta pausen. Välj Använd i låten.',
      'Lyssna på melodin med och utan bas.',
      'Dubbelklicka på melodin och flytta eller lägg till en ton. Lämna minst ett slag tomt.',
      'Beskriv i Min reflektion var pausen ligger och hur den påverkar musiken.',
    ],
    listen: 'Kan eleven placera en paus medvetet och förklara vad den gör?',
    support: 'Räkna ett till fyra. Låt eleven visa pausen på skärmen i stället för att skriva.',
    extension: 'Duplicera melodin och placera pausen på ett annat slag i nästa takt.',
  },
  {
    title: 'Basen som återkommer',
    exercise: 17,
    minutes: 30,
    pack: 'Bryggan',
    parts: ['Beat', 'Komp'],
    bpm: 100,
    focus: 'Bygg en basfigur som upprepas och hör hur den samspelar med trummorna.',
    steps: [
      'Gör övningen Ett ostinato och lägg in exemplet i låten.',
      'Markera basen och duplicera den med Ctrl + D.',
      'Ändra en ton i andra klippet. Lyssna på båda takterna.',
      'Förklara vad som återkommer och vad du varierade.',
    ],
    listen: 'Går grundfiguren att känna igen efter variationen?',
    support: 'Prova att bara byta ut sista tonen eller jämföra genom att tysta ett spår.',
    extension: 'Bygg en tredje variant med samma toner och en annan rytm.',
  },
  {
    title: 'Forma en refräng',
    exercise: 21,
    minutes: 40,
    pack: 'Strandlinje',
    parts: ['Beat', 'Bas', 'Komp'],
    bpm: 108,
    focus: 'Använd upprepning och kontrast för att skapa två tydliga delar i en låt.',
    steps: [
      'Gör övningen Hör formen. Lägg in förebilden i låten.',
      'Öppna Form. Låt del A följas av del B.',
      'Skapa en kontrast i B genom att variera melodin, klangen eller instrumenteringen.',
      'Jämför A och B. Beskriv ett musikaliskt beslut och vilken effekt det fick.',
    ],
    listen: 'Hur använder eleven motiv, upprepning och kontrast för att göra formen hörbar?',
    support: 'Två delar finns redan i mallen. Tysta eller ta bort ett enda klipp i andra delen.',
    extension: 'Lägg till ett nytt A efter B och variera slutet.',
  },
  {
    title: 'Byt tonläge',
    exercise: 22,
    minutes: 40,
    pack: 'Havsskum',
    parts: ['Beat'],
    bpm: 90,
    focus: 'Flytta ett melodiskt motiv utan att ändra rytmen eller avstånden mellan tonerna.',
    steps: [
      'Gör övningen Transponera. Lägg in den förflyttade frasen med Använd i låten.',
      'Duplicera frasen. Öppna kopian i Noter eller i pianorullen.',
      'Flytta varje ton ytterligare två halvtoner uppåt. Behåll rytmen.',
      'Lyssna på båda fraserna. Beskriv det som ändrades och det som blev kvar.',
    ],
    listen: 'Har eleven bevarat rytm och intervall vid transponeringen?',
    support: 'Utgå från D, E och F♯. Räkna varje tangent, även de svarta.',
    extension: 'Bygg ett svar i motsatt riktning och jämför melodiernas kontur.',
  },
]
export function planSong(plan: Plan): Song {
  const { title, focus, steps, exercise, minutes, pack, bpm } = plan
  const tracks = plan.parts.map((part) => {
    const s = find(pack + ' · ' + part)
    return track(
      s.kind,
      Array.from({ length: exercise === 21 ? 2 : 1 }, (_, i) => clip(s, i * 8, bpm)),
      part,
    )
  })
  return {
    ...fresh(),
    title,
    bpm,
    tracks,
    lesson: { id: 'pilot-' + exercise, task: { title, focus, steps, exercise, minutes }, done: [] },
    ...(exercise === 21
      ? {
          sections: ['Del A', 'Del B'].map((name, i) => ({
            name,
            id: 'pilot-section-' + i,
            color: i + 1,
            bars: 2,
            lyrics: '',
            chords: '',
          })),
        }
      : {}),
  }
}
