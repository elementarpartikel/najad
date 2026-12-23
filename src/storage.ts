import { compact, fitCycle } from './projectState'
import { loopKey, restoreLoop, validPitch } from './loopKey'
import { drumSource } from './drumSources'
import {
  normalizeStored,
  safeName,
  needsRecovery,
  checkLimits,
  checkTrackSettings,
  readTrackSettings,
  checkClip,
  checkClipMix,
  IncompatibleProject,
  maxAudio,
} from './projectLimits'
export { safeName, maxAudio, audioBytes, checkLimits, IncompatibleProject } from './projectLimits'
import {
  type Song,
  type Sound,
  library,
  oneShots,
  names,
  end,
  uid,
  meters,
  keyNames,
  effects,
  trackKind,
} from './music'
import { hasLegacy, musicCopy } from './legacy'
import { clearMicDrafts, clearSavedMicDrafts } from './micDraft'
import { version } from '../package.json'

import type { Link } from './projectFiles'
import { voiceByName } from './bank'
import { synthVoice } from './synth'

export const db = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open('najad-studio', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('session')
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})
export type Summary = {
  id: string
  title: string
  changed: number
  tracks: number
  seconds: number
  bpm: number
  lanes: number[]
  layout: [number, number][][]
}
async function get<T>(key: string) {
  const store = (await db).transaction('session', 'readonly').objectStore('session')
  return new Promise<T | undefined>((resolve, reject) => {
    const req = store.get(key)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
// Reuse the old key so migration does not duplicate recordings or leave an orphan on deletion.
const songKey = (id: string) => (id === 'legacy' ? 'song' : 'project:' + id)
const tabKey = 'najad-tab-project'
export function rememberTab(id: string) {
  try {
    sessionStorage.setItem(tabKey, id)
  } catch {
    // The global IndexedDB selection still works when sessionStorage is disabled.
  }
}
async function exists(id: string) {
  const store = (await db).transaction('session', 'readonly').objectStore('session')
  return new Promise<boolean>((resolve, reject) => {
    const req = store.getKey(songKey(id))
    req.onsuccess = () => resolve(req.result !== undefined)
    req.onerror = () => reject(req.error)
  })
}
export async function restore(beforeRead?: (id: string) => Promise<void>) {
  let tab: string | null = null
  try {
    tab = sessionStorage.getItem(tabKey)
  } catch {
    // Fall back to the last globally active project.
  }
  // An old browser session may refer to a song deleted in another tab.
  const active = await get<string>('active')
  let id = tab && tab !== active && (await exists(tab)) ? tab : active
  if (!id) {
    const legacy = await exists('legacy')
    id = legacy ? 'legacy' : uid()
    await beforeRead?.(id)
    return {
      id,
      song: legacy ? await localSong(id) : undefined,
      tabOnly: false,
      migrate: legacy,
    }
  }
  await beforeRead?.(id)
  // Reloading a background tab must not change what a new window opens.
  return { id, song: await localSong(id), tabOnly: id !== active }
}
// 0.23–0.24.0 ignore unknown local curves but reject unknown instrument fields.
// Mark only the IndexedDB copy. Never introduce an instrument on a dormant track.
function storedTracks(tracks: Song['tracks']) {
  return tracks.map((track) =>
    track.instrument && track.automation?.Filterfrekvens
      ? { ...track, instrument: { ...track.instrument, filterAutomation: 1 } }
      : track,
  )
}
function readStored(song: Song) {
  // These are private structured clones from IndexedDB, never a live song or a file.
  for (const track of song.tracks) {
    const instrument = track.instrument
    if (instrument && typeof instrument === 'object' && 'filterAutomation' in instrument) {
      if (instrument.filterAutomation !== 1 || !track.automation?.Filterfrekvens)
        throw new IncompatibleProject('Filterrörelsen saknas eller kräver en nyare version av Najad Studio.')
      const { filterAutomation, ...patch } = instrument
      track.instrument = patch
    }
  }
  return normalizeStored(song)
}
export async function localSong(id: string) {
  const song = await get<Song>(songKey(id))
  if (!song) throw Error('Projektet saknas.')
  return readStored(song)
}
export async function overview() {
  const store = (await db).transaction('session', 'readonly').objectStore('session')
  return new Promise<Summary[]>((resolve, reject) => {
    const req = store.getAll(IDBKeyRange.bound('info:', 'info;'))
    req.onsuccess = () => {
      const rows: Summary[] = req.result.sort((a, b) => b.changed - a.changed)
      if (rows.some((row) => row.id === 'legacy')) return resolve(rows)
      // An untouched music copy never writes metadata for its original.
      // Read the old key in this snapshot without changing it or 'active'.
      const original = store.get(songKey('legacy'))
      original.onerror = () => resolve(rows)
      original.onsuccess = () => {
        const song: Song | undefined = original.result
        // A damaged unindexed entry must not hide the healthy indexed songs.
        if (
          song &&
          typeof song.title === 'string' &&
          Number.isFinite(song.bpm) &&
          Array.isArray(song.tracks)
        ) {
          try {
            rows.push(summary(song, 'legacy', 0))
          } catch {
            // Leave an unreadable original untouched.
          }
        }
        resolve(rows)
      }
    }
    req.onerror = () => reject(req.error)
  })
}
// Check the card again under the project lock. Another tab may already have
// changed and closed the project while this list was on screen.
export async function sameSummary(id: string, title: string, changed?: number) {
  const info = await get<Summary>('info:' + id)
  if (!info) return id === 'legacy' && !changed && (await exists('legacy'))
  return info.title === title && (changed === undefined || info.changed === changed)
}
async function write(fn: (store: IDBObjectStore) => void, owner?: string) {
  const tx = (await db).transaction('session', 'readwrite')
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? Error('Lagringen avbröts.'))
    const store = tx.objectStore('session')
    function run() {
      try {
        fn(store)
      } catch (e) {
        tx.abort()
        reject(e)
      }
    }
    // Metadata must never outlive a failed initial save. Check and write in the same transaction.
    if (!owner) return run()
    const exists = store.getKey(songKey(owner))
    exists.onsuccess = () => {
      if (exists.result !== undefined) return run()
      tx.abort()
      reject(
        new IncompatibleProject(
          'Låten saknar en lokal kopia. Kontrollera ledigt utrymme och hämta en projektfil.',
        ),
      )
    }
  })
}
// Changing the start project must not rewrite recordings or touch the edited date.
export function activateProject(id: string) {
  return write((store) => store.put(id, 'active'), id)
}
export function projectLink(id: string) {
  return get<Link>('link:' + id)
}
export function storeLink(id: string, link?: Link) {
  return write(
    (store) => {
      if (link) store.put(link, 'link:' + id)
      else store.delete('link:' + id)
    },
    link ? id : undefined,
  )
}
export function removeLocal(id: string, active: string) {
  if (id === active) throw Error('Det aktuella projektet är öppet.')
  return write((store) => {
    const request = store.get('active')
    request.onsuccess = () => {
      if (request.result === id) {
        const exists = store.getKey(songKey(active))
        exists.onsuccess = () => {
          if (exists.result) store.put(active, 'active')
          else store.delete('active')
        }
      }
      store.delete('link:' + id)
      store.delete('info:' + id)
      store.delete(songKey(id))
      store.delete(versionRange(id))
      clearMicDrafts(store, id)
    }
  })
}
export class LargeProject extends IncompatibleProject {
  constructor(readonly song: Song) {
    super('Projektet överskrider gränsen för spår, klipp eller egna ljud. Öppna en mindre kopia i studion.')
  }
}
export function selectedTracks(song: Song, ids: Set<string>, parts: Map<string, number>) {
  song = musicCopy(song)
  const groups = song.groups
    ?.map((g) => ({ ...g, tracks: g.tracks.filter((id) => ids.has(id)) }))
    .filter((g) => g.tracks.length > 1)
  return compact({
    ...song,
    groups,
    tracks: song.tracks
      .filter((t) => ids.has(t.id))
      .map((t) => {
        if (t.clips.length <= 2000) return t
        const first = 2000 * (parts.get(t.id) ?? 0)
        return { ...t, clips: t.clips.slice(first, first + 2000) }
      }),
    title: song.title.slice(0, 84) + ' (urval)',
  })
}
function checkAudio(bytes: number) {
  if (bytes > maxAudio)
    throw new IncompatibleProject('Egna ljud får tillsammans vara högst 256 MiB per projekt.')
}
// Reading a File slice creates a snapshot independent of the file on disk.
export async function detachFile(file: Blob) {
  checkAudio(file.size)
  const parts: Blob[] = []
  const size = 1024 * 1024
  for (let at = 0; at < file.size; at += size)
    parts.push(new Blob([await file.slice(at, at + size).arrayBuffer()]))
  return new Blob(parts, { type: file.type })
}
export async function detachedProject(file: File) {
  return detachSong(await openArchive(file))
}
export async function detachSong(song: Song) {
  checkLimits(song)
  const assets: Song['assets'] = {}
  for (const [id, blob] of Object.entries(song.assets)) assets[id] = await detachFile(blob)
  return { ...song, assets }
}
function summary(p: Song, id: string, changed: number): Summary {
  const length = end(p)
  const span = Math.max(0.001, length)
  return {
    id,
    title: p.title,
    changed,
    tracks: p.tracks.length,
    seconds: (length * 60) / p.bpm,
    bpm: p.bpm,
    lanes: p.tracks.slice(0, 8).map(trackKind),
    layout: p.tracks.slice(0, 8).map((t) => t.clips.slice(0, 80).map((c) => [c.start / span, c.len / span])),
  }
}
function checkLocalWrite(p: Song) {
  // Never write the original under a different title or silently migrate it in place.
  if (hasLegacy(p)) throw new IncompatibleProject('Öppna låten som en musikkopia först.')
  checkTrackSettings(p)
  for (const t of p.tracks) for (const c of t.clips) checkClip(c)
}
function putProject(store: IDBObjectStore, p: Song, id: string, activate: boolean) {
  checkLocalWrite(p)
  const info = summary(p, id, Date.now())
  const saved = compact(p)
  store.put({ ...saved, tracks: storedTracks(saved.tracks) }, songKey(id))
  clearSavedMicDrafts(store, id, saved.assets)
  store.put(info, 'info:' + id)
  if (activate) store.put(id, 'active')
}
export function save(p: Song, id: string, activate = true) {
  return write((store) => putProject(store, p, id, activate))
}

// Keep profile data outside project and version key ranges. Serialize the whole
// read-modify-write operation across tabs, including the final capacity check.
function profileLibrary(key: string) {
  return {
    read: () => get<unknown>(key),
    async edit(change: (stored: unknown) => unknown[] | string) {
      let error = ''
      await write((store) => {
        const request = store.get(key)
        request.onsuccess = () => {
          try {
            const next = change(request.result)
            if (typeof next === 'string') error = next
            else if (next.length) store.put(next, key)
            else store.delete(key)
          } catch {
            store.transaction.abort()
          }
        }
      })
      return error
    },
  }
}
export const synthLibrary = profileLibrary('profile:synth:1')
export const n5Library = profileLibrary('profile:n5:1')

// The list contains metadata only. Each immutable recording is shared by every
// version that needs it, even after it has disappeared from the live project.
const versionPrefix = (id: string) => 'versions:' + id + ':'
const versionRange = (id: string) => IDBKeyRange.bound(versionPrefix(id), versionPrefix(id) + '\uffff')
export type Revision = {
  key: string
  time: number
  title: string
  label: string
  tracks: number
  clips: number
  bpm: number
  files: Record<string, number>
}
export async function versions(id: string) {
  return (await get<Revision[]>(versionPrefix(id) + 'list')) ?? []
}
export function clearVersions(id: string) {
  return write((store) => store.delete(versionRange(id)))
}
export async function remember(song: Song, id: string, label: string, createOwner = false) {
  checkLocalWrite(song)
  const prefix = versionPrefix(id)
  const { assets, ...state } = compact(song)
  if (Object.values(assets).reduce((total, b) => total + b.size, 0) > 96 * 1024 * 1024)
    return Promise.reject(
      new RangeError('Ljudet överskrider versionsgränsen på 96 MiB. Hämta en projektfil som säkerhetskopia.'),
    )
  const entry: Revision = {
    key: uid(),
    time: Date.now(),
    label,
    title: song.title,
    tracks: song.tracks.length,
    clips: song.tracks.reduce((n, t) => n + t.clips.length, 0),
    bpm: song.bpm,
    files: Object.fromEntries(Object.entries(assets).map(([key, b]) => [key, b.size])),
  }
  return write(
    (store) => {
      // A manual snapshot of an untouched tab copy needs a project in the same transaction.
      if (createOwner) putProject(store, song, id, false)
      const req = store.get(prefix + 'list')
      req.onsuccess = () => {
        const old: Revision[] = req.result ?? []
        const known = new Set(old.flatMap((v) => Object.keys(v.files)))
        const used = new Set<string>()
        const keep: Revision[] = []
        let bytes = 0
        for (const v of [entry, ...old]) {
          const extra = Object.entries(v.files).filter(([f]) => !used.has(f))
          const size = extra.reduce((n, [, b]) => n + b, 0)
          if (keep.length >= 12 || bytes + size > 96 * 1024 * 1024) {
            if (v === entry) {
              store.transaction.abort()
              return
            }
            store.delete(prefix + 'state:' + v.key)
            continue
          }
          keep.push(v)
          bytes += size
          extra.forEach(([key]) => used.add(key))
        }
        for (const key of known) if (!used.has(key)) store.delete(prefix + 'file:' + key)
        for (const [key, file] of Object.entries(assets))
          if (!known.has(key)) store.put(file, prefix + 'file:' + key)
        store.put({ ...state, tracks: storedTracks(state.tracks) }, prefix + 'state:' + entry.key)
        store.put(keep, prefix + 'list')
      }
    },
    createOwner ? undefined : id,
  )
}
export async function readVersion(id: string, v: Revision): Promise<Song> {
  const prefix = versionPrefix(id)
  const [song, files] = await Promise.all([
    get<Omit<Song, 'assets'>>(prefix + 'state:' + v.key),
    Promise.all(
      Object.keys(v.files).map(async (key) => {
        const file = await get<Blob>(prefix + 'file:' + key)
        if (!file || file.size !== v.files[key]) throw Error('Ljudfil saknas')
        return [key, file] as const
      }),
    ),
  ])
  if (!song) throw Error('Versionen finns inte kvar.')
  return readStored({ ...song, assets: Object.fromEntries(files) })
}
// Keep ordinary files readable in older versions. Dense arrangements can share immutable
// patterns by referring to a previous full sound in track order. Never expand nested references.
const maxHeader = 16_000_000
// Only known writers that could re-export a newer local song get an exception.
// 0.10.3 introduced appVersion. Before 0.21, writers copied Song.version as-is.
const v1Writers = new Set([
  '0.10.3',
  ...Array.from({ length: 10 }, (_, i) => '0.11.' + i),
  '0.12.0', '0.12.1', '0.12.2', '0.12.3',
  '0.13.0', '0.13.1',
  '0.14.0', '0.14.1',
  '0.15.0', '0.15.1',
  '0.16.0', '0.16.1', '0.16.2',
  '0.17.0', '0.17.1',
  '0.18.0', '0.18.1', '0.18.2', '0.18.3',
  '0.19.0', '0.19.1',
  '0.20.0', '0.20.1', '0.20.2',
])
function writerLimit(writer: string) {
  if (v1Writers.has(writer)) return 1
  if (writer === '0.21.0' || writer === '0.21.1') return 2
  if (writer === '0.22.0' || writer === '0.22.1') return 3
  return 5
}
// Use the oldest reader that can reproduce the mix. Local songs stay at version 1.
function archiveVersion(song: Omit<Song, 'assets'>, limit = 5) {
  // Older file readers and writers reject this target, including disabled or dormant curves.
  if (song.tracks.some((t) => t.automation?.Filterfrekvens !== undefined)) return 5
  if (limit >= 4 && song.tracks.some((t) => t.instrument !== undefined)) return 4
  if (limit >= 3 && (song.returns !== undefined || song.tracks.some((t) => t.sends !== undefined))) return 3
  if (limit < 2) return 1
  const mixed = song.tracks.some((t) =>
    t.clips.some((c) => c.mix !== undefined || c.comp !== undefined || c.takeLead !== undefined),
  )
  return mixed ? 2 : 1
}
function encode(song: Omit<Song, 'assets'>, index: (string | number)[][], share: boolean) {
  const sounds = new Map<string, number>()
  const byObject = new WeakMap<Sound, number>()
  let savedChars = 0
  function encodeSound(sound: Sound) {
    const hit = byObject.get(sound)
    if (hit !== undefined) return hit
    const key = JSON.stringify(sound)
    const ref = sounds.get(key)
    byObject.set(sound, ref ?? sounds.size)
    if (ref !== undefined) return ref
    savedChars += key.length
    if (savedChars > maxHeader)
      throw new IncompatibleProject('Notmönstren är för stora. Dela upp låten i mindre projekt.')
    sounds.set(key, sounds.size)
    return sound
  }
  const tracks = share
    ? song.tracks.map((t) => ({
        ...t,
        clips: t.clips.map((c) => ({ ...c, sound: encodeSound(c.sound) })),
      }))
    : song.tracks
  return new TextEncoder().encode(
    JSON.stringify({
      appVersion: version,
      song: { ...song, tracks, version: archiveVersion(song) },
      index,
      sharedSounds: share || undefined,
    }),
  )
}
export async function archive(p: Song) {
  checkLimits(p)
  const { assets, ...song } = compact(musicCopy(p))
  const index = Object.entries(assets).map(([key, b]) => [key, b.size, b.type])
  const dense =
    song.tracks.reduce((n, t) => n + t.clips.reduce((m, c) => m + (c.sound.notes?.length ?? 0), 0), 0) >
    100000
  let header = encode(song, index, dense)
  if (!dense && header.length + 8 > 8_000_000) header = encode(song, index, true)
  const intro = new Uint8Array(8)
  intro.set([78, 65, 74, 49])
  new DataView(intro.buffer).setUint32(4, header.length, true)
  const blob = new Blob([intro, header, ...Object.values(assets)], {
    type: 'application/x-najad',
  })
  // Every download must pass the same reader as a linked save.
  try {
    await openArchive(blob)
  } catch (e) {
    if (e instanceof IncompatibleProject) throw e
    throw new IncompatibleProject(
      'Filen kunde inte läsas tillbaka. Ingen fil skrevs. Kontrollera de senaste ändringarna.',
    )
  }
  return blob
}
export async function downloadProject(song: Song, title = song.title, signal?: AbortSignal) {
  try {
    const blob = await archive(song)
    if (signal?.aborted) return false
    download(blob, title, 'najad')
    return true
  } catch (e) {
    if (signal?.aborted) return false
    window.alert(
      e instanceof IncompatibleProject
        ? e.message
        : 'Kunde inte skapa projektfilen. Arbetet finns kvar i studion.',
    )
    return false
  }
}
export async function openArchive(file: Blob): Promise<Song> {
  const view = new DataView(await file.slice(0, 8).arrayBuffer())
  if (view.getUint32(0) !== 0x4e414a31) throw Error()
  let at = 8 + view.getUint32(4, true)
  if (at > maxHeader)
    throw new IncompatibleProject(
      'Projektets not- och klippdata är för stora. Dela upp låten i mindre projekt.',
    )
  if (at > file.size) throw Error()
  const { song, index, appVersion, sharedSounds } = JSON.parse(await file.slice(8, at).text())
  const sounds: Sound[] = []
  const knownVersion = typeof appVersion === 'string' && /^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(appVersion)
  const newer = knownVersion && appVersion.localeCompare(version, 'en', { numeric: true }) > 0
  const missingSound = () =>
    new IncompatibleProject(
      newer
        ? 'Filen skapades i en nyare version av Najad Studio (' +
            appVersion +
            '). Uppdatera studion och försök igen.'
        : 'Projektet använder ett ljud som saknas i den här versionen. Kontrollera om det finns en uppdatering.',
    )
  const p: Song = song
  const check = (v: unknown) => {
    if (!v && newer) throw missingSound()
    if (!v) throw Error('Ogiltigt projekt')
  }
  const range = (x: number, min = 0, max = 100000) => Number.isFinite(x) && x >= min && x <= max
  const label = (s: string) => typeof s === 'string' && s.length < 500
  const ids = new Set<string>()
  function unique(id: string) {
    check(label(id) && id.length > 0 && !ids.has(id))
    ids.add(id)
  }
  check(
    (song.version === 1 ||
      song.version === 2 ||
      song.version === 3 ||
      song.version === 4 ||
      song.version === 5) &&
      range(p.bpm, 50, 200) &&
      label(p.title) &&
      range(p.master, 0, 1) &&
      Array.isArray(p.tracks) &&
      p.tracks.length <= 1024,
  )
  p.tracks = readTrackSettings(p)
  if (p.meter !== undefined) check(meters.includes(p.meter))
  if (p.tonality !== undefined) check(keyNames.includes(p.tonality))
  if (p.autoLoops !== undefined) check(typeof p.autoLoops === 'boolean')
  if (p.cycle !== undefined) {
    check(range(p.cycle.start, 0, 99999.75) && range(p.cycle.end, p.cycle.start + 0.25 - 1e-9))
    p.cycle = fitCycle(p.cycle)
  }
  p.assets = {}
  check(Array.isArray(index) && index.length <= 8192)
  for (const entry of index) {
    check(Array.isArray(entry) && entry.length === 3)
    const [key, size, type] = entry
    check(typeof key === 'string' && !Object.hasOwn(p.assets, key) && at + size <= file.size)
    check(/^user-[0-9a-f-]{36}$/.test(key) && Number.isSafeInteger(size) && size > 0 && label(type))
    p.assets[key] = file.slice(at, at + size, type)
    at += size
  }
  check(at === file.size)
  for (const t of p.tracks) {
    if (t.amp !== undefined) {
      const a = t.amp
      check(
        a &&
          Number.isInteger(a.model) &&
          range(a.model, 0, 3) &&
          Number.isInteger(a.pedal) &&
          range(a.pedal, 0, 2) &&
          [a.gain, a.tone, a.level, a.echo].every((v) => range(v, 0, 1)),
      )
    }
    unique(t.id)
    if (t.effects !== undefined) {
      check(
        Array.isArray(t.effects) &&
          t.effects.length <= effects.length &&
          new Set(t.effects.map((e) => e.type)).size === t.effects.length,
      )
      for (const e of t.effects)
        check(
          effects.includes(e.type) &&
            range(e.amount, 0, 1) &&
            typeof e.bypass === 'boolean' &&
            (e.a === undefined || range(e.a, 0, 1)) &&
            (e.b === undefined || range(e.b, 0, 1)),
        )
    }
    check(
      label(t.name) &&
        Number.isInteger(t.kind) &&
        range(t.kind, 0, names.length - 1) &&
        range(t.volume, 0, 1) &&
        range(t.pan, -1, 1) &&
        typeof t.mute === 'boolean' &&
        typeof t.solo === 'boolean' &&
        Array.isArray(t.clips) &&
        t.clips.length <= 10000,
    )
    for (const c of t.clips) {
      unique(c.id)
      check(range(c.start) && range(c.offset) && range(c.len, 0.000001))
      if (sharedSounds === true && typeof c.sound === 'number') {
        const ref: number = c.sound
        check(Number.isSafeInteger(ref) && ref >= 0 && ref < sounds.length)
        c.sound = sounds[ref]
        checkClipMix(c)
        continue
      }
      const s = c.sound
      checkClip(c)
      if (s.loopPitch !== undefined)
        check(validPitch(s.loopPitch) && !!s.file && !Object.hasOwn(p.assets, s.file))
      check(label(s.name) && range(s.kind, 0, names.length - 1) && Number.isInteger(s.kind))
      check(label(s.category))
      if (s.bars !== undefined)
        check(Array.isArray(s.bars) && s.bars.length <= 4096 && s.bars.every((n) => range(n)))
      for (const field of [s.voice, s.file, s.key, s.pack]) if (field !== undefined) check(label(field))
      for (const flag of [s.fx, s.preset]) if (flag !== undefined) check(typeof flag === 'boolean')
      if (s.seconds !== undefined) check(range(s.seconds, 0.00001))
      if (s.bpm !== undefined) check(range(s.bpm, 1, 1000))
      if (s.tone !== undefined) check(range(s.tone, 0, 1))
      if (s.level !== undefined) check(range(s.level, 0, 1))
      if (s.swing !== undefined) check(range(s.swing, 0, 1))
      if (s.drums !== undefined) {
        check(Array.isArray(s.drums) && s.drums.length === 5)
        for (const id of s.drums) {
          check(label(id))
          if (!id) continue
          if (id.startsWith('user-')) check(s.kind === 0 && Object.hasOwn(p.assets, drumSource(id).file))
          else if (!oneShots.some((sample) => sample.file === id)) throw missingSound()
        }
      }
      if (s.drumPan !== undefined)
        check(
          s.kind === 0 &&
            Array.isArray(s.drumPan) &&
            s.drumPan.length === 5 &&
            s.drumPan.every((v) => range(v, -1, 1)),
        )
      if (s.drumLevels !== undefined)
        check(
          Array.isArray(s.drumLevels) &&
            s.drumLevels.length === 5 &&
            s.drumLevels.every((v) => range(v, 0, 1)),
        )
      if (s.sampler !== undefined) {
        const { file, name, root, loop } = s.sampler
        check(
          !s.file &&
            !s.voice &&
            s.kind === 3 &&
            label(name) &&
            label(file) &&
            Object.hasOwn(p.assets, file) &&
            Number.isInteger(root) &&
            range(root, 24, 96) &&
            typeof loop === 'boolean',
        )
      }
      if (s.file !== undefined) {
        if (Object.hasOwn(p.assets, s.file))
          check(
            range(s.seconds!, 0.00001) &&
              s.beats === undefined &&
              s.notes === undefined &&
              s.sampler === undefined,
          )
        else {
          const known = library.find((l) => l.file === s.file)
          if (!known) throw missingSound()
          if (s.loopPitch !== undefined) check(!!loopKey(known))
          c.sound = restoreLoop(known, s)
        }
      } else {
        // In 0.9 an omitted velocity in an exercise could be serialized as JSON null.
        if (Array.isArray(s.notes) && s.notes.length <= 512) {
          for (const note of s.notes) {
            check(Array.isArray(note) && (note.length === 3 || note.length === 4))
            if (note.length === 4 && note[3] === null) note[3] = 1
          }
        }
        if (s.voice && s.voice !== synthVoice && !voiceByName.has(s.voice)) throw missingSound()
        check(
          (!s.voice || s.voice === synthVoice || voiceByName.get(s.voice)?.kind === s.kind) &&
            range(s.beats!, 1, 32) &&
            Array.isArray(s.notes) &&
            s.notes.length <= 512 &&
            s.notes.every(
              ([x, n, l, v]) =>
                (v === undefined || range(v, 1 / 127, 1.5)) &&
                range(x, 0, 128) &&
                x < s.beats! * 4 &&
                Number.isInteger(n) &&
                range(n, 0, s.kind === 0 ? 4 : 127) &&
                range(l, 0.01, 128),
            ),
        )
      }
      if (sharedSounds === true) sounds.push(c.sound)
    }
  }
  if (p.groups !== undefined) {
    check(Array.isArray(p.groups) && p.groups.length <= 128)
    const grouped = new Set<string>()
    for (const g of p.groups) {
      unique(g.id)
      check(
        label(g.name) &&
          Array.isArray(g.tracks) &&
          g.tracks.length >= 2 &&
          g.tracks.length <= p.tracks.length &&
          range(g.volume, 0, 1) &&
          typeof g.mute === 'boolean' &&
          typeof g.solo === 'boolean',
      )
      for (const id of g.tracks) {
        check(p.tracks.some((t) => t.id === id) && !grouped.has(id))
        grouped.add(id)
      }
    }
  }
  const boundedText = (v: unknown, n: number) => typeof v === 'string' && v.length <= n
  const whole = (v: number, min: number, max: number) => Number.isInteger(v) && range(v, min, max)
  // A null marker still requires a detached music copy but has no fields to validate.
  if (hasLegacy(p) && p.lesson !== null) {
    const { id, done, task, response, feedback } = p.lesson
    if (p.lesson.code !== undefined)
      check(typeof p.lesson.code === 'string' && /^[A-Za-z0-9_-]{0,16}$/.test(p.lesson.code))
    if (p.lesson.practised !== undefined) check(typeof p.lesson.practised === 'boolean')
    if (task !== undefined) {
      if (task.exercise !== undefined) check(whole(task.exercise, 0, 23))
      check(
        boundedText(task.title, 100) &&
          boundedText(task.focus, 2000) &&
          whole(task.minutes, 1, 240) &&
          Array.isArray(task.steps) &&
          task.steps.length >= 1 &&
          task.steps.length <= 12 &&
          task.steps.every((v) => boundedText(v, 500) && v.trim()),
      )
    }
    const count = task?.steps.length ?? 3
    check(
      label(id) &&
        Array.isArray(done) &&
        done.length <= count &&
        new Set(done).size === done.length &&
        done.every((i) => whole(i, 0, count - 1)),
    )
    for (const text of [response, feedback]) if (text !== undefined) check(boundedText(text, 3000))
  }
  if (p.mastering !== undefined) {
    const { profile, amount, normalize } = p.mastering
    check(whole(profile, 0, 4) && range(amount, 0, 1) && typeof normalize === 'boolean')
  }
  if (p.notebook !== undefined) {
    check(
      boundedText(p.notebook.notes, 20000) &&
        boundedText(p.notebook.lyrics, 20000) &&
        boundedText(p.notebook.chords, 2000),
    )
  }
  if (p.sections !== undefined) {
    check(Array.isArray(p.sections) && p.sections.length <= 64)
    for (const s of p.sections) {
      unique(s.id)
      check(
        boundedText(s.name, 40) &&
          whole(s.color, 0, 7) &&
          whole(s.bars, 1, 64) &&
          boundedText(s.lyrics, 6000) &&
          boundedText(s.chords, 1000),
      )
    }
  }
  // An older app can re-export a local song with intact but unknown clip or track
  // settings. Accept only the version that writer would have chosen.
  check(
    song.version === archiveVersion(p) ||
      (knownVersion && song.version === archiveVersion(p, writerLimit(appVersion))),
  )
  p.version = 1
  check(end(p) < 100000)
  const result = compact(p)
  if (needsRecovery(result)) throw new LargeProject(result)
  return result
}
export function download(blob: Blob, title: string, ext: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.download = safeName(title) + '.' + ext
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
const pilotKey = 'pilot:restart'
export type PilotMarker = { version: string; created: number; bootId: string }
export const pilotMarker = {
  read: () => get<unknown>(pilotKey),
  // A stale teacher tab must never overwrite or clear another tab's newer test.
  // Compare in the write transaction, including expired and legacy markers.
  async replace(previous: unknown, next?: PilotMarker) {
    let applied = false
    let current: unknown
    await write((store) => {
      const request = store.get(pilotKey)
      request.onsuccess = () => {
        current = request.result
        const found = current as Partial<PilotMarker> | undefined
        const seen = previous as Partial<PilotMarker> | undefined
        if (
          (current === undefined) !== (previous === undefined) ||
          found?.version !== seen?.version ||
          found?.bootId !== seen?.bootId ||
          !Object.is(found?.created, seen?.created)
        )
          return
        try {
          if (next) store.put(next, pilotKey)
          else store.delete(pilotKey)
          // Read our own write before another tab can acquire the store.
          const readback = store.get(pilotKey)
          readback.onsuccess = () => {
            current = readback.result
            applied = true
          }
        } catch {
          store.transaction.abort()
        }
      }
    })
    return { applied, current }
  },
}
// Round-trip a temporary record using the same store as autosave, without touching any projects.
export async function testStorage() {
  const key = 'probe:' + uid()
  await write((store) => {
    store.put(key, key)
    const read = store.get(key)
    read.onsuccess = () => {
      if (read.result !== key) store.transaction.abort()
      else store.delete(key)
    }
  })
}
