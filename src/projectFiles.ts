import { useEffect, useRef, useState } from 'react'
import {
  archive,
  openArchive,
  detachedProject,
  projectLink,
  storeLink,
  IncompatibleProject,
  download,
} from './storage'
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

class ChangedFile extends Error {}
class SavedWithoutLink extends Error {}
class InvalidSave extends Error {}
async function checkedArchive(song: Song) {
  try {
    const blob = archive(song)
    // Validate the actual serialized header without decoding or copying recordings.
    await openArchive(blob)
    return blob
  } catch {
    throw new InvalidSave(
      'Projektet kan inte öppnas igen i den här versionen. Ingen fil skrevs. Ångra senaste ändringen och försök igen.',
    )
  }
}
async function writeProject(song: Song, current?: Link) {
  const suggestedName =
    (song.title
      .replace(/[^\p{L}\p{N} _.-]/gu, '_')
      .trim()
      .slice(0, 100) || 'Min låt') + '.najad'
  const handle =
    current?.handle ??
    (await system.showSaveFilePicker!({ types, suggestedName, excludeAcceptAllOption: true }))
  if (!handle.name.toLowerCase().endsWith('.najad')) throw new InvalidSave('Använd ändelsen .najad')
  // Request write access in the user gesture, then check for changes before writing.
  const writable = handle as Handle & {
    requestPermission?: (descriptor: { mode: 'readwrite' }) => Promise<PermissionState>
  }
  if (
    current &&
    writable.requestPermission &&
    (await writable.requestPermission({ mode: 'readwrite' })) !== 'granted'
  )
    throw new DOMException('Nekad skrivåtkomst', 'NotAllowedError')
  const blob = await checkedArchive(song)
  const stream = await handle.createWritable({ mode: 'exclusive' } as FileSystemCreateWritableOptions)
  try {
    if (current) {
      const latest = await handle.getFile()
      if (latest.size !== current.size || latest.lastModified !== current.modified) throw new ChangedFile()
    }
    await stream.write(blob)
    await stream.close()
  } catch (e) {
    await stream.abort().catch(() => {})
    throw e
  }
  try {
    return link(handle, await handle.getFile())
  } catch {
    throw new SavedWithoutLink()
  }
}

export function useProjectFiles(
  song: Song,
  id: string,
  confirming: boolean,
  paused: boolean,
  open: (song: Song, id?: string, link?: Link) => Promise<void>,
  confirmOpen: () => void,
  close: () => void,
  wait: (s: string) => void,
  notify: (s: string) => void,
) {
  const [connection, setLink] = useState<{ id: string; value: Link | undefined }>()
  const linked = connection?.id === id ? connection.value : undefined
  const latest = useRef(song)
  latest.current = song
  const revision = useRef(0)
  function attach(value: Link | undefined, target = id) {
    ++revision.current
    setLink({ id: target, value })
    void storeLink(target, value).catch(() => notify('Filkopplingen gäller bara tills du stänger studion.'))
  }
  useEffect(() => {
    const request = ++revision.current
    void projectLink(id)
      .then((value) => {
        if (request === revision.current) setLink({ id, value })
      })
      .catch(() => {})
  }, [id])
  const [launches, queue] = useState<Handle[]>([])
  const pending = useRef<Pending | undefined>(undefined)
  const fallback = useRef<HTMLInputElement>(null)
  const writing = useRef(false)
  useEffect(() => {
    if (!confirming) pending.current = undefined
  }, [confirming])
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
      if (handle) file = await handle.getFile()
      const next = await detachedProject(file)
      await open(next, undefined, handle ? link(handle, file) : undefined)
    } catch (e) {
      notify(e instanceof IncompatibleProject ? e.message : 'Kunde inte öppna filen som ett Najad-projekt.')
    } finally {
      wait('')
    }
  }
  function offer(file: File, handle?: Handle) {
    const p = latest.current
    if (
      p.tracks.length ||
      p.sections?.length ||
      p.lesson ||
      (p.notebook && Object.values(p.notebook).some(Boolean))
    ) {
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
  async function saveAs(copy = false, keepOpen = false) {
    if (writing.current) return
    if (!keepOpen) close()
    writing.current = true
    wait('Sparar projektfil…')
    try {
      if (!system.showSaveFilePicker && (copy || !linked)) {
        download(await checkedArchive(song), song.title, 'najad')
        notify('En projektkopia har hämtats.')
        return
      }
      const result = await writeProject(song, copy ? undefined : linked)
      attach(result)
      notify('Sparat i ' + result.handle.name)
    } catch (e) {
      if (e instanceof SavedWithoutLink) {
        attach(undefined)
        notify('Filen sparades men kopplingen bröts. Öppna filen igen via Arkiv.')
      } else if (e instanceof DOMException && ['SecurityError', 'NotAllowedError'].includes(e.name)) {
        try {
          download(await checkedArchive(song), song.title, 'najad')
          notify('Skrivåtkomst saknas. En projektkopia har hämtats.')
        } catch {
          notify('Projektet kunde inte sparas. Kontrollera dina senaste ändringar.')
        }
      } else if (!cancelled(e))
        notify(
          e instanceof InvalidSave
            ? e.message
            : e instanceof DOMException && e.name === 'NoModificationAllowedError'
              ? 'Filen är låst. Stäng den i andra program eller välj Spara som.'
              : e instanceof ChangedFile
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
