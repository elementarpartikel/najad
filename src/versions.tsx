import { useEffect, useRef, useState } from 'react'
import { History, Download, Copy, Clock3 } from 'lucide-react'
import { editClosedProject, ProjectInUse } from './projectLock'
import { versions, readVersion, remember, clearVersions, archive, download, type Revision } from './storage'
import type { Song } from './music'

function description(before: Song, after: Song) {
  if (before.title !== after.title) return 'Före namnbyte'
  if (before.tracks.length !== after.tracks.length)
    return before.tracks.length > after.tracks.length ? 'Före borttaget spår' : 'Före nytt spår'
  if (before.bpm !== after.bpm || before.meter !== after.meter) return 'Före tempo- eller taktbyte'
  if (before.sections !== after.sections && before.sections?.length !== after.sections?.length)
    return 'Före ändrad låtform'
  for (let i = 0; i < before.tracks.length; i++) {
    const a = before.tracks[i],
      b = after.tracks[i]
    if (a.clips === b.clips) continue
    if (a.clips.length !== b.clips.length) return 'Före ändring av klipp'
    if (a.clips.some((c, j) => c.sound !== b.clips[j].sound)) return 'Före redigering av ljud eller toner'
  }
  return ''
}
// Snapshot the previous immutable React state before major edits. Continuous
// controls and typing share a checkpoint, so dragging does not fill the history.
export function useVersions(p: Song, id: string, failed: boolean, notify: (s: string) => void) {
  const previous = useRef({ p, id, time: 0 }),
    restoring = useRef(false),
    warned = useRef('')
  useEffect(() => {
    const old = previous.current
    previous.current = { p, id, time: old.id === id ? old.time : 0 }
    if (failed || id !== old.id || p === old.p) return
    const label = restoring.current ? 'Före återställning' : description(old.p, p)
    restoring.current = false
    if (!label && Date.now() - old.time < 60000) return
    previous.current.time = Date.now()
    void remember(old.p, id, label || 'Automatisk version')
      .then(() => {
        if (warned.current === id) warned.current = ''
      })
      .catch((error) => {
        if (warned.current === id || previous.current.id !== id) return
        warned.current = id
        notify(
          error instanceof RangeError
            ? error.message
            : 'Versionshistoriken kunde inte sparas. Kontrollera ledigt utrymme och hämta en projektfil.',
        )
      })
  }, [p, id, failed])
  return () => {
    restoring.current = true
  }
}
export function Versions({
  id,
  title,
  current,
  restore,
}: {
  id: string
  title: string
  current?: Song
  restore: (song: Song, copy: boolean) => Promise<void>
}) {
  const [rows, list] = useState<Revision[]>([]),
    [label, name] = useState(''),
    [error, warn] = useState(''),
    [busy, wait] = useState(false)
  async function refresh() {
    list(await versions(id))
  }
  async function run(task: () => Promise<void>) {
    if (busy) return
    wait(true)
    warn('')
    try {
      await task()
    } catch (e) {
      warn(
        e instanceof RangeError || e instanceof ProjectInUse
          ? e.message
          : 'Kunde inte hantera versionen. Kontrollera ledigt utrymme och om versionen finns kvar.',
      )
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    void run(refresh)
  }, [id])
  return (
    <div className="stage revisions">
      <b>{title}</b>
      <p>
        Tidigare lägen sparas på den här enheten. Upp till 12 versioner delar på 96 MB ljud per låt. De äldsta
        kan försvinna när det blir fullt.
      </p>
      {current && (
        <form
          className="stageRow"
          onSubmit={(e) => {
            e.preventDefault()
            void run(async () => {
              await remember(current, id, label.trim() || 'Egen version')
              name('')
              await refresh()
            })
          }}
        >
          <input
            aria-label="Versionsnamn"
            maxLength={54}
            value={label}
            placeholder="Namn, t.ex. Innan jag lägger på sång"
            onChange={(e) => name(e.target.value)}
          />
          <button className="primary" disabled={busy}>
            <Clock3 />
            Spara version
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="revisionList">
        {rows.map((v) => (
          <div key={v.key}>
            <div>
              <b>{v.label}</b>
              <small>
                {new Date(v.time).toLocaleString('sv-SE')} · {v.tracks} spår · {v.clips} klipp · {v.bpm} BPM
              </small>
            </div>
            <button
              disabled={busy}
              title="Hämta projektfil"
              aria-label={'Hämta version ' + v.label}
              onClick={() =>
                run(async () => download(archive(await readVersion(id, v)), v.title + ' ' + v.label, 'najad'))
              }
            >
              <Download />
            </button>
            <button disabled={busy} onClick={() => run(async () => restore(await readVersion(id, v), true))}>
              <Copy />
              Öppna kopia
            </button>
            {current && (
              <button
                disabled={busy}
                onClick={() => {
                  if (confirm('Återställ låten till ”' + v.label + '”? Du kan ångra ändringen.'))
                    void run(async () => restore(await readVersion(id, v), false))
                }}
              >
                <History />
                Återställ
              </button>
            )}
          </div>
        ))}
        {!rows.length && !busy && (
          <p>Här visas tidigare versioner när du ändrar låten. Du kan också spara en egen version.</p>
        )}
      </div>
      {rows.length > 0 && (
        <div className="stageRow">
          <button
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  'Rensa alla tidigare versioner av ”' +
                    title +
                    '”? Låten behålls. Detta går inte att ångra.',
                )
              )
                void run(async () => {
                  if (current) await clearVersions(id)
                  else await editClosedProject(id, () => clearVersions(id))
                  await refresh()
                })
            }}
          >
            Rensa historiken
          </button>
        </div>
      )}
    </div>
  )
}
