import { useProfileList } from './profileList'
import type { LiveValue } from './liveValue'
import {
  Component,
  useLayoutEffect,
  useEffectEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  memo,
  type RefObject,
  type CSSProperties,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react'
import {
  Play,
  Square,
  Drum,
  Drumstick,
  Mic,
  Piano,
  AudioWaveform,
  Guitar,
  AudioLines,
  Heart,
  Plus,
  Search,
  X,
  ChevronDown,
  GripVertical,
  Music2,
  Wind,
  UsersRound,
  KeyboardMusic,
  ListFilter,
} from 'lucide-react'
import { arrangements } from './bank'
import { library, colors, names, type Song, type Sound, type Clip, noteName, transpose, pads } from './music'
import { preview, quiet, press } from './audio'
import { auditionMs } from './synth'
import { requestWaveform } from './waveforms'
import { compatibleLoop, firstLoopSetsKey, librarySound, loopLabel, projectKey } from './loopKey'
import './libraryKey.css'

export const icons = [
  Drum,
  Guitar,
  Piano,
  AudioLines,
  Drumstick,
  Mic,
  AudioWaveform,
  Guitar,
  Music2,
  Wind,
  UsersRound,
  KeyboardMusic,
]
export const tint = (i: number) => ({ '--hue': colors[i] }) as CSSProperties
export function Btn({
  label,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest}>
      {children}
    </button>
  )
}
export function Range({ value, set, label }: { value: number; set: (n: number) => void; label: string }) {
  return (
    <input
      type="range"
      min={0}
      max={100}
      value={Math.round(value * 100)}
      aria-label={label}
      title={label + ' ' + Math.round(value * 100) + ' %'}
      style={{ '--value': value * 100 + '%' } as CSSProperties}
      onChange={(e) => set(+e.target.value / 100)}
    />
  )
}
export class ErrorBoundary extends Component<{
  children: ReactNode
  dialog?: boolean
  onError?: () => void
}> {
  state = { broken: false }
  componentDidCatch() {
    this.props.onError?.()
  }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div role="alert" className={this.props.dialog ? undefined : 'fatalError'}>
        <h2>Något gick fel</h2>
        {this.props.dialog ? (
          <p>Stäng rutan och försök igen. Osparade ändringar i rutan kan ha gått förlorade.</p>
        ) : (
          <>
            <p>Det gick inte att visa studion. Vid omladdning öppnas senast sparade projekt.</p>
            <button onClick={() => location.reload()}>Ladda om</button>
          </>
        )}
      </div>
    )
  }
}
// A slow local read can complete after the dialog closed and a different song opened.
// Capture the signal at the start of the operation, before the first await.
export function useDialogSignal() {
  const lifetime = useRef<AbortController | null>(null)
  useLayoutEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller
    return () => controller.abort()
  }, [])
  return () => lifetime.current!.signal
}

export function Modal({
  title,
  children,
  close,
  large = false,
  preventClose = false,
  onError,
}: {
  title: string
  children: ReactNode
  close: () => void
  large?: boolean
  preventClose?: boolean
  onError?: () => void
}) {
  const [hint, showHint] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  const backdrop = useRef<number | null>(null)
  useLayoutEffect(() => {
    const trigger =
      document.activeElement instanceof HTMLElement && document.activeElement !== document.body
        ? document.activeElement
        : document.querySelector<HTMLElement>('.fileMenu>button')
    const dialog = ref.current!
    dialog.showModal()
    return () => {
      dialog.close()
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={large ? 'large' : ''}
      onKeyDownCapture={(e) =>
        showHint((e.metaKey || e.ctrlKey) && !e.altKey && ['s', 'o'].includes(e.key.toLowerCase()))
      }
      onClose={(e) => {
        if (e.currentTarget.isConnected && !e.currentTarget.open) {
          e.currentTarget.showModal()
          if (!preventClose) close()
        }
      }}
      onCancel={(e) => {
        e.preventDefault()
        if (!preventClose) close()
      }}
      onPointerDown={(e) => {
        backdrop.current = !preventClose && e.button === 0 && e.target === ref.current ? e.pointerId : null
      }}
      onPointerCancel={() => {
        backdrop.current = null
      }}
      onPointerUp={(e) => {
        if (e.pointerId !== backdrop.current || e.target !== ref.current) backdrop.current = null
      }}
      onClick={(e) => {
        const dismiss = backdrop.current !== null && !preventClose && e.target === ref.current
        backdrop.current = null
        if (dismiss) close()
      }}
    >
      <section>
        <div className="dialogTitle">
          <h2>{title}</h2>
          <Btn label="Stäng" disabled={preventClose} onClick={close}>
            <X />
          </Btn>
        </div>
        {hint && <p role="status">Stäng rutan innan du använder filkommandon.</p>}
        <ErrorBoundary dialog key={title} onError={onError}>
          {children}
        </ErrorBoundary>
      </section>
    </dialog>
  )
}
function stripes(bins: number[], w: number, h: number) {
  const max = Math.max(0.001, ...bins)
  return bins
    .map((n, i) => {
      const height = Math.max(1, (n / max) ** 0.68 * h)
      return 'M' + ((i + 0.5) * w) / bins.length + ' ' + (h - height) / 2 + 'v' + height
    })
    .join(' ')
}
function wavePath(bars: number[], px: number) {
  return (
    <path
      d={stripes(bars, px, 48)}
      stroke="currentColor"
      strokeWidth={Math.max(1.1, (px / Math.max(1, bars.length)) * 0.76)}
    />
  )
}
function RecordingPath({ blob, px }: { blob: Blob; px: number }) {
  const [data, set] = useState<{ blob: Blob; bars: number[] }>()
  const bins = Math.min(6000, Math.max(4, Math.round(px / 2)))
  useEffect(() => requestWaveform(blob, bins, (bars) => set({ blob, bars })), [blob, bins])
  // Keep the old resolution while zooming, but never show another file's peaks.
  return wavePath(data?.blob === blob ? data.bars : [], px)
}
export const Shape = memo(
  function Shape({ c, bpm, asset, width }: { c: Clip; bpm: number; asset?: Blob; width: number }) {
    const { sound: s } = c
    const unit = s.beats ?? (s.seconds! * bpm) / 60
    const px = (unit * width) / c.len
    const noteList = s.notes
    const low = noteList?.length ? Math.min(...noteList.map((n) => n[1])) : 0
    const high = noteList?.length ? Math.max(...noteList.map((n) => n[1])) : 0
    const shift = ((c.offset % unit) * width) / c.len
    const id = 'n' + c.id.replace(/[^a-zA-Z0-9-]/g, '')
    return (
      <svg
        className="shape"
        width="100%"
        height="100%"
        viewBox={'0 0 ' + width + ' 48'}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern id={id} patternUnits="userSpaceOnUse" x={-shift} width={px} height="48">
            {noteList ? (
              <path
                fill="currentColor"
                d={noteList
                  .map(([step, n, l]) => {
                    const x = (step * px) / (unit * 4) + 0.6
                    const y = high === low ? 22 : 4 + ((high - n) / (high - low)) * 35
                    const w = Math.max(2, (l * px) / (unit * 4) - 1.2)
                    return 'M' + x + ' ' + y + 'h' + w + 'v' + (s.kind === 2 ? 3.4 : 4.7) + 'h-' + w + 'Z'
                  })
                  .join('')}
              />
            ) : s.bars?.length ? (
              wavePath(s.bars, px)
            ) : asset ? (
              <RecordingPath blob={asset} px={px} />
            ) : (
              wavePath(library.find((sound) => sound.file === s.file)?.bars ?? [], px)
            )}
          </pattern>
        </defs>
        <rect
          width={s.beats ? '100%' : Math.max(0, Math.min(width, px - (c.offset * width) / c.len))}
          height="100%"
          fill={'url(#' + id + ')'}
        />
      </svg>
    )
  },
  (a, b) =>
    a.c.id === b.c.id &&
    a.c.sound === b.c.sound &&
    a.c.offset === b.c.offset &&
    a.c.len === b.c.len &&
    a.width === b.width &&
    a.bpm === b.bpm &&
    a.asset === b.asset,
)
function Mini({ s }: { s: Sound }) {
  const bars =
    s.bars ||
    Array.from({ length: 36 }, (_, i) => {
      let v = 0
      for (const [x, p, l] of s.notes!) {
        const t = (i * 32) / 36 - x
        if (t >= 0 && t < l + 1) v += (0.5 + Math.abs(Math.sin(p * 14 + i * 24))) * Math.exp(-t * 0.55)
      }
      return 0.07 + v
    })
  return (
    <svg className="mini" viewBox="0 0 72 26" preserveAspectRatio="none" aria-hidden="true">
      <path d={stripes(bars, 72, 26)} strokeWidth="1.2" stroke="currentColor" />
    </svg>
  )
}
import { genres } from './coast'
const bundles = Array.from(new Set(arrangements.map((s) => s.pack!))).map((name) => ({
  name,
  parts: arrangements.filter((s) => s.pack === name),
}))
const groups = ['Alla', 'Loopar', 'Instrument', 'Enstaka']
function typeOf(s: Sound) {
  return s.preset ? 'Instrument' : s.beats ? 'Loopar' : 'Enstaka'
}
const searchText = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('♯', '#')
    .replaceAll('♭', 'b')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
const aliases: Record<string, string> = {
  Kick: 'bastrumma',
  Snare: 'virvel',
  Clap: 'klapp',
  Hat: 'hi-hat',
  Choir: 'kör',
  Strings: 'stråkar',
  Bell: 'klocka',
  Bass: 'bas',
  Trumpet: 'brass',
  Fiol: 'violin',
  Flygel: 'grand piano',
  Flute: 'flöjt',
  Sax: 'saxofon',
  Lead: 'melodi',
  Tabla: 'indien indisk slagverk tabla',
  Glitch: 'elektronisk glitch',
  Vinyl: 'skivspelare dj vinyl',
}
const entries = library.map((s) => ({
  s,
  text: searchText(
    [
      s.name,
      s.category,
      names[s.kind],
      s.voice,
      s.pack,
      genres.get(s.pack ?? ''),
      s.bpm,
      s.key,
      s.fx ? 'effekter' : null,
      typeOf(s),
      ...Object.entries(aliases)
        .filter(([token]) => s.name.includes(token))
        .map(([, label]) => label),
    ].join(' '),
  ),
}))
type SoundActions = {
  listen: (s: Sound) => void
  chooseSound: (s: Sound) => void
  favorite: (s: Sound, liked: boolean) => void
}
const SoundRow = memo(function SoundRow({
  s,
  bpm,
  heardKey,
  liked,
  on,
  actions,
}: {
  s: Sound
  bpm: number
  heardKey: string
  liked: boolean
  on: boolean
  actions: RefObject<SoundActions>
}) {
  const original = s.kind !== 0 && s.key ? loopLabel(s, {}) || s.key : ''
  const shifted = !!heardKey && original !== heardKey
  const keyInfo = shifted ? `Från ${original} till ${heardKey}` : original || undefined
  return (
    <div
      className={'sound ' + (on ? 'audition' : '')}
      style={tint(s.kind)}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/najad', s.name)
        e.dataTransfer.effectAllowed = 'copy'
      }}
    >
      <Btn
        className="hear"
        label={(on ? 'Stoppa ' : 'Lyssna på ') + s.name}
        aria-description={keyInfo}
        onClick={() => actions.current.listen(s)}
      >
        {on ? <Square fill="currentColor" /> : <Play fill="currentColor" />}
      </Btn>
      <Btn
        className="soundName"
        label={(s.preset ? 'Spela med ' : 'Lägg till ') + s.name}
        aria-description={keyInfo}
        onClick={() => actions.current.chooseSound(s)}
      >
        <span>
          <b>{s.name}</b>
          <small className="soundInfo">
            <span>
              {s.preset ? s.category + ' · Spelbar' : s.voice ? s.voice : s.category}
              {!s.preset &&
                (s.beats ? ' · ' + (s.bpm ?? bpm) + ' BPM' : ' · ' + s.seconds!.toFixed(1) + ' s')}
            </span>
            {keyInfo && (
              <strong title={keyInfo} className={shifted ? 'keyChanged' : undefined}>
                {shifted ? `${original} → ${heardKey}` : keyInfo}
              </strong>
            )}
          </small>
        </span>
        {s.preset ? <Piano className="presetIcon" /> : <Mini s={s} />}
        <Plus className="plus" />
      </Btn>
      <Btn
        label={'Favorit ' + s.name}
        className="heart"
        aria-pressed={liked}
        onClick={() => actions.current.favorite(s, liked)}
      >
        <Heart fill={liked ? 'currentColor' : 'none'} />
      </Btn>
    </div>
  )
})
export function Library({
  p,
  add,
  close,
  error,
  instrument,
  initialGroup,
  addPack,
  onKeySettings,
}: {
  p: Song
  add: (s: Sound) => void
  close: () => void
  error: (s: string) => void
  instrument: (s: Sound) => void
  initialGroup: string
  addPack: (parts: Sound[]) => void
  onKeySettings?: () => void
}) {
  const [packs, tabs] = useState(false)
  const [query, search] = useState(''),
    [category, filter] = useState('Alla'),
    [group, choose] = useState(initialGroup),
    [limit, more] = useState(40),
    [only, starred] = useState(false),
    [compatible, matchKey] = useState(false)
  const targetKey = projectKey(p)
  const keyName = targetKey ? `${targetKey} · Auto ${p.autoLoops === false ? 'av' : 'på'}` : 'Välj tonart'
  const loopTab = !packs && (group === 'Alla' || group === 'Loopar')
  const keyFilter = loopTab && compatible ? targetKey : undefined
  const inferKey = useMemo(() => !targetKey && firstLoopSetsKey(p), [p.tracks, p.tonality, p.autoLoops])
  const results = useRef<HTMLDivElement>(null)
  const searchField = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    // A keyboard user should reach the results without tabbing through the entire arrangement.
    const opener = document.querySelector<HTMLElement>('.dock [data-tool="sound"]')
    const panel = searchField.current?.closest('aside')
    if (opener?.matches(':focus-visible')) searchField.current?.focus()
    // Narrow views also dismiss the library automatically after adding a sound.
    return () => {
      if (panel?.contains(document.activeElement)) opener?.focus()
    }
  }, [])
  useEffect(() => {
    results.current?.scrollTo(0, 0)
    more(40)
  }, [group, category, query, only, keyFilter])
  const [favorites, updateFavorites] = useProfileList(
    'hearts',
    (item): item is string => typeof item === 'string',
  )
  const [active, show] = useState('')
  // An old preview, even one still preparing, must not play under a new key.
  useLayoutEffect(() => {
    show('')
    return () => quiet()
  }, [p.tonality, p.autoLoops, p.bpm])
  useEffect(() => {
    const clear = () => show('')
    window.addEventListener('silence', clear)
    return () => window.removeEventListener('silence', clear)
  }, [])
  function listen(s: Sound | (typeof bundles)[number]) {
    quiet()
    if (active === s.name) {
      show('')
      return
    }
    show(s.name)
    preview('parts' in s ? s.parts : librarySound(s, p), p, () => show('')).catch(() => {
      error('Ljudet kunde inte spelas.')
      show('')
    })
  }
  // Keep the rows stable, but always use the latest project and recording state on click.
  const handlers: SoundActions = {
    listen,
    chooseSound: (s) => (s.preset ? instrument(s) : add(s)),
    favorite(s, liked) {
      if (
        !updateFavorites((old) => (liked ? old.filter((n) => n !== s.name) : [...new Set([...old, s.name])]))
      )
        error('Favoriterna sparas bara medan ljudbiblioteket är öppet.')
    },
  }
  const actions = useRef(handlers)
  useLayoutEffect(() => {
    actions.current = handlers
  })
  const liked = useMemo(() => new Set(favorites), [favorites])
  const required = only ? liked : null
  const tokens = useMemo(() => searchText(query.trim()).split(/\s+/), [query])
  const filteredPacks = useMemo(
    () =>
      !packs
        ? []
        : bundles.filter((b) => {
            const text = searchText(
              b.name + ' ' + (genres.get(b.name) ?? '') + ' ' + b.parts.map((s) => s.voice).join(' '),
            )
            return tokens.every((x) => text.includes(x))
          }),
    [packs, tokens],
  )
  const { cats, list } = useMemo(() => {
    const matching = packs
      ? []
      : entries
          .filter(
            ({ s, text }) =>
              (group === 'Alla' || group === typeOf(s)) &&
              (!required || required.has(s.name)) &&
              (!keyFilter || compatibleLoop(s, p)) &&
              tokens.every((x) => text.includes(x)),
          )
          .map((x) => x.s)
    const cats = Array.from(new Set(matching.map((s) => s.category))).sort((a, b) => a.localeCompare(b, 'sv'))
    const list = matching.filter((s) => category === 'Alla' || category === s.category)
    return { cats, list }
  }, [packs, group, category, tokens, required, keyFilter])
  // A filtered-out preview has no Stop button. This also covers a changed
  // favourite list in another tab and a shrinking window of rendered rows.
  useLayoutEffect(() => {
    if (!active) return
    const visible = packs
      ? filteredPacks.some((pack) => pack.name === active)
      : list.some((s, i) => i < limit && s.name === active)
    if (!visible) {
      quiet()
      show('')
    }
  }, [active, packs, filteredPacks, list, limit])
  return (
    <aside
      aria-label="Ljudbibliotek"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || e.nativeEvent.isComposing || e.target instanceof HTMLSelectElement) return
        e.stopPropagation()
        close()
      }}
    >
      <div className="libTop">
        <div className="libTitle">
          <AudioLines />
          <h2>Ljudbibliotek</h2>
          <Btn label="Stäng ljudbibliotek" onClick={close}>
            <X />
          </Btn>
        </div>
        <div className="tabs">
          {['Ljud', 'Ljudpaket'].map((name, i) => (
            <button
              key={name}
              aria-pressed={packs === !!i}
              onClick={() => {
                tabs(!!i)
                quiet()
                show('')
                search('')
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="search">
          <Search />
          <input
            ref={searchField}
            placeholder={packs ? 'Sök genre, paket eller instrument' : 'Sök ljud, instrument eller BPM'}
            aria-label="Sök loopar och ljud"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {query && (
            <Btn label="Rensa sökning" onClick={() => search('')}>
              <X />
            </Btn>
          )}
        </div>
        {!packs && (
          <div className="filters">
            {groups.map((cat) => (
              <button
                key={cat}
                aria-pressed={group === cat}
                onClick={() => {
                  choose(cat)
                  filter('Alla')
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
        {loopTab && (
          <div className="libraryKey">
            <Btn
              label={targetKey ? `${keyName}. Ändra tonart och automatisk anpassning` : keyName}
              aria-description={
                p.autoLoops === false
                  ? 'Nya ljudloopar behåller tonarten'
                  : 'Nya ljudloopar anpassas automatiskt'
              }
              aria-haspopup="dialog"
              disabled={!onKeySettings}
              onClick={onKeySettings}
            >
              <Music2 />
              {keyName}
              <ChevronDown />
            </Btn>
            {targetKey ? (
              <Btn
                label="Visa bara kompatibla loopar"
                title="Visa ljudloopar i låtens tonart eller parallelltonart och notmönster som följer låten"
                aria-description="Visar ljudloopar som passar utan anpassning och notmönster som följer låtens tonart."
                aria-pressed={compatible}
                onClick={() => {
                  if (active) {
                    quiet()
                    show('')
                  }
                  matchKey(!compatible)
                }}
              >
                <ListFilter />
                Passar direkt
              </Btn>
            ) : (
              <span>{inferKey ? 'Första ljudloopen med tonart styr' : 'Välj tonart för att filtrera'}</span>
            )}
          </div>
        )}
      </div>
      {packs ? (
        <>
          <div className="libCount">{filteredPacks.length} paket · fyra spår i varje</div>
          <div className="sounds">
            {filteredPacks.map((b) => (
              <div key={b.name} className="bundle" style={tint(b.parts[3].kind)}>
                <Btn
                  className="hear"
                  label={(active === b.name ? 'Stoppa paket ' : 'Lyssna på paket ') + b.name}
                  onClick={() => listen(b)}
                >
                  {active === b.name ? <Square /> : <Play />}
                </Btn>
                <button
                  className="packName"
                  title="Visa stämmorna i ljudbiblioteket"
                  onClick={() => {
                    quiet()
                    show('')
                    search(b.name)
                    tabs(false)
                    choose('Loopar')
                    filter('Alla')
                    starred(false)
                    matchKey(false)
                  }}
                >
                  <b>
                    {b.name}
                    {genres.has(b.name) && <em className="genreTag">{genres.get(b.name)}</em>}
                  </b>
                  <small>{b.parts.map((s) => s.voice).join(' · ')}</small>
                </button>
                <Btn label={'Lägg till paket ' + b.name} onClick={() => addPack(b.parts)}>
                  <Plus />
                </Btn>
              </div>
            ))}
            {!filteredPacks.length && <p>Inga paket matchar sökningen.</p>}
          </div>
          <div className="libFoot">Klicka på + för alla fyra spåren</div>
        </>
      ) : (
        <>
          <div className="libCount">
            <label className="more" data-on={category !== 'Alla'}>
              {category === 'Alla' ? 'Alla kategorier' : category} · {list.length}
              <ChevronDown />
              <select aria-label="Kategori" value={category} onChange={(e) => filter(e.target.value)}>
                <option value="Alla">Alla kategorier</option>
                {[...new Set([...cats, ...(category === 'Alla' ? [] : [category])])].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <Btn label="Visa bara favoriter" aria-pressed={only} onClick={() => starred(!only)}>
              <Heart fill={only ? 'currentColor' : 'none'} /> Favoriter
            </Btn>
          </div>
          <div
            className="sounds"
            ref={results}
            onScroll={(e) => {
              const el = e.currentTarget
              if (el.scrollTop + el.clientHeight >= el.scrollHeight - 160 && limit < list.length)
                more(limit + 40)
            }}
          >
            {list.slice(0, limit).map((s) => (
              <SoundRow
                key={s.name}
                s={s}
                bpm={p.bpm}
                heardKey={s.key ? loopLabel(librarySound(s, p), p) : ''}
                liked={liked.has(s.name)}
                on={active === s.name}
                actions={actions}
              />
            ))}
            {limit < list.length && (
              <button className="showMore" onClick={() => more(limit + 40)}>
                Visa fler
              </button>
            )}
            {!list.length && (
              <p>
                Inga träffar.{' '}
                <button
                  onClick={() => {
                    search('')
                    filter('Alla')
                    starred(false)
                    matchKey(false)
                    choose('Alla')
                  }}
                >
                  Rensa filter
                </button>
              </p>
            )}
          </div>
          <div className="libFoot">
            <GripVertical size={16} />{' '}
            {group === 'Instrument'
              ? 'Klicka för att spela · dra in ett exempel'
              : 'Dra till ett spår eller klicka på namnet'}
          </div>
        </>
      )}
    </aside>
  )
}
function PlayKey({
  midiKeys,
  note,
  pressed,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  midiKeys: LiveValue<number[]>
  note: number
  pressed: boolean
}) {
  const midi = useSyncExternalStore(midiKeys.subscribe, () => midiKeys.read().includes(note))
  return <Btn {...props} aria-pressed={pressed || midi} />
}

export function Keyboard({
  sessionId,
  audition,
  power,
  input,
  midiKeys,
  sound,
  p,
  base,
  enter,
  leave,
  fail,
}: {
  sound: Sound
  p: Song
  base: number
  power: number
  sessionId: number
  audition?: number
  input: import('./audio').KeyInput
  midiKeys: LiveValue<number[]>
  enter: (n: number, stamp?: number) => void
  leave: (n: number, stamp?: number) => void
  fail: () => void
}) {
  const drum = sound.kind === 0
  const bindings = drum ? 'ASDFG' : 'AWSEDFTGYHUJKOLP'
  // A physical key, one or more fingers and an accessible button activation
  // may hold the same note. Only the last release ends it.
  type Owner = string | number | symbol
  // Play the character shown on the user's layout, but release the physical
  // key even when AltGr or a layout change produces another character.
  const pitches = useRef(new Map<string, number>())
  const held = useRef(new Map<number, { release: () => void; owners: Set<Owner> }>())
  const [down, mark] = useState<number[]>([])
  function start(n: number, owner: Owner, stamp?: number) {
    const voice = held.current.get(n)
    if (voice) {
      if (drum && !voice.owners.has(owner)) {
        leave(n, stamp)
        voice.release()
        voice.release = press(sound, p, n, fail, power, input)
        enter(n, stamp)
      }
      voice.owners.add(owner)
      return
    }
    held.current.set(n, { release: press(sound, p, n, fail, power, input), owners: new Set([owner]) })
    mark([...held.current.keys()])
    enter(n, stamp)
  }
  function stop(n: number, owner?: Owner, stamp?: number) {
    const voice = held.current.get(n)
    if (!voice) return
    if (owner !== undefined && (!voice.owners.delete(owner) || voice.owners.size)) return
    leave(n, stamp)
    voice.release()
    held.current.delete(n)
    mark([...held.current.keys()])
  }
  function release(stamp?: number) {
    pitches.current.clear()
    for (const n of held.current.keys()) stop(n, undefined, stamp)
  }
  const pitch = (i: number) => (drum ? 4 - i : base + i)
  const handleKey = useEffectEvent((e: KeyboardEvent) => {
    const key = e.code && e.code !== 'Unidentified' ? e.code : 'char:' + e.key.toUpperCase()
    if (e.type === 'keyup') {
      const n = pitches.current.get(key)
      if (n !== undefined) {
        pitches.current.delete(key)
        stop(n, key, e.timeStamp)
      }
      return
    }
    if (e.key.length !== 1) return
    const i = bindings.indexOf(e.key.toUpperCase())
    if (
      i < 0 ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      (e.target instanceof HTMLSelectElement && !e.target.hasAttribute('data-play-keys')) ||
      (e.target instanceof HTMLInputElement && e.target.type !== 'range')
    )
      return
    e.preventDefault()
    if (!e.repeat && !pitches.current.has(key)) {
      const n = pitch(i)
      pitches.current.set(key, n)
      start(n, key, e.timeStamp)
    }
  })
  const blur = useEffectEvent(release)
  useEffect(() => {
    const key = (e: KeyboardEvent) => handleKey(e)
    const releaseAll = (e: FocusEvent) => blur(e.timeStamp)
    const hidden = () => {
      if (document.hidden) blur()
    }
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    window.addEventListener('blur', releaseAll)
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
      window.removeEventListener('blur', releaseAll)
    }
  }, [])
  useEffect(() => () => release(), [base, sound.voice, sessionId])
  let white = 0
  return (
    <div className={drum ? 'padBoard' : 'keyboard'}>
      {Array.from({ length: drum ? 5 : 25 }, (_, i) => {
        const n = pitch(i)
        const black = !drum && [1, 3, 6, 8, 10].includes(i % 12)
        const caption = drum ? pads[n] : noteName(n + transpose(p))
        const left = ((white - (black ? 0.31 : 0)) * 100) / 15
        if (!black) white++
        return (
          <PlayKey
            key={n}
            className={black ? 'black' : ''}
            style={drum ? {} : { left: left + '%' }}
            label={'Spela ' + caption}
            midiKeys={midiKeys}
            note={n}
            pressed={down.includes(n)}
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.currentTarget.setPointerCapture(e.pointerId)
              start(n, e.pointerId, e.timeStamp)
            }}
            onLostPointerCapture={(e) => stop(n, e.pointerId, e.timeStamp)}
            onClick={(e) => {
              if (e.detail === 0) {
                const owner = Symbol()
                start(n, owner, e.timeStamp)
                window.setTimeout(() => stop(n, owner), audition ?? auditionMs(sound.synth, 220))
              }
            }}
          >
            <b>{bindings[i]}</b>
            <small>{caption}</small>
          </PlayKey>
        )
      })}
    </div>
  )
}
