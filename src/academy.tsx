import { useEffect, useState } from 'react'
import { Check, Play, Square, ArrowRight, Plus } from 'lucide-react'
import { preview, quiet } from './audio'
import { type Note, type Sound, type Song, find, transpose, bound, noteName, pads } from './music'
import { grades, courses, gradeOf } from './grades'
import { voiceByName } from './bank'

function phrase(voice: string, notes: Note[], beats = 4): Sound {
  const v = voiceByName.get(voice)!
  return { voice, kind: v.kind, category: v.category, name: 'Musikskolan', notes, beats }
}
function melody(ns: number[], voice = 'Flygel') {
  return phrase(
    voice,
    ns.map((n, i) => [i * 4, n, 3]),
    ns.length,
  )
}
const choices = (voice: string, pitches: number[][]) =>
  pitches.map((ns) =>
    phrase(
      voice,
      ns.map((n) => [0, n, 6]),
      2,
    ),
  )
const beat = (xs: number[]) =>
  phrase(
    'Kit Synthpop',
    xs.map((i) => [i * 2, 4, 1]),
  )
const dynamics = (vs: number[]) =>
  phrase(
    'Dagglimt',
    vs.map((v, i) => [i * 4, 64, 3, v]),
  )
type Lesson = {
  title: string
  level: string
  tip: string
  question: string
  options: string[]
  sounds: Sound[]
  answer: number
  hint: string
  why: string
  pattern?: number[]
  model?: Sound
}
const exercises: Lesson[] = [
  {
    title: 'Fånga pulsen',
    level: 'Grund',
    tip: 'I en fyrtakt räknar du 1, 2, 3, 4. Mellan varje slag ryms ett ”och”.',
    question: 'Lyssna och markera var bastrumman slår.',
    options: [],
    sounds: [beat([0, 2, 4, 6])],
    pattern: [0, 2, 4, 6],
    answer: 0,
    hint: 'Börja på ettan och hoppa över alla ”och”.',
    why: 'Fyra jämna slag håller pulsen.',
  },
  {
    title: 'Upp eller ned?',
    level: 'Grund',
    tip: 'Lyssna efter hur den sista tonen ligger jämfört med den första.',
    question: 'Vilken väg går melodin?',
    options: ['Nedåt', 'Uppåt', 'Samma ton'],
    sounds: [
      [67, 64, 62, 60],
      [60, 62, 64, 67],
      [60, 60, 60, 60],
    ].map((ns) => melody(ns)),
    answer: 1,
    hint: 'Sjung med försiktigt. Behöver du gå högre på slutet?',
    why: 'Varje ny ton ligger högre än den förra.',
  },
  {
    title: 'Hör instrumentet',
    level: 'Grund',
    tip: 'Klangfärg hjälper dig att känna igen instrument även när de spelar samma melodi.',
    question: 'Vilket instrument hör du?',
    options: ['Piano', 'Trumpet', 'Klockor'],
    sounds: ['Flygel', 'Trumpet', 'Isklocka'].map((v) => melody([64, 67, 72, 67], v)),
    answer: 2,
    hint: 'Lyssna på hur tonen klingar av efter anslaget.',
    why: 'Isklocka har ett tydligt anslag och metalliska övertoner.',
  },
  {
    title: 'Starkt och svagt',
    level: 'Grund',
    tip: 'Dynamik handlar om hur starkt eller svagt vi spelar.',
    question: 'Hur förändras styrkan?',
    options: ['Starkare', 'Svagare', 'Jämn'],
    sounds: [
      dynamics([0.18, 0.43, 0.72, 1]),
      dynamics([1, 0.72, 0.43, 0.18]),
      dynamics([0.6, 0.6, 0.6, 0.6]),
    ],
    answer: 0,
    hint: 'Jämför det allra första slaget med det sista.',
    why: 'En gradvis ökning av styrkan kallas crescendo.',
  },
  {
    title: 'Spela på motakt',
    level: 'Fortsättning',
    tip: 'En motakt betonar platserna mellan pulsslagen. Räkna ”ett och två och” medan du lyssnar.',
    question: 'Kopiera motakten i de åtta stegen.',
    options: [],
    sounds: [beat([1, 3, 5, 7])],
    pattern: [1, 3, 5, 7],
    answer: 0,
    hint: 'Lämna siffrorna tomma och markera mellanrummen.',
    why: 'Alla anslag ligger mellan de fyra pulsslagen.',
  },
  {
    title: 'Två sorters treklang',
    level: 'Fortsättning',
    tip: 'En treklang har tre olika toner. Flyttar du mittentonen i ett durackord ett halvt steg ned får du moll.',
    question: 'Vilken treklang hör du? Jämför med exemplen.',
    options: ['Dur', 'Moll'],
    sounds: choices('Flygel', [
      [60, 64, 67],
      [60, 63, 67],
    ]),
    answer: 1,
    hint: 'Lyssna på den lägre mittentonen i det andra exemplet.',
    why: 'Tonerna C, E♭ och G bildar C-moll.',
  },
  {
    title: 'Avstånd mellan toner',
    level: 'Fortsättning',
    tip: 'En oktav är tolv halvtoner. Den andra tonen får samma tonnamn som den första.',
    question: 'Vilket intervall spelas?',
    options: ['Kvint', 'Sekund', 'Oktav'],
    sounds: [
      [60, 67],
      [60, 62],
      [60, 72],
    ].map((ns) => melody(ns, 'Vindpipa')),
    answer: 2,
    hint: 'Tonerna är långt ifrån varandra men har samma namn.',
    why: 'Från C4 till C5 är det en oktav.',
  },
  {
    title: 'Känn igen stämman',
    level: 'Fortsättning',
    tip: 'I en låt samarbetar flera stämmor. Basen ger stöd och knyter ihop rytm och harmoni.',
    question: 'Vilken stämma ur paketet Strandlinje hör du?',
    options: ['Melodi', 'Bas', 'Beat'],
    sounds: ['Melodi', 'Bas', 'Beat'].map((s) => find('Strandlinje · ' + s)),
    answer: 1,
    hint: 'Följ de låga tonerna. En trumma har kortare slag.',
    why: 'Djupbas spelar ett eget rytmiskt mönster under melodin.',
  },
  {
    title: 'Bygg en synkop',
    level: 'Utmaning',
    tip: 'Ett slag på ett oväntat ställe kan få rytmen att gunga. Räkna alla åtta steg.',
    question: 'Lyssna flera gånger och härma de tre anslagen.',
    options: [],
    sounds: [beat([0, 3, 6])],
    pattern: [0, 3, 6],
    answer: 0,
    hint: 'Börja på ettan. Räkna sedan tre steg till nästa anslag, två gånger.',
    why: 'Det andra anslaget ligger på ”och” efter tvåan.',
  },
  {
    title: 'Svara på melodin',
    level: 'Utmaning',
    tip: 'En kort melodi kan upprepas med en liten förändring. Lyssna noga på slutet.',
    question: 'Vilket av exemplen är exakt samma som förebilden?',
    options: ['Fras A', 'Fras B', 'Fras C'],
    sounds: [
      [60, 64, 67, 64],
      [60, 64, 67, 62],
      [60, 64, 67, 60],
    ].map((ns) => melody(ns, 'Pärlplock')),
    answer: 2,
    hint: 'Första och sista tonen ska vara lika.',
    why: 'Frasen återvänder till sin startton C.',
  },
  // Append only. Existing profiles store exercise numbers, and assignments refer to them.
  {
    title: 'Två klappar',
    level: 'Grund',
    tip: 'Räkna ett, två, tre, fyra. Klappa på ett och tre.',
    question: 'Tryck där du hör de två slagen.',
    options: [],
    sounds: [beat([0, 4])],
    answer: 0,
    pattern: [0, 4],
    hint: 'Tryck på 1 och 3. Låt de andra vara tomma.',
    why: 'Det blir lika långt mellan klapparna.',
  },
  {
    title: 'Ljust eller mörkt?',
    level: 'Grund',
    tip: 'En liten fågel kan låta ljust. En stor björn kan låta mörkt.',
    question: 'Vilken ton är ljusast?',
    options: ['Första', 'Andra'],
    sounds: [melody([72, 48]), melody([48, 72])],
    answer: 1,
    hint: 'Lyssna efter fågeln i slutet.',
    why: 'Den andra tonen ligger två oktaver högre.',
  },
  {
    title: 'Lång eller kort?',
    level: 'Grund',
    tip: 'Dra ut handen så länge tonen hörs. Gör ett litet hopp för en kort ton.',
    question: 'Vilken ton är längst?',
    options: ['Första', 'Andra'],
    sounds: [
      phrase('Vindpipa', [
        [0, 60, 8],
        [10, 60, 1],
      ]),
      phrase('Vindpipa', [
        [0, 60, 1],
        [4, 60, 8],
      ]),
    ],
    answer: 0,
    hint: 'Vilken ton hinner du rita ett långt streck till?',
    why: 'Den första tonen får klinga i två slag.',
  },
  {
    title: 'Eko i skogen',
    level: 'Grund',
    tip: 'Tänk att du ropar två toner. Lyssna på hur ekot svarar.',
    question: 'Vilket eko härmar dig precis?',
    options: ['Eko A', 'Eko B'],
    sounds: [melody([67, 60], 'Vindpipa'), melody([60, 67], 'Vindpipa')],
    answer: 1,
    hint: 'Börja på den mörka tonen och hoppa uppåt.',
    why: 'Ekot börjar lågt och slutar högt, precis som förebilden.',
  },
  {
    title: 'Hitta pausen',
    level: 'Fortsättning',
    tip: 'En paus har också en längd. Räkna vidare i samma puls när det är tyst.',
    question: 'På vilket slag saknas tonen?',
    options: ['Två', 'Tre', 'Fyra'],
    sounds: [1, 2, 3].map((skip) =>
      phrase(
        'Kalimba',
        [0, 1, 2, 3].filter((i) => i !== skip).map((i) => [i * 4, 64, 2]),
      ),
    ),
    answer: 1,
    hint: 'Du hör två toner i följd innan det blir tyst.',
    why: 'Tredje slaget är en paus. Nästa ton kommer på fyran.',
  },
  {
    title: 'Rytm i par',
    level: 'Fortsättning',
    tip: 'Två åttondelar får plats på ett pulsslag. Klappa först två korta och sedan ett långt slag.',
    question: 'Härma de två likadana rytmgrupperna.',
    options: [],
    sounds: [beat([0, 1, 2, 4, 5, 6])],
    pattern: [0, 1, 2, 4, 5, 6],
    answer: 0,
    hint: 'Markera ett, och, två. Gör likadant från trean.',
    why: 'Rytmen består av två identiska halvor.',
  },
  {
    title: 'Ackord eller melodi?',
    level: 'Fortsättning',
    tip: 'Samma toner kan klinga samtidigt eller spelas en i taget.',
    question: 'Hur spelas C, E och G?',
    options: ['Samtidigt', 'En i taget'],
    sounds: [
      phrase('Dagglimt', [
        [0, 60, 8],
        [0, 64, 8],
        [0, 67, 8],
      ]),
      melody([60, 64, 67], 'Dagglimt'),
    ],
    answer: 0,
    hint: 'Räkna hur många olika startögonblick du hör.',
    why: 'Alla tre börjar samtidigt och bildar ett ackord.',
  },
  {
    title: 'Ett ostinato',
    level: 'Fortsättning',
    tip: 'Ett ostinato är en kort figur som upprepas. Prova att sjunga med i basen.',
    question: 'Hur många olika toner ingår i figuren?',
    options: ['En', 'Två', 'Tre'],
    sounds: [
      [45, 45, 45, 45],
      [45, 52, 45, 52],
      [45, 52, 48, 45],
    ].map((ns) => melody(ns, 'Studsbas')),
    answer: 1,
    hint: 'Jämför ettan med trean och tvåan med fyran.',
    why: 'Tonerna A och E växlar. De första två tonerna bildar figuren.',
  },
  {
    title: 'Tre mot tre mot två',
    level: 'Utmaning',
    tip: 'En fyrtakt kan delas i grupper om 3 + 3 + 2 åttondelar. I den här varianten börjar figuren en åttondel senare.',
    question: 'Markera de tre förskjutna anslagen.',
    options: [],
    sounds: [beat([1, 4, 7])],
    pattern: [1, 4, 7],
    answer: 0,
    hint: 'Räkna steg 2, 5 och 8 av de åtta rutorna.',
    why: 'Förskjutningen ändrar betoningarna men behåller avstånden i loopen.',
  },
  {
    title: 'Stor eller liten ters?',
    level: 'Utmaning',
    tip: 'En liten ters omfattar tre halvtoner och en stor ters fyra. Jämför de övre tonerna.',
    question: 'Vilket intervall börjar på C och slutar som förebilden?',
    options: ['Liten ters', 'Stor ters', 'Kvart'],
    sounds: [63, 64, 65].map((n) => melody([60, n], 'Elpiano')),
    answer: 0,
    hint: 'Den övre tonen ligger ett halvt steg under E.',
    why: 'C till E♭ omfattar tre halvtoner. Intervallet är en liten ters.',
  },
  {
    title: 'Basen byter plats',
    level: 'Utmaning',
    tip: 'I en omvändning av en treklang ligger en annan ackordton än grundtonen i basen.',
    question: 'Vilken ton ligger lägst i den här C-durklangen?',
    options: ['C', 'E', 'G'],
    sounds: choices('Flygel', [
      [48, 64, 67],
      [52, 60, 67],
      [55, 60, 64],
    ]),
    answer: 1,
    hint: 'Den lägsta tonen ligger fyra halvtoner över C3.',
    why: 'E är baston. Ackordet är C-dur i första omvändningen, C/E.',
  },
  {
    title: 'Hör formen',
    level: 'Utmaning',
    tip: 'Dela de åtta tonerna i fyra motiv med två toner i varje. Ge varje nytt motiv en bokstav.',
    question: 'Vilken ordning har motiven?',
    options: ['AABB', 'ABBA', 'ABAB'],
    sounds: [
      [60, 64, 60, 64, 67, 62, 67, 62],
      [60, 64, 67, 62, 67, 62, 60, 64],
      [60, 64, 67, 62, 60, 64, 67, 62],
    ].map((ns) => melody(ns, 'Pärlplock')),
    answer: 1,
    hint: 'Det första och sista paret är lika. Jämför de två paren i mitten.',
    why: 'De yttre motiven går uppåt, de två i mitten nedåt.',
  },
  {
    title: 'Transponera',
    level: 'Utmaning',
    tip: 'Motivet C–D–E består av två hela tonsteg. Behåll avstånden när starttonen flyttas.',
    question: 'Vilken fras är motivet flyttat två halvtoner upp? Jämför med förebilden.',
    options: ['D–E–F', 'D–E–F♯', 'D–F–G'],
    sounds: [
      [62, 64, 65],
      [62, 64, 66],
      [62, 65, 67],
    ].map((ns) => melody(ns)),
    answer: 1,
    hint: 'Från E är det två halvtoner till F♯.',
    why: 'Alla toner har flyttats två halvtoner. Rytm och intervall är oförändrade.',
    model: melody([60, 62, 64]),
  },
  {
    title: 'Från spänning till vila',
    level: 'Utmaning',
    tip: 'Dominanten G7 i C-dur innehåller B och F. När B går till C och F till E hörs en tydlig upplösning.',
    question: 'Vilket ackord avslutar följden G7 till tonikan i C-dur?',
    options: ['A-moll', 'F-dur', 'C-dur'],
    sounds: [
      [57, 60, 64],
      [53, 57, 60],
      [60, 64, 67],
    ].map((ns) =>
      phrase('Flygel', [[0, 55, 7], [0, 59, 7], [0, 62, 7], [0, 65, 7], ...ns.map((n): Note => [8, n, 7])]),
    ),
    answer: 2,
    hint: 'Lyssna på den avslutande grundtonen. Tonarten är C-dur.',
    why: 'C-dur är tonikan. Övergången från G7 till C-dur ger ett tydligt avslut.',
  },
]
export const exerciseTitles = exercises.map((t) => t.title)
const all = exercises.map((_, i) => i)
function Visual({ sound, label }: { sound: Sound; label: string }) {
  const ns = sound.notes ?? []
  const times = [...new Set(ns.map((n) => n[0]))].sort((a, b) => a - b)
  const low = Math.min(...ns.map((n) => n[1])),
    high = Math.max(...ns.map((n) => n[1]))
  const drum = sound.kind === 0
  return (
    <div className="soundGuide" aria-live="polite" aria-atomic="true">
      <b>
        {label} · {drum ? 'Slag i taktens åtta steg' : 'Toner i tidsordning'}
      </b>
      <div aria-hidden="true" className="noteGuide">
        {ns.map(([x, n, l, v = 1], i) => (
          <i
            key={i}
            style={{
              left: (x * 25) / sound.beats! + '%',
              width: Math.min(((drum ? 1.6 : l) * 25) / sound.beats!, 100 - (x * 25) / sound.beats!) + '%',
              bottom: drum ? '20%' : 8 + ((n - low) * 63) / Math.max(1, high - low) + '%',
              height: (drum ? 54 : 9 + 15 * v) + '%',
            }}
          />
        ))}
      </div>
      <p>
        {times
          .slice(0, 16)
          .map(
            (x) =>
              (drum ? '' : 'Slag ' + String(x / 4 + 1).replace('.', ',') + ' ') +
              ns
                .filter((n) => n[0] === x)
                .map(([, n, l, v = 1]) =>
                  drum
                    ? pads[n] + ' på steg ' + (1 + x / 2)
                    : noteName(n) +
                      (l >= 8 ? ' lång' : l <= 1 ? ' kort' : '') +
                      (v < 0.35
                        ? ' svagt'
                        : v < 0.55
                          ? ' medelsvagt'
                          : v < 0.8
                            ? ' medelstarkt'
                            : v === 1 && ns.some((a) => a[3] !== undefined)
                              ? ' starkt'
                              : ''),
                )
                .join(' + '),
          )
          .join('  ·  ')}
        {times.length > 16 ? ' …' : ''}
      </p>
    </div>
  )
}
const storageKey = 'najad-school-v1'
function completed(): number[] {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return exercises.flatMap((_, i) => (Array.isArray(value) && value.includes(i) ? [i] : []))
  } catch {
    return []
  }
}
export function Academy({
  p,
  add,
  linked,
  complete,
  back,
  visual,
}: {
  p: Song
  add: (s: Sound) => void
  linked?: number
  complete: () => void
  back: () => void
  visual: boolean
}) {
  const [done, set] = useState(completed)
  const [grade, pickGrade] = useState(linked === undefined ? -1 : gradeOf(linked))
  const ids = grade < 0 ? all : courses[grade]
  const [index, pick] = useState(linked ?? ids.find((i) => !done.includes(i)) ?? ids[0])
  const [guide, showGuide] = useState(visual),
    [shown, display] = useState<{ sound: Sound; label: string }>()
  const position = ids.indexOf(index),
    count = ids.filter((i) => done.includes(i)).length
  const [selected, choose] = useState(-1),
    [pattern, tap] = useState<number[]>([]),
    [playing, listen] = useState(''),
    [feedback, tell] = useState(''),
    [passed, pass] = useState(false),
    [error, warn] = useState('')
  const task = exercises[index]
  const example = task.sounds[task.answer],
    model = task.model ?? example
  useEffect(() => () => quiet(), [])
  function play(s: Sound, key: string) {
    quiet()
    listen('')
    if (key === playing) return
    display({ sound: s, label: key === 'model' ? 'Förebild' : key === 'answer' ? 'Din rytm' : 'Svar ' + key })
    listen(key)
    void preview(s, { ...p, tonality: undefined }, () => listen('')).catch(() => {
      listen('')
      warn('Det gick inte att spela exemplet.')
    })
  }
  function go(i: number) {
    warn('')
    quiet()
    listen('')
    display(undefined)
    pick(i)
    tap([])
    choose(-1)
    tell('')
    pass(false)
  }
  function check() {
    const valid = task.pattern
      ? pattern.length === task.pattern.length && task.pattern.every((i) => pattern.includes(i))
      : selected === task.answer
    pass(valid)
    tell(valid ? 'Rätt! ' + task.why : task.hint)
    if (valid && linked === index) complete()
    if (valid && !done.includes(index)) {
      const next = [...done, index]
      set(next)
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        warn('Framstegen sparas bara medan musikskolan är öppen.')
      }
    }
  }
  return (
    <div className="academy">
      <div className="ageBar" role="group" aria-label="Välj årskurs">
        {['Alla', ...grades].map((s, i) => (
          <button
            key={i}
            aria-pressed={grade === i - 1}
            onClick={() => {
              const list = i === 0 ? all : courses[i - 1]
              pickGrade(i - 1)
              go(list.find((n) => !done.includes(n)) ?? list[0])
            }}
          >
            {s}
          </button>
        ))}
        {linked !== undefined && <button onClick={back}>Till uppgiften</button>}
      </div>
      <div className="syllabus">
        <b>
          {count} av {ids.length} klara
        </b>
        <progress aria-label="Avklarade övningar" value={count} max={ids.length} />
        <div className="schoolSteps">
          {ids.map((i, order) => (
            <button
              key={i}
              aria-pressed={i === index}
              aria-label={exercises[i].title + (done.includes(i) ? ', klar' : '')}
              onClick={() => go(i)}
            >
              <span>{done.includes(i) ? <Check /> : order + 1}</span>
              {exercises[i].title}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            if (confirm('Nollställ dina framsteg i musikskolan i den här profilen?')) {
              try {
                localStorage.removeItem(storageKey)
              } catch {
                warn('Framstegen kunde inte rensas.')
                return
              }
              set([])
              go(ids[0])
            }
          }}
        >
          Börja om
        </button>
      </div>
      <div className="stage classroom">
        <div className="kicker">
          {grades[gradeOf(index)]} · {task.level} · {position + 1}/{ids.length}
        </div>
        <h3>{task.title}</h3>
        <p>{task.tip}</p>
        <button
          className="exampleSound"
          aria-pressed={playing === 'model'}
          onClick={() => play(model, 'model')}
        >
          {playing === 'model' ? <Square /> : <Play />}Lyssna på förebilden
        </button>
        <div className="helpLine">
          <b>{task.question}</b>
          <button
            aria-pressed={guide}
            onClick={() => {
              showGuide(!guide)
              display(undefined)
            }}
          >
            Bildstöd
          </button>
        </div>
        {guide && <Visual sound={shown?.sound ?? model} label={shown?.label ?? 'Förebild'} />}
        {task.pattern ? (
          <>
            <div className="stepQuiz">
              {Array.from({ length: 8 }, (_, i) => (
                <button
                  key={i}
                  aria-label={'Rytmsteg ' + (i + 1)}
                  aria-pressed={pattern.includes(i)}
                  onClick={() => {
                    tap(pattern.includes(i) ? pattern.filter((j) => i !== j) : [...pattern, i])
                    pass(false)
                    tell('')
                  }}
                >
                  {pattern.includes(i) && <i aria-hidden="true">✓</i>}
                  {i % 2 ? 'och' : 1 + i / 2}
                </button>
              ))}
            </div>
            <button
              aria-pressed={playing === 'answer'}
              disabled={!pattern.length}
              onClick={() => play(beat(pattern), 'answer')}
            >
              {playing === 'answer' ? <Square /> : <Play />}Lyssna på din rytm
            </button>
          </>
        ) : (
          <div className="soundQuiz">
            {task.options.map((s, i) => (
              <div key={s}>
                <button
                  aria-pressed={selected === i}
                  onClick={() => {
                    choose(i)
                    pass(false)
                    tell('')
                  }}
                >
                  {selected === i && <Check aria-hidden="true" />}
                  {s}
                </button>
                <button
                  aria-pressed={playing === s}
                  aria-label={'Jämför ' + s}
                  onClick={() => play(task.sounds[i], s)}
                >
                  {playing === s ? <Square /> : <Play />}
                </button>
              </div>
            ))}
          </div>
        )}
        <p role="status" className={passed ? 'correct' : ''}>
          {feedback || 'Du kan lyssna hur många gånger du vill.'}
        </p>
        {error && <p role="alert">{error}</p>}
        {passed && linked === index && (
          <button className="backToTask" onClick={back}>
            Övningen är klar · Tillbaka till uppgiften
          </button>
        )}
        <div className="stageRow">
          {passed ? (
            <>
              <button
                onClick={() =>
                  add({
                    ...example,
                    name: task.title,
                    notes: example.notes!.map(([x, n, l, v = 1]) => [
                      x,
                      example.kind === 0 ? n : bound(n - transpose(p), 0, 127),
                      l,
                      v,
                    ]),
                  })
                }
              >
                <Plus />
                Använd i låten
              </button>
              <button className="primary" onClick={() => go(ids[(position + 1) % ids.length])}>
                {position === ids.length - 1 ? 'Till första övningen' : 'Fortsätt'}
                <ArrowRight />
              </button>
            </>
          ) : (
            <button
              className="primary"
              disabled={task.pattern ? !pattern.length : selected < 0}
              onClick={check}
            >
              Kontrollera svar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
