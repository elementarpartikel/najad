import { useState, useEffect } from 'react'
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
import { archive, download } from './storage'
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
  const [tab, view] = useState(p.lesson?.response ? 'review' : 'task')
  const [title, name] = useState(original?.title ?? p.title.slice(0, 100))
  const [focus, describe] = useState(original?.focus ?? '')
  const [minutes, time] = useState(String(original?.minutes ?? 30))
  const [steps, list] = useState(original?.steps ?? ['', '', ''])
  const [feedback, comment] = useState(p.lesson?.feedback ?? '')
  const [exercise, link] = useState(original?.exercise ?? -1)
  const [pending, warn] = useState(false)
  const [changed, touch] = useState(false)
  useEffect(() => {
    dirty(changed || pending)
  }, [changed, pending])
  function allowChange(song: Song) {
    if (!(changed || pending) || confirm('Öppna en ny kopia och lämna osparade ändringar i lärarverktygen?'))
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
    const done = p.lesson?.done.filter((i) => original?.steps[i] === task.steps[i]) ?? []
    const lesson = {
      ...p.lesson,
      id: p.lesson?.id ?? uid(),
      task,
      done,
      feedback,
      practised: task.exercise === original?.exercise ? p.lesson?.practised : undefined,
    }
    return { ...p, lesson }
  }
  function save(copy: boolean) {
    if (!valid || (pending && !confirm('Fortsätta utan att hämta osparade kommentarer i Elevsvar?'))) return
    const updated = prepare(),
      { lesson } = updated,
      { task } = lesson
    if (copy) {
      download(
        archive({ ...updated, title: task.title, lesson: { id: lesson.id, task, done: [] } }),
        task.title + ' - uppgift',
        'najad',
      )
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
          <button key={key} aria-pressed={tab === key} onClick={() => view(key)}>
            {label}
          </button>
        ))}
      </div>
      <Inbox active={tab === 'inbox'} warn={warn} open={allowChange} />
      {tab === 'pilot' ? (
        <Pilot />
      ) : tab === 'bank' ? (
        <Library open={allowChange} />
      ) : tab === 'inbox' ? null : tab === 'task' ? (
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
            <button disabled={!valid} onClick={() => save(false)}>
              Spara uppgift
            </button>
            <button className="primary" disabled={!valid} onClick={() => save(true)}>
              <Download />
              Spara och hämta elevkopia
            </button>
          </div>
        </>
      ) : (
        <>
          <h3>{original?.title}</h3>
          <p>
            Elevkod {p.lesson?.code || 'saknas'}{' '}
            {original?.exercise !== undefined &&
              ' · ' + exerciseTitles[original.exercise] + (p.lesson?.practised ? ' klar' : ' ej klar')}
          </p>
          {original?.steps.map((s, i) => (
            <p key={i}>
              {p.lesson?.done.includes(i) ? '☑' : '☐'} {s}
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
            <button
              disabled={!valid}
              className="primary"
              onClick={() => {
                if (pending && !confirm('Fortsätta utan att hämta osparade kommentarer i Elevsvar?')) return
                const song = prepare()
                download(
                  archive(song),
                  p.title + (p.lesson?.code ? ' - ' + p.lesson.code : '') + ' - återkoppling',
                  'najad',
                )
                apply(song)
              }}
            >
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
        onClick={() =>
          download(archive(p), p.title + (lesson.code ? ' - ' + lesson.code : '') + ' - elevsvar', 'najad')
        }
      >
        <Download />
        Hämta elevsvar
      </button>
    </div>
  )
}
