import {
  Fragment,
  useEffectEvent,
  useReducer,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type PointerEvent,
} from 'react'
import { createRoot } from 'react-dom/client'
import { projectReducer, projectState, withTrack } from './projectState'
import { lockProject, ProjectInUse } from './projectLock'
import {
  BookOpen,
  SlidersHorizontal,
  X,
  FileMusic,
  Backpack,
  Layers3,
  Clipboard,
  ClipboardCopy,
  ListChecks,
  GraduationCap,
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
  end,
  names,
  lengthOf,
} from './music'
import { Btn, Range, Shape, Library, Modal, tint, icons, ErrorBoundary } from './components'
import * as audio from './audio'
import { archive, save, restore, download, checkLimits, detachFile, IncompatibleProject } from './storage'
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
import './production.css'
import { Vocals } from './vocals'
import { Chords, Templates, Lesson } from './composition'
import { Groups, GroupRow } from './groups'
import './classroom.css'
import { Teacher, Reflection } from './teacher'
import { MasterPanel } from './mastering'
import { profiles } from './master'
import { SectionStrip, Structure, Notebook } from './songbook'
import './songbook.css'
import { MidiFiles } from './midiFile'
import { Score } from './score'
import { Guitar } from './guitar'
import type { Amp } from './amp'
import { Student, studentSetting } from './student'
import './stage.css'
import { StartSurface, Glyph } from './harbour'
import { Access, useAccess } from './access'
import { Accessibility } from 'lucide-react'
import { Academy, exerciseTitles } from './academy'
import { Versions, useVersions } from './versions'
import './harbour.css'
import './pilot.css'
type Taken = { track: string; c: Clip; bpm: number; asset?: Blob }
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
}: {
  initial: Song
  failed: boolean
  initialId: string
  copied: boolean
}) {
  const [student, simplify] = useState(() => studentSetting())
  const [guide, teach] = useState(student)
  const localId = useRef(initialId)
  const [timelineId, setTimelineId] = useState<{ id: string; title: string }>()
  const [lanes, expand] = useState<string[]>([])
  const [project, dispatch] = useReducer(projectReducer, initial, projectState)
  const p = project.song
  const [selection, markClips] = useState<string[]>([]),
    [panel, show] = useState(student || innerWidth > 850)
  const [clipboard, copyToBoard] = useState<Taken[]>([]),
    [folded, fold] = useState<string[]>([])
  const selected = selection[0] ?? ''
  const selectedIds = new Set(selection)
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
  const [fx, effectsView] = useState(false),
    [division, divide] = useState(0.5)
  const [book, openBook] = useState(false)
  const metersRef = useRef<HTMLDivElement>(null)
  function toggleStudent() {
    if (blocked) return
    close()
    libraryView(true)
    mixView(false)
    expand([])
    grid(true)
    simplify(!student)
    teach(!student)
    studentSetting(!student)
  }
  function libraryView(open = true, effects = false, group = p.tracks.length ? 'Alla' : 'Loopar') {
    teach(false)
    silent()
    openBook(false)
    effectsView(effects)
    show(open)
    if (open && !effects) setLibraryStart((prev) => ({ group, request: prev.request + 1 }))
    if (effects && !current && p.tracks.length) focus(p.tracks[0].id)
  }
  const [trackId, focus] = useState(''),
    [mode, modal] = useState(''),
    [menu, toggle] = useState(false)
  const untouched = useRef(copied || failed)
  const [loadingAudio, setLoadingAudio] = useState(false)
  const [saved, status] = useState(copied ? 'Tillfällig flikkopia' : failed ? 'Kunde inte läsa' : 'Sparar…'),
    offlineState = useOffline(),
    ready = offlineState === 'ready'
  const [run, setRun] = useState(false),
    [record, setRec] = useState(false),
    [busy, wait] = useState('')
  const [includeTail, setTail] = useState(true)
  const [loop, repeat] = useState(false),
    [metro, click] = useState(false),
    [snap, grid] = useState(true),
    [zoom, setZoom] = useState(1)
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
    time = useRef<HTMLSpanElement>(null)
  const input = useRef<HTMLInputElement>(null),
    cursor = useRef(0),
    msgTimer = useRef(0)
  const mic = useRef<MediaRecorder | null>(null),
    startRec = useRef(0)
  const transport = useRef(0),
    preparing = useRef(false)
  const active = useRef(false),
    [cut, cutter] = useState(false)
  const [ghost, move] = useState<Clip | null>(null)
  const songEnd = end(p),
    bar = (width * zoom) / 8.5,
    beats = barLength(p),
    px = bar / beats
  const region = p.cycle ?? { start: 0, end: songEnd >= 0.25 ? songEnd : beats * 8 }
  const length = Math.max(
    16,
    Math.ceil(Math.max(region.end, songEnd) / beats) + 6,
    (p.sections ?? []).reduce((sum, s) => sum + s.bars, 0) + 2,
    Math.ceil(width / bar),
    record ? Math.ceil((startRec.current + p.bpm * 5) / beats) + 2 : 0,
  )
  const target = p.tracks.find((t) => t.clips.some((c) => c.id === selected))
  const chosen = target?.clips.find((c) => c.id === selected)
  const current = p.tracks.find((t) => t.id === trackId)
  const blocked = !!busy || record
  function notify(s: string) {
    tell(s)
    clearTimeout(msgTimer.current)
    msgTimer.current = window.setTimeout(() => tell(''), 3600)
  }
  useEffect(() => {
    if (copied) notify('Projektet är redan öppet. Här arbetar du i en separat flikkopia.')
  }, [])
  const files = useProjectFiles(
    p,
    localId.current,
    mode === 'open',
    blocked || !!mode || run || loadingAudio || unsaved || taking,
    newProject,
    () => dialog('open'),
    close,
    wait,
    notify,
  )
  const markRestore = useVersions(p, localId.current, untouched.current, notify)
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
  function close() {
    dirty(false)
    modal('')
    toggle(false)
    setEdit(null)
    cutter(false)
  }
  function dialog(s: string) {
    if (blocked) return
    silent()
    halt()
    toggle(false)
    modal(s)
  }
  const highlighted = useRef<HTMLElement | null>(null)
  function draw(beat: number, follow = false) {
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
    if (line.current) {
      line.current.style.transform = 'translateX(' + beat * px + 'px)'
      viewport.current
        ?.querySelector<HTMLElement>('.headmark')
        ?.style.setProperty('transform', 'translateX(' + beat * px + 'px)')
    }
    if (time.current) time.current.textContent = clock((beat * 60) / p.bpm)
    const v = viewport.current
    if (v && follow && !access.prefs.still && !lessMotion.matches) {
      if (beat * px > v.scrollLeft + width - 6 || beat * px < v.scrollLeft)
        v.scrollLeft = Math.max(0, beat * px - width * 0.15)
    }
  }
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
    setRun(false)
    metersRef.current?.querySelectorAll('i').forEach((i) => (i.style.transform = 'scaleX(0)'))
    setRec(false)
    if (reset) draw(0, true)
  }
  function error() {
    halt()
    wait('')
    notify('Ljudet kunde inte läsas. Prova en annan ljudfil.')
  }
  function setRegion(next: Cycle) {
    commit({ ...p, cycle: next }, true, 'cycle')
    repeat(true)
    if (active.current) void begin(next.start, metro, true, next)
    else draw(next.start, true)
  }
  function toggleLoop() {
    repeat(!loop)
    if (active.current) void begin(cursor.current, metro, !loop)
  }
  async function begin(at = cursor.current, met = metro, cycling = loop, range = region) {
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
      if (started) setRun(true)
      else halt()
    } catch {
      if (request === transport.current) error()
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
      metersRef.current
        ?.querySelectorAll('i')
        .forEach((el, i) => (el.style.transform = 'scaleX(' + Math.min(1, levels[i]) + ')'))
      if (!record && !loop && beat >= songEnd) {
        halt(true)
        return
      }
      draw(beat, true)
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
    untouched.current = false
    let valid = true
    status('Sparar…')
    const id = localId.current
    const persist = () =>
      save(p, id, !copied || id !== initialId)
        .then(() => {
          if (valid) status('Sparat lokalt')
        })
        .catch(() => {
          if (valid) status('Ej sparat')
        })
    const timer = project.key.startsWith('text:') ? window.setTimeout(persist, 200) : undefined
    if (timer === undefined) void persist()
    return () => {
      clearTimeout(timer)
      valid = false
    }
  }, [p])
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (record || taking || unsaved || busy || (!untouched.current && saved !== 'Sparat lokalt')) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', guard)
    return () => window.removeEventListener('beforeunload', guard)
  }, [record, taking, unsaved, busy, saved])
  function withinLimits(song: Song) {
    try {
      checkLimits(song)
      return true
    } catch (e) {
      notify(e instanceof IncompatibleProject ? e.message : 'Ändringen är för stor.')
      return false
    }
  }
  function commit(next: Song, mix = false, key = '') {
    if (!mix && !withinLimits(next)) return
    if (!mix) halt()
    else if (!key.startsWith('text:')) audio.mixChange(next)
    dispatch({ type: 'commit', song: next, key, at: Date.now() })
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
  function history(back = true) {
    if (blocked || !(back ? project.past : project.future).length) return
    halt()
    dispatch({ type: back ? 'undo' : 'redo' })
    select('')
  }
  function change(t: Track, patch: Partial<Track>, key = '') {
    if (blocked) return
    commit(withTrack(p, t.id, patch), !patch.clips, key)
  }
  function replace(t: Track, c: Clip, replacements: Clip[]) {
    change(t, { clips: t.clips.flatMap((a) => (a.id === c.id ? replacements : [a])) })
  }
  function split(t: Track, c: Clip, at: number) {
    const d = at - c.start
    if (d < 0.02 || c.len - d < 0.02) {
      notify('Placera spelhuvudet inuti klippet för att dela det.')
      return
    }
    const second = { ...c, id: uid(), start: at, offset: c.offset + d, len: c.len - d }
    replace(t, c, [{ ...c, len: d }, second])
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
          asset: p.assets[c.sound.file ?? c.sound.sampler?.file ?? ''],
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
      const copies = items
        .filter((i) => i.track === t.id)
        .map(({ c, asset, bpm }) => {
          const file = c.sound.file ?? c.sound.sampler?.file
          if (file && asset) assets[file] = asset
          const scale = c.sound.beats ? 1 : p.bpm / bpm
          const id = uid()
          ids.push(id)
          return { ...c, id, start: at + (c.start - first), len: c.len * scale, offset: c.offset * scale }
        })
      if (!copies.length) return t
      const old = duplicate
        ? t.clips.map((c) => (c.start >= at ? { ...c, start: c.start + (at - first) } : c))
        : t.clips
      return { ...t, clips: [...old, ...copies] }
    })
    commit({ ...p, tracks, assets })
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
          return [
            { ...c, len: d },
            { ...c, id, start: at, offset: c.offset + d, len: c.len - d },
          ]
        }),
      }))
      if (!splitIds.length) return notify('Placera spelhuvudet inuti ett markerat klipp.')
      commit({ ...p, tracks })
      markClips(splitIds)
    }
    if (action === 'store' || action === 'cut') {
      const items = selectedClips()
      copyToBoard(items)
      notify(items.length + ' klipp i urklipp. Placera markören och tryck Ctrl + V.')
    }
    if (action === 'delete' || action === 'cut') {
      commit({
        ...p,
        tracks: p.tracks.map((t) => ({ ...t, clips: t.clips.filter((c) => !selectedIds.has(c.id)) })),
      })
      select('')
    }
    if (action === 'copy') paste(selectedClips(), true)
  }
  function addPack(parts: Sound[]) {
    if (blocked) return
    silent()
    const tracks = parts.map((s) => track(s.kind, [clip(s, cursor.current, p.bpm)], s.voice))
    commit({ ...p, tracks: [...p.tracks, ...tracks] })
    focus(tracks[0].id)
    select(tracks[0].clips[0].id)
    if (innerWidth <= 850) show(false)
    requestAnimationFrame(() => viewport.current?.scrollTo({ top: viewport.current.scrollHeight }))
  }
  function add(
    sound: Sound,
    t?: Track,
    at = cursor.current,
    asset?: Blob,
    guitar?: { amp?: Amp },
    delay = 0,
  ) {
    if (record) return
    close()
    silent()
    const c = clip(sound, at, p.bpm)
    const trim = (delay * p.bpm) / 60
    if (trim < 0) c.start -= trim
    if (trim > 0 && c.len > trim + 0.01) {
      c.offset = trim
      c.len -= trim
    }
    const dest =
      t ||
      track(
        sound.kind,
        [],
        sound.sampler?.name ||
          sound.voice ||
          (sound.kind === 6 || (sound.kind === 5 && sound.name.endsWith(' · Kör'))
            ? sound.name
            : names[sound.kind]),
      )
    const edited = { ...dest, ...guitar, clips: [...dest.clips, c] }
    commit({
      ...p,
      tracks: t ? p.tracks.map((a) => (a === t ? edited : a)) : [...p.tracks, edited],
      assets: asset ? { ...p.assets, [sound.sampler?.file ?? sound.file!]: asset } : p.assets,
    })
    select(c.id)
    focus(dest.id)
    if (!t) requestAnimationFrame(() => viewport.current?.scrollTo({ top: viewport.current.scrollHeight }))
    if (innerWidth <= 850 && !guide) show(false)
  }
  async function addFile(
    blob: Blob,
    name: string,
    at: number,
    t?: Track,
    isMic = false,
    voice = false,
    guitar?: { amp?: Amp },
    delay = 0,
  ) {
    wait('Läser ljud…')
    try {
      if (blob instanceof File) blob = await detachFile(blob)
      const buf = await audio.decode(blob)
      const s: Sound = {
        kind: isMic ? 5 : 6,
        category: 'Eget ljud',
        name,
        file: 'user-' + uid(),
        seconds: buf.duration,
      }
      add(s, t, at, blob, guitar, delay)
      if (voice) modal('vocals')
    } catch (e) {
      if (e instanceof IncompatibleProject) return notify(e.message)
      error()
    } finally {
      wait('')
    }
  }
  async function capture(voice = false, guitar?: { amp?: Amp }) {
    if (record) {
      halt()
      return
    }
    if (busy) return
    close()
    silent()
    halt()
    audio.unlock()
    wait('Väntar på mikrofonen…')
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      const rec = new MediaRecorder(stream),
        chunks: Blob[] = []
      let delay = 0
      const at = (startRec.current = cursor.current)
      const dest = !guitar && !voice && current?.kind === 5 ? current : undefined
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      rec.onstop = () => {
        stream!.getTracks().forEach((t) => t.stop())
        mic.current = null
        active.current = false
        audio.halt()
        setRec(false)
        setRun(false)
        draw(at, true)
        void addFile(
          new Blob(chunks, { type: rec.mimeType }),
          guitar ? 'Gitarr' : 'Inspelning',
          at,
          dest,
          true,
          voice,
          guitar,
          delay,
        )
      }
      mic.current = rec
      if (
        !(await audio.play(p, at, metro, (latency) => {
          const input = stream!.getAudioTracks()[0]?.getSettings() as
            (MediaTrackSettings & { latency?: number }) | undefined
          delay = latency + (input?.latency || 0) + adjustment() / 1000
          rec.start(1000)
        }))
      ) {
        mic.current = null
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      active.current = true
      setRec(true)
      setRun(true)
    } catch {
      mic.current = null
      stream?.getTracks().forEach((t) => t.stop())
      halt()
      notify('Mikrofonen kunde inte starta. Kontrollera behörigheten i Chrome.')
    } finally {
      wait('')
    }
  }
  const switching = useRef(false)
  async function newProject(song: Song, id = uid(), linked?: Link) {
    if (switching.current) return
    switching.current = true
    try {
      await switchProject(song, id, linked)
    } finally {
      switching.current = false
    }
  }
  async function switchProject(song: Song, id: string, linked?: Link) {
    if (id === localId.current) {
      close()
      return
    }
    if (!withinLimits(song)) return
    if (!untouched.current && saved !== 'Sparat lokalt') {
      try {
        await save(p, localId.current, !copied || localId.current !== initialId)
      } catch {
        close()
        notify('Kunde inte spara. Hämta projektfilen innan du byter låt.')
        return
      }
    }
    try {
      await lockProject(id)
    } catch (e) {
      close()
      notify(e instanceof ProjectInUse ? e.message : 'Kunde inte låsa projektet för redigering.')
      return
    }
    localId.current = id
    if (linked) files.attach(linked, id)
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
    if (!song.tracks.length && !guide) libraryView(innerWidth > 850, false, 'Loopar')
    else if (!guide && !fx) setLibraryStart((prev) => ({ group: 'Alla', request: prev.request + 1 }))
    if ((mode === 'templates' && song.lesson) || song.lesson?.task || song.lesson?.feedback) modal('lesson')
    viewport.current?.scrollTo(0, 0)
  }
  function exportProject() {
    close()
    download(archive(p), p.title, 'najad')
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
    if (!s) {
      dialog('track')
      return
    }
    dialog('pattern')
    setEdit({
      kind: s.kind,
      dest: t,
      preset: s.sampler ? s : s.voice ? presets.find((i) => i.voice === s.voice) : undefined,
    })
  }
  function editNotes(kind: number, old?: Clip) {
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
    commit({ ...p, tracks: [...p.tracks, t] })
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
    const clean = () => {
      rect.style.display = 'none'
      el.onpointermove = el.onpointerup = el.onpointercancel = null
    }
    el.onpointercancel = clean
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
    el.setPointerCapture(e.pointerId)
    el.onpointermove = (ev) => {
      if (Math.abs(ev.clientX - x) < 3) {
        next = c
        move(null)
        return
      }
      const delta = (ev.clientX - x) / px
      if (left) {
        const shift = bound(quantize(c.start + delta) - c.start, -Math.min(c.start, c.offset), c.len - min)
        next = { ...c, start: c.start + shift, offset: c.offset + shift, len: c.len - shift }
      } else if (resize) next = { ...c, len: bound(quantize(c.len + delta), min, max) }
      else next = { ...c, start: Math.max(c.start - earliest, quantize(c.start + delta)) }
      move(next)
    }
    const done = () => {
      el.onpointermove = null
      el.onpointerup = null
      el.onpointercancel = null
      move(null)
    }
    el.onpointercancel = done
    el.onpointerup = (ev) => {
      done()
      const row = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-track]')
        ?.dataset.track
      if (multi) {
        if (next !== c) shiftClips(next.start - c.start)
        else seek(point)
        return
      }
      if (!resize && row && row !== t.id) {
        commit({
          ...p,
          tracks: p.tracks.map((a) =>
            a.id === t.id
              ? { ...a, clips: a.clips.filter((z) => z !== c) }
              : a.id === row
                ? { ...a, clips: [...a.clips, next] }
                : a,
          ),
        })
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
    if (k === 'escape') {
      toggle(false)
      silent()
      cutter(false)
      select('')
      return
    }
    if (
      e.altKey ||
      (k === ' ' && e.target instanceof HTMLElement && e.target.matches('button:focus-visible,summary,.clip'))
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
  const selectedHeading = chosen?.sound.name
  const moving =
    ghost && selection.length > 1
      ? ghost.start - (p.tracks.flatMap((t) => t.clips).find((c) => c.id === ghost.id)?.start ?? ghost.start)
      : 0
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
    <div
      className={'app ' + (lean ? 'lean ' : '') + (student ? 'student ' : '') + (panel ? 'withPanel' : '')}
    >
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
          ? chosen.sound.name +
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
        <div className="fileMenu">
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
                <button onClick={() => viewVersions()}>
                  <Glyph name="history" />
                  Versionshistorik
                </button>
                {student && (
                  <button onClick={() => dialog('settings')}>
                    <SlidersHorizontal />
                    Projektinställningar
                  </button>
                )}
                <button onClick={() => dialog('academy')}>
                  <Glyph name="learn" />
                  Öppna musikskolan
                </button>
                <button onClick={() => dialog('templates')}>
                  <BookOpen />
                  Projektmallar
                </button>
                <button onClick={() => dialog('teacher')}>
                  <GraduationCap />
                  Lärarverktyg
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
                        files.attach(undefined)
                        toggle(false)
                        notify('Filkopplingen har tagits bort. Filen finns kvar på disk.')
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
                <button onClick={() => dialog('example')}>
                  <Headphones />
                  Öppna exempellåt
                </button>
                <hr />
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
        <button className="menuItem" onClick={() => dialog('settings')}>
          Inställningar
        </button>
        <button
          className="menuItem teacherButton"
          aria-label="Lärarverktyg"
          disabled={blocked}
          onClick={() => dialog('teacher')}
        >
          <GraduationCap /> Lärare
        </button>
        <div className="quick">
          {redoBtn(true)}
          {redoBtn(false)}
        </div>
        <Btn className="title" label="Byt projektnamn" disabled={blocked} onClick={() => dialog('title')}>
          <b>{p.title}</b>
          <Pencil size={14} />
        </Btn>
        <div className="headerEnd">
          <Btn
            label={student ? 'Avsluta elevläge' : 'Elevläge'}
            className="studentMode"
            disabled={blocked}
            aria-pressed={student}
            onClick={toggleStudent}
          >
            <Backpack />
            <span>{student ? 'Avsluta elevläge' : 'Elevläge'}</span>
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
            className={'offline ' + (ready ? 'ok' : '')}
            onClick={() => dialog('install')}
          >
            <span />
            {
              {
                ready: 'Redo offline',
                uncontrolled: 'Ladda om för offline',
                loading: 'Förbereder offline',
                error: 'Kontrollera offline',
                waiting: 'Uppdatering klar',
              }[offlineState]
            }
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
        <nav className="dock" aria-label="Studioverktyg">
          <Btn
            className="mixToggle studyButton"
            label="Musikskola"
            disabled={blocked}
            onClick={() => dialog('academy')}
          >
            <Glyph name="learn" />
            <small>Skola</small>
          </Btn>
          {student && (
            <Btn
              label="Steg för steg"
              className="mixToggle"
              aria-pressed={guide && panel}
              onClick={() => {
                const open = !panel || !guide
                libraryView(open)
                teach(open)
              }}
            >
              <BookOpen />
              <small>Öva</small>
            </Btn>
          )}
          <Btn
            label="Ljudbibliotek"
            className="mixToggle"
            aria-pressed={panel && !guide && !book && !fx}
            onClick={() => libraryView(!panel || guide || fx || book)}
          >
            <Glyph name="sound" />
            <small>Ljud</small>
          </Btn>
          <Btn
            label="Effektbibliotek"
            className="mixToggle"
            aria-pressed={panel && fx}
            onClick={() => libraryView(!panel || !fx, true)}
          >
            <Glyph name="effect" />
            <small>Effekt</small>
          </Btn>
          <Btn
            className="mixToggle"
            label="Mixer"
            aria-pressed={consoleOpen}
            onClick={() => mixView(!consoleOpen)}
          >
            <Glyph name="mix" />
            <small>Mixer</small>
          </Btn>
          <Btn className="mixToggle" label="Spela instrument" disabled={blocked} onClick={() => editNotes(2)}>
            <Glyph name="keys" />
            <small>Spela</small>
          </Btn>
          <Btn className="mixToggle" label="Öppna trummaskin" disabled={blocked} onClick={() => editNotes(0)}>
            <Glyph name="drums" />
            <small>Beat</small>
          </Btn>
          <Btn label="Noteditor" className="mixToggle" disabled={blocked} onClick={() => dialog('score')}>
            <Glyph name="score" />
            <small>Noter</small>
          </Btn>
          <Btn label="Gitarrstudio" className="mixToggle" disabled={blocked} onClick={() => dialog('guitar')}>
            <Glyph name="guitar" />
            <small>Gitarr</small>
          </Btn>
          <Btn label="Sampler" disabled={blocked} className="mixToggle" onClick={() => dialog('sampler')}>
            <Glyph name="sample" />
            <small>Sampler</small>
          </Btn>
          <Btn label="Sångstudio" disabled={blocked} className="mixToggle" onClick={() => dialog('vocals')}>
            <Glyph name="vocals" />
            <small>Sång</small>
          </Btn>
          <Btn
            label="Ackordverktyg"
            disabled={blocked}
            className="mixToggle"
            onClick={() => dialog('chords')}
          >
            <Glyph name="chord" />
            <small>Ackord</small>
          </Btn>
          <Btn
            label="Projektmallar"
            disabled={blocked}
            className="mixToggle"
            onClick={() => dialog('templates')}
          >
            <Glyph name="template" />
            <small>Mallar</small>
          </Btn>
          <Btn
            label="Låtstruktur"
            className="mixToggle"
            disabled={blocked}
            onClick={() => dialog('structure')}
          >
            <Glyph name="form" />
            <small>Form</small>
          </Btn>
          <Btn
            label="Textstudio"
            className="mixToggle"
            aria-pressed={panel && book}
            onClick={() => {
              silent()
              effectsView(false)
              teach(false)
              openBook(!(panel && book))
              show(!(panel && book))
            }}
          >
            <Glyph name="text" />
            <small>Text</small>
          </Btn>
          <Btn label="Visa hjälp" onClick={() => dialog('help')}>
            <CircleHelp />
          </Btn>
        </nav>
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
              <Btn label="Duplicera (Ctrl+D)" disabled={!chosen || blocked} onClick={() => editClip('copy')}>
                <Copy />
              </Btn>
              <Btn label="Ta bort klipp" disabled={!chosen || blocked} onClick={() => editClip('delete')}>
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
              {chosen?.sound.file && (
                <Btn label="Redigera ljudklipp" disabled={blocked} onClick={() => dialog('wave')}>
                  <AudioWaveform />
                </Btn>
              )}
              {chosen?.sound.notes && (
                <Btn label="Redigera toner" onClick={() => editNotes(chosen.sound.kind, chosen)}>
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
                    cycle={region}
                    px={px}
                    active={loop}
                    snap={snap ? division : 0}
                    update={setRegion}
                    disabled={blocked}
                  />
                  <div className="headmark" />
                  {Array.from({ length }, (_, i) => (
                    <span key={i}>{i + 1}</span>
                  ))}
                </div>
              </div>
              {p.tracks.map((t) => {
                const Icon = icons[t.kind]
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
                              { ...p, groups: p.groups?.map((i) => (i === g ? { ...g, ...patch } : i)) },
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
                          style={tint(t.kind)}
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
                                  (t.clips.some((c) => c.sound.notes)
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
                              <b>{t.name}</b>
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
                            {t.clips.map((c) => {
                              const marked = selectedIds.has(c.id)
                              const item =
                                ghost?.id === c.id
                                  ? ghost
                                  : moving && marked
                                    ? { ...c, start: c.start + moving }
                                    : c
                              return (
                                <div
                                  key={c.id}
                                  tabIndex={0}
                                  role="button"
                                  aria-label={c.sound.name + ' på ' + t.name}
                                  aria-description={
                                    'Start vid slag ' +
                                    (c.start + 1).toFixed(2).replace('.', ',') +
                                    ', längd ' +
                                    c.len.toFixed(2).replace('.', ',') +
                                    ' slag. Enter markerar. Skift och piltangent flyttar markerade klipp.' +
                                    (c.sound.notes || c.sound.file ? ' F2 redigerar.' : '')
                                  }
                                  data-clip={c.id}
                                  aria-pressed={marked}
                                  className={'clip ' + (marked ? 'selected' : '')}
                                  style={{ left: item.start * px, width: Math.max(5, item.len * px - 2) }}
                                  onPointerDown={(e) => drag(e, t, c)}
                                  onDoubleClick={() => {
                                    if (blocked) return
                                    focus(t.id)
                                    select(c.id)
                                    if (c.sound.notes) editNotes(c.sound.kind, c)
                                    else if (c.sound.file) dialog('wave')
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'F2' && !blocked && (c.sound.notes || c.sound.file)) {
                                      e.preventDefault()
                                      focus(t.id)
                                      select(c.id)
                                      if (c.sound.notes) editNotes(c.sound.kind, c)
                                      else dialog('wave')
                                    }
                                    if (e.key === 'Enter') {
                                      focus(t.id)
                                      if (e.shiftKey || e.ctrlKey || e.metaKey) toggleClip(c.id)
                                      else select(c.id)
                                      seek(c.start)
                                    }
                                  }}
                                >
                                  <div className="clipTitle">
                                    <span>{c.sound.name}</span>
                                    {c.sound.beats && <Repeat2 size={12} />}
                                  </div>
                                  <Shape c={item} p={p} width={Math.max(1, item.len * px)} />
                                  <div
                                    className="extend"
                                    title={
                                      c.sound.beats
                                        ? 'Dra för att ändra längd eller upprepa'
                                        : 'Dra för att trimma slutet'
                                    }
                                  />
                                  <div className="extend trim" title="Dra för att trimma början" />
                                </div>
                              )
                            })}
                          </div>
                        </div>
                        {lanes.includes(t.id) && (
                          <Automation
                            track={t}
                            px={px}
                            width={length * bar}
                            grid={snap ? division : 0}
                            blocked={blocked}
                            set={(patch) => change(t, patch)}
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
                    libraryOpen={panel && !guide && !book && !fx}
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
            {p.lesson && (
              <Btn className="lessonBtn" label="Lektionsuppgift" onClick={() => dialog('lesson')}>
                <ListChecks />
                Uppgift {p.lesson.done.length}/{p.lesson.task?.steps.length ?? 3}
              </Btn>
            )}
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
        {panel && guide && (
          <Student
            key={localId.current}
            p={p}
            blocked={blocked}
            run={run}
            add={(s, at) => {
              add(s, undefined, at)
              draw(at, true)
            }}
            play={(at) => {
              repeat(false)
              void begin(at, metro, false)
            }}
            close={() => libraryView(false)}
            start={() => dialog('new')}
            share={() => dialog('export')}
          />
        )}
        {panel && !guide && !book && !fx && (
          <Library
            key={libraryStart.request}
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
          <Btn className="keyBtn" label="Tonart" disabled={blocked} onClick={() => dialog('settings')}>
            <small>Tonart</small>
            {p.tonality ?? 'Ingen tonart'}
          </Btn>
          <Btn label="Ändra tempo" className="bpm" disabled={blocked} onClick={() => dialog('tempo')}>
            <Music2 />
            <b>{p.bpm}</b> BPM
          </Btn>
          <Btn className="meter" label="Taktart" disabled={blocked} onClick={() => dialog('settings')}>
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
            disabled={!!busy}
            onClick={() => {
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
          <Btn label="En takt bakåt" disabled={blocked} onClick={() => seek(cursor.current - beats)}>
            <Rewind fill="currentColor" />
          </Btn>
          <Btn label="En takt framåt" disabled={blocked} onClick={() => seek(cursor.current + beats)}>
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

      {mode === 'structure' && (
        <Modal title="Låtstruktur" large close={close}>
          <Structure
            p={p}
            go={visitPart}
            change={(song, key) => {
              select('')
              commit(song, false, key)
            }}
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
      {mode === 'teacher' && (
        <Modal
          title="Lärarverktyg"
          large
          close={() => {
            if (!unsaved || window.confirm('Stäng utan att spara ändringar och hämta osparade kommentarer?'))
              close()
          }}
        >
          <Teacher
            open={(song) => void newProject(song)}
            p={p}
            dirty={dirty}
            apply={(song) => {
              commit(song)
              close()
              notify('Uppgiften är sparad i låten.')
            }}
          />
        </Modal>
      )}
      {mode === 'mastering' && (
        <Modal title="Mastering" large close={close}>
          <MasterPanel
            p={p}
            at={cursor.current}
            apply={(mastering) => {
              commit({ ...p, mastering })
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
              commit(song)
              close()
            }}
          />
        </Modal>
      )}
      {mode === 'templates' && (
        <Modal title="Projektmallar" close={close} large>
          <Templates create={(song) => void newProject(song)} />
        </Modal>
      )}
      {mode === 'lesson' && (
        <Modal title="Lektionsuppgift" close={close}>
          <Lesson p={p} change={(song) => commit(song, true)} />
          {p.lesson?.task?.exercise !== undefined && (
            <button className="goPractice" onClick={() => modal('academy')}>
              <Glyph name="learn" />
              {p.lesson.practised ? 'Klar · ' : 'Öva · '}
              {exerciseTitles[p.lesson.task.exercise]}
            </button>
          )}
          <Reflection p={p} change={(song) => commit(song, true, 'text:response')} />
          <div className="actions">
            <button className="primary" onClick={close}>
              Till studion
            </button>
          </div>
        </Modal>
      )}
      {mode === 'chords' && (
        <Modal title="Ackordverktyg" close={close} large>
          <Chords p={p} add={(s) => add(s)} />
        </Modal>
      )}
      {mode === 'vocals' && (
        <Modal title="Sångstudio" close={close} large>
          <Vocals
            song={p}
            selected={chosen}
            capture={() => void capture(true)}
            separate={(at, s, b) => add(s, undefined, at, b)}
            apply={(c, s, b) => {
              if (!c) return add(s, undefined, cursor.current, b)
              const next = { ...clip(s, c.start, p.bpm), id: c.id }
              commit({
                ...p,
                assets: { ...p.assets, [s.file!]: b },
                tracks: p.tracks.map((t) => ({
                  ...t,
                  clips: t.clips.map((old) => (old.id === c.id ? next : old)),
                })),
              })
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
            restore={async (song, copy) => {
              if (copy) await newProject({ ...song, title: song.title.slice(0, 84) + ' (återställd)' })
              else {
                markRestore()
                commit(song)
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
      {mode === 'academy' && (
        <Modal title="Musikskola" large close={close}>
          <Academy
            p={p}
            linked={p.lesson?.task?.exercise}
            visual={access.prefs.visual}
            complete={() => {
              if (p.lesson && !p.lesson.practised)
                commit({ ...p, lesson: { ...p.lesson, practised: true } }, true)
            }}
            back={() => modal('lesson')}
            add={(s) => add(s)}
          />
        </Modal>
      )}
      {mode === 'projects' && (
        <Modal title="Mina projekt" close={close} large>
          <Projects
            active={localId.current}
            song={p}
            history={viewVersions}
            open={newProject}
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
            apply={(sound, asset) => {
              if (!chosen || !target) return
              const next = { ...clip(sound, chosen.start, p.bpm), id: chosen.id }
              commit({
                ...p,
                assets: { ...p.assets, [sound.file!]: asset },
                tracks: p.tracks.map((t) =>
                  t === target ? { ...t, clips: t.clips.map((c) => (c === chosen ? next : c)) } : t,
                ),
              })
              close()
            }}
            instrument={(preset, sampleAsset) => {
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
                if (chosen) setRegion({ start: chosen.start, end: chosen.start + chosen.len })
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
              if (meter !== (p.meter ?? '4/4') || fields.get('key') !== (p.tonality ?? keyNames[0]))
                commit({ ...p, meter, tonality: String(fields.get('key')) })
              close()
            }}
          >
            <label>
              Tonart
              <select name="key" defaultValue={p.tonality ?? keyNames[0]}>
                {keyNames.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <p>
              Notklipp och instrument transponeras från C-dur eller A-moll. Trummor, inspelningar och färdiga
              ljudfiler behåller sin tonhöjd.
            </p>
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
              Gäller bara nya mikrofoninspelningar i denna profil. MIDI och pianorullen kompenseras
              automatiskt. Låter tagningen sen? Prova +20 för att flytta den 20 ms tidigare. Noll ger enbart
              automatisk kompensation.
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
                ? { ...p, assets: { ...p.assets, [edit.preset.sampler.file]: edit.sampleAsset } }
                : p
            }
            kind={edit.kind}
            at={edit.old?.start ?? cursor.current}
            omit={edit.old?.id}
            protect={protect}
            dirty={dirty}
            destination={edit.dest?.name}
            initial={edit.old?.sound}
            preset={edit.preset}
            done={(s) => {
              if (edit.old) {
                const target = p.tracks.find((track) => track.clips.some((c) => c.id === edit.old!.id))
                if (!target) {
                  notify('Klippet finns inte längre i projektet.')
                  return
                }
                const rename =
                  target.clips.length === 1 && target.name === (edit.old.sound.voice || names[target.kind])
                change(target, {
                  ...(rename ? { name: s.voice || names[s.kind], kind: s.kind } : {}),
                  clips: target.clips.map((c) =>
                    c.id === edit.old!.id
                      ? { ...c, sound: s, len: c.offset === 0 && c.len === c.sound.beats ? s.beats! : c.len }
                      : c,
                  ),
                })
                close()
              } else add(s, edit.dest, cursor.current, edit.sampleAsset)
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
                onClick={() => {
                  select('')
                  commit({ ...p, tracks: p.tracks.filter((t) => t !== current) })
                  close()
                }}
              >
                <Trash2 />
                Ta bort spår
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
                commit(mode === 'title' ? { ...p, title: v } : tempo(p, Number(v)))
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
      {['new', 'example', 'open'].includes(mode) && (
        <Modal
          title={mode === 'new' ? 'Nytt projekt' : mode === 'open' ? 'Öppna projekt' : 'Öppna exempellåt'}
          close={close}
        >
          <p>
            {untouched.current
              ? 'Det här projektet har ännu inte sparats lokalt.'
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
                commit(song)
                close()
                const t = song.tracks[p.tracks.length]
                focus(t.id)
                select(t.clips[0].id)
                requestAnimationFrame(() =>
                  viewport.current?.scrollTo({ top: viewport.current.scrollHeight }),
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
              replace(t, c, [{ ...c, sound }])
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
            record={(amp) => void capture(false, { amp })}
            apply={(t, create) => {
              if (create) {
                t.clips[0].start = cursor.current
                commit({ ...p, tracks: [...p.tracks, t] })
                select(t.clips[0].id)
              } else {
                commit({ ...p, tracks: p.tracks.map((a) => (a.id === t.id ? t : a)) })
                select(t.clips[0]?.id ?? '')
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
            redan vara installerad eller hanteras av skolan.
          </p>
          <p>
            Dina projekt sparas i den här webbläsarprofilen. Spara en projektfil innan du byter dator eller om
            skolan rensar lokal lagring.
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
            Välj Skola till vänster för att öva rytm och gehör. Klicka på Versioner under spåren för att
            återställa en äldre version av låten eller öppna en kopia.
          </p>
          <p>
            Ryggsäcken öppnar elevläget med två korta övningar. Importera MIDI-filer i Arkiv och hämta dem via
            Exportera. Välj Noter för att skriva och skriva ut melodier.
          </p>
          <p>
            Välj Gitarr för att stämma, spela in eller lägga till förstärkare. Dubbelklicka på ett ljudklipp
            för att ändra längd och tonhöjd var för sig.
          </p>
          <p>
            Öppna ett instrument och välj MIDI för att spela med ett anslutet USB-keyboard. Tillåt MIDI i
            Chrome. Spela in som med skärmtangenterna.
          </p>
          <p>
            Välj Form för att lägga upp låtens delar. I Text kan du skriva låttext och ackord till varje del.
            Master vid huvudvolymen låter dig jämföra ljudprofiler.
          </p>
          <p>
            I Arkiv → Lärarverktyg kan du hämta en uppgift med låtens spår. Öppna filen via Arkiv → Öppna
            projekt. Klicka på Uppgift längst ned för att bocka av steg och hämta ett elevsvar.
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
            Välj Mallar till vänster för att öva med en lektionsuppgift. Ackord skapar redigerbara noter. I
            Sång kan du spela in, korrigera tonhöjd och jämföra före och efter.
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
            Klicka på ett instruments spårikon för att skapa ett nytt klipp på samma spår. I pianorullen och
            Beatmaker startar Spela in en tagning från markören. Spela med tangenterna efter inräkningen.
            Mellanslag stoppar. Välj Lägg till i låten för att behålla det du har spelat.
          </p>
          <p>
            Markera toner med Skift och klick, eller alla med Ctrl + A. Flytta med piltangenterna, duplicera
            med Ctrl + D och radera med Delete. Kvantisera flyttar anslagen till valt rutnät. I Beatmaker kan
            du dra över flera steg, byta ljud per rad och markera starka slag med Accent.
          </p>
          <p>
            Klicka på Mixer i vänsterkanten. Dra spårens volymreglar och justera panoreringen. Dubbelklicka på
            panoreringen för att återställa den till mitten. Fx öppnar spårets effekter.
          </p>
          <p>
            Mellanslag · spela eller pausa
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
            Ctrl + S · spara projektfil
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
          <a href="./licenses.txt" target="_blank">
            Licenser
          </a>
        </Modal>
      )}
    </div>
  )
}
async function boot() {
  let song,
    failed = false
  try {
    song = await restore()
  } catch {
    failed = true
  }
  let id = song?.id ?? uid(),
    copied = false
  let initial = song?.song ?? fresh()
  try {
    await lockProject(id)
  } catch {
    copied = true
    id = uid()
    initial = { ...initial, title: initial.title.slice(0, 84) + ' (flikkopia)' }
    await lockProject(id).catch(() => {})
  }
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <Studio initial={initial} initialId={id} failed={failed} copied={copied} />
    </ErrorBoundary>,
  )
}
void boot()
