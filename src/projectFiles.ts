import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  archive,
  maxAudio,
  LargeProject,
  detachedProject,
  projectLink,
  rememberTab,
  storeLink,
  IncompatibleProject,
  download,
  safeName,
} from './storage'
import type { Song } from './music'
import { hasLegacy } from './legacy'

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
export type Link = { handle: Handle; size: number; modified: number; fingerprint?: string }
const link = (handle: Handle, file: File, fingerprint?: string): Link => ({
  handle,
  size: file.size,
  modified: file.lastModified,
  fingerprint,
})
// Local drives may give two different saves the same size and timestamp.
// Hash fixed-size blocks instead of buffering a whole recording in memory.
async function fingerprint(file: Blob) {
  const block = 1024 * 1024
  let result = ''
  for (let at = 0; at < file.size; at += block) {
    const bytes = await file.slice(at, at + block).arrayBuffer()
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    result += btoa(String.fromCharCode(...new Uint8Array(hash)))
  }
  return result
}
async function snapshot(handle: Handle, file: File) {
  // A Save As target or an old project with unused audio can exceed the
  // maximum size of a new archive. Fall back to size and time in that case.
  const digest = file.size <= maxAudio + 16_000_000 ? await fingerprint(file) : undefined
  return link(handle, file, digest)
}
const cancelled = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

class ChangedFile extends Error {}
class SavedWithoutLink extends Error {}
class InvalidSave extends Error {}
async function writeProject(song: Song, current?: Link) {
  const suggestedName = safeName(song.title) + '.najad'
  let handle = current?.handle
  if (!handle) {
    try {
      handle = await system.showSaveFilePicker!({ types, suggestedName, excludeAcceptAllOption: true })
    } catch (e) {
      // Only a cancelled picker is silent. The drive can also abort write or close.
      if (cancelled(e)) return
      throw e
    }
  }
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
  const before = current ?? (await snapshot(handle, await handle.getFile()))
  const blob = await archive(song)
  const stream = await handle.createWritable({ mode: 'exclusive' } as FileSystemCreateWritableOptions)
  try {
    await stream.write(blob)
    // The stream writes to a temporary file until close. Check the original
    // as late as possible, including changes while preparing a Save As.
    const latest = await handle.getFile()
    if (
      latest.size !== before.size ||
      latest.lastModified !== before.modified ||
      (before.fingerprint !== undefined && before.fingerprint !== (await fingerprint(latest)))
    )
      throw new ChangedFile()
    await stream.close()
  } catch (e) {
    await stream.abort().catch(() => {})
    throw e
  }
  try {
    // close releases the exclusive lock. Never adopt another writer's contents
    // as the baseline for the next Ctrl+S.
    const saved = await handle.getFile()
    if (saved.size !== blob.size) throw new ChangedFile()
    const [expected, actual] = await Promise.all([fingerprint(blob), fingerprint(saved)])
    if (expected !== actual) throw new ChangedFile()
    return link(handle, saved, expected)
  } catch (e) {
    if (e instanceof ChangedFile) throw e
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
  confirmOverwrite: (file: Link) => void,
  close: () => void,
  wait: (s: string) => void,
  notify: (s: string) => void,
  temporary: boolean,
  recover: (song: Song) => void,
) {
  const [connection, setLink] = useState<{ id: string; value: Link | undefined }>()
  const linked = connection?.id === id ? connection.value : undefined
  // The token also changes on undo back to the exact same Song object. A delayed
  // transaction from the previous visit must not certify this edit.
  const edit = useMemo(() => ({ id, song }), [id, song])
  const latest = useRef(edit)
  const saved = useRef<typeof edit | undefined>(undefined)
  const revision = useRef(0)
  const restored = useRef<Link | undefined>(undefined)
  const opening = useRef<{ id: string; link: Link; rescue?: typeof edit } | undefined>(undefined)
  useLayoutEffect(() => {
    latest.current = edit
    saved.current = undefined
    const pending = opening.current
    if (pending?.rescue && pending.rescue !== edit) {
      opening.current = undefined
      setLink((old) => old?.value === pending.link ? { id: pending.id, value: undefined } : old)
    }
  }, [edit])
  function opened(target: string, link?: Link) {
    opening.current = link ? { id: target, link } : undefined
    ++revision.current
    // Drop the previous visit's handle before starting any asynchronous read.
    // A quick return to the same id must not inherit an unpersisted rescue file.
    restored.current = undefined
    setLink(link ? { id: target, value: link } : undefined)
  }
  function persisted(target: string) {
    if (edit.id !== target || latest.current !== edit) return false
    saved.current = edit
    rememberTab(target)
    const pending = opening.current
    if (pending?.id === target) {
      opening.current = undefined
      if (!pending.rescue || pending.rescue === edit) void persistLink(target, pending.link)
    }
    return true
  }
  async function hasRescue() {
    const pending = opening.current
    if (pending?.rescue !== edit || latest.current !== edit) return false
    try {
      const { handle, size, fingerprint: expected } = pending.link
      const file = await handle.getFile()
      return file.size === size && (await fingerprint(file)) === expected &&
        latest.current === edit && opening.current === pending
    } catch {
      return false
    }
  }
  async function attach(value: Link | undefined) {
    // Keep a rescue file in this window until autosave catches up. Persisting
    // its fresh fingerprint against an older song would let it overwrite the
    // rescue file after reload without the normal conflict check.
    if (latest.current !== edit) {
      notify('Låten har ändrats under sparningen. Kontrollera filen och spara igen.')
      return false
    }
    const defer = temporary || saved.current !== edit
    opening.current = defer && value ? { id, link: value, rescue: temporary ? undefined : edit } : undefined
    ++revision.current
    restored.current = undefined
    setLink({ id, value })
    if (temporary) return true
    if (defer && value) {
      if (!(await persistLink(id, undefined))) return false
      if (saved.current !== edit) {
        notify(
          'Sparat i ' + value.handle.name +
            '. Filen är kopplad bara i det här fönstret. Nästa ändring bryter kopplingen om låten inte sparats lokalt.',
        )
        return false
      }
      return true
    }
    return persistLink(id, value)
  }
  async function persistLink(target: string, value: Link | undefined) {
    try {
      await storeLink(target, value)
      return true
    } catch {
      // A stale association must not silently become the next save target.
      if (value) await storeLink(target, undefined).catch(() => {})
      notify(
        value
          ? 'Filen är kopplad bara i det här fönstret. Kontrollera filnamnet efter omstart.'
          : 'Kopplingen kunde inte tas bort permanent. Kontrollera filnamnet efter omstart.',
      )
      return false
    }
  }
  useEffect(() => {
    // An explicit Open already supplied the selected handle for this id.
    const request = ++revision.current
    if (connection?.id === id) return
    void projectLink(id)
      .catch(() => undefined)
      .then((value) => {
        if (request !== revision.current) return
        restored.current = value
        setLink({ id, value })
      })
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
      await open(next, undefined, handle && !hasLegacy(next) ? await snapshot(handle, file) : undefined)
    } catch (e) {
      if (e instanceof LargeProject) recover(e.song)
      else
        notify(e instanceof IncompatibleProject ? e.message : 'Kunde inte öppna filen som ett Najad-projekt.')
    } finally {
      wait('')
    }
  }
  function offer(file: File, handle?: Handle) {
    const p = latest.current.song
    if (
      p.tracks.length ||
      p.sections?.length ||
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
  async function saveAs(copy = false, keepOpen = false, approved?: Link) {
    if (writing.current) return
    // Permission requests need a fresh click, even when the question took time to read.
    if (approved && approved !== linked) return notify('Filkopplingen har ändrats. Spara igen.')
    if (!copy && linked && linked === restored.current && !approved) return confirmOverwrite(linked)
    if (!keepOpen) close()
    writing.current = true
    wait('Sparar projektfil…')
    try {
      if (!system.showSaveFilePicker && (copy || !linked)) {
        download(await archive(song), song.title, 'najad')
        notify('En projektkopia har hämtats.')
        return
      }
      const result = await writeProject(song, copy ? undefined : linked)
      if (result && (await attach(result))) notify('Sparat i ' + result.handle.name)
    } catch (e) {
      if (e instanceof SavedWithoutLink) {
        await attach(undefined)
        notify(
          'Sparningen kunde inte kontrolleras. Filen har kopplats loss. Kontrollera filen eller spara en kopia.',
        )
      } else if (e instanceof DOMException && ['SecurityError', 'NotAllowedError'].includes(e.name)) {
        try {
          download(await archive(song), song.title, 'najad')
          notify('Skrivåtkomst saknas. En projektkopia har hämtats.')
        } catch {
          notify('Projektet kunde inte sparas. Kontrollera dina senaste ändringar.')
        }
      } else
        notify(
          e instanceof InvalidSave || e instanceof IncompatibleProject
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
  return {
    linked,
    attach,
    opened,
    persisted,
    hasRescue,
    isSaved: () => saved.current === edit,
    fallback,
    offer,
    choose,
    confirm,
    saveAs,
    canSaveAs: !!system.showSaveFilePicker,
  }
}
