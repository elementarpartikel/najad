import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Download } from 'lucide-react'
import { version } from '../package.json'
import { download, pilotMarker, type PilotMarker as Marker } from './storage'

export type CheckResult = { sound: boolean; storage: boolean; cache: boolean }
// Shared by every opening of the teacher dialog in this document only.
const bootId = crypto.randomUUID()
const lifetime = 24 * 60 * 60 * 1000

// This module is loaded with the studio, before the teacher opens Pilot.
// Losing the network later cannot turn a connected launch into an offline launch.
let offlineLaunch = typeof window !== 'undefined' && !navigator.onLine
if (typeof window !== 'undefined')
  window.addEventListener(
    'online',
    () => {
      offlineLaunch = false
    },
    { once: true },
  )

function isMarker(value: unknown): value is Marker {
  const marker = value as Marker | undefined
  return (
    marker?.version === version &&
    Number.isSafeInteger(marker.created) &&
    typeof marker.bootId === 'string' &&
    marker.bootId.length > 0
  )
}

export type Probe = 'idle' | 'busy' | 'pass' | 'fail'
export type ProbeProps = { active: boolean; disabled: boolean; onState: (state: Probe) => void }
type Props = {
  result?: CheckResult
  heard: boolean
  busy: boolean
  file: Probe
  mic: Probe
  children: ReactNode
}
function outcome(state: Probe, success: string) {
  if (state === 'busy') return 'pågår'
  if (state === 'pass') return success
  return state === 'fail' ? 'misslyckat' : 'ej genomfört'
}
export function PilotChecks({ result, heard, busy, file, mic, children }: Props) {
  const [marker, update] = useState<Marker>()
  const [present, setPresent] = useState(false)
  const [note, explain] = useState('')
  const [cleared, setCleared] = useState(false)
  const [pending, wait] = useState(true)
  const [online, network] = useState(navigator.onLine)
  const [confirmed, confirm] = useState<CheckResult>()
  const sequence = useRef(0)
  const observed = useRef<unknown>(undefined)
  const status = useRef<HTMLParagraphElement>(null)
  const earlier = !!marker && marker.bootId !== bootId && marker.created < performance.timeOrigin
  const eligible = earlier && offlineLaunch && !online
  const done = !!confirmed && confirmed === result && heard

  async function change(action: 'load' | 'prepare' | 'confirm' | 'clear') {
    const token = ++sequence.current
    wait(true)
    explain('')
    setCleared(false)
    try {
      const expected = action === 'prepare' ? { version, created: Date.now(), bootId } : marker
      const { applied, current: saved } =
        action === 'prepare' || action === 'clear'
          ? await pilotMarker.replace(observed.current, action === 'prepare' ? expected : undefined)
          : { applied: true, current: await pilotMarker.read() }
      if (token !== sequence.current) return
      confirm(undefined)
      observed.current = saved
      setPresent(saved !== undefined)
      const now = Date.now()
      update(undefined)
      const mismatch =
        (action === 'confirm' || action === 'prepare') &&
        (!isMarker(saved) || saved.created !== expected?.created || saved.bootId !== expected.bootId)
      if (saved === undefined) {
        if (action === 'clear' && applied) setCleared(true)
      } else if (!isMarker(saved) || saved.created <= now - lifetime)
        explain('Provmarkören är för gammal eller hör till en annan version. Förbered ett nytt prov.')
      else if (saved.created > now)
        explain(
          'Enhetens klocka går efter provmarkörens tid. Kontrollera klockan och förbered ett nytt prov.',
        )
      else {
        update(saved)
        if (action === 'confirm' && !mismatch && eligible && offlineLaunch && !navigator.onLine)
          confirm(result)
      }
      // Refresh the displayed marker even on conflict. Otherwise a second
      // click could replace the marker that this dialog has never shown.
      if (!applied)
        explain('En annan flik har ändrat provmarkören. Kontrollera det nya läget innan du fortsätter.')
      else if (mismatch)
        explain('Provmarkören saknas eller har ändrats. Kontrollera det nya läget innan du fortsätter.')
    } catch {
      if (token !== sequence.current) return
      // Failed reads and aborted writes leave the last confirmed state intact.
      explain('Kunde inte hantera provmarkören. Kontrollera ledigt utrymme och försök igen.')
    } finally {
      if (token === sequence.current) {
        wait(false)
        if (action !== 'load') status.current?.focus()
      }
    }
  }

  useEffect(() => {
    void change('load')
    const changed = () => network(navigator.onLine)
    window.addEventListener('online', changed)
    window.addEventListener('offline', changed)
    return () => {
      sequence.current++
      window.removeEventListener('online', changed)
      window.removeEventListener('offline', changed)
    }
  }, [])

  const fileResult = outcome(file, 'samma fil återläst')
  const micResult = outcome(mic, 'signal upptäckt')
  // Only fixed labels and test outcomes. Never include a song, device ID or file path.
  function report() {
    if (!result || pending || busy) return
    const verdict = (ok: boolean) => (ok ? 'godkänt' : 'misslyckat')
    const lines = [
      'Najad Studio ' + version + ' · prov inför lektionen',
      'Offlinepaket – ' + verdict(result.cache),
      'Provlagring – ' + verdict(result.storage),
      'Ljudstart – ' + verdict(result.sound),
      'Bas i hörlurarna – ' + (heard ? 'bekräftad' : 'ej bekräftad'),
      'Omstartsprov – ' +
        (done ? 'markör återläst och omstart utan wifi bekräftad av användaren' : 'ej bekräftat'),
      'Provfil – ' + fileResult,
      'Mikrofon – ' + micResult,
      'Provfilen gäller den här datorn. Mikrofonprovet mäter bara ljudnivå.',
      'Filbyte mellan datorer och elevuppgifter behöver provas separat.',
    ]
    download(
      new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' }),
      'Najad-prov-' + version,
      'txt',
    )
  }
  return (
    <>
      <section className="restartCheck" aria-label="Omstartsprov" data-state={note ? 'fail' : undefined}>
        <h3>2. Prova omstart utan wifi</h3>
        <p role="status" tabIndex={-1} ref={status}>
          {pending
            ? 'Kontrollerar provmarkören…'
            : note ||
              (cleared
                ? 'Provmarkören är borttagen.'
                : done
                  ? 'Omstartsprovet är klart. Hämta provrapporten innan du rensar provmarkören.'
                  : earlier
                    ? 'Provmarkören finns kvar.'
                    : marker
                      ? 'Provmarkören är sparad.'
                      : 'Förbered provet efter grundkontrollen. Version, tid och ett slumpat id för sidstarten sparas i profilen.')}
        </p>
        {marker && !done && (
          <p>
            {earlier && !eligible && 'Studion hade nätkontakt under den här sessionen. '}
            {eligible
              ? heard
                ? 'Bekräfta att du själv stängde alla Najad-fönster och öppnade studion utan wifi.'
                : 'Kör grundkontrollen här ovanför och bekräfta att du hörde basen.'
              : 'Spara arbetet och stäng alla Najad-fönster. Stäng av wifi, öppna studion igen inom 24 timmar och gå tillbaka till Pilot i samma profil.'}
          </p>
        )}
        <div className="planButtons">
          {eligible && heard && !done ? (
            <button className="primary" disabled={pending || busy} onClick={() => change('confirm')}>
              Bekräfta omstart utan wifi
            </button>
          ) : (
            !marker && (
              <button
                className="primary"
                disabled={pending || !heard || busy}
                onClick={() => change('prepare')}
              >
                Förbered omstartsprov
              </button>
            )
          )}
          {present && (
            <button disabled={pending || busy} onClick={() => change('clear')}>
              Rensa provmarkör
            </button>
          )}
        </div>
      </section>
      {children}
      <section className="pilotReport" aria-label="Provrapport">
        <div className="pilotHeading">
          <h3>Provrapport</h3>
          <button className="primary" disabled={pending || busy || !result} onClick={report}>
            <Download aria-hidden="true" /> Hämta provrapport
          </button>
        </div>
        <dl>
          <div>
            <dt>Grundkontroll</dt>
            <dd>
              {!result
                ? 'ej genomförd'
                : !result.cache || !result.sound || !result.storage
                  ? 'misslyckad'
                  : heard
                    ? 'klar'
                    : 'bekräfta ljudet'}
            </dd>
          </div>
          <div>
            <dt>Omstart utan wifi</dt>
            <dd>{done ? 'bekräftad' : 'ej bekräftad'}</dd>
          </div>
          <div>
            <dt>Provfil</dt>
            <dd>{fileResult}</dd>
          </div>
          <div>
            <dt>Mikrofon</dt>
            <dd>{micResult}</dd>
          </div>
        </dl>
        <p>
          {!result && 'Kör grundkontrollen för att hämta rapporten. '}
          Textfilen innehåller bara appversion och provresultat. Hämta den innan du stänger lärarverktygen.
        </p>
      </section>
    </>
  )
}
