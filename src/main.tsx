import { requestInput } from './microphone'
import { listMicDrafts, protectMic } from './micDraft'
import {
  Fragment,
  useMemo,
  useEffectEvent,
  useLayoutEffect,
  useReducer,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type PointerEvent,
} from 'react'
import { createRoot } from 'react-dom/client'
import {
  projectReducer,
  projectState,
  withTrack,
  fitCycle,
  soundFiles,
  pruneGroups,
  copyTrack,
} from './projectState'
import { useDragReset } from './drag'
import { needsRecovery, checkCurveLimits, maxTracks, missingPatchNotice } from './projectLimits'
import { protectSource, lockProject, ProjectInUse } from './projectLock'
import {
  PanelsTopLeft,
  SlidersHorizontal,
  X,
  FileMusic,
  PanelLeft,
  Layers3,
  Clipboard,
  ClipboardCopy,
  MonitorCheck,
  ChartSpline,
  FolderClosed,
  AudioLines,
  ChevronDown,
  Save,
  FolderOpen,
  FilePlus,
  Music2,
  Download,
  Undo2,
  Redo2,
  Plus,
  Scissors,
  Copy,
  Trash2,
  Magnet,
  ZoomIn,
  ZoomOut,
  MousePointer2,
  Ellipsis,
  Volume2,
  VolumeX,
  Play,
  Square,
  Pause,
  SkipBack,
  Repeat2,
  Metronome,
  Pencil,
  Mic,
  Upload,
  HelpCircle,
  Headphones,
  Rewind,
  FastForward,
  CircleHelp,
  HardDriveDownload,
  LoaderCircle,
  AudioWaveform,
  FileAudio,
} from 'lucide-react'
import {
  barLength,
  meters,
  keyNames,
  type Cycle,
  type Song,
  type Track,
  trackKind,
  usesTrackInstrument,
  type Clip,
  type Sound,
  library,
  track,
  fresh,
  clip,
  bound,
  clock,
  uid,
  muted,
  groupFor,
  tempo,
  timedClips,
  end,
  names,
  lengthOf,
} from './music'
import { Btn, Range, Library, Modal, tint, icons, ErrorBoundary } from './components'
import { BarNumbers, TrackClips, useClipActions } from './timeline'
import { adaptLegacy, librarySound, loopKey, clipKeyLabel, withFirstKey } from './loopKey'
import { LoopPitchDialog, LoopSettings } from './loopPitch'
import { patternTitle, editedPattern, editedClip } from './patternTitle'
import * as audio from './audio'
import {
  db,
  downloadProject,
  localSong,
  rememberTab,
  activateProject,
  save,
  restore,
  download,
  checkLimits,
  audioBytes,
  maxAudio,
  detachFile,
  IncompatibleProject,
} from './storage'
import { RecoverProject, RecoverTake, MicDrafts } from './recovery'
import { useProjectFiles, type Link } from './projectFiles'
import { useOffline, retryOffline, StorageStatus } from './offline'
import { version } from '../package.json'
import { adjustment, setAdjustment } from './latency'
import { Effects, Region } from './panels'
import { presets } from './bank'
import './style.css'
import './studio.css'
import { Pattern } from './editor'
import { Mixer } from './mixer'
import './workbench.css'
import { Automation } from './automation'
import { Projects } from './projects'
import { Wave } from './wave'
import { adjusted, backing, cutSelection, portion, replaceRecording, takeStart } from './clipEdit'
import { ClipLevels } from './ClipLevels'
import { TakeStudio } from './TakeStudio'
import './production.css'
import { Vocals } from './vocals'
import { Chords, Templates } from './composition'
import { Groups, GroupRow } from './groups'
import './classroom.css'
import { DeviceCheck } from './deviceCheck'
import { hasLegacy, legacyNotice, musicCopy } from './legacy'
import { MasterPanel } from './mastering'
import { profiles } from './master'
import { SectionStrip, Structure, Notebook } from './songbook'
import './songbook.css'
import { MidiFiles } from './midiFile'
import { Score } from './score'
import { Guitar } from './guitar'
import type { Amp } from './amp'
import { ToolDock, simpleSetting } from './toolDock'
import './stage.css'
import { StartSurface, Glyph } from './harbour'
import { Access, useAccess } from './access'
import { Accessibility } from 'lucide-react'
import { Versions, useVersions } from './versions'
import './harbour.css'
import './pilot.css'
type Taken = { track: string; c: Clip; bpm: number; files: [string, Blob][] }
const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const lean =
  navigator.hardwareConcurrency <= 4 ||
  ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4

let installer: any
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installer = e
})
function Studio({
  initial,
  failed,
  initialId,
  copied,
  converted,
  original,
  tabOnly,
  stored,
}: {
  initial: Song
  failed: boolean
  initialId: string
  copied: boolean
  original?: Awaited<ReturnType<typeof protectSource>>
  converted: boolean
  tabOnly?: boolean
  stored: boolean
}) {
  const [simple, simplify] = useState(() => simpleSetting())
  const localId = useRef(initialId)
  const [protection, setProtection] = useState(original)
  const background = useRef(!!tabOnly)
  // Skip exactly the read that opened this snapshot, never an undo back to it.
  const justLoaded = useRef(stored ? initial : undefined)
  const [timelineId, setTimelineId] = useState<{ id: string; title: string }>()
  const [lanes, expand] = useState<string[]>([])
  const [project, dispatch] = useReducer(projectReducer, initial, projectState)
  const p = project.song
  const [selection, markClips] = useState<string[]>([]),
    [panel, show] = useState(innerWidth > 850)
  const [clipboard, copyToBoard] = useState<Taken[]>([]),
    [folded, fold] = useState<string[]>([])
  const selected = selection[0] ?? ''
  const selectedIds = useMemo(() => new Set(selection), [selection])
  const box = useRef<HTMLDivElement>(null)
  function select(id: string) {
    markClips(id ? [id] : [])
  }
  function toggleClip(id: string) {
    markClips(selectedIds.has(id) ? selection.filter((i) => i !== id) : [id, ...selection])
  }
  const [consoleOpen, mixView] = useState(false)
  const [taking, protect] = useState(false)
  const access = useAccess()
  const [unsaved, dirty] = useState(false)
  const [effectRequest, requestEffects] = useState(0)
  const [fx, effectsView] = useState(false),
    [advancedDivision, divide] = useState(0.5)
  const [book, openBook] = useState(false)
  const metersRef = useRef<HTMLDivElement>(null)
  function toggleSimple() {
    if (blocked) return
    toggle(false)
    if (!simple) {
      cutter(false)
      mixView(false)
      expand([])
      if (fx || book) libraryView(false)
    }
    simplify(!simple)
    simpleSetting(!simple)
  }
  function libraryView(open = true, effects = false, group = p.tracks.length ? 'Alla' : 'Loopar') {
    silent()
    openBook(false)
    effectsView(effects)
    show(open)
    if (open && effects) requestEffects((n) => n + 1)
    if (open && !effects) setLibraryStart((prev) => ({ group, request: prev.request + 1 }))
    if (effects && !current && p.tracks.length) focus(p.tracks[0].id)
  }
  const [trackId, focus] = useState(''),
    [mode, modal] = useState(''),
    [menu, toggle] = useState(false)
  const untouched = useRef(copied || converted || failed)
  const [overwrite, setOverwrite] = useState<Link>()
  const [large, setLarge] = useState<Song>()
  const [unplaced, setUnplaced] = useState<Blob>()
  const [hasDrafts, setDrafts] = useState(false)
  useEffect(() => {
    let active = true
    void listMicDrafts(db)
      .then((drafts) => {
        if (!active || !drafts.length) return
        setDrafts(true)
        notify('En avbruten inspelning finns under Arkiv → Avbrutna inspelningar.')
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  function recover(song: Song) {
    close()
    setLarge(song)
    modal('recover')
  }
  function keepTake(blob: Blob) {
    if (!blob.size) return notify('Inspelningen innehöll inget ljud.')
    setUnplaced(blob)
    dirty(true)
    modal('take')
  }
  const [loadingAudio, setLoadingAudio] = useState(false)
  const [saved, status] = useState(
      converted ? 'Musikkopia' : copied ? 'Tillfällig flikkopia' : failed ? 'Kunde inte läsa' : 'Sparar…',
    ),
    offlineState = useOffline(),
    ready = offlineState === 'ready'
  const [run, setRun] = useState(false),
    [record, setRec] = useState(false),
    [busy, wait] = useState('')
  const [includeTail, setTail] = useState(true)
  const [loop, repeat] = useState(false),
    [playingRange, setPlayingRange] = useState<Cycle>(),
    [metro, click] = useState(false),
    [advancedSnap, grid] = useState(true),
    [advancedZoom, setZoom] = useState(1)
  const snap = simple || advancedSnap,
    division = simple ? 0.5 : advancedDivision,
    zoom = simple ? 1 : advancedZoom
  const [msg, tell] = useState(''),
    [width, measure] = useState(700),
    [edit, setEdit] = useState<{
      kind: number
      old?: Clip
      preset?: Sound
      dest?: Track
      sampleAsset?: Blob
    } | null>(null)
  const [libraryStart, setLibraryStart] = useState({
    group: initial.tracks.length ? 'Alla' : 'Loopar',
    request: 0,
  })
  const viewport = useRef<HTMLDivElement>(null),
    line = useRef<HTMLDivElement>(null),
    headmark = useRef<HTMLDivElement>(null),
    time = useRef<HTMLSpanElement>(null)
  const input = useRef<HTMLInputElement>(null),
    cursor = useRef(0),
    msgTimer = useRef(0)
  const micStart = useRef<AbortController | null>(null)
  const [waitingMic, setWaitingMic] = useState(false)
  const mic = useRef<MediaRecorder | null>(null),
    startRec = useRef(0)
  const transport = useRef(0),
    preparing = useRef(false)
  const active = useRef(false),
    [cut, cutter] = useState(false)
  const [ghost, move] = useState<{
    track: string
    clip: Clip
    delta: number
  } | null>(null)
  // Pointer capture keeps the original event handlers alive across keyboard edits.
  const currentSong = useRef(p)
  useLayoutEffect(() => {
    currentSong.current = p
    move(null)
  }, [p])
  const songEnd = useMemo(() => end(p), [p]),
    bar = (width * zoom) / 8.5,
    beats = barLength(p),
    px = bar / beats
  // A shorter song after live removal must not move the displayed loop
  // boundary away from the one already scheduled on the audio clock.
  const automaticRange = {
    start: 0,
    end: songEnd >= 0.25 ? songEnd : beats * 8,
  }
  const region = p.cycle ?? playingRange ?? automaticRange
  const length = Math.max(
    16,
    Math.ceil(Math.max(region.end, songEnd) / beats) + 6,
    (p.sections ?? []).reduce((sum, s) => sum + s.bars, 0) + 2,
    Math.ceil(width / bar),
    record ? Math.ceil((startRec.current + p.bpm * 5) / beats) + 2 : 0,
  )
  const target = useMemo(
    () => (selected ? p.tracks.find((t) => t.clips.some((c) => c.id === selected)) : undefined),
    [p.tracks, selected],
  )
  const chosen = useMemo(() => target?.clips.find((c) => c.id === selected), [target, selected])
  const current = p.tracks.find((t) => t.id === trackId)
  const blocked = !!busy || record
  const watchDrag = useDragReset(project, blocked || !!mode)
  function notify(s: string) {
    tell(s)
    clearTimeout(msgTimer.current)
    msgTimer.current = window.setTimeout(() => tell(''), 3600)
  }
  useEffect(() => {
    if (converted) window.alert(legacyNotice)
    if (needsRecovery(initial)) recover(initial)
    else if (copied) notify('Projektet är redan öppet. Här arbetar du i en separat flikkopia.')
  }, [])
  const files = useProjectFiles(
    p,
    localId.current,
    mode === 'open',
    blocked || !!mode || run || loadingAudio || unsaved || taking,
    newProject,
    () => dialog('open'),
    (file) => {
      if (!mode) dialog('overwrite')
      setOverwrite(file)
    },
    close,
    wait,
    notify,
    untouched.current && localId.current === initialId,
    recover,
  )
  function releaseSource() {
    if (!protection) return
    protection.release()
    setProtection(undefined)
  }
  function persisted(target: string) {
    if (!files.persisted(target)) return false
    releaseSource()
    return true
  }
  const lastMaster = useRef({ id: localId.current, level: p.master || 0.8 })
  useEffect(() => {
    if (p.master || lastMaster.current.id !== localId.current)
      lastMaster.current = { id: localId.current, level: p.master || 0.8 }
  }, [p])
  function viewVersions(project = { id: localId.current, title: p.title }) {
    setTimelineId(project)
    dialog('versions')
  }
  function toggleMaster() {
    if (!blocked) commit({ ...p, master: p.master ? 0 : lastMaster.current.level }, true)
  }
  function silent() {
    audio.quiet()
    window.dispatchEvent(new Event('silence'))
  }
  const pendingSwitch = useRef<AbortController | null>(null)
  function cancelSwitch() {
    pendingSwitch.current?.abort()
    pendingSwitch.current = null
  }
  function close() {
    cancelSwitch()
    dirty(false)
    setOverwrite(undefined)
    setLarge(undefined)
    setUnplaced(undefined)
    modal('')
    toggle(false)
    setEdit(null)
    cutter(false)
  }
  function dialog(s: string) {
    if (blocked) return
    cancelSwitch()
    silent()
    if (s !== 'track') halt()
    toggle(false)
    modal(s)
  }
  const highlighted = useRef<HTMLElement | null>(null)
  function draw(beat: number, follow = false) {
    const v = viewport.current
    const left = v && follow && !access.prefs.still && !lessMotion.matches ? v.scrollLeft : null
    if (p.sections?.length) {
      let edge = 0,
        index = 0
      for (const s of p.sections) {
        edge += s.bars * beats
        if (beat < edge) break
        index++
      }
      const ribbon = viewport.current?.querySelector('.partRibbon')
      const next = index < p.sections.length ? (ribbon?.children[index] as HTMLElement) : null
      if (next !== highlighted.current) {
        highlighted.current?.classList.remove('here')
        next?.classList.add('here')
        highlighted.current = next ?? null
      }
    }
    cursor.current = beat
    const x = beat * px
    const transform = 'translateX(' + x + 'px)'
    if (line.current) line.current.style.transform = transform
    if (headmark.current) headmark.current.style.transform = transform
    if (time.current) {
      const label = clock((beat * 60) / p.bpm)
      if (time.current.textContent !== label) time.current.textContent = label
    }
    if (v && left !== null && (x > left + width - 6 || x < left)) v.scrollLeft = Math.max(0, x - width * 0.15)
  }
  function cancelMicStart() {
    if (!micStart.current) return
    micStart.current.abort()
    micStart.current = null
    setWaitingMic(false)
    wait('')
    audio.halt()
    notify('Inspelningsstarten avbröts.')
  }
  useEffect(
    () => () => {
      micStart.current?.abort()
    },
    [],
  )
  function halt(reset = false) {
    transport.current++
    preparing.current = false
    setLoadingAudio(false)
    if (mic.current?.state === 'recording') {
      mic.current.stop()
      wait('Bearbetar inspelning…')
    }
    active.current = false
    audio.halt()
    setPlayingRange(undefined)
    setRun(false)
    metersRef.current?.querySelectorAll('i').forEach((i) => (i.style.transform = 'scaleX(0)'))
    setRec(false)
    if (reset) draw(0, true)
  }
  function error(reason?: unknown) {
    halt()
    wait('')
    notify(
      reason instanceof Error && reason.message.includes('N-5')
        ? reason.message
        : 'Ljudet kunde inte läsas. Prova en annan ljudfil.',
    )
  }
  function setRegion(range: Cycle) {
    const next = fitCycle(range)
    if (!commit({ ...p, cycle: next }, true, 'cycle')) return
    repeat(true)
    if (active.current) void begin(next.start, metro, true, next)
    else draw(next.start, true)
  }
  function toggleLoop() {
    repeat(!loop)
    if (active.current) void begin(cursor.current, metro, !loop)
  }
  async function begin(at = cursor.current, met = metro, cycling = loop, range = p.cycle ?? automaticRange) {
    silent()
    if (!songEnd) {
      notify('Lägg till ett ljud eller spela in först.')
      return
    }
    if (cycling) {
      if (at < range.start || at >= range.end - 0.001) at = range.start
    } else if (at >= songEnd - 0.001) at = 0
    draw(at, true)
    const request = ++transport.current
    preparing.current = true
    setLoadingAudio(true)
    active.current = true
    try {
      const started = await audio.play(p, at, met, undefined, cycling ? range : undefined)
      if (request !== transport.current) return
      if (started) {
        setPlayingRange(cycling ? range : undefined)
        setRun(true)
      } else halt()
    } catch (reason) {
      if (request === transport.current) error(reason)
    } finally {
      if (request === transport.current) {
        preparing.current = false
        setLoadingAudio(false)
      }
    }
  }
  function pause() {
    if (active.current) halt()
    else void begin()
  }
  function seek(beat: number) {
    if (blocked) return
    draw(Math.max(0, beat))
    if (active.current) {
      if (loop || beat < songEnd) void begin(beat)
      else halt()
    }
  }
  useEffect(() => {
    let id = 0,
      lastFrame = 0
    const tick = (now: number) => {
      if (!active.current) return
      if (preparing.current || now - lastFrame < (lean ? 46 : 30)) {
        id = requestAnimationFrame(tick)
        return
      }
      lastFrame = now
      const beat = audio.position()
      const levels = audio.peaks()
      if (!record && !loop && beat >= songEnd && beat >= audio.playbackEnd(p)) {
        halt(true)
        return
      }
      draw(!record && !loop ? Math.min(beat, songEnd) : beat, true)
      metersRef.current
        ?.querySelectorAll('i')
        .forEach((el, i) => (el.style.transform = 'scaleX(' + Math.min(1, levels[i]) + ')'))
      if (record && beat - startRec.current > p.bpm * 5) {
        halt()
        notify('Inspelningen är klar efter fem minuter.')
        return
      }
      id = requestAnimationFrame(tick)
    }
    if (run) id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [run, record, px, loop, metro, p])
  useEffect(() => {
    const v = viewport.current!
    const observer = new ResizeObserver(() => {
      measure(v.clientWidth - (v.querySelector('.rail')?.clientWidth || 0) - 16)
    })
    observer.observe(v)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    draw(cursor.current)
  }, [px, p.bpm, p.sections])
  useEffect(() => {
    if (untouched.current && p === initial) return
    if (justLoaded.current === p) {
      justLoaded.current = undefined
      untouched.current = false
      persisted(localId.current)
      status('Sparat lokalt')
      return
    }
    justLoaded.current = undefined
    const firstEdit = untouched.current
    untouched.current = false
    let valid = true
    status('Sparar…')
    const id = localId.current
    const persist = () =>
      save(p, id, !background.current)
        .then(() => {
          if (valid && persisted(id)) status('Sparat lokalt')
        })
        .catch(() => {
          if (valid && !files.isSaved()) status('Ej sparat')
        })
    const timer = !firstEdit && project.key.startsWith('text:') ? window.setTimeout(persist, 200) : undefined
    if (timer === undefined) void persist()
    return () => {
      clearTimeout(timer)
      valid = false
    }
  }, [p])
  // Enqueue the first project write before its version in the same IndexedDB store.
  const markRestore = useVersions(p, localId.current, notify)
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (record || taking || unsaved || busy || (!untouched.current && !files.isSaved())) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [record, taking, unsaved, busy, p])
  function withinLimits(song: Song, previous?: Song) {
    try {
      checkLimits(song, previous)
      return true
    } catch (e) {
      explainLimit(e instanceof IncompatibleProject ? e.message : 'Ändringen är för stor.')
      return false
    }
  }
  function explainLimit(reason: string) {
    if (document.querySelector('dialog[open]')) window.alert(reason)
    else notify(reason)
    return false
  }
  function canAdd(t?: Track) {
    if (!t && p.tracks.length >= maxTracks)
      return explainLimit(
        `Låten har redan ${maxTracks} spår. Ta bort ett spår eller använd ett befintligt spår.`,
      )
    if (t && t.clips.length >= 2000) return explainLimit('Spåret rymmer 2 000 klipp. Välj ett annat spår.')
    return true
  }
  function commit(next: Song, mix = false, key = '') {
    if (p !== currentSong.current) return false
    if (!mix && !withinLimits(next, p)) return false
    cancelSwitch()
    if (!mix) halt()
    else if (!key.startsWith('text:')) audio.mixChange(next)
    dispatch({ type: 'commit', song: next, key, at: Date.now() })
    return true
  }
  function visitPart(start: number, to?: number) {
    if (blocked) return
    if (mode) close()
    if (to !== undefined) setRegion({ start, end: to })
    else {
      const restart = active.current
      repeat(false)
      if (restart) {
        if (start < songEnd) void begin(start, metro, false)
        else halt()
      }
    }
    draw(start, true)
  }
  // Only restore focus when the command removed or disabled the focused control.
  const commandFocus = useRef<{
    previous: HTMLElement
    lane: Element | null
    trackIndex?: number
  } | null>(null)
  useLayoutEffect(() => {
    const pending = commandFocus.current
    commandFocus.current = null
    if (!pending) return
    const { previous, lane } = pending
    if (document.activeElement !== document.body && document.activeElement !== previous) return
    if (previous.isConnected && !previous.matches(':disabled')) return
    if (pending.trackIndex !== undefined) {
      const menus = document.querySelectorAll<HTMLElement>('.trackTop .trackMenu')
      const next = menus[Math.min(pending.trackIndex, menus.length - 1)]
      ;(next ?? document.querySelector<HTMLElement>('.addTrack'))?.focus()
    } else if (previous.closest('.quick')) {
      document.querySelector<HTMLElement>('.quick button:enabled')?.focus()
    } else {
      const next = lane?.isConnected ? lane.querySelector<HTMLElement>('.clip') : null
      const fallback = next ?? document.querySelector<HTMLElement>('.addTrack')
      fallback?.focus()
    }
  }, [p])
  function rememberCommandFocus() {
    const active = document.activeElement
    if (
      active instanceof HTMLElement &&
      active.matches('.clip, .clipKey, .simpleTool, .quick button, .selectionBtn')
    )
      commandFocus.current = {
        previous: active,
        lane: active.closest('.lane'),
      }
  }
  function history(back = true) {
    if (blocked || !(back ? project.past : project.future).length) return
    rememberCommandFocus()
    halt()
    cancelSwitch()
    dispatch({ type: back ? 'undo' : 'redo' })
    select('')
  }
  function change(t: Track, patch: Partial<Track>, key = '') {
    if (blocked) return
    if (patch.automation) {
      try {
        checkCurveLimits(patch.automation)
      } catch (e) {
        return explainLimit((e as Error).message)
      }
    }
    return commit(withTrack(p, t.id, patch), !patch.clips, key)
  }
  function replace(t: Track, c: Clip, replacements: Clip[]) {
    return change(t, {
      clips: t.clips.flatMap((a) => (a.id === c.id ? replacements : [a])),
    })
  }
  function split(t: Track, c: Clip, at: number) {
    const d = at - c.start
    if (d < 0.02 || c.len - d < 0.02) {
      notify('Placera spelhuvudet inuti klippet för att dela det.')
      return
    }
    const second = { ...portion(c, d, c.len - d, p.bpm), id: uid(), start: at }
    if (!replace(t, c, [portion(c, 0, d, p.bpm), second])) return
    select(second.id)
  }
  function selectedClips(): Taken[] {
    return p.tracks.flatMap((t) =>
      t.clips
        .filter((c) => selectedIds.has(c.id))
        .map((c) => ({
          track: t.id,
          c,
          bpm: p.bpm,
          files: soundFiles(c.sound)
            .filter((id) => Object.hasOwn(p.assets, id))
            .map((id) => [id, p.assets[id]] as [string, Blob]),
        })),
    )
  }
  function shiftClips(delta: number) {
    const shift = Math.max(delta, -Math.min(...selectedClips().map(({ c }) => c.start)))
    if (!shift || !Number.isFinite(shift)) return
    commit({
      ...p,
      tracks: p.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) => (selectedIds.has(c.id) ? { ...c, start: c.start + shift } : c)),
      })),
    })
  }
  function paste(items: Taken[], duplicate = false) {
    if (!items.length || blocked) return
    if (items.some((item) => !p.tracks.some((t) => t.id === item.track)))
      return notify('Ett kopierat spår har tagits bort. Kopiera på nytt.')
    const first = Math.min(...items.map(({ c }) => c.start))
    const at = duplicate ? Math.max(...items.map(({ c }) => c.start + c.len)) : cursor.current
    const ids: string[] = []
    const assets = { ...p.assets }
    const tracks = p.tracks.map((t) => {
      const source = items.filter((i) => i.track === t.id)
      if (!source.length) return t
      const groups = new Map<string, string>()
      const clips = source.map(({ c }) => c)
      const adjusted = source[0].bpm === p.bpm ? clips : timedClips(clips, p.bpm / source[0].bpm)
      const copies = adjusted.map((c, i) => {
        for (const [file, blob] of source[i].files) assets[file] = blob
        const id = uid()
        ids.push(id)
        if (c.comp && !groups.has(c.comp)) groups.set(c.comp, uid())
        return {
          ...c,
          id,
          start: at + (c.start - first),
          ...(c.comp && { comp: groups.get(c.comp)! }),
        }
      })

      const old = duplicate
        ? t.clips.map((c) => (c.start >= at ? { ...c, start: c.start + (at - first) } : c))
        : t.clips
      return { ...t, clips: [...old, ...copies] }
    })
    if (!commit({ ...p, tracks, assets })) return
    markClips(ids)
    focus(items[0].track)
    draw(at, true)
  }
  function editClip(action: string) {
    if (blocked) return
    if (action === 'paste') return paste(clipboard)
    if (action === 'all') {
      markClips(p.tracks.flatMap((t) => t.clips.map((c) => c.id)))
      return
    }
    if (!target || !chosen) return
    if (action === 'split') {
      const at = cursor.current
      const splitIds: string[] = []
      const tracks = p.tracks.map((t) => ({
        ...t,
        clips: t.clips.flatMap((c) => {
          const d = at - c.start
          if (!selectedIds.has(c.id) || d < 0.02 || c.len - d < 0.02) return [c]
          const id = uid()
          splitIds.push(id)
          return [portion(c, 0, d, p.bpm), { ...portion(c, d, c.len - d, p.bpm), id, start: at }]
        }),
      }))
      if (!splitIds.length) return notify('Placera spelhuvudet inuti ett markerat klipp.')
      if (!commit({ ...p, tracks })) return
      markClips(splitIds)
    }
    if (action === 'store' || action === 'cut') {
      const items = selectedClips()
      copyToBoard(items)
      notify(items.length + ' klipp i urklipp. Placera markören och tryck Ctrl + V.')
    }
    if (action === 'delete' || action === 'cut') {
      const tracks = p.tracks.map((t) => ({
        ...t,
        clips: t.clips.filter((c) => !selectedIds.has(c.id)),
      }))
      if (!commit({ ...p, tracks })) return
      rememberCommandFocus()
      select('')
    }
    if (action === 'copy') paste(selectedClips(), true)
  }
  function addPack(parts: Sound[]) {
    if (blocked) return
    silent()
    const tracks = parts.map((s) => track(s.kind, [clip(s, cursor.current, p.bpm)], s.voice))
    if (!commit({ ...p, tracks: [...p.tracks, ...tracks] })) return
    focus(tracks[0].id)
    select(tracks[0].clips[0].id)
    if (innerWidth <= 850) show(false)
    requestAnimationFrame(() => viewport.current?.scrollTo({ top: viewport.current.scrollHeight }))
  }
  function add(
    sound: Sound,
    t?: Track,
    at: number | { part: Clip; bpm: number } = cursor.current,
    asset?: Blob,
    guitar?: Pick<Track, 'amp' | 'instrument' | 'instrumentLevel' | 'automation'>,
    delay = 0,
  ) {
    if (record || !canAdd(t)) return false
    const base = typeof at === 'number' || at.bpm === p.bpm ? p : tempo(p, at.bpm)
    const c =
      typeof at === 'number'
        ? clip(librarySound(sound, p), at, p.bpm)
        : clip(sound, at.part.start, base.bpm, at.part.len)
    if (typeof at !== 'number' && base !== p) {
      // Changing tempo moves adjacent cuts together. Anchor the backing to the
      // adjusted source and commit tempo and backing as a single undoable edit.
      const source = base.tracks
        .find((t) => t.clips.some((x) => x.id === at.part.id))
        ?.clips.find((x) => x.id === at.part.id)
      if (!source) return false
      c.start = source.start + Math.max(0, at.part.offset - source.offset)
    }
    const trim = (delay * p.bpm) / 60
    if (trim < 0) {
      c.start -= trim
      if (sound.category === 'Tagning') c.takeLead = -delay
    }
    if (trim > 0 && c.len > trim + 0.01) {
      c.offset = trim
      c.len -= trim
    }
    const dest =
      t ||
      track(
        guitar?.instrument ? 3 : sound.kind,
        [],
        (guitar?.instrument ? 'N-5' : undefined) ||
          sound.sampler?.name ||
          sound.voice ||
          (sound.kind === 6 ||
          sound.category === 'Tagning' ||
          (sound.kind === 5 && sound.name.endsWith(' · Kör'))
            ? sound.name
            : names[sound.kind]),
      )
    const edited = { ...dest, ...guitar, clips: [...dest.clips, c] }
    if (
      !commit({
        ...withFirstKey(base, sound),
        tracks: t ? base.tracks.map((a) => (a === t ? edited : a)) : [...base.tracks, edited],
        assets: asset ? { ...p.assets, [sound.sampler?.file ?? sound.file!]: asset } : p.assets,
      })
    )
      return false
    close()
    silent()
    select(c.id)
    focus(dest.id)
    if (!t) requestAnimationFrame(() => viewport.current?.scrollTo({ top: viewport.current.scrollHeight }))
    if (innerWidth <= 850) show(false)
    return true
  }
  async function addFile(
    blob: Blob,
    name: string,
    at: number,
    t?: Track,
    isMic = false,
    voice: boolean | 'take' = false,
    guitar?: { amp?: Amp },
    delay = 0,
  ) {
    const full = audioBytes(p) + blob.size > maxAudio
    if (!canAdd(t) || full) {
      wait('')
      if (isMic) keepTake(blob)
      else if (full) explainLimit('Egna ljud får tillsammans vara högst 256 MiB per projekt.')
      return
    }
    wait('Läser ljud…')
    try {
      if (blob instanceof File) blob = await detachFile(blob)
      const buf = await audio.decode(blob)
      const s: Sound = {
        kind: isMic ? 5 : 6,
        category: voice === 'take' ? 'Tagning' : 'Eget ljud',
        name,
        file: 'user-' + uid(),
        seconds: buf.duration,
      }
      if (!add(s, t, at, blob, guitar, delay)) {
        if (isMic) keepTake(blob)
      } else if (voice) modal(voice === 'take' ? 'takes' : 'vocals')
    } catch (e) {
      if (isMic) return keepTake(blob)
      if (e instanceof IncompatibleProject) return notify(e.message)
      error()
    } finally {
      wait('')
    }
  }
  async function capture(voice: boolean | 'take' = false, guitar?: { amp?: Amp }, takes: Clip[] = []) {
    if (record) {
      halt()
      return
    }
    if (busy) return
    if (
      voice === 'take' &&
      unsaved &&
      !window.confirm('Börja en ny tagning och lämna utkastet utan att spara?')
    )
      return
    const dest = !guitar && !voice && current?.kind === 5 ? current : undefined
    if (!canAdd(dest)) return
    if (audioBytes(p) >= maxAudio)
      return explainLimit('Egna ljud fyller redan 256 MiB. Frigör plats före inspelning.')
    close()
    silent()
    halt()
    try {
      audio.unlock()
    } catch {
      notify('Ljudenheten kunde inte starta. Kontrollera ljudinställningarna.')
      return
    }
    const request = new AbortController()
    micStart.current = request
    setWaitingMic(true)
    wait('Väntar på mikrofonen… Stoppa eller Esc avbryter.')
    let stream: MediaStream | undefined
    let backup: ReturnType<typeof protectMic> | undefined
    try {
      stream = await requestInput(request.signal)
      if (request.signal.aborted) return
      wait('Förbereder inspelning… Stoppa eller Esc avbryter.')
      const rec = new MediaRecorder(stream),
        chunks: Blob[] = []
      let delay = 0
      const at = (startRec.current = takes[0] ? takeStart(takes[0], p.bpm) : cursor.current)
      const monitor = voice === 'take' ? backing(p, at, takes) : p
      // Animation frames can be suspended in a background tab.
      const duration = 5 * 60_000
      let deadline = Infinity
      let timer: number | undefined
      function finish() {
        if (mic.current !== rec || rec.state !== 'recording') return
        halt()
        notify('Inspelningen är klar efter fem minuter.')
      }
      rec.ondataavailable = (e) => {
        if (e.data.size) {
          chunks.push(e.data)
          backup?.append(e.data)
        }
        if (performance.now() >= deadline) finish()
      }
      rec.onstop = async () => {
        clearTimeout(timer)
        if (mic.current !== rec) {
          void backup?.finish()
          return
        }
        stream!.getTracks().forEach((t) => t.stop())
        wait('Bearbetar inspelning…')
        mic.current = null
        active.current = false
        audio.halt()
        setRec(false)
        setRun(false)
        draw(at, true)
        const blob = new Blob(chunks, { type: rec.mimeType })
        await backup?.finish(blob)
        await addFile(
          blob,
          guitar
            ? 'Gitarr'
            : voice === 'take'
              ? 'Tagning ' +
                (p.tracks.reduce(
                  (n, t) => n + t.clips.filter((c) => c.sound.category === 'Tagning').length,
                  0,
                ) +
                  1)
              : 'Inspelning',
          at,
          dest,
          true,
          voice,
          guitar,
          delay,
        )
      }
      if (
        !(await audio.play(monitor, at, metro, (latency) => {
          request.signal.throwIfAborted()
          const input = stream!.getAudioTracks()[0]?.getSettings() as
            (MediaTrackSettings & { latency?: number }) | undefined
          delay = latency + (input?.latency || 0) + adjustment() / 1000
          rec.start(1000)
          backup = protectMic(db, localId.current, p.title, () => {
            notify('Inspelningen fortsätter utan fullt kraschskydd. Kontrollera ledigt utrymme.')
          })
          mic.current = rec
          deadline = performance.now() + duration
          timer = window.setTimeout(finish, duration)
        }))
      ) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      if (request.signal.aborted) return
      active.current = true
      setRec(true)
      setRun(true)
    } catch {
      if (request.signal.aborted) return
      mic.current = null
      void backup?.finish()
      stream?.getTracks().forEach((t) => t.stop())
      halt()
      notify(
        stream
          ? 'Inspelningen kunde inte starta. Kontrollera ljudenheten och låtens ljud.'
          : 'Mikrofonen kunde inte starta. Kontrollera behörigheten i Chrome.',
      )
    } finally {
      if (micStart.current === request) {
        micStart.current = null
        setWaitingMic(false)
        wait('')
      }
    }
  }
  async function newProject(song: Song | undefined, id = uid(), linked?: Link, signal?: AbortSignal) {
    if (pendingSwitch.current || signal?.aborted) return
    const request = new AbortController()
    pendingSwitch.current = request
    try {
      await switchProject(
        song,
        id,
        linked,
        signal ? AbortSignal.any([signal, request.signal]) : request.signal,
      )
    } finally {
      if (pendingSwitch.current === request) pendingSwitch.current = null
    }
  }
  function chooseLocal(id: string) {
    background.current = false
    rememberTab(id)
    void activateProject(id).catch(() => {
      if (localId.current === id) notify('Låten är öppen men kunde inte väljas som startprojekt.')
    })
  }
  async function switchProject(source: Song | undefined, id: string, linked?: Link, signal?: AbortSignal) {
    if (signal?.aborted) return
    if (source && hasLegacy(source)) {
      if (needsRecovery(source)) return recover(source)
      if (!window.confirm(legacyNotice)) return
      source = musicCopy(source)
      id = uid()
      linked = undefined
    }
    if (id === localId.current) {
      if (needsRecovery(p)) return recover(p)
      close()
      if (!untouched.current) chooseLocal(id)
      return
    }
    if (source && needsRecovery(source)) return recover(source)
    if (source && !withinLimits(source)) return
    if (!untouched.current && !files.isSaved()) {
      const previousId = localId.current
      try {
        await save(p, previousId, !background.current)
        if (signal?.aborted || localId.current !== previousId || !persisted(previousId)) return
        status('Sparat lokalt')
      } catch {
        const rescued = !signal?.aborted && (await files.hasRescue())
        if (signal?.aborted || localId.current !== previousId || currentSong.current !== p) return
        if (
          !rescued &&
          !window.confirm(
            'Kunde inte spara lokalt. Byt bara om du har en aktuell projektfil eller vill kasta dina osparade ändringar. Vill du byta låt ändå?',
          )
        )
          return
      }
    }
    let song = source
    let nextSource: Awaited<ReturnType<typeof protectSource>> | undefined
    try {
      if (signal?.aborted) return
      const accepted = await lockProject(id, async () => {
        if (signal?.aborted) return false
        if (source) return true
        song = await localSong(id)
        if (signal?.aborted) return false
        const notice = missingPatchNotice(song)
        if (notice) window.alert(notice)
        if (needsRecovery(song)) {
          recover(song)
          return false
        }
        if (hasLegacy(song)) {
          // Take the deletion guard before dropping the original's edit lock.
          if (window.confirm(legacyNotice)) nextSource = await protectSource(id)
          return false
        }
        return withinLimits(song)
      })
      if (!song) return
      if (!accepted) {
        if (!nextSource || signal?.aborted) return
        source = song = musicCopy(song)
        id = uid()
        linked = undefined
        if (!withinLimits(song) || !(await lockProject(id, async () => !signal?.aborted))) return
      }
      releaseSource()
      setProtection(nextSource)
      nextSource = undefined
    } catch (e) {
      if (signal?.aborted) return
      close()
      notify(
        e instanceof ProjectInUse || e instanceof IncompatibleProject
          ? e.message
          : 'Kunde inte öppna projektet. Kontrollera att det finns kvar.',
      )
      return
    } finally {
      nextSource?.release()
    }
    localId.current = id
    background.current = false
    if (!source) {
      justLoaded.current = song
      chooseLocal(id)
    }
    files.opened(id, linked)
    openBook(false)
    tell('')
    expand([])
    fold([])
    copyToBoard([])
    close()
    silent()
    halt(true)
    select('')
    focus('')
    repeat(false)
    mixView(false)
    dispatch({ type: 'open', song })
    if (!song.tracks.length) libraryView(innerWidth > 850, false, 'Loopar')
    else if (!fx) setLibraryStart((prev) => ({ group: 'Alla', request: prev.request + 1 }))
    viewport.current?.scrollTo(0, 0)
  }
  function exportProject() {
    close()
    void downloadProject(p)
  }
  async function exportAudio() {
    close()
    halt()
    wait('Mixar WAV…')
    try {
      download(await audio.wav(p, includeTail), p.title, 'wav')
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Exporten misslyckades.')
    } finally {
      wait('')
    }
  }
  function playTrack(t: Track) {
    if (blocked) return
    const s =
      t.clips.find((c) => c.id === selected && c.sound.notes)?.sound ??
      t.clips.find((c) => c.sound.notes)?.sound
    if (t.instrument) {
      if (!canAdd(t)) return
      dialog('pattern')
      setEdit({ kind: 3, dest: t })
      return
    }
    if (!s) {
      dialog('track')
      return
    }
    if (!canAdd(t)) return
    dialog('pattern')
    setEdit({
      kind: s.kind,
      dest: t,
      preset: s.sampler
        ? s
        : s.synth
          ? {
              name: s.voice || names[s.kind] + ' 01',
              category: 'Syntstudio',
              kind: s.kind,
              voice: s.voice,
              synth: s.synth,
              tone: s.tone,
              level: s.level,
            }
          : s.voice
            ? presets.find((i) => i.voice === s.voice)
            : undefined,
    })
  }
  function editNotes(kind: number, old?: Clip) {
    if (!old && !canAdd()) return
    dialog('pattern')
    setEdit({
      kind,
      old,
      preset: old
        ? undefined
        : presets.find(
            (s) =>
              s.voice ===
              [
                'Kit Breakbeat',
                'Funkbas',
                'Flygel',
                'Neon Lead',
                '',
                '',
                '',
                'Elgitarr ren',
                'Fiol',
                'Trumpet',
                'Vokalkör',
                'Marimba',
              ][kind],
          ),
    })
  }
  function addEmpty(kind: number) {
    const t = track(kind)
    if (!commit({ ...p, tracks: [...p.tracks, t] })) return
    focus(t.id)
    select('')
    close()
    requestAnimationFrame(() => viewport.current?.scrollTo({ top: viewport.current.scrollHeight }))
  }
  function quantize(v: number) {
    return Math.max(0, snap ? Math.round(v / division) * division : v)
  }
  function beatAt(e: { clientX: number; currentTarget: HTMLElement }) {
    return quantize((e.clientX - e.currentTarget.getBoundingClientRect().left) / px)
  }
  function drop(e: DragEvent<HTMLDivElement>, t?: Track) {
    e.preventDefault()
    e.currentTarget.classList.remove('over')
    if (blocked) return
    const at = t ? beatAt(e) : cursor.current,
      s = library.find((l) => l.name === e.dataTransfer.getData('text/najad'))
    const f = e.dataTransfer.files[0]
    if (s) add(s, t, at)
    else if (f) void addFile(f, f.name, at, t)
  }
  function marquee(e: PointerEvent<HTMLDivElement>, t: Track) {
    if (blocked || e.button !== 0) return
    const el = e.currentTarget,
      rect = box.current!,
      x = e.clientX,
      y = e.clientY
    focus(t.id)
    const at = beatAt(e),
      extend = e.shiftKey || e.ctrlKey || e.metaKey
    const start = extend ? selection : []
    const clips = () =>
      Array.from(viewport.current!.querySelectorAll<HTMLElement>('[data-clip]'), (n) => ({
        id: n.dataset.clip!,
        b: n.getBoundingClientRect(),
      }))
    let moved = false
    const clean = watchDrag(el, () => {
      rect.style.display = 'none'
    })
    el.setPointerCapture(e.pointerId)
    el.onpointermove = (ev) => {
      if (!moved && Math.hypot(ev.clientX - x, ev.clientY - y) < 5) return
      moved = true
      const l = Math.min(x, ev.clientX),
        r = Math.max(x, ev.clientX),
        u = Math.min(y, ev.clientY),
        d = Math.max(y, ev.clientY)
      Object.assign(rect.style, {
        display: 'block',
        left: l + 'px',
        top: u + 'px',
        width: r - l + 'px',
        height: d - u + 'px',
      })
    }
    el.onpointerup = () => {
      if (moved) {
        const a = rect.getBoundingClientRect()
        markClips([
          ...new Set([
            ...start,
            ...clips()
              .filter(({ b }) => b.right > a.left && b.left < a.right && b.bottom > a.top && b.top < a.bottom)
              .map((c) => c.id),
          ]),
        ])
      } else {
        if (!extend) select('')
        seek(at)
      }
      clean()
    }
  }
  function drag(e: PointerEvent<HTMLDivElement>, t: Track, c: Clip) {
    if (blocked || e.button !== 0) return
    e.stopPropagation()
    focus(t.id)
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      toggleClip(c.id)
      return
    }
    const fade = (e.target as HTMLElement).dataset.fade
    if (!cut && c.sound.file && (fade === 'fadeIn' || fade === 'fadeOut')) {
      const el = e.currentTarget,
        x = e.clientX
      const seconds = (c.len * 60) / p.bpm
      const start = Math.max(0, (c.mix?.[fade] ?? 0) - (c.mix?.[fade === 'fadeIn' ? 'left' : 'right'] ?? 0))
      const done = watchDrag(el, () => move(null))
      el.setPointerCapture(e.pointerId)
      let next = c
      el.onpointermove = (ev) => {
        const delta = ((ev.clientX - x) * (fade === 'fadeIn' ? 1 : -1) * 60) / (px * p.bpm)
        next =
          Math.abs(ev.clientX - x) < 2
            ? c
            : adjusted(c, fade, bound(start + delta, 0, Math.min(seconds, 300)))
        move({ track: t.id, clip: next, delta: 0 })
      }
      el.onpointerup = () => {
        done()
        if (next !== c && currentSong.current === p) replace(t, c, [next])
      }
      return
    }
    const multi =
      !cut && selection.length > 1 && selectedIds.has(c.id) && !(e.target as HTMLElement).closest('.extend')
    if (!multi) select(c.id)
    const earliest = multi ? Math.min(...selectedClips().map(({ c }) => c.start)) : c.start
    const el = e.currentTarget
    const point = quantize(c.start + (e.clientX - el.getBoundingClientRect().left) / px)
    if (cut) {
      split(t, c, point)
      return
    }
    const resize = (e.target as HTMLElement).closest('.extend')
    const left = resize?.classList.contains('trim')
    const max = c.sound.beats ? Math.max(512, c.len) : lengthOf(c.sound, p.bpm) - c.offset
    const min = Math.min(0.125, c.len / 2)
    const x = e.clientX
    let next = c
    const done = watchDrag(el, () => move(null))
    el.setPointerCapture(e.pointerId)
    el.onpointermove = (ev) => {
      if (currentSong.current !== p) return
      if (Math.abs(ev.clientX - x) < 3) {
        next = c
        move(null)
        return
      }
      const delta = (ev.clientX - x) / px
      if (left) {
        const shift = bound(quantize(c.start + delta) - c.start, -Math.min(c.start, c.offset), c.len - min)
        next = portion(c, shift, c.len - shift, p.bpm)
      } else if (resize) next = portion(c, 0, bound(quantize(c.len + delta), min, max), p.bpm)
      else
        next = {
          ...c,
          start: Math.max(c.start - earliest, quantize(c.start + delta)),
        }
      move({
        track: t.id,
        clip: next,
        delta: multi ? next.start - c.start : 0,
      })
    }
    el.onpointerup = (ev) => {
      done()
      if (currentSong.current !== p) return
      const row = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-track]')
        ?.dataset.track
      if (multi) {
        if (next !== c) shiftClips(next.start - c.start)
        else seek(point)
        return
      }
      if (!resize && row && row !== t.id) {
        if (
          !commit({
            ...p,
            tracks: p.tracks.map((a) =>
              a.id === t.id
                ? { ...a, clips: a.clips.filter((z) => z !== c) }
                : a.id === row
                  ? { ...a, clips: [...a.clips, next] }
                  : a,
            ),
          })
        )
          return
        focus(row)
      } else if (next !== c) replace(t, c, [next])
      else if (!resize) seek(point)
    }
  }
  const handleFiles = useEffectEvent((e: KeyboardEvent) => {
    const key = e.key.toLowerCase()
    if (e.altKey || !(e.ctrlKey || e.metaKey) || (key !== 's' && key !== 'o')) return
    e.preventDefault()
    if (mode || e.repeat) return
    if (blocked) return notify('Avsluta den pågående åtgärden först.')
    if (key === 's') void files.saveAs(e.shiftKey)
    else void files.choose()
  })
  const handleKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape' && micStart.current) {
      e.preventDefault()
      cancelMicStart()
      return
    }
    if (
      mode ||
      busy ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement ||
      (e.target instanceof HTMLInputElement && e.target.type !== 'range')
    )
      return
    if (e.target instanceof HTMLInputElement && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key))
      return
    const k = e.key.toLowerCase(),
      ctrl = e.ctrlKey || e.metaKey
    if (menu && k === 'escape') {
      e.preventDefault()
      toggle(false)
      document.querySelector<HTMLElement>('.fileMenu>button')?.focus()
      return
    }
    if (k === 'escape') {
      silent()
      cutter(false)
      select('')
      return
    }
    if (
      e.altKey ||
      (k === ' ' &&
        e.target instanceof HTMLElement &&
        e.target.matches('button:focus-visible:not([data-point]),summary,.clip'))
    )
      return
    if (k === ' ' && !e.repeat) {
      e.preventDefault()
      pause()
      return
    }
    if (record) return
    if (ctrl && ['z', 'y', 'd', 'c', 'x', 'v', 'a', 'g'].includes(k)) {
      e.preventDefault()
      if (k === 'z' || k === 'y') history(k === 'z' && !e.shiftKey)
      if (k === 'g') dialog('groups')
      if (k === 'c') editClip('store')
      if (k === 'x') editClip('cut')
      if (k === 'v') editClip('paste')
      if (k === 'a') editClip('all')
      if (k === 'd') editClip('copy')
    } else if (k === 'delete' || k === 'backspace') {
      e.preventDefault()
      if (e.target instanceof Element && e.target.closest('input, .autoRow, .console, .rail, [role="slider"]'))
        return
      editClip('delete')
    } else if (k === 's' && !ctrl) editClip('split')
    else if (k === 'home') halt(true)
    else if (k === 'arrowleft' || k === 'arrowright') {
      const delta = (k === 'arrowleft' ? -1 : 1) * (snap ? division : 0.25)
      if (e.shiftKey && chosen && target) shiftClips(delta)
      else seek(cursor.current + delta)
    }
  })
  useEffect(() => {
    const key = (e: KeyboardEvent) => handleKey(e)
    const shortcuts = (e: KeyboardEvent) => handleFiles(e)
    window.addEventListener('keydown', shortcuts, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', shortcuts, true)
      window.removeEventListener('keydown', key)
    }
  }, [])
  const zone = {
    onDragOver: (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault()
      e.currentTarget.classList.add('over')
    },
    onDragLeave: (e: DragEvent<HTMLDivElement>) => e.currentTarget.classList.remove('over'),
  }
  const offlineText = {
    ready: 'Redo offline',
    uncontrolled: 'Ladda om för offline',
    loading: 'Förbereder offline',
    error: 'Kontrollera offline',
    waiting: 'Uppdatering klar',
  }[offlineState]
  const selectedHeading = chosen && patternTitle(chosen.sound, p)
  const moving = ghost?.delta ?? 0
  const actions = useClipActions({
    track: (id) => p.tracks.find((t) => t.id === id)!,
    drag,
    tune(t, c) {
      if (blocked) return
      focus(t.id)
      select(c.id)
      dialog('tune')
    },
    edit(t, c) {
      if (blocked) return
      focus(t.id)
      select(c.id)
      if (c.sound.notes) editNotes(c.sound.kind, c)
      else if (c.sound.file) dialog('wave')
    },
    key(e, t, c) {
      if (e.key === 'F2' && !blocked && (c.sound.notes || c.sound.file)) {
        e.preventDefault()
        focus(t.id)
        select(c.id)
        if (c.sound.notes) editNotes(c.sound.kind, c)
        else dialog('wave')
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        if (e.repeat) return
        focus(t.id)
        if (e.shiftKey || e.ctrlKey || e.metaKey) toggleClip(c.id)
        else select(c.id)
        seek(c.start)
      }
    },
  })
  const redoBtn = (back: boolean) => (
    <Btn
      label={back ? 'Ångra (Ctrl+Z)' : 'Gör om (Ctrl+Y)'}
      disabled={blocked || !(back ? project.past : project.future).length}
      onClick={() => history(back)}
    >
      {back ? <Undo2 /> : <Redo2 />}
    </Btn>
  )
  const addBtn = (
    <button className="primary addTrack" disabled={blocked} onClick={() => dialog('add')}>
      <Plus />
      Lägg till spår
    </button>
  )
  return (
    <div className={'app ' + (lean ? 'lean ' : '') + (simple ? 'simple ' : '') + (panel ? 'withPanel' : '')}>
      <nav aria-label="Genvägar" className="skipLinks">
        <button
          onClick={() => {
            const target =
              document.querySelector<HTMLElement>('.clip') ??
              document.querySelector<HTMLElement>('.addTrack:not(:disabled)') ??
              document.querySelector<HTMLElement>('.fileMenu>button')
            target?.focus()
          }}
        >
          Hoppa till tidslinjen
        </button>
        <button onClick={() => document.querySelector<HTMLElement>('.transport .play')?.focus()}>
          Hoppa till uppspelning
        </button>
        <button onClick={() => dialog('access')}>Öppna tillgänglighet</button>
      </nav>
      <span className="srStatus" role="status" aria-atomic="true">
        {chosen && target
          ? selectedHeading +
            ' på ' +
            target.name +
            ', start vid slag ' +
            (chosen.start + 1).toFixed(2).replace('.', ',') +
            ', ' +
            selection.length +
            ' markerade'
          : ''}
      </span>
      <div className="marquee" ref={box} />
      <header>
        <div className="brand">
          <img src="./icon.svg" width="32" height="32" alt="" />
          <b>
            Najad <span>Studio</span>
          </b>
        </div>
        <div
          className="fileMenu"
          onBlur={(e) => {
            if (menu && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) toggle(false)
          }}
        >
          <button aria-expanded={menu} disabled={blocked} onClick={() => toggle(!menu)}>
            Arkiv
            <ChevronDown size={14} />
          </button>
          {menu && (
            <>
              <div className="shield" onClick={() => toggle(false)} />
              <div className="dropdown">
                <button onClick={() => dialog('projects')}>
                  <FolderClosed />
                  Mina projekt
                </button>
                {needsRecovery(p) && (
                  <button
                    onClick={() => {
                      silent()
                      halt()
                      recover(p)
                    }}
                  >
                    <FolderClosed /> Öppna en mindre kopia
                  </button>
                )}
                <button onClick={() => viewVersions()}>
                  <Glyph name="history" />
                  Versionshistorik
                </button>
                <button onClick={() => dialog('micDrafts')}>
                  <AudioLines />
                  Avbrutna inspelningar{hasDrafts && <span aria-hidden="true"> •</span>}
                </button>
                <button onClick={() => dialog('new')}>
                  <FilePlus />
                  Nytt projekt
                </button>
                <button
                  onClick={() => {
                    toggle(false)
                    void files.choose()
                  }}
                >
                  <FolderOpen />
                  Öppna projekt <kbd>Ctrl O</kbd>
                </button>
                <button onClick={() => void files.saveAs()} title={files.linked?.handle.name}>
                  <Save />
                  Spara projektfil <kbd>Ctrl S</kbd>
                </button>
                {files.canSaveAs && files.linked && (
                  <>
                    <small className="linkedFile" title={files.linked.handle.name}>
                      {files.linked.handle.name}
                    </small>
                    <button onClick={() => void files.saveAs(true)}>
                      <Copy />
                      Spara som… <kbd>Ctrl ⇧ S</kbd>
                    </button>
                    <button
                      onClick={() => {
                        void files.attach(undefined).then((ok) => {
                          if (ok) notify('Filkopplingen har tagits bort. Filen finns kvar på disk.')
                        })
                        toggle(false)
                      }}
                    >
                      <X />
                      Koppla loss fil
                    </button>
                  </>
                )}
                <hr />
                <button
                  onClick={() => {
                    toggle(false)
                    input.current?.click()
                  }}
                >
                  <FileAudio />
                  Importera ljud
                </button>
                <button onClick={() => dialog('midiImport')}>
                  <FileMusic />
                  Importera MIDI-fil
                </button>
                <button onClick={() => dialog('export')}>
                  <Download />
                  Exportera
                </button>
                <button onClick={() => dialog('templates')}>
                  <PanelsTopLeft /> Musikmallar
                </button>
                <button onClick={() => dialog('example')}>
                  <Headphones />
                  Öppna exempellåt
                </button>
                <hr />
                <button onClick={() => dialog('settings')}>
                  <SlidersHorizontal /> Projektinställningar
                </button>
                <button onClick={() => dialog('device')}>
                  <MonitorCheck /> Kontrollera enheten
                </button>
                <button onClick={() => dialog('install')}>
                  <HardDriveDownload />
                  Installera appen
                </button>
                <button onClick={() => dialog('access')}>
                  <Accessibility />
                  Tillgänglighet
                </button>
                <button onClick={() => dialog('help')}>
                  <HelpCircle />
                  Hjälp och licenser
                </button>
              </div>
            </>
          )}
        </div>
        <button className="menuItem" onClick={() => dialog('edit')}>
          Redigera
        </button>
        <button className="menuItem settingsMenu" onClick={() => dialog('settings')}>
          Inställningar
        </button>
        <div className="quick">
          {redoBtn(true)}
          {redoBtn(false)}
        </div>
        <Btn
          className="title"
          label="Byt projektnamn"
          aria-description={p.title}
          disabled={blocked}
          onClick={() => dialog('title')}
        >
          <b>{p.title}</b>
          <Pencil size={14} />
        </Btn>
        <div className="headerEnd">
          <Btn
            label="Enkelt läge"
            className="simpleMode"
            disabled={blocked}
            aria-pressed={simple}
            onClick={toggleSimple}
          >
            <PanelLeft />
            <span>Enkelt läge</span>
          </Btn>
          <Btn
            className="projectButton"
            label="Mina projekt"
            disabled={blocked}
            onClick={() => dialog('projects')}
          >
            <FolderClosed />
            <span>Projekt</span>
          </Btn>
          <Btn
            label="Installation och offline"
            aria-description={offlineText}
            className={'offline ' + (ready ? 'ok' : '')}
            onClick={() => dialog('install')}
          >
            <span />
            {offlineText}
          </Btn>
          <Btn className="help" label="Hjälp" onClick={() => dialog('help')}>
            <CircleHelp />
          </Btn>
          <button className="primary export" disabled={blocked} onClick={() => dialog('export')}>
            <Download /> <span>Exportera</span>
          </button>
        </div>
      </header>
      <div className="work">
        <ToolDock
          simple={simple}
          blocked={blocked}
          library={panel && !book && !fx}
          effects={panel && fx}
          text={panel && book}
          mixer={consoleOpen}
          open={(tool) => {
            switch (tool) {
              case 'sound':
                return libraryView(!panel || fx || book)
              case 'effect':
                return libraryView(!panel || !fx, true)
              case 'mix':
                return mixView(!consoleOpen)
              case 'keys':
                return editNotes(2)
              case 'drums':
                return editNotes(0)
              case 'text':
                silent()
                effectsView(false)
                openBook(!(panel && book))
                show(!(panel && book))
                return
              default:
                dialog(tool)
            }
          }}
        />
        <main className={consoleOpen ? 'mixing' : ''}>
          <div className="toolbar">
            <div className="toolsLeft">
              {addBtn}
              <Btn label="Importera ljud" disabled={blocked} onClick={() => input.current?.click()}>
                <Upload />
              </Btn>
            </div>
            <div className="tools">
              <Btn label="Markera och flytta" aria-pressed={!cut} onClick={() => cutter(false)}>
                <MousePointer2 />
              </Btn>
              <Btn
                label="Dela klipp (S)"
                disabled={blocked}
                aria-pressed={cut}
                onClick={() => {
                  if (
                    chosen &&
                    selectedClips().some(
                      ({ c }) => cursor.current > c.start && cursor.current < c.start + c.len,
                    )
                  )
                    editClip('split')
                  else {
                    cutter(!cut)
                    if (!cut) notify('Klicka där du vill dela ett klipp.')
                  }
                }}
              >
                <Scissors />
              </Btn>
              <Btn
                className="simpleTool"
                label="Duplicera (Ctrl+D)"
                disabled={!chosen || blocked}
                onClick={() => editClip('copy')}
              >
                <Copy />
              </Btn>
              <Btn
                className="simpleTool"
                label="Ta bort klipp"
                disabled={!chosen || blocked}
                onClick={() => editClip('delete')}
              >
                <Trash2 />
              </Btn>
              <i />
              <Btn label="Fäst mot rutnätet" aria-pressed={snap} onClick={() => grid(!snap)}>
                <Magnet />
              </Btn>
              <select
                aria-label="Rutnät"
                className="division"
                value={division}
                onChange={(e) => {
                  divide(+e.target.value)
                  grid(true)
                }}
              >
                <option value="0.25">1/16</option>
                <option value="0.5">1/8</option>
                <option value="1">1/4</option>
                <option value="2">1/2</option>
              </select>
              {chosen && loopKey(chosen.sound) && (
                <Btn
                  label="Transponera loop"
                  className="tuneLoop"
                  disabled={blocked}
                  onClick={() => dialog('tune')}
                >
                  {clipKeyLabel(chosen.sound, p)}
                </Btn>
              )}
              {chosen?.sound.file && (
                <Btn
                  label="Nivå och toningar"
                  className="simpleTool"
                  disabled={blocked}
                  onClick={() => dialog('levels')}
                >
                  <ChartSpline />
                </Btn>
              )}
              {chosen?.sound.file && (
                <Btn
                  className="simpleTool"
                  label="Redigera ljudklipp"
                  disabled={blocked}
                  onClick={() => dialog('wave')}
                >
                  <AudioWaveform />
                </Btn>
              )}
              {chosen?.sound.notes && (
                <Btn
                  className="simpleTool"
                  label="Redigera toner"
                  disabled={blocked}
                  onClick={() => editNotes(chosen.sound.kind, chosen)}
                >
                  <Pencil />
                </Btn>
              )}
            </div>
            <div className="zoom">
              <Btn
                label="Zooma ut"
                disabled={zoom <= 0.5}
                onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
              >
                <ZoomOut />
              </Btn>
              <Range label="Zoom" value={(zoom - 0.5) / 2.5} set={(v) => setZoom(0.5 + v * 2.5)} />
              <Btn label="Zooma in" disabled={zoom >= 3} onClick={() => setZoom(Math.min(3, zoom + 0.25))}>
                <ZoomIn />
              </Btn>
            </div>
          </div>
          <div
            className="timeline"
            ref={viewport}
            style={
              {
                '--tick': (p.meter === '6/8' ? px / 2 : px) + 'px',
                '--grid': (snap ? px * division : px) + 'px',
                '--bar': bar + 'px',
                '--lanes': length * bar + 'px',
              } as CSSProperties
            }
          >
            <div className="canvas">
              {!!p.sections?.length && (
                <SectionStrip
                  p={p}
                  px={px}
                  edit={() => dialog('structure')}
                  go={visitPart}
                  blocked={blocked}
                />
              )}
              <div className="row ruler">
                <div className="rail">
                  <Btn label="Spårgrupper" disabled={blocked} onClick={() => dialog('groups')}>
                    <Layers3 />
                    Spår · {p.tracks.length}
                  </Btn>
                  <Btn
                    className="narrowEdit"
                    label="Redigera klipp"
                    disabled={blocked}
                    onClick={() => dialog('edit')}
                  >
                    <Ellipsis />
                  </Btn>
                </div>
                <div
                  className="numbers"
                  onPointerDown={(e) => {
                    select('')
                    seek(beatAt(e))
                  }}
                >
                  <Region
                    project={project}
                    cycle={region}
                    px={px}
                    active={loop}
                    snap={snap ? division : 0}
                    update={setRegion}
                    disabled={blocked}
                  />
                  <div className="headmark" ref={headmark} />
                  <BarNumbers viewport={viewport} length={length} bar={bar} />
                </div>
              </div>
              {p.tracks.map((t) => {
                const Icon = icons[trackKind(t)]
                const g = groupFor(t, p),
                  hidden = g && folded.includes(g.id)
                return (
                  <Fragment key={t.id}>
                    {g && g.tracks[0] === t.id && (
                      <GroupRow
                        g={g}
                        folded={!!hidden}
                        blocked={blocked}
                        toggle={() => {
                          fold(hidden ? folded.filter((id) => id !== g.id) : [...folded, g.id])
                          select('')
                        }}
                        select={() => {
                          fold(folded.filter((id) => id !== g.id))
                          markClips(
                            p.tracks
                              .filter((t) => g.tracks.includes(t.id))
                              .flatMap((t) => t.clips.map((c) => c.id)),
                          )
                        }}
                        update={(patch) => {
                          if (!blocked)
                            commit(
                              {
                                ...p,
                                groups: p.groups?.map((i) => (i === g ? { ...g, ...patch } : i)),
                              },
                              true,
                              'volume' in patch ? 'group' + g.id : '',
                            )
                        }}
                      />
                    )}
                    {!hidden && (
                      <>
                        <div
                          className={
                            'row track ' + (t.id === trackId ? 'focused ' : '') + (muted(t, p) ? 'muted' : '')
                          }
                          key={t.id}
                          style={tint(trackKind(t))}
                          data-track={t.id}
                        >
                          <div
                            className="rail"
                            onClick={() => {
                              focus(t.id)
                              if (target !== t) select('')
                            }}
                          >
                            <div className="trackTop">
                              <Btn
                                label={
                                  (t.instrument
                                    ? 'Spela N-5 på '
                                    : t.clips.some((c) => c.sound.notes)
                                      ? 'Nytt notklipp på '
                                      : 'Inställningar för ') + t.name
                                }
                                className="instrument"
                                disabled={blocked}
                                onClick={() => {
                                  focus(t.id)
                                  playTrack(t)
                                }}
                              >
                                <Icon />
                              </Btn>
                              <b title={t.instrument ? 'N-5 · ' + t.name : t.name}>
                                {t.instrument && t.name !== 'N-5' ? 'N-5 · ' : ''}
                                {t.name}
                              </b>
                              <Btn
                                label={'Effekter för ' + t.name}
                                className="trackFx"
                                aria-pressed={!!t.effects?.some((e) => !e.bypass)}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  libraryView(true, true)
                                  focus(t.id)
                                  select('')
                                }}
                              >
                                Fx
                              </Btn>
                              <Btn
                                className="trackMenu"
                                label={'Spårmeny ' + t.name}
                                disabled={blocked}
                                onClick={() => {
                                  focus(t.id)
                                  dialog('track')
                                }}
                              >
                                <Ellipsis />
                              </Btn>
                            </div>
                            <div className="trackBottom">
                              <Btn
                                label={'Tysta ' + t.name}
                                disabled={blocked}
                                aria-pressed={t.mute}
                                onClick={() => change(t, { mute: !t.mute })}
                              >
                                M
                              </Btn>
                              <Btn
                                label={'Solo ' + t.name}
                                disabled={blocked}
                                aria-pressed={t.solo}
                                onClick={() => change(t, { solo: !t.solo })}
                              >
                                S
                              </Btn>
                              <Range
                                label={'Volym ' + t.name}
                                value={t.volume}
                                set={(v) => change(t, { volume: v }, t.id)}
                              />
                              <Btn
                                label={'Automatisering ' + t.name}
                                className={
                                  'showCurves ' + (Object.keys(t.automation ?? {}).length ? 'hasCurve' : '')
                                }
                                aria-pressed={lanes.includes(t.id)}
                                onClick={() =>
                                  expand(
                                    lanes.includes(t.id)
                                      ? lanes.filter((id) => id !== t.id)
                                      : [...lanes, t.id],
                                  )
                                }
                              >
                                <ChartSpline />
                              </Btn>
                            </div>
                          </div>
                          <div
                            {...zone}
                            className={'lane ' + (cut ? 'splitting' : '')}
                            onDrop={(e) => drop(e, t)}
                            onPointerDown={(e) => marquee(e, t)}
                          >
                            <TrackClips
                              id={t.id}
                              name={t.name}
                              clips={t.clips}
                              bpm={p.bpm}
                              tonality={p.tonality}
                              assets={p.assets}
                              px={px}
                              selectedIds={selectedIds}
                              ghost={ghost?.track === t.id ? ghost.clip : null}
                              moving={moving && t.clips.some((c) => selectedIds.has(c.id)) ? moving : 0}
                              actions={actions}
                            />
                          </div>
                        </div>
                        {lanes.includes(t.id) && (
                          <Automation
                            project={project}
                            track={t}
                            px={px}
                            width={length * bar}
                            grid={snap ? division : 0}
                            blocked={blocked}
                            set={(patch, key) => change(t, patch, key)}
                          />
                        )}
                      </>
                    )}
                  </Fragment>
                )
              })}
              {record && (
                <div className="row recording">
                  <div className="rail">
                    <Mic /> Spelar in
                  </div>
                  <div className="lane" />
                </div>
              )}
              <div className="empty" {...zone} onDrop={(e) => drop(e)}>
                {!p.tracks.length && !record ? (
                  <StartSurface
                    libraryOpen={panel && !book && !fx}
                    blocked={blocked}
                    loops={() => {
                      libraryView(true, false, 'Loopar')
                      requestAnimationFrame(() =>
                        document.querySelector<HTMLInputElement>('.libTop .search input')?.focus(),
                      )
                    }}
                    synth={() => editNotes(3)}
                    record={() => void capture()}
                    importFile={() => input.current?.click()}
                  />
                ) : (
                  <button onClick={() => input.current?.click()} disabled={blocked}>
                    <AudioWaveform />
                    Dra hit en loop eller <span>importera ljud</span>
                  </button>
                )}
              </div>
              <div className="pin">
                <div className={'playline ' + (record ? 'red' : '')} ref={line} />
              </div>
            </div>
          </div>
          {consoleOpen && (
            <Mixer
              p={p}
              active={current?.id ?? ''}
              focus={(id) => {
                focus(id)
                if (target?.id !== id) select('')
              }}
              run={run}
              blocked={blocked}
              change={change}
              returns={(value, key) => {
                if (!blocked) commit({ ...p, returns: value }, true, key)
              }}
              mastering={() => {
                if (!blocked) dialog('mastering')
              }}
              toggleMaster={toggleMaster}
              master={(v) => {
                if (!blocked) commit({ ...p, master: v }, true, 'master')
              }}
              close={() => mixView(false)}
              fx={(t) => {
                libraryView(true, true)
                focus(t.id)
              }}
            />
          )}
          <div className="status">
            <Btn
              label="Visa versionshistorik"
              disabled={blocked}
              className="historyLink"
              onClick={() => viewVersions()}
            >
              <Glyph name="history" />
              Versioner
            </Btn>
            <span className={saved.includes('sparat') || (failed && p === initial) ? 'danger' : ''}>
              <Save />
              {saved}
            </span>
            {selection.length > 1 ? (
              <button className="selectionBtn" onClick={() => dialog('edit')}>
                {selection.length} klipp markerade · Redigera
              </button>
            ) : selectedHeading ? (
              <span>{selectedHeading} · Dubbelklicka för att redigera</span>
            ) : (
              <span>
                {p.meter ?? '4/4'} · {clock((songEnd * 60) / p.bpm).slice(0, 5)}
              </span>
            )}
            <Btn label="Kortkommandon" onClick={() => dialog('help')}>
              Kortkommandon
            </Btn>
          </div>
        </main>
        {panel && book && (
          <Notebook
            key={localId.current}
            p={p}
            run={run}
            cursor={cursor}
            blocked={blocked}
            go={visitPart}
            edit={() => dialog('structure')}
            change={(song, key) => commit(song, true, 'text:' + key)}
            close={() => libraryView(false)}
          />
        )}
        {panel && !book && fx && (
          <Effects
            request={effectRequest}
            tracks={p.tracks}
            current={current ?? p.tracks[0]}
            choose={(id) => {
              focus(id)
              select('')
            }}
            close={() => libraryView(false)}
            add={() => dialog('add')}
            apply={(effects, key) => change(current ?? p.tracks[0], { effects }, key)}
          />
        )}
        {panel && !book && !fx && (
          <Library
            key={libraryStart.request}
            onKeySettings={blocked ? undefined : () => dialog('settings')}
            addPack={addPack}
            initialGroup={libraryStart.group}
            instrument={(s) => {
              if (!blocked) {
                dialog('pattern')
                setEdit({ kind: s.kind, preset: s })
              }
            }}
            p={p}
            add={(sound) => {
              if (!blocked) add(sound)
            }}
            close={() => show(false)}
            error={notify}
          />
        )}
      </div>
      <footer>
        <div className="leftControls">
          <Btn
            className="keyBtn"
            label="Tonart"
            aria-description={p.tonality ?? 'Ingen tonart'}
            disabled={blocked}
            onClick={() => dialog('settings')}
          >
            <small>Tonart</small>
            {p.tonality ?? 'Ingen tonart'}
          </Btn>
          <Btn
            label="Ändra tempo"
            className="bpm"
            aria-description={p.bpm + ' BPM'}
            disabled={blocked}
            onClick={() => dialog('tempo')}
          >
            <Music2 />
            <b>{p.bpm}</b> BPM
          </Btn>
          <Btn
            className="meter"
            label="Taktart"
            aria-description={p.meter ?? '4/4'}
            disabled={blocked}
            onClick={() => dialog('settings')}
          >
            {p.meter ?? '4/4'}
          </Btn>
          <Btn
            label="Metronom"
            aria-pressed={metro}
            disabled={blocked}
            onClick={() => {
              click(!metro)
              if (active.current) void begin(cursor.current, !metro)
            }}
          >
            <Metronome />
          </Btn>
        </div>
        <div className="transport">
          <Btn label="Till början" disabled={blocked} onClick={() => halt(true)}>
            <SkipBack fill="currentColor" />
          </Btn>
          <Btn
            label="Stoppa"
            disabled={!!busy && !waitingMic}
            onClick={() => {
              if (micStart.current) return cancelMicStart()
              silent()
              halt(true)
            }}
          >
            <Square fill="currentColor" />
          </Btn>
          <Btn label={run ? 'Pausa' : 'Spela'} className="play" disabled={!!busy} onClick={pause}>
            {run ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </Btn>
          <Btn
            label={record ? 'Avsluta inspelning' : 'Spela in'}
            className="rec"
            aria-pressed={record}
            disabled={!!busy}
            onClick={() => void capture()}
          >
            <span />
          </Btn>
          <Btn
            className="skipBar"
            label="En takt bakåt"
            disabled={blocked}
            onClick={() => seek(cursor.current - beats)}
          >
            <Rewind fill="currentColor" />
          </Btn>
          <Btn
            className="skipBar"
            label="En takt framåt"
            disabled={blocked}
            onClick={() => seek(cursor.current + beats)}
          >
            <FastForward fill="currentColor" />
          </Btn>
          <Btn label="Upprepa loopområde" aria-pressed={loop} disabled={blocked} onClick={toggleLoop}>
            <Repeat2 />
          </Btn>
          <span className="timer" ref={time}>
            00:00:00
          </span>
        </div>
        <div className="master">
          <Btn label="Huvudvolym av eller på" disabled={blocked} onClick={toggleMaster}>
            {p.master ? <Volume2 /> : <VolumeX />}
          </Btn>
          <Range
            label="Huvudvolym"
            value={p.master}
            set={(v) => {
              if (!blocked) commit({ ...p, master: v }, true, 'master')
            }}
          />
          <Btn
            label="Mastering"
            className="masterBtn"
            disabled={blocked}
            aria-pressed={!!p.mastering}
            onClick={() => dialog('mastering')}
          >
            <AudioLines />
            <span>Master</span>
          </Btn>
          <div ref={metersRef} className="levels" aria-label="Stereonivå">
            <i />
            <i />
          </div>
        </div>
      </footer>
      <input
        hidden
        ref={input}
        type="file"
        accept="audio/*,.wav,.mp3,.ogg,.flac,.webm,.m4a"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) {
            close()
            halt()
            void addFile(f, f.name, cursor.current)
          }
          e.target.value = ''
        }}
      />
      <input
        hidden
        ref={files.fallback}
        type="file"
        accept=".najad"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) files.offer(f)
          e.target.value = ''
        }}
      />
      {(msg || busy) && !['new', 'open', 'example'].includes(mode) && (
        <div role="status" className="toast">
          {busy && <LoaderCircle className="spin" />}
          {busy || msg}
        </div>
      )}

      {mode === 'take' && unplaced && <RecoverTake blob={unplaced} close={close} />}
      {mode === 'micDrafts' && <MicDrafts close={close} report={setDrafts} />}
      {mode === 'recover' && large && <RecoverProject song={large} close={close} open={newProject} />}
      {mode === 'structure' && (
        <Modal title="Låtstruktur" large close={close}>
          <Structure
            p={p}
            selection={selectedIds}
            go={visitPart}
            change={(song, key) => commit(song, false, key)}
          />
          <div className="actions">
            <button className="primary" onClick={close}>
              Klar
            </button>
          </div>
        </Modal>
      )}
      {mode === 'access' && (
        <Modal title="Tillgänglighet" close={close}>
          <Access {...access} />
        </Modal>
      )}
      {mode === 'device' && (
        <Modal title="Kontrollera enheten" large close={close}>
          <DeviceCheck />
        </Modal>
      )}
      {mode === 'mastering' && (
        <Modal title="Mastering" large close={close}>
          <MasterPanel
            p={p}
            at={cursor.current}
            apply={(mastering) => {
              if (!commit({ ...p, mastering })) return
              close()
            }}
          />
        </Modal>
      )}
      {mode === 'groups' && (
        <Modal title="Spårgrupper" close={close}>
          <Groups
            p={p}
            selected={selection}
            apply={(song) => {
              if (!commit(song)) return
              close()
            }}
          />
        </Modal>
      )}
      {mode === 'templates' && (
        <Modal title="Musikmallar" close={close} large>
          <Templates create={(song) => void newProject(song)} />
        </Modal>
      )}
      {(mode === 'chords' || mode === 'harmony') && (
        <Modal title="Ackordverktyg" close={close} large>
          <Chords
            p={p}
            chosen={chosen}
            startAssistant={mode === 'harmony'}
            add={(s, at) => add(s, undefined, at)}
            accept={({ song, trackId, clips }) => {
              if (!commit(song)) return
              close()
              silent()
              select(clips[0].id)
              focus(trackId)
              draw(clips[0].start, true)
              if (song.tracks.length > p.tracks.length)
                requestAnimationFrame(() =>
                  viewport.current?.scrollTo({
                    top: viewport.current.scrollHeight,
                  }),
                )
              if (innerWidth <= 850) show(false)
            }}
          />
        </Modal>
      )}
      {mode === 'levels' && chosen?.sound.file && target && (
        <Modal
          title="Nivå och toningar"
          close={() => {
            if (!unsaved || window.confirm('Stäng utan att använda ändringarna?')) close()
          }}
        >
          <ClipLevels
            p={p}
            c={chosen}
            dirty={dirty}
            apply={(next) => {
              if (replace(target, chosen, [next])) close()
            }}
          />
        </Modal>
      )}
      {mode === 'takes' && (
        <Modal
          title="Tagningar"
          large
          close={() => {
            if (!unsaved || window.confirm('Stäng utan att spara utkastet?')) close()
          }}
        >
          <TakeStudio
            p={p}
            chosen={chosen}
            dirty={dirty}
            capture={(a, b) =>
              void capture(
                'take',
                undefined,
                [a, b].filter((c): c is Clip => !!c),
              )
            }
            apply={(t, sources, mute) => {
              if (!canAdd()) return false
              const tracks = mute
                ? p.tracks.map((old) =>
                    sources.includes(old.id) ? { ...old, mute: true, solo: false } : old,
                  )
                : p.tracks
              const result = { ...p, tracks: [...tracks, t] }
              if (!commit(result)) return false
              if (muted(t, result)) notify('Spåret är tillagt. Stäng av Solo på andra spår för att höra det.')
              close()
              select(t.clips[0].id)
              focus(t.id)
              draw(t.clips[0].start, true)
              requestAnimationFrame(() =>
                viewport.current?.scrollTo({
                  top: viewport.current.scrollHeight,
                }),
              )
              if (innerWidth <= 850) show(false)
              return true
            }}
          />
        </Modal>
      )}
      {mode === 'vocals' && (
        <Modal title="Sångstudio" close={close} large>
          <Vocals
            song={p}
            selected={chosen}
            takes={(c) => {
              if (c) select(c.id)
              dialog('takes')
            }}
            capture={() => void capture(true)}
            separate={(at, s, b) => add(s, undefined, at, b)}
            apply={(c, s, b) => {
              if (!c) return add(s, undefined, cursor.current, b)
              const next = replaceRecording(c, s, p.bpm)
              if (
                !commit({
                  ...p,
                  assets: { ...p.assets, [s.file!]: b },
                  tracks: p.tracks.map((t) => ({
                    ...t,
                    clips: t.clips.map((old) => (old.id === c.id ? next : old)),
                  })),
                })
              )
                return
              select(c.id)
              close()
            }}
          />
        </Modal>
      )}
      {mode === 'versions' && timelineId && (
        <Modal title="Versionshistorik" large close={close}>
          <Versions
            id={timelineId.id}
            title={timelineId.title}
            current={timelineId.id === localId.current ? p : undefined}
            createOwner={untouched.current && (copied || converted || failed) && timelineId.id === initialId}
            onCreated={() => {
              if (localId.current === timelineId.id && persisted(timelineId.id)) {
                untouched.current = false
                status('Sparat lokalt')
              }
            }}
            restore={async (song, copy) => {
              if (hasLegacy(song)) return newProject(song)
              if (needsRecovery(song)) return recover(song)
              if (copy)
                await newProject({
                  ...song,
                  title: song.title.slice(0, 84) + ' (återställd)',
                })
              else {
                if (!commit(song)) return
                markRestore()
                close()
                select('')
                focus('')
                fold([])
                expand([])
                mixView(false)
                repeat(false)
                draw(0, true)
                viewport.current?.scrollTo(0, 0)
                notify('Versionen är återställd. Du kan ångra med Ctrl + Z.')
              }
            }}
          />
        </Modal>
      )}
      {mode === 'projects' && (
        <Modal title="Mina projekt" close={close} large>
          <Projects
            protectedId={protection?.id}
            active={localId.current}
            song={p}
            history={viewVersions}
            open={(song, id, signal) => newProject(song, id, undefined, signal)}
            rename={() => dialog('title')}
            importFile={() => {
              close()
              void files.choose()
            }}
          />
        </Modal>
      )}
      {(mode === 'sampler' || mode === 'wave') && (
        <Modal
          large
          title={mode === 'sampler' ? 'Sampler' : 'Redigera ljudklipp'}
          close={() => {
            if (!unsaved || window.confirm('Stäng utan att använda ändringarna?')) close()
          }}
        >
          <Wave
            p={p}
            clip={mode === 'wave' ? chosen : undefined}
            sampler={mode === 'sampler'}
            dirty={dirty}
            trim={(a, b, divide) => {
              if (!chosen || !target) return
              const parts = cutSelection(chosen, a * chosen.len, b * chosen.len, p.bpm, divide)
              if (replace(target, chosen, parts)) {
                close()
                const pick = parts[divide && a > 0 ? 1 : 0]
                select(pick.id)
                draw(pick.start, true)
              }
            }}
            apply={(sound, asset, copy) => {
              if (!chosen || !target) return
              if (copy) {
                add(sound, undefined, chosen.start, asset)
                return
              }
              const next = replaceRecording(chosen, sound, p.bpm)
              if (
                !commit({
                  ...p,
                  assets: { ...p.assets, [sound.file!]: asset },
                  tracks: p.tracks.map((t) =>
                    t === target
                      ? {
                          ...t,
                          clips: t.clips.map((c) => (c === chosen ? next : c)),
                        }
                      : t,
                  ),
                })
              )
                return
              close()
            }}
            instrument={(preset, sampleAsset) => {
              if (!canAdd()) return
              dirty(false)
              setEdit({ kind: 3, preset, sampleAsset })
              modal('pattern')
            }}
          />
        </Modal>
      )}
      {mode === 'edit' && (
        <Modal title="Redigera" close={close}>
          <div className="menuCommands">
            <button
              onClick={() => {
                editClip('all')
                close()
              }}
            >
              <MousePointer2 />
              Markera alla klipp <kbd>Ctrl A</kbd>
            </button>
            <button
              disabled={!chosen}
              onClick={() => {
                editClip('store')
                close()
              }}
            >
              <ClipboardCopy />
              Kopiera <kbd>Ctrl C</kbd>
            </button>
            <button
              disabled={!chosen}
              onClick={() => {
                editClip('cut')
                close()
              }}
            >
              <Scissors />
              Klipp ut <kbd>Ctrl X</kbd>
            </button>
            <button
              disabled={!clipboard.length}
              onClick={() => {
                editClip('paste')
                close()
              }}
            >
              <Clipboard />
              Klistra in <kbd>Ctrl V</kbd>
            </button>
            <button onClick={() => dialog('takes')}>
              <Layers3 />
              Tagningar
            </button>
            {chosen?.sound.file && (
              <button onClick={() => dialog('levels')}>
                <ChartSpline />
                Nivå och toningar
              </button>
            )}
            <button onClick={() => dialog('harmony')}>
              <AudioWaveform />
              Ackordassistent
            </button>
            <button onClick={() => dialog('groups')}>
              <Layers3 />
              Spårgrupper <kbd>Ctrl G</kbd>
            </button>
            <button
              disabled={!project.past.length}
              onClick={() => {
                history()
                close()
              }}
            >
              <Undo2 />
              Ångra <kbd>Ctrl Z</kbd>
            </button>
            <button
              disabled={!project.future.length}
              onClick={() => {
                history(false)
                close()
              }}
            >
              <Redo2 />
              Gör om <kbd>Ctrl Y</kbd>
            </button>
            <button
              disabled={!chosen}
              onClick={() => {
                close()
                editClip('split')
              }}
            >
              <Scissors />
              Dela vid markören <kbd>S</kbd>
            </button>
            <button
              disabled={!chosen}
              onClick={() => {
                close()
                editClip('copy')
              }}
            >
              <Copy />
              Duplicera <kbd>Ctrl D</kbd>
            </button>
            <button
              disabled={!chosen}
              onClick={() => {
                close()
                editClip('delete')
              }}
            >
              <Trash2 />
              Ta bort klipp <kbd>Delete</kbd>
            </button>
            <button
              disabled={!chosen || chosen.len < 0.25}
              onClick={() => {
                if (chosen)
                  setRegion({
                    start: chosen.start,
                    end: chosen.start + chosen.len,
                  })
                close()
              }}
            >
              <Repeat2 />
              Loopa markerat klipp
            </button>
            <button
              disabled={!songEnd}
              onClick={() => {
                commit({ ...p, cycle: undefined })
                repeat(true)
                draw(0, true)
                close()
              }}
            >
              <Repeat2 />
              Loopa hela låten
            </button>
          </div>
        </Modal>
      )}
      {mode === 'tune' && chosen && target && loopKey(chosen.sound) && (
        <LoopPitchDialog
          p={p}
          clip={chosen}
          sound={chosen.sound}
          close={close}
          apply={(sound) => {
            if (replace(target, chosen, [{ ...chosen, sound }])) close()
          }}
        />
      )}
      {mode === 'settings' && (
        <Modal title="Projektinställningar" close={close}>
          <button onClick={() => dialog('access')}>
            <Accessibility />
            Tillgänglighet
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const fields = new FormData(e.currentTarget)
              const meter = meters.find((m) => m === fields.get('meter'))!
              const offset = Number(fields.get('offset'))
              if (offset !== adjustment() && !setAdjustment(offset))
                notify('Kunde inte spara inspelningsförskjutningen i webbläsaren.')
              const tonality = String(fields.get('key')) || undefined
              const autoLoops = fields.has('autoLoops')
              const legacy = fields.has('adaptLegacy')
              if (
                meter !== (p.meter ?? '4/4') ||
                tonality !== p.tonality ||
                autoLoops !== (p.autoLoops !== false) ||
                legacy
              ) {
                if (
                  !commit({
                    ...(legacy ? adaptLegacy(p) : p),
                    meter,
                    tonality,
                    autoLoops,
                  })
                )
                  return
              }
              close()
            }}
          >
            <label>
              Tonart
              <select name="key" defaultValue={p.tonality ?? ''}>
                {p.tonality === undefined && <option value="">Ännu inte vald</option>}
                {keyNames.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <LoopSettings p={p} />
            <label>
              Taktart
              <select name="meter" defaultValue={p.meter ?? '4/4'}>
                {meters.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <p>
              Ändrar tidslinjen, metronomen och längden på nya notklipp. Befintliga klipp behåller sin längd.
              Tempot räknas i fjärdedelar per minut.
            </p>
            <label>
              Extra inspelningskompensation (ms)
              <input
                name="offset"
                type="number"
                min="-250"
                max="250"
                step="1"
                defaultValue={adjustment()}
                required
              />
            </label>
            <p>
              Gäller nya mikrofoninspelningar i den här profilen. Låter tagningen sen? Prova +20 för att
              flytta den 20 ms tidigare. Noll ger enbart automatisk kompensation. MIDI har en egen justering
              vid ingången i instrumentpanelen.
            </p>
            <div className="actions">
              <button className="primary">Spara</button>
            </div>
          </form>
        </Modal>
      )}
      {mode === 'add' && (
        <Modal title="Lägg till spår" large close={close}>
          <div className="cards">
            {[5, 2, 1, 7, 0, 3, 8, 9, 10, 11, 6].map((k) => {
              const Icon = icons[k]
              return (
                <button
                  key={k}
                  style={tint(k)}
                  onClick={() => {
                    if (k === 5) addEmpty(5)
                    else if (k === 6) input.current?.click()
                    else editNotes(k)
                  }}
                >
                  <Icon />
                  <b>{k === 6 ? 'Importera ljud' : k === 0 ? 'Trummaskin' : names[k]}</b>
                  <small>
                    {
                      [
                        'Bygg ett beat',
                        'Elbas och synthbas',
                        'Piano och orgel',
                        'Spela en melodi',
                        '',
                        'Sång och mikrofon',
                        'Välj ljudfil',
                        'Elgitarr och harpa',
                        'Fiol och cello',
                        'Träblås och bleckblås',
                        'Röster',
                        'Marimba och klockor',
                      ][k]
                    }
                  </small>
                </button>
              )
            })}
            <button style={tint(4)} onClick={() => dialog('sampler')}>
              <AudioWaveform />
              <b>Sampler</b>
              <small>Spela med egna ljud</small>
            </button>
          </div>
          <div className="sampleEmpty">
            <button style={tint(4)} onClick={() => addEmpty(6)}>
              <Plus />
              <b>Tomt ljudspår</b>
              <small>Dra in egna ljud</small>
            </button>
          </div>
          <button
            className="allVoices"
            onClick={() => {
              close()
              libraryView(true, false, 'Instrument')
            }}
          >
            <Music2 />
            Utforska {presets.length} instrument och trumset
          </button>
          <div className="actions">
            <button
              onClick={() => {
                close()
                libraryView(true, true)
              }}
            >
              Effektbibliotek
            </button>
            <button
              className="primary"
              onClick={() => {
                close()
                libraryView()
              }}
            >
              <AudioLines />
              Öppna ljudbibliotek
            </button>
          </div>
        </Modal>
      )}
      {mode === 'pattern' && edit && (
        <Modal
          title={
            edit.preset?.sampler || edit.old?.sound.sampler
              ? 'Sampler · pianorulle'
              : edit.kind === 0
                ? 'Beatmaker'
                : 'Pianorulle'
          }
          large
          close={() => {
            if (!taking && (!unsaved || window.confirm('Stäng och släng dina osparade ändringar i klippet?')))
              close()
          }}
          preventClose={taking}
          onError={() => {
            protect(false)
            dirty(false)
          }}
        >
          <Pattern
            p={
              edit.sampleAsset && edit.preset?.sampler
                ? {
                    ...p,
                    assets: {
                      ...p.assets,
                      [edit.preset.sampler.file]: edit.sampleAsset,
                    },
                  }
                : p
            }
            kind={edit.kind}
            at={edit.old?.start ?? cursor.current}
            segment={edit.old}
            omit={edit.old?.id}
            protect={protect}
            dirty={dirty}
            destination={edit.dest?.name}
            target={
              edit.dest ?? (edit.old && p.tracks.find((t) => t.clips.some((c) => c.id === edit.old?.id)))
            }
            initial={edit.old?.sound}
            preset={edit.preset}
            done={(s, instrument, automation) => {
              // The monitor level is a default for new notes. F2 always edits
              // only the clip's stored level, leaving its siblings untouched.
              const settings = {
                instrument,
                automation,
                instrumentLevel: instrument && s.level !== 1 ? s.level : undefined,
              }
              function restoreKind(t: Track, fallback?: Sound) {
                if (instrument || !t.instrument) return {}
                const kind = fallback?.kind ?? t.kind
                return {
                  kind,
                  ...(t.name === 'N-5' ? { name: fallback?.voice ?? names[kind] } : {}),
                }
              }
              if (!s.notes?.length && !edit.old) {
                if (edit.dest) {
                  if (
                    !commit(
                      withTrack(p, edit.dest.id, {
                        ...settings,
                        ...restoreKind(
                          edit.dest,
                          edit.dest.clips.find((c) => usesTrackInstrument(c.sound))?.sound,
                        ),
                      }),
                    )
                  )
                    return
                  focus(edit.dest.id)
                } else if (instrument) {
                  const blank = { ...track(3, [], 'N-5'), ...settings }
                  if (!commit({ ...p, tracks: [...p.tracks, blank] })) return
                  focus(blank.id)
                  select('')
                }
                close()
                return
              }
              if (edit.old) {
                const target = p.tracks.find((track) => track.clips.some((c) => c.id === edit.old!.id))
                if (!target) {
                  notify('Klippet finns inte längre i projektet.')
                  return
                }
                const rename =
                  target.clips.length === 1 && target.name === (edit.old.sound.voice || names[target.kind])
                if (
                  !change(target, {
                    instrument,
                    automation,
                    instrumentLevel: instrument ? target.instrumentLevel : undefined,
                    ...restoreKind(target, s),
                    ...(rename && !instrument ? { name: s.voice || names[s.kind], kind: s.kind } : {}),
                    clips: target.clips.map((c) => (c.id === edit.old!.id ? editedClip(c, s, p) : c)),
                  })
                )
                  return
                close()
              } else add(s, edit.dest, cursor.current, edit.sampleAsset, settings)
            }}
          />
        </Modal>
      )}
      {mode === 'track' && current && (
        <Modal title="Spårinställningar" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const fields = new FormData(e.currentTarget)
              change(current, {
                name: String(fields.get('name')).trim() || current.name,
                pan: Number(fields.get('pan')) / 100,
              })
              close()
            }}
          >
            <label>
              Namn
              <input name="name" maxLength={50} defaultValue={current.name} />
            </label>
            <label>
              Panorering · vänster / höger
              <input name="pan" type="range" min="-100" max="100" defaultValue={current.pan * 100} />
            </label>
            <div className="actions">
              <button
                type="button"
                className="danger"
                onClick={(event) => {
                  const next = pruneGroups({
                    ...p,
                    tracks: p.tracks.filter((t) => t !== current),
                  })
                  if (!withinLimits(next, p) || !commit(next, true)) return
                  if (!end(next)) halt(true)
                  const rows = Array.from(document.querySelectorAll<HTMLElement>('.row.track'))
                  const index = rows.findIndex((row) => row.dataset.track === current.id)
                  if (index >= 0) {
                    commandFocus.current = {
                      previous: event.currentTarget,
                      lane: null,
                      trackIndex: index,
                    }
                    focus((rows[index + 1] ?? rows[index - 1])?.dataset.track ?? '')
                  }
                  select('')
                  close()
                }}
              >
                <Trash2 />
                Ta bort spår
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!canAdd()) return
                  const copy = copyTrack(current)
                  if (!commit({ ...p, tracks: [...p.tracks, copy] })) return
                  select('')
                  focus(copy.id)
                  close()
                }}
              >
                Duplicera spår
              </button>
              <button className="primary">Spara</button>
            </div>
          </form>
        </Modal>
      )}
      {['title', 'tempo'].includes(mode) && (
        <Modal title={mode === 'title' ? 'Projektnamn' : 'Tempo'} close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const v = String(new FormData(e.currentTarget).get('value')).trim()
              if (v) {
                if (!commit(mode === 'title' ? { ...p, title: v } : tempo(p, Number(v)))) return
                close()
              }
            }}
          >
            <input
              required
              autoFocus
              name="value"
              aria-label="Värde"
              type={mode === 'title' ? 'text' : 'number'}
              step="any"
              min={50}
              max={200}
              maxLength={64}
              defaultValue={mode === 'title' ? p.title : p.bpm}
              onFocus={(e) => e.target.select()}
            />
            {mode === 'tempo' && (
              <p>
                50–200 BPM. Melodiloopar följer tempot med bibehållen tonhöjd. Samplade trumloopar kan ändra
                tonhöjd. Egna inspelningar behåller sin hastighet.
              </p>
            )}
            <div className="actions">
              <button className="primary">Spara</button>
            </div>
          </form>
        </Modal>
      )}
      {overwrite && (
        <Modal
          title="Skriva över projektfilen?"
          close={mode === 'overwrite' ? close : () => setOverwrite(undefined)}
        >
          <p>
            Vill du ersätta innehållet i den tidigare kopplade filen ”{overwrite.handle.name}” med den här
            låten?
          </p>
          <div className="actions">
            <button onClick={mode === 'overwrite' ? close : () => setOverwrite(undefined)}>Avbryt</button>
            <button
              onClick={() => {
                setOverwrite(undefined)
                void files.saveAs(true, mode !== 'overwrite')
              }}
            >
              Spara som
            </button>
            <button
              className="primary"
              onClick={() => {
                setOverwrite(undefined)
                void files.saveAs(false, mode !== 'overwrite', overwrite)
              }}
            >
              Skriv över
            </button>
          </div>
        </Modal>
      )}
      {['new', 'example', 'open'].includes(mode) && (
        <Modal
          title={mode === 'new' ? 'Nytt projekt' : mode === 'open' ? 'Öppna projekt' : 'Öppna exempellåt'}
          close={close}
        >
          <p>
            {untouched.current
              ? 'Det här projektet har ännu inte sparats lokalt.'
              : saved === 'Ej sparat'
                ? 'De senaste ändringarna saknas i Mina projekt. Spara en projektfil och öppna den efter omstart.'
                : saved === 'Sparar…'
                  ? 'Studion försöker spara de senaste ändringarna innan du byter låt.'
                  : 'Den tidigare låten finns kvar under Mina projekt. Den öppnas igen genom att du väljer den där.'}
          </p>
          {(msg || busy) && <p role="status">{busy || msg}</p>}
          <div className="actions">
            <button disabled={!!busy} onClick={() => void files.saveAs(false, true)}>
              <Save />
              Spara projektfil
            </button>
            <button
              className="primary"
              disabled={!!busy}
              onClick={() => {
                if (mode === 'open') {
                  close()
                  files.confirm()
                } else newProject(fresh(mode === 'example'))
              }}
            >
              {mode === 'new' ? 'Skapa nytt' : 'Öppna'}
            </button>
          </div>
        </Modal>
      )}
      {(mode === 'midiImport' || mode === 'midiExport') && (
        <Modal title={mode === 'midiImport' ? 'Importera MIDI-fil' : 'Exportera MIDI'} close={close}>
          <MidiFiles
            p={p}
            at={cursor.current}
            exporting={mode === 'midiExport'}
            save={(song, create) => {
              if (create) void newProject(song)
              else {
                if (!commit(song)) return
                close()
                const t = song.tracks[p.tracks.length]
                focus(t.id)
                select(t.clips[0].id)
                requestAnimationFrame(() =>
                  viewport.current?.scrollTo({
                    top: viewport.current.scrollHeight,
                  }),
                )
              }
            }}
          />
        </Modal>
      )}
      {mode === 'score' && (
        <Modal
          large
          title="Noteditor"
          close={() => {
            if (!unsaved || window.confirm('Stäng utan att spara noterna?')) close()
          }}
        >
          <Score
            dirty={dirty}
            unsaved={unsaved}
            p={p}
            selected={selected}
            save={(sound, source) => {
              if (!source) return add(sound)
              const { t, c } = source
              if (!replace(t, c, [{ ...c, sound: editedPattern(c.sound, sound, p) }])) return
              select(c.id)
              focus(t.id)
              close()
            }}
          />
        </Modal>
      )}
      {mode === 'guitar' && (
        <Modal large title="Gitarrstudio" close={close}>
          <Guitar
            p={p}
            current={target ?? current}
            selected={chosen?.id}
            record={(amp) => void capture(false, { amp })}
            apply={(t, create) => {
              if (create) {
                t.clips[0].start = cursor.current
                if (!commit({ ...p, tracks: [...p.tracks, t] })) return
                select(t.clips[0].id)
              } else {
                if (
                  !commit({
                    ...p,
                    tracks: p.tracks.map((a) => (a.id === t.id ? t : a)),
                  })
                )
                  return
                select(t.clips.some((c) => c.id === selected) ? selected : (t.clips[0]?.id ?? ''))
              }
              focus(t.id)
              close()
            }}
          />
        </Modal>
      )}
      {mode === 'export' && (
        <Modal title="Exportera" close={close}>
          {audio.extraSeconds(p) > 0 && (
            <label className="includeTail">
              <input type="checkbox" checked={includeTail} onChange={(e) => setTail(e.target.checked)} />
              Ta med efterklang och eko efter sista klippet (högst 10 s)
            </label>
          )}
          <div className="choices">
            <button disabled={!songEnd} onClick={exportAudio}>
              <FileAudio />
              <span>
                <b>WAV · färdig mix</b>
                <small>Stereo, 44,1 kHz · {clock((songEnd * 60) / p.bpm).slice(0, 5)}</small>
              </span>
              <Download />
            </button>
            <button onClick={() => dialog('midiExport')}>
              <FileMusic />
              <span>
                <b>MIDI-fil</b>
                <small>Alla notspår eller ett valt spår</small>
              </span>
              <ChevronDown />
            </button>
            <button onClick={() => dialog('mastering')}>
              <AudioLines />
              <span>
                <b>Välj mastering</b>
                <small>
                  {p.mastering
                    ? profiles[p.mastering.profile].name +
                      ' · ' +
                      Math.round(p.mastering.amount * 100) +
                      ' %' +
                      (p.mastering.normalize ? ' · Automatisk nivå' : '')
                    : 'Av · originalmix'}
                </small>
              </span>
              <ChevronDown />
            </button>
            <button onClick={exportProject}>
              <Save />
              <span>
                <b>Najad-projekt</b>
                <small>Alla spår och inspelningar för fortsatt redigering</small>
              </span>
              <Download />
            </button>
          </div>
        </Modal>
      )}
      {mode === 'install' && (
        <Modal title={'Najad Studio ' + version + ' offline'} close={close}>
          <p>
            {ready
              ? 'Programmet och alla ljud finns nu på den här enheten.'
              : offlineState === 'uncontrolled'
                ? 'Den här fliken saknar offlineanslutning. Spara arbetet och ladda om som vanligt med Ctrl+R. Vänta tills det står Redo offline.'
                : offlineState === 'waiting'
                  ? 'En ny version har hämtats. Spara arbetet, stäng alla Najad-fönster och flikar och öppna sedan studion igen.'
                  : offlineState === 'error'
                    ? 'Offlinepaketet kunde inte kontrolleras. Anslut till internet, kontrollera ledigt utrymme och försök igen.'
                    : 'Håll appen öppen med internetanslutning tills det står Redo offline. Använd en säker adress (HTTPS) eller localhost.'}
          </p>
          {offlineState === 'error' && <button onClick={retryOffline}>Försök igen</button>}
          <StorageStatus />
          <p>
            I Chrome väljer du Installera i adressfältet eller webbläsarens meny. Om valet saknas kan appen
            redan vara installerad eller hanteras av en administratör.
          </p>
          <p>
            Dina projekt sparas i den här webbläsarprofilen. Spara en projektfil innan du byter dator eller om
            lokal lagring kan komma att rensas.
          </p>
          {installer && (
            <button
              className="primary"
              onClick={async () => {
                await installer.prompt()
                installer = null
                close()
              }}
            >
              Installera Najad Studio
            </button>
          )}
        </Modal>
      )}
      {mode === 'help' && (
        <Modal title="Kom igång" close={close}>
          <p>
            Välj Enkelt läge för färre verktyg i samma låt. Klicka på Versioner under spåren för att
            återställa en äldre version av låten eller öppna en kopia.
          </p>
          <p>
            Importera MIDI-filer i Arkiv och hämta dem via Exportera. Välj Noter för att skriva och skriva ut
            melodier.
          </p>
          <p>
            Välj Gitarr för att stämma, spela in eller lägga till förstärkare. Dubbelklicka på ett ljudklipp
            för att ändra längd och tonhöjd var för sig.
          </p>
          <p>
            Välj tonart i ljudbiblioteket eller lägg in en ljudloop med tonart först. Auto anpassar nya
            loopar. I D-moll blir till exempel en loop i C-dur till F-dur. Passar direkt visar ljudloopar som
            redan har samma skala och melodiska notmönster som följer låtens tonart.
          </p>
          <p>
            Klicka på klippets tonart för att lyssna och ändra i halvtoner. En stjärna betyder att tonhöjden
            följer tempot. Behåll tidigare Auto bevarar ljudet i äldre klipp vars tonartsuppgift har rättats.
            Välj Auto för att använda den rättade uppgiften.
          </p>
          <p>
            Öppna ett instrument och välj MIDI för att spela med ett anslutet USB-keyboard. Tillåt MIDI i
            Chrome. Hamnar tonerna för sent när du lyssnar på inspelningen? Klicka på 0 ms bredvid ingången
            och prova +20 ms. Det flyttar nya MIDI-toner tidigare i tagningen. För snabbare medhörning, prova
            hörlurar med sladd.
          </p>
          <p>
            Välj Form för att lägga upp låtens delar. I Text kan du skriva låttext och ackord till varje del.
            Välj Hämta ackord för att granska en kopia innan den infogas.
          </p>
          <p>
            Markera ett ackordklipp och välj Ackord → Variationer för att prova bas, komp eller melodi. Lås de
            takter du gillar och välj Prova igen. Tonstöd i pianorullen visar ackordtoner och skala medan du
            skriver egna toner. Master vid huvudvolymen låter dig jämföra ljudprofiler.
          </p>
          <p>
            Under Arkiv → Kontrollera enheten kan du prova ljud, mikrofon, projektfiler och omstart utan nät.
          </p>
          <p>
            Välj Arkiv → Nytt projekt för att börja från början. Dra ljud från biblioteket till tidslinjen
            eller klicka på ett namn för att lägga ljudet på ett nytt spår.
          </p>
          <p>
            Tryck på den röda knappen för att spela in från markören. Använd hörlurar och tillåt mikrofonen.
            Stoppa inom fem minuter.
          </p>
          <p>
            Välj Mallar till vänster för att börja med färdiga spår. I Sång kan du spela in, korrigera tonhöjd
            och jämföra före och efter.
          </p>
          <p>
            Välj Sång → Tagningar för att spela in flera gånger från samma ställe. Jämför A och B, välj delar
            och lyssna på utkastet. En övertoning lägger delarna omlott. Lägg till på ett nytt spår och tysta
            källspåren om du bara vill höra resultatet.
          </p>
          <p>
            Markera ett ljudklipp. Dra i handtagen för att tona in och ut, eller öppna Nivå och toningar i
            Redigera för att ange exakta värden. Med F2 kan du trimma eller dela på tidslinjen. Originalfilen
            följer med i projektet även efter snitt. Dela en WAV för att bara dela mixen.
          </p>
          <p>
            Öppna ett notklipp med F2 och välj Syntstudio. Tryck på Lyssna, välj en förinställning och forma
            ljudet med reglagen. Mina klanger sparar favoriter på enheten. Välj Spara ändringar för att lägga
            klangen i själva klippet. Den följer med när du delar projektfilen.
          </p>
          <p>
            Markera ett klipp och välj Ackord → Ackordassistent. Lyssna på föreslagna ackord, byt dem takt för
            takt och lägg till ett redigerbart kompspår. För egna inspelningar och importerade ljud väljer du
            Analysera klipp. Hela ljudfilen får vara högst 90 sekunder och 24 MiB. Analysen sker på din enhet.
          </p>
          <p>
            När du ändrar tempo eller första slaget flyttas taktstrecken. Byt tillbaka för att få fram dina
            egna ackord igen. Rutan minns upp till åtta taktindelningar per klipp tills du stänger den.
          </p>
          <p>
            Dra från en tom yta eller håll Skift och klicka för att markera flera klipp. Ctrl + A markerar
            alla. Kopiera med Ctrl + C eller klipp ut med Ctrl + X. Flytta markören och klistra in på samma
            spår med Ctrl + V. Ctrl + G öppnar spårgrupper.
          </p>
          <p>
            Dra klipp för att flytta dem. Dra i kanterna för att trimma ljud eller förläng en loop åt höger
            för att upprepa den. Dubbelklicka på ett notklipp för att ändra tonerna. M tystar och S solospelar
            ett spår.
          </p>
          <p>
            Dra i det turkosa bandet över taktnumren eller i dess ändar för att välja ett loopområde. Slå av
            och på upprepning med loopknappen vid spelkontrollerna. Under Redigera kan du välja hela låten
            eller ett klipp. WAV-exporten tar med hela låten.
          </p>
          <p>
            Välj Fx på ett spår för att lägga till effekter. Justera mängden under uppspelning. I
            instrumentpanelen kan du spela med bokstavstangenterna eller peka på tangenterna. Aktivera
            Steginmatning för att skriva in det du spelar.
          </p>
          <p>
            Välj N-5 i pianorullen för att ge alla melodiklipp på spåret samma syntklang. Håll ett ackord och
            dra i Filterfrekvens. Spela med låten låter dig öva utan att lägga till noter. Välj Visa noter för
            att ställa in fyra takter före inspelning. Välj Spela in filter och sedan Spela in. Ändra
            Filterfrekvens eller Ljushet efter inräkningen. Från första rörelsen till stopp ersätts kurvan.
            Avbryt tagning slänger nya toner och filterrörelser. Efter att du sparat kan du välja
            Filterfrekvens i spårets automation, flytta punkterna eller stänga av kurvan för att höra
            grundvärdet. Övriga rattlägen gäller hela spåret. Använd klippklanger tar tillbaka klippens egna
            ljud. Projektfilen bevarar N-5, WAV återger ljudet och MIDI förmedlar noterna.
          </p>
          <p>
            Klicka på ett instruments spårikon för att skapa ett nytt klipp på samma spår. I pianorullen och
            Beatmaker startar Spela in en tagning från markören. Spela med tangenterna efter inräkningen.
            Mellanslag stoppar. Med Auto växer en ny melodi upp till åtta takter, sex i 5/4. Pålägg behåller
            tidigare toner. Ny tagning ersätter dem när du spelar något. Välj Lägg till i låten för att
            behålla det du har spelat.
          </p>
          <p>
            Markera toner med Skift och klick, eller alla med Ctrl + A. Flytta med piltangenterna, duplicera
            med Ctrl + D och radera med Delete. Kvantisera flyttar anslagen till valt rutnät. I Beatmaker kan
            du dra över flera steg, byta ljud per rad och markera starka slag med Accent.
          </p>
          <p>
            Öppna Rytmverktyg i Beatmaker för att skapa eller variera en hel takt. Mina beats sparar rytm och
            slagstyrka i den här webbläsaren. I Trummix ställer du volym och panorering för varje rad.
            Importera ett ljud på högst 1,25 sekunder till låten för att välja det i radens ljudmeny. Välj
            Alla och sök efter Sonic Pi i biblioteket för att hitta tabla, glitch och vinyl.
          </p>
          <p>
            Klicka på Mixer i vänsterkanten. Dra spårens volymreglar och justera panoreringen. Dubbelklicka på
            panoreringen för att återställa den till mitten. Fx öppnar spårets effekter. Välj Delade effekter
            för att skicka ljud från flera spår till samma Rum och Eko. Ställ in hur mycket som hörs med
            returerna på master. Även instrument du spelar i editorn följer spårets mix, inklusive tyst och
            solo.
          </p>
          <p>
            Mellanslag · spela eller pausa. På ett fokuserat klipp markerar du klippet.
            <br />S · dela vid markören
            <br />
            Ctrl + D · duplicera
            <br />
            Delete · ta bort
            <br />
            Skift + piltangent · flytta valt klipp
            <br />
            Ctrl + Z · ångra
            <br />
            Ctrl + Enter · godkänn klipp i pianorulle eller Beatmaker
            <br />
            Ctrl + S · spara projektfil när rutan är stängd
            <br />
            Ctrl + Skift + S · spara som
          </p>
          <p>
            Mina projekt visar dina lokalt sparade låtar. Dubbelklicka på ett ljudklipp för att trimma, tona,
            vända eller använda det i Sampler. Klicka på kurvikonen bredvid spårvolymen för att automatisera
            volym, panorering eller mängden av en tillagd effekt. Klicka i banan, dra en punkt eller
            högerklicka för att radera den. Inga inspelningar skickas till en server.
          </p>
          <p>
            Under Ljudpaket lägger plusknappen in fyra spår som passar ihop. Välj Instrument i ljudbiblioteket
            och klicka på ett namn för att spela. Under Loopar kan du söka på exempelvis Norrsken för att
            hitta fyra stämmor som passar ihop. BPM på inspelade loopar visar originaltempot.
          </p>
          <a href="./sounds/sources.json" target="_blank">
            Audio Tools och Versilian · CC0
          </a>
          <br />
          <a href="./pack/README.txt" target="_blank">
            Phazite Sounds · 85 CC0-ljud
          </a>{' '}
          ·{' '}
          <a href="./sonic/sources.json" target="_blank">
            Sonic Pi · 39 CC0-ljud
          </a>{' '}
          ·{' '}
          <a href="./licenses.txt" target="_blank">
            Licenser
          </a>
        </Modal>
      )}
    </div>
  )
}
async function boot() {
  let original: Awaited<ReturnType<typeof protectSource>> | undefined
  let song,
    failed = false,
    copied = false
  try {
    song = await restore(async (id) => {
      try {
        await lockProject(id)
      } catch {
        // Only use an unlocked read to create an independent copy.
        copied = true
      }
      original = await protectSource(id)
    })
  } catch (e) {
    if (e instanceof IncompatibleProject) window.alert(e.message + ' Originalet ligger kvar i webbläsaren.')
    failed = true
    copied = false
  }
  const notice = song?.song && missingPatchNotice(song.song)
  if (notice) window.alert(notice)
  const converted = !!song && hasLegacy(song.song)
  if (!converted) {
    original?.release()
    original = undefined
  }
  const id = copied || converted || !song ? uid() : song.id
  let initial = song?.song ?? fresh()
  if (converted) initial = musicCopy(initial)
  else if (copied)
    initial = {
      ...initial,
      title: initial.title.replace(/(?: \(flikkopia\))+$/, '').slice(0, 84) + ' (flikkopia)',
    }
  if (copied || converted || failed) await lockProject(id).catch(() => {})
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <Studio
        initial={initial}
        initialId={id}
        failed={failed}
        copied={copied && !converted}
        original={original}
        converted={converted}
        tabOnly={copied || song?.tabOnly}
        stored={!!song?.song && !copied && !converted && !song.migrate}
      />
    </ErrorBoundary>,
  )
}
void boot()
