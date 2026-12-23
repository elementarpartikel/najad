import { portion } from './clipEdit'
import { useMemo, useState, type ReactNode } from 'react'
import { maxStartMs, ownRecording, recordingBeats, type Profile } from './recordingAnalysis'
import { RecordingStart, RecordingGrid, gridError, type Grid } from './AnalysisPanel'
import { ChevronLeft, ChevronRight, Play, Plus, RotateCcw, Square } from 'lucide-react'
import { barLength, roots, type Clip, type Song } from './music'
import { legacySpeed, loopLabel } from './loopKey'
import { patternTitle } from './patternTitle'
import { maxTracks } from './projectLimits'
import {
  analyzeHarmony,
  recordedBar,
  harmonySource,
  harmonyBarCount,
  harmonyPageSize,
  voicing,
  type HarmonyChord,
} from './harmony'

type Sequence = (HarmonyChord | undefined)[]
type Page = { first: number; edits: Record<number, string> }
type Draft = { grid?: Grid; pages: Map<string, Page> }
type Props = {
  p: Song
  chosen?: Clip
  controls: ReactNode
  playing: string
  stop: () => void
  hear: (list: Sequence, label: string, c: Clip, bpm?: number) => void
  add: (list: Sequence, c: Clip, bpm: number) => void
}

// Present the common triads first. Numeric keys like '7' enumerate first in objects.
const choices = roots.map((_, root) =>
  ['', 'm', '7', 'm7', 'maj7', 'dim', 'm7♭5'].map((q) => voicing(root, q)),
)
const symbols = new Map(choices.flat().map((c) => [c.name, c]))
const chordOptions = choices.map((group, i) => (
  <optgroup key={i} label={roots[i]}>
    {group.map((c) => (
      <option key={c.name}>{c.name}</option>
    ))}
  </optgroup>
))

function earliest(p: Song, clips: Clip[]) {
  let first: Clip | undefined
  let available: Clip | undefined
  for (const c of clips) {
    if (!first || c.start < first.start) first = c
    if ((!available || c.start < available.start) && (harmonySource(p, c) || ownRecording(p, c)))
      available = c
  }
  return { first, available }
}
function initialClip(p: Song) {
  let fallback: Clip | undefined
  for (const t of p.tracks) {
    const { first, available } = earliest(p, t.clips)
    if (available) return available
    fallback ??= first
  }
  return fallback
}
function reason(p: Song, c: Clip) {
  if (c.sound.kind === 0) return 'Trumslag ger ingen tydlig harmoni.'
  if (c.sound.sampler)
    return 'Samplerns tangenter styr ljudets hastighet. Tonhöjden i ditt ljud är okänd, så välj ackord på gehör i Bygg själv.'
  if (legacySpeed(c.sound, p.bpm))
    return 'Tonhöjden i den här äldre effektloopen följer tempot. Välj Auto eller ett fast antal halvtoner under Transponera loop.'
  return 'Det här ljudet saknar en förberedd ackordanalys.'
}

export default function HarmonyAssistant(props: Props) {
  const { p, chosen, stop } = props
  const [source, select] = useState(() => chosen ?? initialClip(p))
  // Keep only the page and explicit choices for each clip until the dialog closes.
  const [drafts, setDrafts] = useState(() => new Map<Clip, Draft>())
  const [profiles, setProfiles] = useState(() => new Map<Clip, Profile>())
  const [justScanned, scanned] = useState(false)
  const track = useMemo(() => source && p.tracks.find((t) => t.clips.includes(source)), [p.tracks, source])
  const clips = useMemo(() => (track ? [...track.clips].sort((a, b) => a.start - b.start) : []), [track])
  const options = useMemo(
    () =>
      clips.map((c, i) => (
        <option key={c.id} value={c.id}>
          {i + 1}. {patternTitle(c.sound, p)} · takt {1 + Math.floor(c.start / barLength(p))}
        </option>
      )),
    [clips, p],
  )
  if (!source || !track)
    return (
      <p role="status">
        Lägg till en tonartsmärkt ljudloop, ett notklipp eller en egen ljudfil först. Prova till exempel Rain
        Neon i ljudbiblioteket.
      </p>
    )
  function change(c: Clip) {
    stop()
    scanned(false)
    select(c)
  }
  const type = harmonySource(p, source)
  const own = ownRecording(p, source)
  const profile = profiles.get(source)
  const draft: Draft = drafts.get(source) ?? { pages: new Map() }
  const update = (next: Draft) => setDrafts((prev) => new Map(prev).set(source, next))
  const grid = draft.grid
  // A bar number identifies the same audio only on the same time grid.
  // Merely typing into a field must not discard edits or allocate new pages.
  const gridId = grid ? Number(grid.bpm) + '/' + Number(grid.ms) : 'clip'
  const page = draft.pages.get(gridId) ?? { first: 0, edits: {} }
  function updatePage(next: Page) {
    const pages = new Map(draft.pages)
    pages.delete(gridId)
    if (next.first || Object.keys(next.edits).length) pages.set(gridId, next)
    if (pages.size > 8) pages.delete(pages.keys().next().value!)
    update({ grid, pages })
  }
  const valid = profile && grid && !gridError(grid, profile.duration)
  function ready(data: Profile, focusResult: boolean) {
    // Keep at most three short profiles. Drafts survive eviction and reanalysis.
    setProfiles((prev) => {
      const next = new Map(prev)
      if (next.size >= 3) next.delete(next.keys().next().value!)
      return next.set(source!, data)
    })
    if (!grid)
      update({
        ...draft,
        grid: {
          bpm: String(data.pulse.uncertain ? p.bpm : (data.pulse.bpm ?? p.bpm)),
          ms: String(
            Math.max(0, Math.min(maxStartMs(data.duration), Math.round((data.pulse.offset ?? 0) * 1000))),
          ),
          key: data.key ?? '',
        },
      })
    scanned(focusResult)
  }
  return (
    <div className="harmony">
      <div className="harmonyFields">
        <label>
          Spår
          <select
            aria-label="Spår för ackordanalys"
            value={track.id}
            onChange={(e) => {
              const next = p.tracks.find((t) => t.id === e.target.value)!
              const { available, first } = earliest(p, next.clips)
              if (first) change(available ?? first)
            }}
          >
            {p.tracks.map((t, i) =>
              t.clips.length ? (
                <option key={t.id} value={t.id}>
                  {i + 1}. {t.name}
                </option>
              ) : null,
            )}
          </select>
        </label>
        <label>
          Klipp
          <select
            aria-label="Klipp för ackordanalys"
            value={source.id}
            onChange={(e) => change(clips.find((c) => c.id === e.target.value)!)}
          >
            {options}
          </select>
        </label>
        {(type || profile) && props.controls}
      </div>
      {own && !profile && (
        <RecordingStart
          key={source.id}
          p={p}
          clip={source}
          active={!!props.controls}
          stop={stop}
          done={ready}
        />
      )}
      {profile && grid && (
        <RecordingGrid
          p={p}
          profile={profile}
          grid={grid}
          focus={justScanned}
          change={(next) => {
            stop()
            update({ ...draft, grid: next })
          }}
        />
      )}
      {type || valid ? (
        <Part {...props} source={source} profile={profile} page={page} grid={grid} update={updatePage} />
      ) : (
        !own && (
          <p role="status">
            {reason(p, source)} Välj ett notklipp, en egen inspelning eller en tonartsmärkt ljudloop, till
            exempel Rain Neon.
          </p>
        )
      )}
    </div>
  )
}

function Part({
  source,
  p,
  stop,
  playing,
  hear,
  add,
  page: { first, edits },
  grid,
  profile,
  update,
}: Props & {
  source: Clip
  page: Page
  grid?: Grid
  update: (next: Page) => void
  profile?: Profile
}) {
  const bar = barLength(p)
  const perPage = harmonyPageSize(p)
  const bpm = grid ? Number(grid.bpm) : p.bpm
  const shift = grid ? Number(grid.ms) / 1000 : 0
  const length = profile
    ? recordingBeats(Math.min(profile.duration, (source.len * 60) / p.bpm), shift, bpm, bar)
    : source.len
  const count = harmonyBarCount(p, length)
  const part = useMemo(() => {
    const skip = first * bar + (shift * bpm) / 60
    const ratio = bpm / p.bpm
    return portion(
      { ...source, offset: source.offset * ratio, len: source.len * ratio },
      skip,
      Math.min(length - first * bar, perPage * bar),
      bpm,
    )
  }, [source, first, bar, perPage, shift, bpm, p.bpm, length])
  const bars = useMemo(() => {
    if (!profile) return analyzeHarmony(p, part)
    return Array.from({ length: Math.min(count - first, perPage) }, (_, i) => {
      const beats = Math.min(bar, part.len - i * bar)
      return recordedBar(
        profile.rows,
        profile.frameSeconds,
        shift + ((first + i) * bar * 60) / bpm,
        (beats * 60) / bpm,
        beats,
        grid?.key || undefined,
      )
    })
  }, [p, part, profile, first, bar, bpm, count, perPage, shift, grid?.key])
  const manualChoices = bars.map((b, i) => {
    const edit = edits[first + i]
    return edit !== undefined && edit !== (b.best?.name ?? '')
  })
  const sequence = bars.map((b, i) => (manualChoices[i] ? symbols.get(edits[first + i]) : b.best))
  const key = grid?.key ?? loopLabel(source.sound, p)
  const any = sequence.some(Boolean)
  const changed = manualChoices.some(Boolean)
  const more = first + perPage < count
  function move(next: number) {
    stop()
    update({ first: next, edits })
  }
  function change(i: number, value: string) {
    stop()
    const next = { ...edits }
    if (value === (bars[i].best?.name ?? '')) delete next[first + i]
    else next[first + i] = value
    update({ first, edits: next })
  }
  const barId = (i: number, chord?: HarmonyChord) => 'bar' + i + '-' + (chord?.name ?? '')
  function playBar(i: number, chord?: HarmonyChord) {
    const skip = i * bar
    hear([chord], barId(i, chord), portion(part, skip, Math.min(bar, part.len - skip), bpm), bpm)
  }
  function icon(id: string) {
    return playing === id ? <Square aria-hidden /> : <Play aria-hidden />
  }
  return (
    <>
      <div className="partHeading">
        <div>
          <h3>Förslag per takt {key && <span>{key}</span>}</h3>
          <p>
            {profile ? 'Takterna räknas från valt första slag.' : 'Takterna räknas från klippets start.'}{' '}
            Lyssna och byt ackord i listan.
          </p>
        </div>
        {(more || first > 0) && (
          <div className="partPages">
            <button
              aria-label="Föregående takter"
              aria-disabled={!first}
              tabIndex={first ? 0 : -1}
              onClick={first ? () => move(first - perPage) : undefined}
            >
              <ChevronLeft />
            </button>
            <span aria-live="polite">
              {first + 1}–{first + bars.length} av {count}
            </span>
            <button
              aria-label="Nästa takter"
              aria-disabled={!more}
              tabIndex={more ? 0 : -1}
              onClick={more ? () => move(first + perPage) : undefined}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <div
        className={bars.length > 4 ? 'barChoices manyBars' : 'barChoices'}
        style={{
          gridTemplateColumns: 'repeat(' + Math.min(bars.length, 4) + ',minmax(0,1fr))',
        }}
      >
        {bars.map((analysis, i) => {
          const chord = sequence[i]
          const number = first + i + 1
          const manual = manualChoices[i]
          const alternative = manual ? analysis.best : analysis.alternative
          const state = manual
            ? 'Eget val'
            : !analysis.best
              ? 'Inget förslag'
              : analysis.uncertain
                ? 'Osäkert'
                : 'Förslag'
          return (
            <div className="barChoice" key={number} data-weak={!manual && analysis.uncertain}>
              <div className="barTop">
                <span>Takt {number}</span>
                <button
                  aria-pressed={playing === barId(i, chord)}
                  aria-label={'Lyssna på takt ' + number}
                  onClick={() => playBar(i, chord)}
                >
                  {icon(barId(i, chord))}
                </button>
              </div>
              <select
                aria-label={'Ackord i takt ' + number}
                aria-describedby={'support' + number}
                value={chord?.name ?? ''}
                onChange={(e) => change(i, e.target.value)}
              >
                <option value="">Paus</option>
                {chordOptions}
              </select>
              <div className="barInfo" id={'support' + number}>
                <span>{state}</span>
                {chord && <small>{chord.notes.map((n) => roots[n % 12]).join(' ')}</small>}
              </div>
              {(manual || alternative) && (
                <button
                  className="tryChord"
                  onClick={(e) => {
                    // This button vanishes when the original has no alternative.
                    if (manual && !analysis.alternative)
                      e.currentTarget.parentElement?.querySelector('select')?.focus()
                    change(i, alternative?.name ?? '')
                    if (!manual && alternative) playBar(i, alternative)
                  }}
                  aria-label={
                    (manual ? 'Återställ till ' : 'Prova ') +
                    (alternative?.name ?? 'paus') +
                    ' i takt ' +
                    number
                  }
                >
                  {manual ? 'Återställ' : 'Prova'} {alternative?.name ?? 'paus'}
                </button>
              )}
            </div>
          )
        })}
      </div>
      {!bars.some((b) => b.best) ? (
        <p role="status">
          För få tydliga toner för att föreslå ackord. Du kan välja ackord själv eller prova ett annat klipp.
        </p>
      ) : bars.some((b, i) => !b.best && !manualChoices[i]) ? (
        <p>En takt utan förslag blir en paus om du inte väljer ett ackord.</p>
      ) : null}
      {bpm !== p.bpm && (
        <p className="tempoNotice" role="status">
          Om du lägger till kompet byter hela låten tempo från {p.bpm} till {bpm} BPM. Egna inspelningar
          behåller sin hastighet.
        </p>
      )}
      <div className="actions">
        <button
          aria-disabled={!changed}
          tabIndex={changed ? 0 : -1}
          onClick={() => {
            if (!changed) return
            stop()
            const next = { ...edits }
            bars.forEach((_, i) => delete next[first + i])
            update({ first, edits: next })
          }}
        >
          <RotateCcw />
          Återställ
        </button>
        <button aria-pressed={playing === 'source'} onClick={() => hear([], 'source', part, bpm)}>
          {icon('source')}Bara klippet
        </button>
        <button
          aria-pressed={playing === 'together'}
          disabled={!any}
          onClick={() => hear(sequence, 'together', part, bpm)}
        >
          {icon('together')}Lyssna tillsammans
        </button>
        <button
          className="primary"
          disabled={!any || p.tracks.length >= maxTracks}
          onClick={() => add(sequence, part, bpm)}
        >
          <Plus />
          {bpm === p.bpm ? 'Lägg till kompspår' : 'Lägg till komp och byt till ' + bpm + ' BPM'}
        </button>
      </div>
      {p.tracks.length < maxTracks && (
        <p className="partFoot">
          Kompet läggs på ett nytt redigerbart spår{' '}
          {first || more ? 'under de visade takterna' : 'under klippet'}. Originalet är kvar.
        </p>
      )}
    </>
  )
}
