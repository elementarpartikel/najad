import { useEffect, useState } from 'react'
import {
  Play,
  Square,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  BookOpen,
  Check,
  ArrowRight,
} from 'lucide-react'
import {
  type Note,
  type Sound,
  type Song,
  roots,
  transpose,
  barLength,
  keyNames,
  bound,
  clip,
  track,
  fresh,
  find,
  pattern,
} from './music'
import { voiceByName } from './bank'
import { Btn } from './components'
import { preview, quiet } from './audio'

const styles = ['Långa ackord', 'Puls', 'Brutet ackord', 'Motrytm']
const choices = [
  'Flygel',
  'Elpiano',
  'Elgitarr ren',
  'Folkharpa',
  'Stråkensemble',
  'Poly Pluck',
  'Vokalkör',
  'Marimba',
]
type Chord = { name: string; notes: number[] }
function palette(key: string, seventh: boolean, inversion: number, harmonic = false) {
  const index = Math.max(1, keyNames.indexOf(key)),
    root = (index - 1) % 12
  const scale = index <= 12 ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, harmonic ? 11 : 10]
  const tone = (n: number) => scale[n % 7] + 12 * Math.floor(n / 7)
  return scale.map((x, i): Chord => {
    const notes = Array.from({ length: seventh ? 4 : 3 }, (_, j) => 48 + root + tone(i + j * 2))
    const minor = notes[1] - notes[0] === 3
    const suffix =
      notes[2] - notes[0] === 6
        ? seventh
          ? 'm7♭5'
          : 'dim'
        : (minor ? 'm' : '') + (seventh ? (notes[3] - notes[0] === 11 ? 'maj7' : '7') : '')
    if (notes[0] >= 59) for (let j = 0; j < notes.length; j++) notes[j] -= 12
    for (let j = 0; j < inversion; j++) notes.push(notes.shift()! + 12)
    return { name: roots[(root + x) % 12] + suffix + (inversion ? '/' + roots[notes[0] % 12] : ''), notes }
  })
}
function makeChords(p: Song, items: Chord[], voice: string, style: number): Sound {
  const bar = barLength(p),
    steps = bar * 4,
    pulse = p.meter === '6/8' ? 6 : 4,
    notes: Note[] = []
  items.forEach((c, i) => {
    const add = (x: number, n: number, l: number) => notes.push([i * steps + x, n - transpose(p), l])
    if (style === 2) {
      for (let x = 0; x < steps; x += 2) {
        const n = (x / 2) % (2 * c.notes.length - 2)
        add(x, c.notes[Math.min(n, 2 * c.notes.length - 2 - n)], 1.9)
      }
    } else
      for (let x = style === 3 ? 2 : 0; x < steps; x += style === 0 ? steps : pulse)
        for (const n of c.notes) add(x, n, style === 0 ? steps - 0.2 : style === 3 ? 1.45 : pulse - 0.9)
  })
  const v = voiceByName.get(voice)!
  return {
    name: items.map((c) => c.name).join(' · '),
    voice,
    kind: v.kind,
    category: 'Ackord',
    notes,
    level: 0.78,
    beats: items.length * bar,
  }
}
export function Chords({ p, add }: { p: Song; add: (s: Sound) => void }) {
  const [key, scale] = useState(p.tonality && p.tonality !== keyNames[0] ? p.tonality : keyNames[1])
  const [voice, pick] = useState(choices[0]),
    [style, rhythm] = useState(0),
    [seventh, seven] = useState(false),
    [inversion, invert] = useState(0)
  const [items, set] = useState<Chord[]>([]),
    [playing, listen] = useState(''),
    [error, warn] = useState('')
  const chords = palette(key, seventh, inversion),
    max = Math.min(8, Math.floor(32 / barLength(p)))
  const suggestions = [
    [0, 4, 5, 3],
    [0, 3, 4, 0],
    [5, 3, 0, 4],
  ].map((list) => list.map((n) => chords[n]))
  // The major dominant leads back to the tonic in minor. Keep the natural minor palette available.
  if (keyNames.indexOf(key) > 12)
    suggestions.push([chords[0], chords[5], chords[3], palette(key, seventh, inversion, true)[4]])
  useEffect(() => () => quiet(), [])
  function stop() {
    quiet()
    listen('')
  }
  function hear(list: Chord[], label: string) {
    stop()
    if (playing === label) return
    listen(label)
    warn('')
    void preview(makeChords(p, list, voice, style), p, () => listen('')).catch(() => {
      warn('Kunde inte spela upp ackorden.')
      stop()
    })
  }
  function update(next: Chord[]) {
    stop()
    set(next)
  }
  function move(i: number, by: number) {
    const next = items.slice()
    next.splice(i, 1)
    next.splice(i + by, 0, items[i])
    update(next)
  }
  const remove = (i: number) => update(items.filter((_, k) => i !== k))
  return (
    <div className="chords">
      <div className="chordControls">
        <label>
          Tonart
          <select
            aria-label="Tonart för ackord"
            value={key}
            onChange={(e) => {
              stop()
              scale(e.target.value)
            }}
          >
            {keyNames.slice(1).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Instrument
          <select
            aria-label="Ackordinstrument"
            value={voice}
            onChange={(e) => {
              stop()
              pick(e.target.value)
            }}
          >
            {choices.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Spelsätt
          <select
            aria-label="Spelsätt"
            value={style}
            onChange={(e) => {
              stop()
              rhythm(+e.target.value)
            }}
          >
            {styles.map((v, i) => (
              <option key={v} value={i}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Vändning
          <select
            aria-label="Vändning"
            value={inversion}
            onChange={(e) => {
              stop()
              invert(+e.target.value)
            }}
          >
            {['Grundläge', 'Första', 'Andra'].map((v, i) => (
              <option key={i} value={i}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <button
          aria-pressed={seventh}
          onClick={() => {
            stop()
            seven(!seventh)
          }}
        >
          Fyrklanger
        </button>
      </div>
      <p>
        Lyssna på ett ackord och lägg till det med plus. Tonart och vändning gäller nya ackord. Spelsätt och
        instrument gäller hela följden.
      </p>
      <div className="palette">
        {chords.map((c, i) => (
          <div key={i}>
            <Btn
              label={'Lyssna på ackord ' + c.name}
              aria-pressed={playing === c.name}
              onClick={() => hear([c], c.name)}
            >
              <small>{['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][i]}</small>
              <b>{c.name}</b>
              <div className="chordKeys">
                {Array.from({ length: 12 }, (_, k) => (
                  <i
                    key={k}
                    className={
                      c.notes.some((n) => n % 12 === k) ? 'lit' : [1, 3, 6, 8, 10].includes(k) ? 'dark' : ''
                    }
                  />
                ))}
              </div>
              <small>{c.notes.map((n) => roots[n % 12]).join(' ')}</small>
            </Btn>
            <Btn
              label={'Lägg till ackord ' + c.name}
              disabled={items.length >= max}
              onClick={() => update([...items, c])}
            >
              <Plus />
            </Btn>
          </div>
        ))}
      </div>
      <div className="suggest">
        Prova en följd{' '}
        {suggestions.map((list, i) => (
          <button key={i} onClick={() => update(list)}>
            {list.map((c) => c.name).join(' – ')}
          </button>
        ))}
      </div>
      <div className="sequence">
        {Array.from({ length: max }, (_, i) => (
          <div key={i}>
            <small>Takt {i + 1}</small>
            {items[i] ? (
              <>
                <button aria-pressed={playing === 'slot' + i} onClick={() => hear([items[i]], 'slot' + i)}>
                  {items[i].name}
                </button>
                <div>
                  <Btn
                    label={'Flytta takt ' + (i + 1) + ' åt vänster'}
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    <ChevronLeft />
                  </Btn>
                  <Btn label={'Ta bort takt ' + (i + 1)} onClick={() => remove(i)}>
                    <Trash2 />
                  </Btn>
                  <Btn
                    label={'Flytta takt ' + (i + 1) + ' åt höger'}
                    disabled={i === items.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ChevronRight />
                  </Btn>
                </div>
              </>
            ) : (
              <span>–</span>
            )}
          </div>
        ))}
      </div>
      {error && <p>{error}</p>}
      <div className="actions">
        <button disabled={!items.length} onClick={() => update([])}>
          Rensa
        </button>
        <button aria-pressed={playing === 'all'} disabled={!items.length} onClick={() => hear(items, 'all')}>
          {playing === 'all' ? <Square /> : <Play />}Lyssna på följden
        </button>
        <button
          className="primary"
          disabled={!items.length}
          onClick={() => add(makeChords(p, items, voice, style))}
        >
          Lägg till ackordspår
        </button>
      </div>
    </div>
  )
}

export const tasks = [
  {
    id: 'beat',
    title: 'Bygg ett beat',
    level: 'Nybörjare',
    minutes: 15,
    tempo: 96,
    focus: 'Hör skillnaden mellan puls och rytm.',
    steps: [
      'Spela låten och klappa fyra jämna slag per takt.',
      'Dubbelklicka på trummorna. Lägg till två slag på virvelraden.',
      'Spara ändringen. Duplicera klippet med Ctrl + D och ändra slutet i kopian. Lyssna på skillnaden.',
    ],
  },
  {
    id: 'pop',
    title: 'Fyra popackord',
    level: 'Nybörjare',
    minutes: 20,
    tempo: 108,
    focus: 'Hör hur ackorden fungerar tillsammans.',
    steps: [
      'Lyssna på kompet och tysta pianot med M.',
      'Öppna Ackord. Prova C, G, Am och F med brutet ackord.',
      'Placera det nya spåret vid början. Jämför de två spelsätten med Solo.',
    ],
  },
  {
    id: 'voice',
    title: 'Sjung en refräng',
    level: 'Fortsättning',
    minutes: 25,
    tempo: 90,
    focus: 'Spela in en egen melodi över ett komp.',
    steps: [
      'Skriv två rader text och nynna till kompet i C-dur.',
      'Sätt på hörlurar. Gå till början och spela in via Sångstudio.',
      'Prova Ren röst och Pop. Jämför före och efter och välj den som passar.',
    ],
  },
  {
    id: 'story',
    title: 'Berätta med ljud',
    level: 'Nybörjare',
    minutes: 20,
    tempo: 80,
    focus: 'Skapa en kort ljudberättelse.',
    steps: [
      'Hitta på en berättelse som passar till musiken.',
      'Spela in berättarrösten och prova Tal i Sångstudio.',
      'Lägg till två miljöljud. Sänk musiken under talet med en volymkurva.',
    ],
  },
  {
    id: 'form',
    title: 'Vers och refräng',
    level: 'Fortsättning',
    minutes: 30,
    tempo: 116,
    focus: 'Bygg en låt med olika delar.',
    steps: [
      'Lyssna på de fyra takterna. Markera alla klipp med Ctrl + A.',
      'Duplicera med Ctrl + D och gör den andra delen till en refräng.',
      'Lägg till en melodi i refrängen och beskriv vad som skiljer delarna åt.',
    ],
  },
  {
    id: 'mix',
    title: 'Mixa en ensemble',
    level: 'Fördjupning',
    minutes: 30,
    tempo: 100,
    focus: 'Använd balans och rum för att lyfta fram en melodi.',
    steps: [
      'Lyssna på spåren ett i taget med Solo.',
      'Gruppera trummor och bas. Justera gruppvolymen och panorera stråkarna.',
      'Lägg reverb på fiolen och automatisera mängden. Exportera din mix som WAV.',
    ],
  },
]
export function lessonSong(index: number) {
  const task = tasks[index]
  const p: Song = {
    ...fresh(),
    title: task.title,
    bpm: task.tempo,
    tonality: index === 5 ? 'Ingen tonart' : 'C dur',
    lesson: { id: task.id, done: [] },
  }
  const part = (s: Sound, name: string, len = 16) =>
    p.tracks.push(track(s.kind, [clip(s, 0, p.bpm, len)], name))
  const chords = (which: number[], voice: string, style: number) =>
    makeChords(
      p,
      which.map((i) => palette('C dur', false, 0)[i]),
      voice,
      style,
    )
  if (index === 0) {
    part(
      {
        ...find('Kit Breakbeat'),
        preset: false,
        notes: pattern(0, 1).filter((n) => n[1] !== 2),
        name: 'Mitt beat',
      },
      'Trummor',
      8,
    )
  } else if (index === 3) {
    part(chords([5, 3, 0, 4], 'Folkharpa', 2), 'Harpa', 32)
    p.tracks[0].volume = 0.35
  } else if (index === 5) {
    for (const [i, n] of ['Beat', 'Bas', 'Komp', 'Melodi'].entries())
      part(find('Horisont · ' + n), ['Trummor', 'Bas', 'Stråkar', 'Fiol'][i])
  } else {
    part(find('Pocket Beat'), 'Trummor', index === 2 ? 32 : 16)
    part(
      chords([0, 4, 5, 3], index === 2 ? 'Elpiano' : 'Flygel', index === 4 ? 1 : 0),
      'Piano',
      index === 2 ? 32 : 16,
    )
    if (index === 4)
      part(
        {
          ...find('Velvet Bass'),
          name: 'Grundtoner',
          beats: 16,
          notes: [36, 43, 45, 41].flatMap((n, i): Note[] => [
            [i * 16, n, 7],
            [i * 16 + 8, n, 7],
          ]),
        },
        'Bas',
      )
    if (index === 2) p.tracks[0].volume = 0.43
  }
  return p
}
export function Templates({ create }: { create: (song: Song) => void }) {
  return (
    <div className="templates">
      <p>Välj en övning. Du får en egen låt med färdiga spår och tre uppgifter som du kan bocka av.</p>
      <div>
        {tasks.map((t, i) => (
          <button
            key={t.id}
            style={
              {
                '--accent': ['#b79bff', '#ffbf69', '#ff9286', '#69dfc2', '#f796ca', '#80caff'][i],
              } as React.CSSProperties
            }
            onClick={() => create(lessonSong(i))}
          >
            <small>
              <BookOpen /> {t.level} · {t.minutes} min
            </small>
            <b>{t.title}</b>
            <span>{t.focus}</span>
            <strong>
              {t.tempo} BPM <ArrowRight />
            </strong>
          </button>
        ))}
      </div>
    </div>
  )
}
export function Lesson({ p, change }: { p: Song; change: (p: Song) => void }) {
  const task = p.lesson?.task ?? tasks.find((t) => t.id === p.lesson?.id)
  if (!task || !p.lesson) return null
  const { done, id } = p.lesson
  return (
    <div className="lesson">
      <h3>{task.title}</h3>
      <p>{task.focus}</p>
      {p.lesson.task && (
        <p>
          {task.minutes} min · {task.steps.length} steg
        </p>
      )}
      {task.steps.map((s, i) => (
        <button
          key={i}
          aria-pressed={done.includes(i)}
          onClick={() =>
            change({
              ...p,
              lesson: {
                ...p.lesson!,
                id,
                done: done.includes(i) ? done.filter((v) => v !== i) : [...done, i],
              },
            })
          }
        >
          <i>{done.includes(i) ? <Check /> : i + 1}</i>
          {s}
        </button>
      ))}
      <p>
        {done.length === task.steps.length
          ? 'Alla uppgifter klara. Lyssna på din låt och spara en projektfil.'
          : done.length + ' av ' + task.steps.length + ' uppgifter klara'}
      </p>
    </div>
  )
}
