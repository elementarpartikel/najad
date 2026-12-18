import { useLayoutEffect, useRef, useState } from 'react'
import { Download, FolderOpen } from 'lucide-react'
import { clip, fresh, track } from './music'
import { archive, download, openArchive } from './storage'

import type { ProbeProps } from './pilotCheck'
type Probe = { name: string; file: Blob }

// Only this generated project leaves the dialog. New clip and track IDs distinguish
// attempts, even if the browser renames a download or the user moves the file.
async function createProbe(): Promise<Probe> {
  const song = fresh()
  song.title = 'Filprov'
  const melody = clip(
    {
      name: 'Tre toner',
      kind: 2,
      category: 'Piano',
      notes: [
        [0, 60, 4],
        [4, 64, 4],
        [8, 67, 8],
      ],
      beats: 4,
    },
    0,
    song.bpm,
  )
  song.tracks = [track(2, [melody])]
  const file = await archive(song)
  const name = 'Najad-filprov-' + melody.id.slice(0, 6)
  return { name, file }
}

export function PilotFile({ active, disabled, onState }: ProbeProps) {
  const [probe, setProbe] = useState<Probe>()
  const [message, show] = useState('')
  const [busy, wait] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const generation = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const picking = useRef(false)

  useLayoutEffect(() => {
    if (!active || disabled) {
      picking.current = false
      if (timer.current !== undefined) cancel()
    }
  }, [active, disabled])

  useLayoutEffect(() => {
    const picker = input.current!
    const reset = () => {
      picking.current = false
    }
    picker.addEventListener('cancel', reset)
    return () => {
      picker.removeEventListener('cancel', reset)
      clearTimeout(timer.current)
      generation.current++
    }
  }, [])

  function cancel() {
    finish('idle', 'Filprovet avbröts. Försök igen.')
  }
  function finish(state: 'idle' | 'pass' | 'fail', text: string) {
    generation.current++
    clearTimeout(timer.current)
    timer.current = undefined
    wait(false)
    show(text)
    onState(state)
  }
  function start(text: string) {
    timer.current = window.setTimeout(() => {
      finish('fail', 'Filprovet tog för lång tid. Prova en kopia på datorn.')
    }, 15000)
    wait(true)
    show(text)
    onState('busy')
    return ++generation.current
  }
  function blocked() {
    return timer.current !== undefined || picking.current || disabled || !active
  }
  function choose() {
    if (blocked() || !input.current || !probe) return
    picking.current = true
    try {
      if (input.current.showPicker) input.current.showPicker()
      else input.current.click()
    } catch {
      picking.current = false
      finish('fail', 'Kunde inte öppna filväljaren. Försök igen.')
    }
  }
  async function generate() {
    if (blocked()) return
    const token = start('Skapar en provfil…')
    setProbe(undefined)
    try {
      const next = await createProbe()
      if (token !== generation.current) return
      download(next.file, next.name, 'najad')
      setProbe(next)
      finish('idle', 'Välj den hämtade filen ' + next.name + '.najad.')
    } catch {
      if (token === generation.current) finish('fail', 'Kunde inte skapa provfilen. Försök igen.')
    }
  }
  async function verify(file?: File) {
    if (!file || !probe || blocked()) return
    const token = start('Läser provfilen…')
    const wrong = 'Filen stämmer inte. Välj ' + probe.name + '.najad eller hämta en ny provfil.'
    try {
      // Reject large or unrelated files before allocating memory or parsing a project.
      if (file.size !== probe.file.size) return finish('fail', wrong)
      const [input, original] = await Promise.all([file.arrayBuffer(), probe.file.arrayBuffer()])
      if (token !== generation.current) return
      const bytes = new Uint8Array(input)
      if (bytes.length !== original.byteLength || !new Uint8Array(original).every((b, i) => bytes[i] === b))
        return finish('fail', wrong)
      await openArchive(new Blob([bytes]))
      if (token === generation.current)
        finish('pass', 'Filprovet är klart. Samma provfil kunde läsas tillbaka.')
    } catch {
      if (token === generation.current) finish('fail', 'Kunde inte läsa filen. Prova en kopia på datorn.')
    }
  }

  return (
    <>
      <p>
        Hämta en provlåt med tre toner till datorn. Välj den sedan här i samma dialog. Din öppna låt påverkas
        inte.
      </p>
      <div className="planButtons">
        <button type="button" disabled={disabled} aria-disabled={busy || undefined} onClick={generate}>
          <Download aria-hidden="true" /> Hämta provfil
        </button>
        <button
          type="button"
          disabled={disabled || !probe}
          aria-disabled={busy || undefined}
          onClick={choose}
        >
          <FolderOpen aria-hidden="true" /> Välj provfil
        </button>
        {busy && (
          <button type="button" onClick={cancel}>
            Avbryt filprov
          </button>
        )}
        <input
          ref={input}
          hidden
          type="file"
          accept=".najad,application/x-najad"
          aria-label="Provfil"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!picking.current) return
            picking.current = false
            void verify(file)
          }}
        />
      </div>
      <p role="status">{message}</p>
    </>
  )
}
