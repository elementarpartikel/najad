import { useCallback, useEffect, useRef, useState } from 'react'
import { plans, planSong } from './plans'
import { grades, gradeOf } from './grades'
import { downloadProject, detachedProject, openArchive, download, testStorage } from './storage'
import { offline, StorageStatus, useOffline } from './offline'
import { PilotChecks, type CheckResult, type Probe } from './pilotCheck'
import { PilotFile } from './pilotFile'
import { PilotMic } from './pilotMic'
import { tasks } from './composition'
import type { Assignment } from './music'
import { fresh, find, end, type Song } from './music'
import { quiet, preview, unlock, play, halt } from './audio'
import { Download, Headphones, BookOpen, Mic, FileMusic } from 'lucide-react'

type Open = { open: (song: Song, otherEdits?: boolean) => void }
export function Library({ open }: Open) {
  const [grade, set] = useState(0)
  return (
    <>
      <div className="ageBar" role="group" aria-label="Lektionsnivå">
        {grades.map((g, i) => (
          <button key={i} aria-pressed={i === grade} onClick={() => set(i)}>
            {g}
          </button>
        ))}
      </div>
      <p>
        Varje lektionsfil innehåller ett eget komp, en övning och en uppgift. Du kan öppna den som ett nytt
        projekt och anpassa uppgiften.
      </p>
      <div className="planList">
        {plans
          .filter((plan) => gradeOf(plan.exercise) === grade)
          .map((plan) => (
            <article key={plan.exercise}>
              <div className="kicker">
                {plan.minutes} min · {plan.bpm} BPM · {plan.parts.join(' + ')}
              </div>
              <h3>{plan.title}</h3>
              <p>{plan.focus}</p>
              <details>
                <summary>Genomförande och anpassningar</summary>
                <ol>
                  {plan.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                <p>
                  <b>Ge stöd</b> {plan.support}
                </p>
                <p>
                  <b>Utmana</b> {plan.extension}
                </p>
              </details>
              <p>
                <b>Lyssna efter</b> {plan.listen}
              </p>
              <div className="planButtons">
                <button onClick={() => open(planSong(plan))}>Öppna som nytt projekt</button>
                <button className="primary" onClick={() => downloadProject(planSong(plan), plan.title)}>
                  <Download />
                  Hämta lektionsfil
                </button>
              </div>
            </article>
          ))}
      </div>
    </>
  )
}
type Answer = {
  file: File
  title: string
  code: string
  steps: number
  done: number
  practice: string
  response: string
  feedback: string
  edited: boolean
}
const yes = (v: boolean) => (v ? 'Ja' : 'Nej')
export function Inbox({ active, open, warn }: { active: boolean; warn: (v: boolean) => void } & Open) {
  const [rows, list] = useState<Answer[]>([]),
    [busy, wait] = useState(false),
    [error, tell] = useState(''),
    [invalid, reject] = useState<string[]>([])
  const pending = rows.some((r) => r.edited)
  const [listening, mark] = useState<File>(),
    [playing, started] = useState(false)
  const ticket = useRef(0),
    timer = useRef<number>(0)
  const pendingExport = useRef<AbortController | null>(null)
  function stop() {
    pendingExport.current?.abort()
    pendingExport.current = null
    ticket.current++
    clearTimeout(timer.current)
    halt()
    mark(undefined)
    started(false)
  }
  useEffect(() => {
    if (active) {
      wait(false)
      return stop
    }
  }, [active])
  async function listen(file: File) {
    stop()
    if (file === listening) return
    const request = ticket.current
    mark(file)
    tell('')
    try {
      unlock()
      const song = await openArchive(file)
      if (request !== ticket.current) return
      const duration = Math.min(30, (end(song) * 60) / song.bpm)
      if (!duration) throw Error()
      const until = (duration * song.bpm) / 60
      const excerpt = {
        ...song,
        tracks: song.tracks.map((t) => ({
          ...t,
          clips: t.clips
            .filter((c) => c.start < until)
            .map((c) => ({ ...c, len: Math.min(c.len, until - c.start) })),
        })),
      }
      if ((await play(excerpt, 0, false)) && request === ticket.current) {
        started(true)
        timer.current = window.setTimeout(stop, duration * 1000 + 100)
      }
    } catch {
      if (request === ticket.current) {
        stop()
        tell('Inget ljud kunde spelas upp. Kontrollera filen och att låten har klipp.')
      }
    }
  }
  useEffect(() => warn(pending), [pending])
  const reset = () => {
    if (pending && !confirm('Rensa listan och släng kommentarer som ännu inte hämtats?')) return false
    stop()
    list([])
    reject([])
    tell('')
    return true
  }
  async function read(files: File[]) {
    if (files.length > 40) {
      tell('Välj högst 40 filer åt gången.')
      return
    }
    if (!files.length || !reset()) return
    wait(true)
    const request = ticket.current
    const next: Answer[] = [],
      skipped: string[] = []
    for (const file of files) {
      if (request !== ticket.current) return
      try {
        const { lesson } = await openArchive(file)
        if (!lesson) throw Error()
        const task: Assignment | undefined = lesson.task ?? tasks.find((t) => t.id === lesson.id)
        if (!task) throw Error()
        const { done, code, response, feedback, practised } = lesson
        next.push({
          file,
          title: task.title,
          code: code || '',
          steps: task.steps.length,
          done: new Set(done).size,
          practice: task.exercise === undefined ? '–' : yes(!!practised),
          response: response || '',
          feedback: feedback || '',
          edited: false,
        })
      } catch {
        skipped.push(file.name)
      }
    }
    if (request !== ticket.current) return
    list(next)
    reject(skipped)
    wait(false)
  }
  function update(row: Answer, feedback: string, edited: boolean) {
    list((old) => old.map((r) => (r === row ? { ...row, feedback, edited } : r)))
  }
  async function review(row: Answer, i: number, save: boolean) {
    stop()
    wait(true)
    tell('')
    const request = ticket.current
    try {
      const p = await (save ? openArchive(row.file) : detachedProject(row.file))
      if (request !== ticket.current) return
      const song = { ...p, lesson: { ...p.lesson!, feedback: row.feedback } }
      if (save) {
        const exportJob = (pendingExport.current = new AbortController())
        if (
          !(await downloadProject(
            song,
            row.title + ' - ' + (row.code || 'svar') + '-' + (i + 1) + ' - återkoppling',
            exportJob.signal,
          ))
        )
          return
        if (request !== ticket.current) return
        update(row, row.feedback, false)
      } else
        open(
          song,
          rows.some((r) => r !== row && r.edited),
        )
    } catch {
      if (request === ticket.current) tell('Kunde inte läsa svaret igen. Kontrollera att filen finns kvar.')
    } finally {
      if (request === ticket.current) wait(false)
    }
  }
  function csv() {
    const lines = rows.map((r, i) =>
      [
        i + 1,
        r.code ? 'Kod-' + r.code : '',
        r.done,
        r.steps,
        r.practice,
        yes(!!r.response.trim()),
        yes(!!r.feedback.trim()),
      ].join(';'),
    )
    download(
      new Blob(
        [
          '\ufeffRad;Elevkod;Markerade steg;Antal steg;Övning klar;Reflektion finns;Kommentar finns\r\n' +
            lines.join('\r\n'),
        ],
        { type: 'text/csv;charset=utf-8' },
      ),
      'Najad - elevöversikt',
      'csv',
    )
  }
  return (
    <div hidden={!active} className="inbox">
      <p>
        Välj upp till 40 uppgiftsfiler (.najad). Listan ersätts vid nytt filval och försvinner när du stänger
        lärarverktygen. Hämta varje kommentar som en fil att lämna tillbaka.
      </p>
      {active && (
        <label>
          Välj elevsvar
          <input
            type="file"
            multiple
            accept=".najad"
            disabled={busy}
            onChange={(e) => {
              void read(Array.from(e.target.files ?? []))
              e.target.value = ''
            }}
          />
        </label>
      )}
      <p role="status">
        {busy
          ? 'Läser…'
          : rows.length +
            ' svar · ' +
            rows.filter((r) => r.done === r.steps).length +
            ' har markerat alla steg · ' +
            rows.filter((r) => r.response.trim()).length +
            ' med reflektion'}
      </p>
      {invalid.length > 0 && <p role="alert">Ogiltig fil eller saknar läraruppgift · {invalid.join(', ')}</p>}
      {error && <p role="alert">{error}</p>}
      {rows.length > 0 && (
        <>
          <div className="planButtons">
            <button disabled={busy} onClick={csv}>
              <Download />
              Hämta översikt (CSV)
            </button>
            <button disabled={busy} onClick={reset}>
              Rensa listan
            </button>
          </div>
          <p>CSV visar elevkoder och status utan fritext. Stegen är elevernas egna markeringar.</p>
          {rows.map((r, i) => (
            <details
              key={i}
              onToggle={(e) => {
                if (!e.currentTarget.open && listening === r.file) stop()
              }}
            >
              <summary>
                {i + 1}. {r.code || 'Utan kod'}{' '}
                {r.code && rows.some((s) => s !== r && s.code === r.code) && '· Dubblett'} · {r.title} ·{' '}
                {r.done}/{r.steps} steg {r.edited ? '· Osparad kommentar' : ''}
              </summary>
              <p>
                {r.file.name} · Övning klar {r.practice}
              </p>
              <p className="readAnswer">{r.response || 'Ingen reflektion.'}</p>
              <button disabled={busy} aria-pressed={listening === r.file} onClick={() => listen(r.file)}>
                <Headphones />
                {listening === r.file
                  ? playing
                    ? 'Stoppa uppspelning'
                    : 'Avbryt laddning'
                  : 'Lyssna på början · upp till 30 s'}
              </button>
              <label>
                Kommentar till svar {i + 1}
                <textarea
                  disabled={busy}
                  rows={2}
                  maxLength={3000}
                  value={r.feedback}
                  onChange={(e) => update(r, e.target.value, true)}
                />
              </label>
              <div className="planButtons">
                <button disabled={busy} onClick={() => review(r, i, false)}>
                  Öppna som lokal kopia
                </button>
                <button disabled={busy} className="primary" onClick={() => review(r, i, true)}>
                  Hämta med återkoppling
                </button>
              </div>
            </details>
          ))}
        </>
      )}
    </div>
  )
}
export function Pilot({ active }: { active: boolean }) {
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
    if (!active) {
      wait(false)
      return
    }
    return () => {
      generation.current++
      checking.current = false
      quiet()
    }
  }, [active])
  async function run() {
    if (checking.current || testing || !active || state === 'loading') return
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
    <div className="pilotPanel" hidden={!active}>
      <div className="pilotHeading">
        <div className="kicker">Inför lektionen · prova i varje elevprofil</div>
        <a href="./pilot.html" target="_blank" rel="noopener">
          <BookOpen aria-hidden="true" />
          Öppna utskrivbar pilotguide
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
            <PilotFile active={active} disabled={busy || mic === 'busy'} onState={setFile} />
          </section>
          <section aria-label="Mikrofonprov" data-state={mic}>
            <div className="kicker">
              <Mic aria-hidden="true" /> Frivilligt
            </div>
            <h3>Prova mikrofonen</h3>
            <PilotMic active={active} disabled={busy || file === 'busy'} onState={microphone} />
          </section>
        </PilotChecks>
      </div>
      <details>
        <summary>Så provar du filbyte mellan elev och lärare</summary>
        <ol>
          <li>Hämta en uppgift i Lektionsbank. Öppna den via Arkiv → Öppna projekt.</li>
          <li>
            Skriv ett testsvar och välj Hämta elevsvar. Starta om offline och kontrollera både låten och den
            hämtade filen.
          </li>
          <li>Prova Elevsvar på lärarens dator. Returnera en kommentar och öppna den på elevens dator.</li>
        </ol>
        <p>
          Använd separata profiler och koder utan namn. Testa utan inspelningar. Lärarverktygen är öppna för
          alla som använder profilen.
        </p>
      </details>
    </div>
  )
}
