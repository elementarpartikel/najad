import { useEffect, useRef, useState } from 'react'
import { Modal } from './components'
import { pads, type Song } from './music'
import { personalNames } from './drumSources'
import { hasLegacy, legacyNotice } from './legacy'
import { audioBytes, db, detachSong, download, maxAudio, selectedTracks } from './storage'
import { discardMicDraft, discardUnplaced, listMicDrafts, readMicDraft, type MicDraft } from './micDraft'

function downloadTake(blob: Blob, name: string) {
  download(blob, name, blob.type.includes('mp4') ? 'm4a' : blob.type.includes('ogg') ? 'ogg' : 'webm')
}

export function MicDrafts({ close, report }: { close: () => void; report: (found: boolean) => void }) {
  const [rows, setRows] = useState<MicDraft[]>()
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const done = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    let active = true
    void listMicDrafts(db)
      .then((list) => {
        if (active) {
          setRows(list)
          report(!!list.length)
        }
      })
      .catch(() => warn('Kunde inte läsa inspelningarna.'))
    return () => {
      active = false
    }
  }, [report])
  async function handle(row: MicDraft, discard: boolean) {
    if (discard && !confirm('Ta bort räddningskopian för ”' + row.title + '” från den här enheten?')) return
    wait(true)
    warn('')
    try {
      if (discard) {
        await discardMicDraft(db, row)
        const next = rows!.filter((d) => d !== row)
        setRows(next)
        report(!!next.length)
      } else {
        const blob = await readMicDraft(db, row)
        downloadTake(blob, row.title + ' – inspelning ' + row.time)
      }
    } catch {
      warn('Kunde inte nå inspelningen. Öppna listan igen och kontrollera att den finns kvar.')
    } finally {
      wait(false)
      done.current?.focus()
    }
  }
  return (
    <Modal title="Avbrutna inspelningar" close={close} preventClose={busy}>
      <p role="status">
        {error ||
          (!rows
            ? 'Läser…'
            : !rows.length
              ? 'Inga avbrutna inspelningar finns här.'
              : 'Hämta ljudet och använd Importera ljud för att lägga in det i en låt. Slutet kan saknas. Kontrollera filen innan du tar bort kopian.')}
      </p>
      {rows?.map((row) => (
        <div key={row.id}>
          <strong>{row.title}</strong> · {new Date(row.time).toLocaleString('sv-SE')}
          <div className="actions">
            <button disabled={busy} onClick={() => handle(row, false)}>
              Hämta inspelning
            </button>
            <button disabled={busy} onClick={() => handle(row, true)}>
              Ta bort kopian
            </button>
          </div>
        </div>
      ))}
      <div className="actions">
        <button ref={done} aria-disabled={busy} onClick={() => !busy && close()}>
          Klar
        </button>
      </div>
    </Modal>
  )
}

export function RecoverProject({
  song,
  open,
  close,
}: {
  song: Song
  open: (s: Song) => Promise<void>
  close: () => void
}) {
  const [picked, set] = useState(() => new Set<string>())
  const [busy, wait] = useState(false)
  const [error, warn] = useState('')
  const [parts, choose] = useState(new Map<string, number>())
  const copy = selectedTracks(song, picked, parts)
  const tooMany = picked.size > 128
  const bytes = audioBytes(copy)
  const fileNames = personalNames(copy, pads, true)
  async function load() {
    wait(true)
    try {
      await open(await detachSong(copy))
    } catch {
      warn('Kunde inte läsa ljuden. Prova färre spår eller öppna originalfilen igen.')
    } finally {
      wait(false)
    }
  }
  return (
    <Modal title="Öppna en mindre kopia" close={close} preventClose={busy}>
      {hasLegacy(song) && <p>{legacyNotice}</p>}
      <p>
        {song.title} överskrider gränsen för spår, klipp eller egna ljud. Välj upp till 128 spår till en
        separat kopia. Spår med fler än 2 000 klipp kan öppnas i delar. Originalet lämnas kvar.
      </p>
      <div style={{ maxHeight: '35vh', overflowY: 'auto' }}>
        {song.tracks.map((t, i) => (
          <div key={t.id}>
            <label>
              <input
                type="checkbox"
                disabled={busy}
                checked={picked.has(t.id)}
                onChange={(e) => {
                  const next = new Set(picked)
                  if (e.target.checked) next.add(t.id)
                  else next.delete(t.id)
                  set(next)
                }}
              />{' '}
              {i + 1}. {t.name}
            </label>
            {t.clips.length > 2000 && (
              <select
                aria-label={'Klipp i ' + t.name}
                disabled={busy || !picked.has(t.id)}
                value={parts.get(t.id) ?? 0}
                onChange={(e) => choose(new Map(parts).set(t.id, Number(e.target.value)))}
              >
                {Array.from({ length: Math.ceil(t.clips.length / 2000) }, (_, part) => (
                  <option key={part} value={part}>
                    Klipp {1 + part * 2000}–{Math.min((part + 1) * 2000, t.clips.length)}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
      </div>
      <p role="status">
        {picked.size} spår · {Math.ceil(bytes / 1048576)} av 256 MiB
        {tooMany || bytes > maxAudio ? ' · Välj färre spår.' : ''}
      </p>
      {bytes > 0 && (
        <details>
          <summary>Hämta egna ljud från markerade spår</summary>
          {Object.entries(copy.assets).map(([id, b], i) => {
            const title = fileNames.get(id) || 'Ljud'
            const ext =
              (
                {
                  'audio/wav': 'wav',
                  'audio/x-wav': 'wav',
                  'audio/webm': 'webm',
                  'audio/ogg': 'ogg',
                  'audio/mpeg': 'mp3',
                  'audio/mp4': 'm4a',
                  'audio/flac': 'flac',
                } as Record<string, string>
              )[b.type.split(';')[0]] || 'audio'
            return (
              <button key={id} onClick={() => download(b, title, ext)}>
                Hämta {i + 1}. {title}
              </button>
            )
          })}
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button disabled={busy} onClick={close}>
          Avbryt
        </button>
        <button
          className="primary"
          disabled={busy || !picked.size || tooMany || bytes > maxAudio}
          onClick={load}
        >
          {busy ? 'Läser ljud…' : 'Öppna kopia'}
        </button>
      </div>
    </Modal>
  )
}

export function RecoverTake({ blob, close }: { blob: Blob; close: () => void }) {
  const [saved, set] = useState(false)
  return (
    <Modal
      title="Spara din tagning"
      close={() => {
        if (saved) close()
        else if (confirm('Släng tagningen utan att hämta den?')) {
          void discardUnplaced(db, blob).catch(() => alert('Kontrollera kopian i Avbrutna inspelningar.'))
          close()
        }
      }}
    >
      <p>
        Tagningen gick inte att lägga in i låten. Hämta ljudfilen innan du stänger rutan. Du kan importera den
        igen i ett mindre projekt.
      </p>
      <div className="actions">
        <button
          className="primary"
          onClick={() => {
            downloadTake(blob, 'Tagning')
            set(true)
          }}
        >
          Hämta tagning
        </button>
        {saved && <button onClick={close}>Klar</button>}
      </div>
    </Modal>
  )
}
