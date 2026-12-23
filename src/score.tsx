import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Printer, Undo2, Trash2, Play, Square } from 'lucide-react'
import {
  type Note,
  type Sound,
  type Song,
  type Clip,
  type Track,
  barLength,
  transpose,
  usesTrackInstrument,
  bound,
  noteName,
} from './music'
import { presets } from './bank'
import { auditionMs } from './synth'
import { n5AuditionMs } from './n5'
import { editedPattern, patternTitle } from './patternTitle'
import * as audio from './audio'
import { timelineNotes } from './midiFile'
import type { TuneObject } from 'abcjs'

function spell(n: number, accidentals: Map<string, boolean>) {
  const octave = Math.floor(n / 12) - 1,
    pc = n % 12
  const letter = 'CCDDEFFGGAAB'[pc]
  const raw = octave >= 5 ? letter.toLowerCase() + "'".repeat(octave - 5) : letter + ','.repeat(4 - octave)
  const sharp = [1, 3, 6, 8, 10].includes(pc)
  const sign = sharp === !!accidentals.get(raw) ? '' : sharp ? '^' : '='
  accidentals.set(raw, sharp)
  return sign + raw
}
// A short note must remain to the left of a rest or the end of the clip.
const writtenStart = (x: number, len: number, steps: number) =>
  Math.min(Math.round(x), Math.ceil(x + len) - 1, steps - 1)
function notation(p: Song, notes: Note[], steps: number, bass: boolean, shift: number) {
  const bar = barLength(p) * 4
  const beam = p.meter === '6/8' ? 6 : 4
  const ties: { from: boolean; to: boolean }[][] = []
  let sustained = new Set<number>()
  const grid = notes.map(([x, n, len]) => {
    const start = writtenStart(x, len, steps)
    return { x: start, n: bound(n + shift, 0, 127), to: Math.max(start + 1, Math.round(x + len)) }
  })
  const starts = new Map<number, number>()
  let code = 'X:1\nM:' + (p.meter ?? '4/4') + '\nL:1/16\nK:C clef=' + (bass ? 'bass' : 'treble') + '\n'
  const acc = new Map<string, boolean>()
  const points = [
    ...new Set([0, steps, ...grid.flatMap((n) => [n.x, n.to]).filter((x) => x > 0 && x < steps)]),
  ].sort((a, b) => a - b)
  let index = 1
  for (let x = 0; x < steps;) {
    if (x % bar === 0) acc.clear()
    while (points[index] <= x) index++
    const max = Math.min(points[index] - x, bar - (x % bar))
    const len = [16, 12, 8, 6, 4, 3, 2, 1].find((v) => v <= max)!
    const active = grid
      .filter((n) => n.x <= x && n.to > x)
      .sort((a, b) => a.n - b.n || b.to - a.to)
      .filter((n, i, a) => !i || a[i - 1].n !== n.n)
    if (active.length)
      ties.push(active.map((n) => ({ from: sustained.has(n.n), to: n.to > x + len && x + len < steps })))
    sustained = new Set(active.filter((n) => n.to > x + len).map((n) => n.n))
    const dur = len === 1 ? '' : String(len)
    starts.set(code.length, x)
    if (!active.length) code += 'z' + dur
    else if (active.length === 1) code += spell(active[0].n, acc) + dur
    else code += '[' + active.map((n) => spell(n.n, acc)).join('') + ']' + dur
    x += len
    if (x === steps) code += '|]'
    else if (x % bar === 0) code += '|' + (x % (bar * 4) === 0 ? '\n' : '')
    else if (x % beam === 0) code += ' '
  }
  // abcjs parses chord ties by position. Associate them by pitch instead, even when
  // the next event is a single note or the continuing voice moves within a chord.
  function afterParsing(tune: TuneObject) {
    let index = 0
    for (const line of tune.lines) {
      for (const item of line.staff?.[0]?.voices?.[0] ?? []) {
        if (item.el_type !== 'note' || !item.pitches?.length) continue
        const segment = ties[index++]
        item.pitches.forEach((pitch, i) => {
          if (segment?.[i]?.from) pitch.endTie = true
          if (segment?.[i]?.to) pitch.startTie = {}
        })
      }
    }
    return tune
  }
  return { code, starts, afterParsing }
}
type Source = { t: Track; c: Clip }
type Props = {
  p: Song
  selected: string
  dirty: (yes: boolean) => void
  unsaved: boolean
  save: (s: Sound, source?: Source) => void
}
export function Score(props: Props) {
  const choices = props.p.tracks.flatMap((t) =>
    t.clips.filter((c) => c.sound.notes && c.sound.kind !== 0).map((c) => ({ t, c })),
  )
  const [id, pick] = useState(choices.find((o) => o.c.id === props.selected)?.c.id ?? choices[0]?.c.id ?? '')
  return (
    <div className="stage scoreLab">
      <select
        aria-label="Notklipp"
        value={id}
        onChange={(e) => {
          if (!props.unsaved || confirm('Byt klipp utan att spara noterna?')) {
            props.dirty(false)
            pick(e.target.value)
          }
        }}
      >
        <option value="">＋ Ny melodi på eget spår</option>
        {choices.map(({ c, t }) => (
          <option key={c.id} value={c.id}>
            {t.name} · {patternTitle(c.sound, props.p)} · takt {1 + Math.floor(c.start / barLength(props.p))}
          </option>
        ))}
      </select>
      <ScoreClip {...props} key={id} source={choices.find((o) => o.c.id === id)} />
    </div>
  )
}
const lengths = ['Hel', 'Halv', 'Fjärdedel', 'Åttondel', 'Sextondel']
function ScoreClip({ p, source, save, dirty }: Props & { source?: Source }) {
  const bar = 4 * barLength(p),
    initial = source?.c.sound,
    shift = transpose(p)
  const [sound, set] = useState<Sound>(
    initial ?? {
      ...presets.find((v) => v.name === 'Flygel')!,
      preset: false,
      name: 'Min melodi',
      notes: [],
      beats: barLength(p) * 4, // Start a new melody with four measures.
    },
  )
  const instrument = usesTrackInstrument(sound) ? source?.t.instrument : undefined
  const notes = sound.notes!,
    steps = Math.round(sound.beats! * 4)
  const [cursor, go] = useState(0),
    [oct, octave] = useState(4),
    [duration, rhythm] = useState(4),
    [chord, stack] = useState(false)
  const [bass, clef] = useState(sound.kind === 1),
    [expanded, scope] = useState<Note[]>(),
    [playing, listen] = useState(false),
    [msg, info] = useState('')
  const history = useRef<{ notes: Note[]; cursor: number }[]>([])
  const [ready, rendered] = useState(false)
  const staff = useRef<HTMLDivElement>(null),
    paper = useRef<HTMLDivElement>(null)
  const full = !!expanded
  const title = full
    ? 'Hela spåret'
    : patternTitle(initial && initial !== sound ? editedPattern(initial, sound, p) : sound, p)
  const score = useMemo(() => {
    if (!expanded) return notation(p, notes, steps, bass, shift)
    const size = Math.max(0, ...expanded.map(([x, , d]) => x + d))
    return notation(p, expanded, Math.max(1, Math.ceil(size / bar)) * bar, bass, 0)
  }, [expanded, sound, bass])
  useEffect(() => {
    let alive = true
    rendered(false)
    import('abcjs/src/api/abc_tunebook_svg.js')
      .then(({ default: renderAbc }) => {
        if (!alive) return
        renderAbc(staff.current!, score.code, {
          afterParsing: score.afterParsing,
          oneSvgPerLine: true,
          staffwidth: 760,
          add_classes: true,
          clickListener(el) {
            if (full || el.el_type !== 'note' || el.startChar === undefined) return
            const x = score.starts.get(el.startChar) ?? score.starts.get(el.startChar + 1)
            if (x !== undefined) go(x)
          },
        })
        for (const svg of staff.current!.querySelectorAll('svg')) {
          svg.parentElement!.style.height = 'auto'
          svg.parentElement!.style.breakInside = 'avoid'
          const w = svg.width.baseVal.value,
            h = svg.height.baseVal.value
          if (!svg.hasAttribute('viewBox') && w && h) svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
        }
        rendered(true)
      })
      .catch(() => info('Notbilden kunde inte visas. Kontrollera offlineinstallationen.'))
    return () => {
      alive = false
    }
  }, [score])
  useEffect(() => () => audio.quiet(), [])
  useEffect(() => {
    if (!ready || !staff.current) return
    const positions = [...score.starts.values()]
    const glyphs = staff.current.querySelectorAll('.abcjs-note,.abcjs-rest')
    glyphs.forEach((g, i) => g.classList.toggle('atCursor', !full && positions[i] === cursor))
  }, [cursor, ready, score])
  function stop() {
    audio.quiet()
    listen(false)
  }
  function update(next: Note[], move = true) {
    if (next.length > 512) return info('Högst 512 toner per klipp.')
    stop()
    info('')
    dirty(true)
    history.current = [...history.current.slice(-49), { notes, cursor }]
    set({ ...sound, notes: next.sort((a, b) => a[0] - b[0] || a[1] - b[1]) })
    if (move) go(Math.min(steps, cursor + duration))
  }
  const here = ([x, , len]: Note) => writtenStart(x, len, steps) === cursor
  function enter(n?: number) {
    const kept = notes.flatMap<Note>((note) => {
      const [x, pitch, len, v] = note
      if (n !== undefined && chord && pitch !== n) return [note]
      // Rest entry must target the same written onsets as note entry and deletion.
      const start = writtenStart(x, len, steps)
      if (start >= cursor && start < cursor + (n === undefined ? duration : 1)) return []
      if (x < cursor && x + len > cursor) return cursor - x < 0.01 ? [] : [[x, pitch, cursor - x, v ?? 1]]
      return [note]
    })
    if (n !== undefined) {
      const next = kept.reduce(
        (end, [x, pitch]) => (x > cursor && (!chord || pitch === n) ? Math.min(x, end) : end),
        steps,
      )
      kept.push([cursor, n, Math.min(duration, next - cursor)])
    }
    update(kept, !chord || n === undefined)
    if (n !== undefined && kept.length <= 512) {
      const fail = () => info('Tonen kunde inte spelas.')
      if (instrument) {
        // Schedule the entire note after the worklet loads, including on a cold first press.
        const beats = (n5AuditionMs(instrument) * p.bpm) / 60000
        const tone: Sound = { ...sound, beats, notes: [[0, n, beats * 4]] }
        void audio.preview(tone, p, () => {}, undefined, instrument).catch(fail)
      } else {
        const release = audio.press(sound, p, n, fail)
        setTimeout(release, auditionMs(sound.synth, 240))
      }
    }
  }
  const canPrintTrack =
    source &&
    source.t.clips.every((c) => c.start + c.len <= (64 * bar) / 4) &&
    source.t.clips.reduce((s, c) => {
      const draft = c === source.c ? sound : c.sound
      return s + (draft.notes?.length ?? 0) * Math.ceil(c.len / (draft.beats ?? 1) + 1)
    }, 0) < 4096
  function showTrack() {
    if (full) return scope(undefined)
    if (!source || !canPrintTrack) return
    // Expand outside render so that a failed preview keeps unsaved notes.
    try {
      const clips = source.t.clips.map((c) => (c === source.c ? { ...c, sound } : c))
      scope(timelineNotes({ ...source.t, clips }, p))
      info('')
    } catch {
      info('Kunde inte visa hela spåret. Du kan fortsätta redigera och spara klippet.')
    }
  }
  const printed = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const clean = () => {
      printed.current?.remove()
      printed.current = null
    }
    window.addEventListener('afterprint', clean)
    return () => {
      window.removeEventListener('afterprint', clean)
      clean()
    }
  }, [])
  function print() {
    printed.current?.remove()
    const sheet = paper.current!.cloneNode(true) as HTMLElement
    sheet.classList.add('printedScore')
    sheet.querySelectorAll('.atCursor').forEach((n) => n.classList.remove('atCursor'))
    document.body.appendChild(sheet)
    printed.current = sheet
    window.print()
  }
  return (
    <>
      <div className="stageRow">
        {!initial && (
          <>
            <select
              aria-label="Notinstrument"
              value={sound.voice}
              onChange={(e) => {
                const v = presets.find((s) => s.voice === e.target.value)!
                set({ ...sound, kind: v.kind, voice: v.voice, category: v.category, pack: v.pack })
                clef(v.kind === 1)
              }}
            >
              {presets
                .filter((s) => s.kind !== 0)
                .map((s) => (
                  <option key={s.name}>{s.name}</option>
                ))}
            </select>
            <select
              aria-label="Antal takter"
              value={steps / bar}
              onChange={(e) => {
                const len = Number(e.target.value) * bar
                set({ ...sound, beats: len / 4 })
                go(Math.min(cursor, len))
                history.current = []
              }}
            >
              {Array.from({ length: Math.min(8, Math.floor(128 / bar)) }, (_, i) => (
                <option key={i} value={i + 1} disabled={notes.some(([x, , l]) => x + l > (i + 1) * bar)}>
                  {i + 1} takt{i ? 'er' : ''}
                </option>
              ))}
            </select>
          </>
        )}
        <button onClick={() => clef(!bass)}>{bass ? 'F-klav' : 'G-klav'}</button>
        {source && (
          <button
            disabled={!full && !canPrintTrack}
            title="Högst 64 takter och cirka 2 000 toner"
            aria-pressed={full}
            onClick={showTrack}
          >
            Visa hela spåret
          </button>
        )}
        <button disabled={!ready} onClick={print}>
          <Printer />
          Skriv ut noter
        </button>
      </div>
      <div className="pageScroll">
        <div className="scorePage" ref={paper}>
          <b>{p.title}</b>
          <span>
            {source?.t.name ?? sound.voice} · {p.bpm} BPM · {title}
          </span>
          <div ref={staff} />
        </div>
      </div>
      {!full && (
        <>
          <div className="stageRow">
            <button
              aria-label="Föregående steg"
              disabled={!cursor}
              onClick={() => go(Math.max(0, cursor - duration))}
            >
              <ChevronLeft />
            </button>
            <b>
              {cursor === steps
                ? 'Slut'
                : 'Takt ' + (1 + Math.floor(cursor / bar)) + ' · steg ' + ((cursor % bar) + 1)}
            </b>
            <input
              aria-label="Notposition"
              type="range"
              min={0}
              max={steps}
              style={{ '--value': (100 * cursor) / steps + '%' } as CSSProperties}
              value={cursor}
              onChange={(e) => go(+e.target.value)}
            />
            <button
              aria-label="Nästa steg"
              disabled={cursor === steps}
              onClick={() => go(Math.min(steps, cursor + duration))}
            >
              <ChevronRight />
            </button>
            <button
              disabled={!notes.some(here)}
              onClick={() =>
                update(
                  notes.filter((n) => !here(n)),
                  false,
                )
              }
            >
              <Trash2 />
              Radera
            </button>
            <button
              aria-label="Ångra not"
              disabled={!history.current.length}
              onClick={() => {
                stop()
                const old = history.current.pop()!
                set({ ...sound, notes: old.notes })
                go(old.cursor)
              }}
            >
              <Undo2 />
            </button>
          </div>
          <div className="stageRow">
            {lengths.map((s, i) => (
              <button key={i} aria-pressed={duration === 16 >> i} onClick={() => rhythm(16 >> i)}>
                {s}
              </button>
            ))}
            <button aria-pressed={chord} onClick={() => stack(!chord)}>
              Ackord
            </button>
            <button disabled={cursor === steps} onClick={() => enter()}>
              Paus
            </button>
          </div>
          <div className="stageRow pitchKeys">
            <button aria-label="En oktav ned" disabled={oct <= 1} onClick={() => octave(oct - 1)}>
              −8
            </button>
            {Array.from({ length: 12 }, (_, i) => {
              const n = (oct + 1) * 12 + i
              return (
                <button
                  key={i}
                  className={[1, 3, 6, 8, 10].includes(i) ? 'black' : ''}
                  aria-pressed={notes.some((a) => here(a) && a[1] === n - shift)}
                  disabled={cursor === steps}
                  onClick={() => enter(n - shift)}
                >
                  {noteName(n)}
                </button>
              )
            })}
            <button aria-label="En oktav upp" disabled={oct >= 7} onClick={() => octave(oct + 1)}>
              +8
            </button>
          </div>
          <p>
            Klicka på en not eller paus för att välja plats. En ny ton ersätter tonerna där. Med Ackord lägger
            du till fler toner på samma steg. Notbilden avrundas till sextondelar.
          </p>
        </>
      )}
      <div className="stageRow">
        {msg && <span role="alert">{msg}</span>}
        {source && !canPrintTrack && (
          <span role="status">
            Spåret är för långt eller har för många toner för helvisning. Du kan spara klippet som vanligt.
          </span>
        )}
        <button
          disabled={!notes.length}
          onClick={() => {
            if (playing) return stop()
            listen(true)
            audio
              .preview(sound, p, () => listen(false), undefined, instrument)
              .catch(() => {
                listen(false)
                info('Kan inte spela klippet.')
              })
          }}
        >
          {playing ? <Square /> : <Play />}Lyssna på klipp
        </button>
        <button className="primary" disabled={!notes.length} onClick={() => save(sound, source)}>
          {source ? 'Spara noter' : 'Lägg till melodi'}
        </button>
      </div>
    </>
  )
}
