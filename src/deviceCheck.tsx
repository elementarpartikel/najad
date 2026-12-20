import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, Headphones, FileMusic, Mic } from 'lucide-react'
import { testStorage } from './storage'
import { offline, StorageStatus, useOffline } from './offline'
import { PilotChecks, type CheckResult, type Probe } from './pilotCheck'
import { PilotFile } from './pilotFile'
import { PilotMic } from './pilotMic'
import { fresh, find } from './music'
import { quiet, preview } from './audio'

export function DeviceCheck() {
  const [file, setFile] = useState<Probe>('idle')
  const [mic, setMic] = useState<Probe>('idle')
  const microphone = useCallback((state: Probe) => {
    // The test bass may still be audible after the offline check completes.
    if (state === 'busy') quiet()
    setMic(state)
  }, [])
  const testing = file === 'busy' || mic === 'busy'
  const [status, set] = useState(''),
    [busy, wait] = useState(false),
    [heard, check] = useState(false),
    [result, record] = useState<CheckResult>()
  const state = useOffline()
  const ok = result?.sound && result.storage && result.cache && state === 'ready'
  useEffect(() => {
    if (result?.cache && state !== 'ready') {
      record(undefined)
      check(false)
      set('Offlinestatusen ändrades. Vänta på Redo offline och kör kontrollen igen.')
    }
  }, [state, result])
  const generation = useRef(0)
  const checking = useRef(false)
  useEffect(() => {
    return () => {
      generation.current++
      checking.current = false
      quiet()
    }
  }, [])
  async function run() {
    if (checking.current || testing || state === 'loading') return
    checking.current = true
    const current = ++generation.current
    wait(true)
    record(undefined)
    check(false)
    set('')
    const [sound, storage, cache] = await Promise.all([
      preview(find('Norrsken · Bas'), fresh(), () => {}).catch(() => false),
      testStorage().then(
        () => true,
        () => false,
      ),
      offline().catch(() => false),
    ])
    if (generation.current !== current) return
    checking.current = false
    record({ sound, storage, cache })
    set(
      [
        cache
          ? 'Offlinepaket klart'
          : 'Offlinepaketet kunde inte verifieras. Öppna Arkiv → Installera appen för att kontrollera status och försöka igen.',
        storage ? 'Provlagring klar' : 'Lagring misslyckades. Kontrollera profil och ledigt utrymme.',
        sound ? 'Ljud startat' : 'Kunde inte starta ljudet. Kontrollera ljudinställningarna.',
      ].join(' · '),
    )
    wait(false)
  }
  return (
    <div className="pilotPanel">
      <div className="pilotHeading">
        <div className="kicker">Offline, ljud och lagring</div>
        <a href="./pilot.html" target="_blank" rel="noopener">
          <BookOpen aria-hidden="true" />
          Öppna offlineguiden
        </a>
      </div>
      <div className="pilotGrid">
        <section aria-label="Grundkontroll">
          <h3>1. Kontrollera datorn</h3>
          <p>Vänta på Redo offline. Sänk hörlursvolymen och kör kontrollen före och efter omstarten.</p>
          <StorageStatus />
          <div className="planButtons">
            <button
              className="primary"
              disabled={testing || state === 'loading'}
              aria-disabled={busy || undefined}
              onClick={run}
            >
              <Headphones aria-hidden="true" />
              Kör kontroll med ljud
            </button>
          </div>
          <div role="status" aria-atomic="true">
            <p>
              {state === 'loading'
                ? 'Vänta medan offlinepaketet kontrolleras.'
                : busy
                  ? 'Kontrollerar offlinepaket, lagring och ljud…'
                  : status}
            </p>
            {ok && <p>{heard ? 'Grundkontrollen är klar.' : 'Bekräfta om du hörde basen.'}</p>}
          </div>
          {state === 'waiting' && (
            <p>Spara, stäng alla Najad-fönster och öppna igen för att slutföra uppdateringen.</p>
          )}
          {state === 'uncontrolled' && <p>Spara och ladda om sidan på vanligt sätt innan du provar igen.</p>}
          {ok && (
            <label className="tick">
              <input type="checkbox" checked={heard} onChange={(e) => check(e.target.checked)} />
              Jag hörde basen i hörlurarna
            </label>
          )}
        </section>
        <PilotChecks result={result} heard={!!ok && heard} busy={busy || testing} file={file} mic={mic}>
          <section aria-label="Filprov" data-state={file}>
            <div className="kicker">
              <FileMusic aria-hidden="true" /> Frivilligt
            </div>
            <h3>Prova en projektfil</h3>
            <PilotFile disabled={busy || mic === 'busy'} onState={setFile} />
          </section>
          <section aria-label="Mikrofonprov" data-state={mic}>
            <div className="kicker">
              <Mic aria-hidden="true" /> Frivilligt
            </div>
            <h3>Prova mikrofonen</h3>
            <PilotMic disabled={busy || file === 'busy'} onState={microphone} />
          </section>
        </PilotChecks>
      </div>
    </div>
  )
}
