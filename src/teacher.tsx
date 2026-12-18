import { useState, useEffect } from 'react'
import { useDialogSignal } from './components'
import {
  GraduationCap,
  Download,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  BookOpenCheck,
  MessageSquareText,
} from 'lucide-react'
import { type Song, type Assignment, uid } from './music'
import { downloadProject } from './storage'
import { tasks } from './composition'
import { Library, Inbox, Pilot } from './classPilot'
import { grades, courses } from './grades'
import { exerciseTitles } from './academy'
import { Btn } from './components'

export function Teacher({
  p,
  apply,
  dirty,
  open,
}: {
  open: (song: Song) => void
  p: Song
  apply: (song: Song) => void
  dirty: (changed: boolean) => void
}) {
  const original: Assignment | undefined = p.lesson?.task ?? tasks.find((t) => t.id === p.lesson?.id)
  const [lessonId] = useState(() => p.lesson?.id ?? uid())
  const [tab, view] = useState(p.lesson?.response ? 'review' : 'task')
  const [pilotOpened, openPilot] = useState(false)
  const [title, name] = useState(original?.title ?? p.title.slice(0, 100))
  const [focus, describe] = useState(original?.focus ?? '')
  const [minutes, time] = useState(String(original?.minutes ?? 30))
  const [steps, list] = useState(original?.steps ?? ['', '', ''])
  const [feedback, comment] = useState(p.lesson?.feedback ?? '')
  const [exercise, link] = useState(original?.exercise ?? -1)
  const [pending, warn] = useState(false)
  const [changed, touch] = useState(false)
  const signalForDialog = useDialogSignal()
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    dirty(changed || pending)
  }, [changed, pending])
  function allowChange(song: Song, otherEdits = pending) {
    if (
      !(changed || otherEdits) ||
      confirm('Öppna en ny kopia och lämna osparade ändringar i lärarverktygen?')
    )
      open(song)
  }
  const valid =
    title.trim() &&
    focus.trim() &&
    steps.some((s) => s.trim()) &&
    Number.isInteger(+minutes) &&
    +minutes >= 1 &&
    +minutes <= 240
  function prepare() {
    const task: Assignment = {
      ...(exercise >= 0 ? { exercise } : {}),
      title: title.trim(),
      focus: focus.trim(),
      minutes: +minutes,
      steps: steps.map((s) => s.trim()).filter(Boolean),
    }
    const done =
      p.lesson?.done.filter((i) => i < task.steps.length && original?.steps[i] === task.steps[i]) ?? []
    const lesson = {
      ...p.lesson,
      id: lessonId,
      task,
      done,
      feedback,
      practised: task.exercise === original?.exercise ? p.lesson?.practised : undefined,
    }
    return { ...p, lesson }
  }
  const updated = prepare()
  async function save(kind: 'task' | 'copy' | 'feedback') {
    if (
      saving ||
      !valid ||
      (pending && !confirm('Fortsätta utan att hämta osparade kommentarer i Elevsvar?'))
    )
      return
    const signal = signalForDialog()
    const { id, task } = updated.lesson
    if (kind !== 'task') {
      setSaving(true)
      try {
        const ok =
          kind === 'copy'
            ? await downloadProject(
                { ...updated, title: task.title, lesson: { id, task, done: [] } },
                task.title + ' - uppgift',
                signal,
              )
            : await downloadProject(
                updated,
                p.title + (p.lesson?.code ? ' - ' + p.lesson.code : '') + ' - återkoppling',
                signal,
              )
        if (!ok || signal.aborted) return
      } finally {
        if (!signal.aborted) setSaving(false)
      }
    }
    apply(updated)
  }
  function move(i: number, by: number) {
    const a = steps.slice()
    a.splice(i + by, 0, a.splice(i, 1)[0])
    list(a)
    touch(true)
  }
  return (
    <div
      className="teacher"
      inert={saving}
      aria-busy={saving}
      onChange={() => {
        if (tab === 'task' || tab === 'review') touch(true)
      }}
    >
      <div className="studyTabs">
        <button aria-pressed={tab === 'task'} onClick={() => view('task')}>
          <BookOpenCheck />
          Skapa uppgift
        </button>
        <button aria-pressed={tab === 'review'} disabled={!p.lesson} onClick={() => view('review')}>
          <MessageSquareText />
          Återkoppling
        </button>
        {[
          ['bank', 'Lektionsbank'],
          ['inbox', 'Elevsvar'],
          ['pilot', 'Pilot'],
        ].map(([key, label]) => (
          <button key={key} aria-pressed={tab === key} onClick={() => {
            if (key === 'pilot') openPilot(true)
            view(key)
          }}>
            {label}
          </button>
        ))}
      </div>
      <Inbox active={tab === 'inbox'} warn={warn} open={allowChange} />
      {pilotOpened && <Pilot active={tab === 'pilot'} />}
      {tab === 'bank' ? (
        <Library open={allowChange} />
      ) : tab === 'inbox' || tab === 'pilot' ? null : tab === 'task' ? (
        <>
          <div className="taskTitle">
            <label>
              Uppgiftens namn
              <input maxLength={100} value={title} onChange={(e) => name(e.target.value)} />
            </label>
            <label>
              Tid i minuter
              <input type="number" min={1} max={240} value={minutes} onChange={(e) => time(e.target.value)} />
            </label>
          </div>
          <label>
            Mål och instruktioner
            <textarea
              rows={2}
              placeholder="Vad ska eleven öva på?"
              maxLength={2000}
              value={focus}
              onChange={(e) => describe(e.target.value)}
            />
          </label>
          <label>
            Övning i musikskolan
            <select value={exercise} onChange={(e) => link(+e.target.value)}>
              <option value="-1">Ingen kopplad övning</option>
              {courses.map((ids, g) => (
                <optgroup key={g} label={grades[g]}>
                  {ids.map((id) => (
                    <option key={id} value={id}>
                      {exerciseTitles[id]}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="taskSteps">
            {steps.map((s, i) => (
              <div key={i}>
                <b>{i + 1}</b>
                <input
                  aria-label={'Deluppgift ' + (i + 1)}
                  maxLength={500}
                  placeholder={
                    [
                      'Lyssna på kompet och markera låtdelarna',
                      'Spela in en egen melodi',
                      'Beskriv vad du ändrade och varför',
                    ][i] ?? 'Skriv ett steg'
                  }
                  value={s}
                  onChange={(e) => list(steps.map((v, k) => (k === i ? e.target.value : v)))}
                />
                <Btn label={'Flytta upp steg ' + (i + 1)} disabled={!i} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Btn>
                <Btn
                  label={'Flytta ned steg ' + (i + 1)}
                  disabled={i === steps.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown />
                </Btn>
                <Btn
                  label={'Radera steg ' + (i + 1)}
                  disabled={steps.length === 1}
                  onClick={() => {
                    list(steps.filter((_, k) => k !== i))
                    touch(true)
                  }}
                >
                  <Trash2 />
                </Btn>
              </div>
            ))}
            <button
              disabled={steps.length >= 12}
              onClick={() => {
                list([...steps, ''])
                touch(true)
              }}
            >
              <Plus />
              Lägg till steg
            </button>
          </div>
          <div className="schoolNote">
            <GraduationCap />
            <span>
              Elevkopian innehåller låtens {p.tracks.length} spår, inspelningar, texter och anteckningar.
              Svar, återkoppling och bockar tas bort i kopian. Dela filen med eleverna och låt dem öppna den
              via Arkiv.
            </span>
          </div>
          <div className="actions">
            {!valid && <small>Fyll i namn, tid (1–240 min), mål och minst ett steg.</small>}
            <button disabled={!valid} onClick={() => save('task')}>
              Spara uppgift
            </button>
            <button className="primary" disabled={!valid} onClick={() => save('copy')}>
              <Download />
              Spara och hämta elevkopia
            </button>
          </div>
        </>
      ) : (
        <>
          <h3>{updated.lesson.task.title}</h3>
          <p>
            Elevkod {p.lesson?.code || 'saknas'}{' '}
            {updated.lesson.task.exercise !== undefined &&
              ' · ' +
                exerciseTitles[updated.lesson.task.exercise] +
                (updated.lesson.practised ? ' klar' : ' ej klar')}
          </p>
          {updated.lesson.task.steps.map((s, i) => (
            <p key={i}>
              {updated.lesson.done.includes(i) ? '☑' : '☐'} {s}
            </p>
          ))}
          <h4>Elevens reflektion</h4>
          <p className="readAnswer">{p.lesson?.response || 'Ingen reflektion ännu.'}</p>
          <label>
            Kommentar till eleven
            <textarea maxLength={3000} rows={4} value={feedback} onChange={(e) => comment(e.target.value)} />
          </label>
          <p>Kommentaren visas under Uppgift när eleven öppnar den returnerade projektfilen.</p>
          <div className="actions">
            {!valid && <small>Fyll i uppgiften först.</small>}
            <button disabled={!valid} className="primary" onClick={() => save('feedback')}>
              <Download />
              Spara och hämta med återkoppling
            </button>
          </div>
        </>
      )}
    </div>
  )
}
export function Reflection({ p, change }: { p: Song; change: (song: Song) => void }) {
  const lesson = p.lesson!
  return (
    <div className="reflection">
      {lesson.feedback && (
        <>
          <b>Återkoppling</b>
          <p className="readAnswer">{lesson.feedback}</p>
        </>
      )}
      <label>
        Elevkod (valfri)
        <input
          maxLength={16}
          placeholder="Till exempel B07, utan namn"
          value={lesson.code ?? ''}
          onChange={(e) =>
            change({ ...p, lesson: { ...lesson, code: e.target.value.replace(/[^A-Za-z0-9_-]/g, '') } })
          }
        />
      </label>
      <label>
        Min reflektion
        <textarea
          maxLength={3000}
          rows={3}
          value={lesson.response ?? ''}
          placeholder="Vad provade du? Vad vill du förbättra?"
          onChange={(e) => change({ ...p, lesson: { ...lesson, response: e.target.value } })}
        />
      </label>
      <button
        onClick={() => downloadProject(p, p.title + (lesson.code ? ' - ' + lesson.code : '') + ' - elevsvar')}
      >
        <Download />
        Hämta elevsvar
      </button>
    </div>
  )
}
