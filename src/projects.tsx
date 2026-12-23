import { useEffect, useState } from 'react'
import { Plus, Copy, Trash2, FolderOpen, Search, Download, Pencil, HardDrive } from 'lucide-react'
import { needsRecovery, missingPatchNotice } from './projectLimits'
import { hasLegacy, legacyNotice, musicCopy } from './legacy'
import { Glyph } from './harbour'
import { deleteClosedProject, editClosedProject, ProjectInUse } from './projectLock'
import { Btn, useDialogSignal } from './components'
import { type Song, colors, clock, uid, fresh } from './music'
import {
  type Summary,
  overview,
  sameSummary,
  save,
  localSong,
  removeLocal,
  archive,
  download,
  IncompatibleProject,
} from './storage'

export function Projects({
  active,
  protectedId,
  song,
  open,
  rename,
  importFile,
  history,
}: {
  protectedId?: string
  active: string
  song: Song
  open: (p: Song | undefined, id: string | undefined, signal: AbortSignal) => Promise<void>
  rename: () => void
  importFile: () => void
  history: (s: Summary) => void
}) {
  const [rows, list] = useState<Summary[]>([]),
    [query, filter] = useState(''),
    [error, warn] = useState(''),
    [busy, wait] = useState(false)
  const [title, name] = useState(''),
    [editing, edit] = useState('')
  const signalForDialog = useDialogSignal()
  async function read(id: string, signal: AbortSignal) {
    if (id === active) return song
    const source = await localSong(id)
    const notice = missingPatchNotice(source)
    if (notice && !signal.aborted) window.alert(notice)
    return source
  }
  const refresh = async () => list(await overview())
  async function checkCard(row: Summary) {
    if (await sameSummary(row.id, row.title, row.changed)) return
    edit('')
    await refresh()
    throw new IncompatibleProject('Projektet har ändrats eller tagits bort. Kontrollera den nya listan.')
  }
  useEffect(() => {
    refresh().catch(() => warn('Kunde inte läsa projekten.'))
  }, [])
  async function action(fn: () => Promise<void>) {
    if (busy) return
    wait(true)
    warn('')
    try {
      await fn()
    } catch (e) {
      warn(
        e instanceof ProjectInUse || e instanceof IncompatibleProject
          ? e.message
          : 'Kunde inte hantera projektet. Kontrollera ledigt utrymme och att projektet finns kvar.',
      )
    } finally {
      wait(false)
    }
  }
  const matches = rows.filter((s) => s.title.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <div className="projects">
      <div className="projectTools">
        <label className="search">
          <Search />
          <input
            placeholder="Sök bland dina låtar"
            aria-label="Sök projekt"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
        <button onClick={importFile} disabled={busy}>
          <FolderOpen />
          Importera projekt
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={() => action(() => open(fresh(), undefined, signalForDialog()))}
        >
          <Plus />
          Nytt projekt
        </button>
      </div>
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <div className="projectGrid">
        {matches.map((s) => (
          <article key={s.id} className={s.id === active ? 'active' : ''}>
            <button
              className="projectLink"
              disabled={busy}
              aria-label={'Öppna ' + s.title}
              onClick={() => action(() => open(undefined, s.id, signalForDialog()))}
            >
              <div className="cover">
                {s.lanes.length ? (
                  s.lanes.map((k, i) => (
                    <div key={i} style={{ color: colors[k] }}>
                      {s.layout?.[i].map(([x, w], j) => (
                        <i
                          key={j}
                          style={{ left: x * 100 + '%', width: 'max(2px, calc(' + w * 100 + '% - 2px))' }}
                        />
                      ))}
                    </div>
                  ))
                ) : (
                  <span>Tomt projekt</span>
                )}
                {s.id === active && <b>Öppet</b>}
                {s.id === protectedId && <b>Skyddat tills musikkopian sparats lokalt</b>}
              </div>
              <strong>{s.title}</strong>
              <small>
                {s.tracks} spår · {clock(s.seconds).slice(0, 5)} · {s.bpm} BPM
              </small>
            </button>
            {editing === s.id ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (title.trim())
                    void action(async () => {
                      await editClosedProject(s.id, async () => {
                        await checkCard(s)
                        const original = await localSong(s.id)
                        const notice = missingPatchNotice(original)
                        if (
                          notice &&
                          !confirm(notice + ' Vill du spara med den klassiska klangen och det nya namnet?')
                        )
                          return
                        if (hasLegacy(original))
                          throw new IncompatibleProject('Öppna en musikkopia för att byta namn på låten.')
                        await save({ ...original, title: title.trim() }, s.id, false)
                      })
                      edit('')
                      await refresh()
                    })
                }}
              >
                <input
                  autoFocus
                  aria-label="Nytt projektnamn"
                  maxLength={64}
                  required
                  value={title}
                  onChange={(e) => name(e.target.value)}
                />
                <button>Spara</button>
              </form>
            ) : (
              <div className="projectActions">
                <small>{s.changed ? new Date(s.changed).toLocaleDateString('sv-SE') : 'Äldre projekt'}</small>
                <Btn label={'Versioner av ' + s.title} disabled={busy} onClick={() => history(s)}>
                  <Glyph name="history" />
                </Btn>
                <Btn
                  label={'Byt namn på ' + s.title}
                  disabled={busy}
                  onClick={() => {
                    if (s.id === active) rename()
                    else {
                      edit(s.id)
                      name(s.title)
                    }
                  }}
                >
                  <Pencil />
                </Btn>
                <Btn
                  label={'Kopiera ' + s.title}
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      const signal = signalForDialog()
                      const source = await read(s.id, signal)
                      if (signal.aborted) return
                      if (needsRecovery(source))
                        throw new IncompatibleProject(
                          'Projektet är för stort för att kopieras. Öppna det och välj ett mindre urval.',
                        )
                      if (hasLegacy(source) && !confirm(legacyNotice)) return
                      const copy = hasLegacy(source)
                        ? musicCopy(source)
                        : { ...source, title: source.title.slice(0, 90) + ' (kopia)' }
                      await save(copy, uid(), false)
                      await refresh()
                    })
                  }
                >
                  <Copy />
                </Btn>
                <Btn
                  label={'Hämta ' + s.title}
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      const signal = signalForDialog()
                      const source = await read(s.id, signal)
                      if (signal.aborted || (hasLegacy(source) && !confirm(legacyNotice))) return
                      const project = musicCopy(source)
                      const file = await archive(project)
                      if (!signal.aborted) download(file, project.title, 'najad')
                    })
                  }
                >
                  <Download />
                </Btn>
                <Btn
                  label={'Radera ' + s.title}
                  disabled={busy || s.id === active || s.id === protectedId}
                  onClick={() => {
                    if (
                      window.confirm(
                        'Radera ”' +
                          s.title +
                          '” och alla dess tidigare versioner från den här enheten? Det går inte att ångra.',
                      )
                    )
                      void action(async () => {
                        await deleteClosedProject(s.id, async () => {
                          await checkCard(s)
                          await removeLocal(s.id, active)
                        })
                        await refresh()
                      })
                  }}
                >
                  <Trash2 />
                </Btn>
              </div>
            )}
          </article>
        ))}
        {!matches.length && <p>Inga projekt att visa.</p>}
      </div>
      <p>
        <HardDrive /> Sparas i den här webbläsarprofilen. Hämta en projektfil för att ha en säkerhetskopia.
      </p>
    </div>
  )
}
