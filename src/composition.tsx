import { useEffect, useState } from 'react'
import {
  AudioLines,
  ListMusic,
  Piano,
  Play,
  Square,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  ArrowRight,
} from 'lucide-react'
import {
  type Clip,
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
import { Glyph } from './harbour'
import { voiceByName } from './bank'
import { Btn } from './components'
import { preview, previewHarmony, quiet } from './audio'
import { maxTracks } from './projectLimits'
import { Variations, type AcceptVariation } from './VariationsPanel'
import './chords.css'
import './harmony.css'

function MissingAssistant() {
  return (
    <p role="alert">
      Det gick inte att läsa ackordassistenten. Du kan fortsätta i Bygg själv. Kontrollera offlinepaketet och
      öppna ackordverktyget igen.
    </p>
  )
}

// Keep keyboard focus when a click reaches a limit. Ignore further activations.
function action(enabled: boolean, onClick: React.MouseEventHandler<HTMLButtonElement>) {
  return enabled ? { onClick } : { 'aria-disabled': true, tabIndex: -1 }
}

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
function makeChords(
  p: Song,
  items: (Chord | undefined)[],
  voice: string,
  style: number,
  length = Infinity,
): Sound {
  const bar = barLength(p),
    steps = bar * 4,
    pulse = p.meter === '6/8' ? 6 : 4,
    notes: Note[] = []
  items.forEach((c, i) => {
    if (!c) return
    const add = (x: number, n: number, l: number) => notes.push([i * steps + x, n - transpose(p), l])
    if (style === 2) {
      for (let x = 0; x < steps; x += 2) {
        const n = (x / 2) % (2 * c.notes.length - 2)
        add(x, c.notes[Math.min(n, 2 * c.notes.length - 2 - n)], 1.9)
      }
    } else
      // Leave at least a sixteenth for the first offbeat, or move it to the downbeat.
      for (
        let x = style === 3 && length - i * bar >= 0.75 ? 2 : 0;
        x < steps;
        x += style === 0 ? steps : pulse
      )
        for (const n of c.notes) add(x, n, style === 0 ? steps - 0.2 : style === 3 ? 1.45 : pulse - 0.9)
  })
  const v = voiceByName.get(voice)!
  return {
    name: items.map((c) => c?.name ?? '–').join(' · '),
    voice,
    kind: v.kind,
    category: 'Ackord',
    notes,
    level: 0.78,
    beats: items.length * bar,
  }
}
export function Chords({
  p,
  chosen,
  startAssistant,
  add,
  accept,
}: {
  p: Song
  chosen?: Clip
  startAssistant: boolean
  accept: AcceptVariation
  add: (s: Sound, at?: { part: Clip; bpm: number }) => void
}) {
  const [mode, setMode] = useState<'build' | 'assistant' | 'variations'>(
    startAssistant ? 'assistant' : 'build',
  )
  const assistant = mode === 'assistant'
  // Keep the loaded panel mounted while comparing, but never cache a failed import across dialogs.
  const [HarmonyAssistant, setAssistant] = useState<typeof import('./HarmonyAssistant').default>()
  useEffect(() => {
    if (!assistant || HarmonyAssistant) return
    let open = true
    void import('./HarmonyAssistant').then(
      (module) => {
        if (open) setAssistant(() => module.default)
      },
      () => {
        if (open) setAssistant(() => MissingAssistant)
      },
    )
    return () => {
      open = false
    }
  }, [assistant, HarmonyAssistant])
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
    warn('')
  }
  function hear(list: (Chord | undefined)[], label: string, source?: Clip, bpm = p.bpm) {
    stop()
    if (playing === label) return
    listen(label)
    const end = () => listen('')
    const play = source
      ? previewHarmony(
          source,
          list.some(Boolean) ? makeChords(p, list, voice, style, source.len) : undefined,
          bpm === p.bpm ? p : { ...p, bpm },
          end,
        )
      : preview(makeChords(p, list, voice, style), p, end)
    void play.catch(() => {
      end()
      warn('Kunde inte spela upp ljudet. Kontrollera ljudenheten och offlinepaketet.')
    })
  }
  function update(next: Chord[]) {
    stop()
    set(next)
  }
  function move(i: number, by: number, button: HTMLButtonElement) {
    button
      .closest('.sequence')
      ?.querySelectorAll<HTMLButtonElement>('[data-move="' + by + '"]')
      [i + by]?.focus()
    const next = items.slice()
    next.splice(i, 1)
    next.splice(i + by, 0, items[i])
    update(next)
  }
  const controls = (
    <>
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
    </>
  )
  const remove = (i: number) => update(items.filter((_, k) => i !== k))
  return (
    <div className="chords">
      <div className="chordModes" role="group" aria-label="Välj ackordverktyg">
        <button
          aria-pressed={mode === 'build'}
          onClick={() => {
            stop()
            setMode('build')
          }}
        >
          <Piano />
          Bygg själv
        </button>
        <button
          aria-pressed={assistant}
          onClick={() => {
            stop()
            setMode('assistant')
          }}
        >
          <AudioLines />
          Ackordassistent
        </button>
        <button
          aria-pressed={mode === 'variations'}
          onClick={() => {
            stop()
            setMode('variations')
          }}
        >
          <ListMusic />
          Variationer
        </button>
        {mode === 'build' && <span>Prova bas, komp och melodi i Variationer.</span>}
      </div>
      {mode === 'variations' && <Variations p={p} chosen={chosen} accept={accept} />}
      {mode !== 'variations' && p.tracks.length >= maxTracks && (
        <p className="tempoNotice" role="status">
          Gränsen är {maxTracks} spår. Du kan lyssna här, men behöver ta bort ett spår innan du kan lägga till
          ett nytt. Dina val i den här rutan försvinner när du stänger den.
        </p>
      )}
      {assistant && !HarmonyAssistant && <p role="status">Läser ackordassistenten…</p>}
      {HarmonyAssistant && (
        <div hidden={!assistant}>
          <HarmonyAssistant
            p={p}
            chosen={chosen}
            controls={assistant ? controls : null}
            stop={stop}
            playing={playing}
            hear={hear}
            add={(list, part, bpm) => add(makeChords(p, list, voice, style, part.len), { part, bpm })}
          />
        </div>
      )}
      {mode === 'build' && (
        <>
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
            {controls}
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
            Lyssna på ett ackord och lägg till det med plus. Tonart och vändning gäller nya ackord. Spelsätt
            och instrument gäller hela följden.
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
                          c.notes.some((n) => n % 12 === k)
                            ? 'lit'
                            : [1, 3, 6, 8, 10].includes(k)
                              ? 'dark'
                              : ''
                        }
                      />
                    ))}
                  </div>
                  <small>{c.notes.map((n) => roots[n % 12]).join(' ')}</small>
                </Btn>
                <Btn
                  label={'Lägg till ackord ' + c.name}
                  {...action(items.length < max, () => update([...items, c]))}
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
                    <button
                      aria-pressed={playing === 'slot' + i}
                      onClick={() => hear([items[i]], 'slot' + i)}
                    >
                      {items[i].name}
                    </button>
                    <div>
                      <Btn
                        label={'Flytta takt ' + (i + 1) + ' åt vänster'}
                        data-move={-1}
                        {...action(i > 0, (e) => move(i, -1, e.currentTarget))}
                      >
                        <ChevronLeft />
                      </Btn>
                      <Btn
                        label={'Ta bort takt ' + (i + 1)}
                        data-remove-bar
                        onClick={(e) => {
                          // Slots are keyed by position. The next chord reuses this button.
                          if (i === items.length - 1) {
                            const area = e.currentTarget.closest('.chords')
                            const target = i
                              ? area?.querySelectorAll<HTMLButtonElement>('[data-remove-bar]')[i - 1]
                              : area?.querySelector<HTMLButtonElement>('.palette > div > button:last-child')
                            target?.focus()
                          }
                          remove(i)
                        }}
                      >
                        <Trash2 />
                      </Btn>
                      <Btn
                        label={'Flytta takt ' + (i + 1) + ' åt höger'}
                        data-move={1}
                        {...action(i < items.length - 1, (e) => move(i, 1, e.currentTarget))}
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
          <div className="actions">
            <button {...action(items.length > 0, () => update([]))}>Rensa</button>
            <button
              aria-pressed={playing === 'all'}
              disabled={!items.length}
              onClick={() => hear(items, 'all')}
            >
              {playing === 'all' ? <Square /> : <Play />}Lyssna på följden
            </button>
            <button
              className="primary"
              disabled={!items.length || p.tracks.length >= maxTracks}
              onClick={() => add(makeChords(p, items, voice, style))}
            >
              Lägg till ackordspår
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

const templates = [
  {
    title: 'Bygg ett beat',
    tempo: 96,
    icon: 'drums',
    type: 'Breakbeat',
    sound: 'Två takter trummor med plats för egna slag.',
  },
  {
    title: 'Fyra popackord',
    tempo: 108,
    icon: 'keys',
    type: 'Pop',
    sound: 'Flygel och trummor med ackorden C, G, Am och F.',
  },
  {
    title: 'Sjung en refräng',
    tempo: 90,
    icon: 'vocals',
    type: 'Sångkomp',
    sound: 'Åtta takter mjukt elpiano och lågmälda trummor.',
  },
  {
    title: 'Berätta med ljud',
    tempo: 80,
    icon: 'sound',
    type: 'Akustiskt',
    sound: 'Brutna ackord på harpa med plats för tal och ljud.',
  },
  {
    title: 'Vers och refräng',
    tempo: 116,
    icon: 'form',
    type: 'Poptrio',
    sound: 'Trummor, piano och en stadig basgång i C-dur.',
  },
  {
    title: 'Mixa en ensemble',
    tempo: 100,
    icon: 'mix',
    type: 'Ensemble',
    sound: 'Fyra spår med trummor, bas, stråkar och fiol.',
  },
] as const

export function templateSong(index: number) {
  const template = templates[index]
  const p: Song = {
    ...fresh(),
    title: template.title,
    bpm: template.tempo,
    tonality: index === 5 ? 'Ingen tonart' : 'C dur',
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
      <p>Välj en mall för att skapa ett nytt projekt. Du kan ändra alla spår och ljud.</p>
      <div>
        {templates.map((t, i) => (
          <button
            key={t.title}
            style={
              {
                '--accent': ['#b79bff', '#ffbf69', '#ff9286', '#69dfc2', '#f796ca', '#80caff'][i],
              } as React.CSSProperties
            }
            onClick={() => create(templateSong(i))}
          >
            <small>
              <Glyph name={t.icon} /> {t.type}
            </small>
            <b>{t.title}</b>
            <span>{t.sound}</span>
            <strong>
              {t.tempo} BPM <ArrowRight />
            </strong>
          </button>
        ))}
      </div>
    </div>
  )
}
