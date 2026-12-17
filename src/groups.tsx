import { useState } from 'react'
import { Layers3, ChevronDown, ChevronRight, Ungroup } from 'lucide-react'
import { type Group, type Song, groupFor, uid } from './music'
import { Btn, Range } from './components'

export function Groups({ p, selected, apply }: { p: Song; selected: string[]; apply: (song: Song) => void }) {
  const free = p.tracks.filter((t) => !groupFor(t, p))
  const [members, mark] = useState(
    free.filter((t) => t.clips.some((c) => selected.includes(c.id))).map((t) => t.id),
  )
  const [name, rename] = useState('Grupp ' + ((p.groups?.length ?? 0) + 1))
  function create() {
    const chosen = free.filter((t) => members.includes(t.id))
    if (chosen.length < 2 || !name.trim()) return
    const group: Group = {
      id: uid(),
      name: name.trim(),
      volume: 1,
      mute: false,
      solo: false,
      tracks: chosen.map((t) => t.id),
    }
    const tracks = p.tracks.flatMap((t) => (t === chosen[0] ? chosen : chosen.includes(t) ? [] : [t]))
    apply({ ...p, tracks, groups: [...(p.groups ?? []), group] })
  }
  return (
    <div className="groups">
      {p.groups?.map((g) => (
        <button key={g.id} onClick={() => apply({ ...p, groups: p.groups?.filter((v) => v !== g) })}>
          <Ungroup />
          Lös upp {g.name}
        </button>
      ))}
      {free.length < 2 ? (
        <p>
          Du behöver minst två lediga spår för att skapa en grupp. Lägg till fler spår eller lös upp en grupp.
        </p>
      ) : (
        <>
          <p>Samla spår intill varandra med gemensam volym, tystning och solo.</p>
          <input
            aria-label="Gruppnamn"
            maxLength={38}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
          {free.map((t) => (
            <label key={t.id}>
              <input
                type="checkbox"
                checked={members.includes(t.id)}
                onChange={(e) =>
                  mark(e.target.checked ? [...members, t.id] : members.filter((id) => id !== t.id))
                }
              />
              {t.name}
            </label>
          ))}
          <div className="actions">
            <button className="primary" disabled={members.length < 2 || !name.trim()} onClick={create}>
              <Layers3 />
              Gruppera {members.length} spår
            </button>
          </div>
        </>
      )}
    </div>
  )
}
export function GroupRow({
  g,
  folded,
  toggle,
  update,
  select,
  blocked,
}: {
  g: Group
  folded: boolean
  toggle: () => void
  update: (patch: Partial<Group>) => void
  select: () => void
  blocked: boolean
}) {
  return (
    <div className="row groupRow">
      <div>
        <Btn aria-expanded={!folded} label={(folded ? 'Visa ' : 'Fäll ihop ') + g.name} onClick={toggle}>
          {folded ? <ChevronRight /> : <ChevronDown />}
        </Btn>
        <Btn label={'Markera klipp i ' + g.name} onClick={select} disabled={blocked}>
          <Layers3 />
          <b>{g.name}</b> · {g.tracks.length}
        </Btn>
        <Btn
          label={'Tysta grupp ' + g.name}
          disabled={blocked}
          aria-pressed={g.mute}
          onClick={() => update({ mute: !g.mute })}
        >
          M
        </Btn>
        <Btn
          label={'Solo grupp ' + g.name}
          disabled={blocked}
          aria-pressed={g.solo}
          onClick={() => update({ solo: !g.solo })}
        >
          S
        </Btn>
        <Range label={'Gruppvolym ' + g.name} value={g.volume} set={(volume) => update({ volume })} />
      </div>
    </div>
  )
}
