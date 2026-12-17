import { useEffect, useRef, useState } from 'react'
import { archive, openArchive, IncompatibleProject, download } from './storage'
import type { Song } from './music'

const types = [{ description: 'Najad-projekt', accept: { 'application/x-najad': ['.najad'] } }]
type Handle = FileSystemFileHandle
type Pickers = {
  showOpenFilePicker?: (options: { types: typeof types }) => Promise<Handle[]>
  showSaveFilePicker?: (options: {
    suggestedName: string
    types: typeof types
    excludeAcceptAllOption: boolean
  }) => Promise<Handle>
  launchQueue?: { setConsumer: (fn: (params: { files: Handle[] }) => void) => void }
}
const system = window as Window & Pickers
type Pending = { file: File; handle?: Handle }
export type Link = { handle: Handle; size: number; modified: number }
const link = (handle: Handle, file: File): Link => ({ handle, size: file.size, modified: file.lastModified })
const cancelled = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

async function writeProject(song: Song, current?: Link) {
  const suggestedName =
    (song.title
      .replace(/[^\p{L}\p{N} _.-]/gu, '_')
      .trim()
      .slice(0, 100) || 'Min låt') + '.najad'
  const handle =
    current?.handle ??
    (await system.showSaveFilePicker!({ types, suggestedName, excludeAcceptAllOption: true }))
  if (!handle.name.toLowerCase().endsWith('.najad')) throw Error('Använd ändelsen .najad')
  // Request write access in the user gesture, then check for changes before writing.
  const stream = await handle.createWritable({ mode: 'exclusive' } as FileSystemCreateWritableOptions)
  try {
    if (current) {
      const latest = await handle.getFile()
      if (latest.size !== current.size || latest.lastModified !== current.modified) throw new ChangedFile()
    }
    await stream.write(archive(song))
    await stream.close()
  } catch (e) {
    await stream.abort().catch(() => {})
    throw e
  }
  return link(handle, await handle.getFile())
}
class ChangedFile extends Error {}

// Detach imported samples from a file that may later be replaced on disk.
// Bound temporary JS allocations even for long stereo recordings.
async function detachAssets(song: Song) {
  for (const [id, file] of Object.entries(song.assets)) {
    const parts: Blob[] = []
    const size = 1024 * 1024
    for (let at = 0; at < file.size; at += size)
      parts.push(new Blob([await file.slice(at, at + size).arrayBuffer()]))
    song.assets[id] = new Blob(parts, { type: file.type })
  }
}

export function useProjectFiles(
  song: Song,
  paused: boolean,
  open: (song: Song, id?: string, link?: Link) => Promise<void>,
  confirmOpen: () => void,
  close: () => void,
  wait: (s: string) => void,
  notify: (s: string) => void,
) {
  const [linked, attach] = useState<Link>()
  const [launches, queue] = useState<Handle[]>([])
  const pending = useRef<Pending | undefined>(undefined)
  const fallback = useRef<HTMLInputElement>(null)
  const writing = useRef(false)
  useEffect(() => {
    system.launchQueue?.setConsumer(({ files }) => {
      if (files?.length) queue((old) => [...old, ...files])
    })
  }, [])
  useEffect(() => {
    if (paused || !launches.length) return
    const [handle, ...rest] = launches
    queue(rest)
    void fromHandle(handle)
  }, [launches, paused])
  async function load({ file, handle }: Pending) {
    wait('Öppnar…')
    try {
      const next = await openArchive(file)
      await detachAssets(next)
      await open(next, undefined, handle ? link(handle, file) : undefined)
    } catch (e) {
      notify(e instanceof IncompatibleProject ? e.message : 'Kunde inte öppna filen som ett Najad-projekt.')
    } finally {
      wait('')
    }
  }
  function offer(file: File, handle?: Handle) {
    if (song.tracks.length) {
      pending.current = { file, handle }
      confirmOpen()
    } else void load({ file, handle })
  }
  async function fromHandle(handle: Handle) {
    wait('Läser projektfil…')
    try {
      const file = await handle.getFile()
      wait('')
      offer(file, handle)
    } catch {
      wait('')
      notify('Filen kunde inte läsas. Öppna den igen via Arkiv.')
    }
  }
  async function choose() {
    if (!system.showOpenFilePicker) return fallback.current?.click()
    try {
      const [handle] = await system.showOpenFilePicker({ types })
      if (handle) await fromHandle(handle)
    } catch (e) {
      if (!cancelled(e)) fallback.current?.click()
    }
  }
  function confirm() {
    const next = pending.current
    pending.current = undefined
    if (next) void load(next)
  }
  async function saveAs(copy = false) {
    if (writing.current) return
    close()
    if (!system.showSaveFilePicker && (copy || !linked)) {
      download(archive(song), song.title, 'najad')
      return
    }
    writing.current = true
    wait('Sparar projektfil…')
    try {
      const result = await writeProject(song, copy ? undefined : linked)
      attach(result)
      notify('Sparat i ' + result.handle.name)
    } catch (e) {
      if (!cancelled(e))
        notify(
          e instanceof ChangedFile
            ? 'Filen har ändrats på disk. Välj Spara som för att behålla båda versionerna.'
            : 'Kunde inte skriva filen. Hämta en kopia via Exportera → Najad-projekt.',
        )
    } finally {
      writing.current = false
      wait('')
    }
  }
  return { linked, attach, fallback, offer, choose, confirm, saveAs, canSaveAs: !!system.showSaveFilePicker }
}
