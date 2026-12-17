import { useEffect, useState } from 'react'
import { Check, Play, X, Plus, Download } from 'lucide-react'
import { arrangements } from './bank'
import type { Song, Sound } from './music'

export function studentSetting(value?: boolean) {
  try {
    if (value !== undefined) localStorage.setItem('najad-student', String(value))
    return localStorage.getItem('najad-student') === 'true'
  } catch {
    return false
  }
}
const lessons = [
  {
    name: 'Min första låt',
    pack: 'Norrsken',
    parts: [0, 1, 3],
    tips: ['Börja med en stadig puls.', 'Lägg en bas under trummorna.', 'Lägg en melodi över rytmen.'],
  },
  {
    name: 'Bygg en refräng',
    pack: 'Skymning',
    parts: [2, 3, 0],
    tips: ['Börja med pianoackord.', 'Ge refrängen en egen melodislinga.', 'Lyft refrängen med ett beat.'],
  },
]
export function Student({
  p,
  play,
  add,
  close,
  run,
  blocked,
  share,
  start,
}: {
  p: Song
  play: (beat: number) => void
  add: (s: Sound, at: number) => void
  close: () => void
  run: boolean
  blocked: boolean
  share: () => void
  start: () => void
}) {
  const [index, choose] = useState(0),
    [heard, listen] = useState(false)
  const lesson = lessons[index],
    items = lesson.parts.map((i) => arrangements.filter((s) => s.pack === lesson.pack)[i])
  const clips = p.tracks.flatMap((t) => t.clips)
  const at = index * 8
  const done = items.map((s) => clips.some((c) => c.start === at && c.sound.name === s.name))
  const next = done.indexOf(false)
  useEffect(() => {
    if (next >= 0) listen(false)
    else if (run) listen(true)
  }, [next, run, index])
  return (
    <aside className="pupil">
      <div className="stageRow">
        <b>Elevläge</b>
        <button aria-label="Stäng steg för steg" onClick={close}>
          <X />
        </button>
      </div>
      <select
        aria-label="Välj övning"
        value={index}
        onChange={(e) => {
          choose(+e.target.value)
          listen(false)
        }}
      >
        {lessons.map((l, i) => (
          <option key={i} value={i}>
            {i + 1}. {l.name}
          </option>
        ))}
      </select>
      {index === 0 && clips.length > 0 && !done.some(Boolean) && (
        <button disabled={blocked} onClick={start}>
          <Plus /> Börja i ett nytt projekt
        </button>
      )}
      <progress
        aria-label="Framsteg i låtdelen"
        max={4}
        value={done.filter(Boolean).length + Number(heard)}
      />
      <small>
        {index ? 'Refrängen börjar efter åtta slag.' : 'Ljuden börjar tillsammans från start.'} Du kan alltid
        ångra.
      </small>
      {items.map((s, i) => (
        <button
          className={'pupilStep ' + (done[i] ? 'done' : i === next ? 'next' : '')}
          disabled={blocked || done[i]}
          key={s.name}
          onClick={() => add(s, at)}
        >
          <span>{done[i] ? <Check /> : i + 1}</span>
          <div>
            <b>{s.name.split(' · ')[1]}</b>
            <small>{lesson.tips[i]}</small>
          </div>
          {!done[i] && <Plus />}
        </button>
      ))}
      <button disabled={blocked || !done.some(Boolean)} className="primary" onClick={() => play(at)}>
        <Play />
        Lyssna från början av delen
      </button>
      {heard && next < 0 && (
        <>
          <b role="status">Klart! Prova att ändra volymen på ett spår.</b>
          {!index ? (
            <button
              onClick={() => {
                choose(1)
                listen(false)
              }}
            >
              Nästa övning
            </button>
          ) : (
            <button onClick={share}>
              <Download />
              Spara din låt
            </button>
          )}
        </>
      )}
    </aside>
  )
}
