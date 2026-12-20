import { useEffect, useState } from 'react'
import { Play, Square } from 'lucide-react'
import { preview, quiet } from './audio'
import {
  legacySpeed,
  loopKey,
  loopLabel,
  loopShift,
  previousAuto,
  projectKey,
  withLoopPitch,
} from './loopKey'
import type { Clip, Song, Sound } from './music'
import { Modal } from './components'
import './loopPitch.css'

export function LoopSettings({ p }: { p: Song }) {
  const hasLegacy = p.tracks.some((t) =>
    t.clips.some((c) => c.sound.loopPitch === undefined && loopKey(c.sound)),
  )
  return (
    <>
      <label className="includeTail">
        <input type="checkbox" name="autoLoops" defaultChecked={p.autoLoops !== false} />
        Anpassa nya ljudloopar till låtens tonart
      </label>
      {hasLegacy && (
        <label className="includeTail">
          <input type="checkbox" name="adaptLegacy" />
          Låt även äldre tonartsmärkta loopar följa låten
        </label>
      )}
      <p>
        Loopar i Auto följer tonarten och behåller dur eller moll. Klicka på tonarten i ett klipp för att
        ändra bara det klippet. Notklipp följer låten från C-dur eller A-moll. Trummor och inspelningar
        påverkas inte.
      </p>
    </>
  )
}
const signed = (n: number) => (n > 0 ? '+' + n : String(n))
export function LoopPitchDialog({
  p,
  sound,
  clip,
  close,
  apply,
}: {
  p: Song
  sound: Sound
  clip: Clip
  close: () => void
  apply: (next: Sound) => void
}) {
  const original = previousAuto(sound) ? 'previous' : sound.loopPitch
  const [pitch, setPitch] = useState<Sound['loopPitch'] | 'previous'>(original)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const next = pitch === 'previous' ? sound : withLoopPitch(sound, pitch)
  const shift = loopShift(next, p)
  const target = projectKey(p)
  useEffect(() => () => quiet(), [])
  function stop() {
    quiet()
    setPlaying(false)
    setFailed(false)
  }
  function listen() {
    if (playing) return stop()
    setPlaying(true)
    setFailed(false)
    preview(next, p, () => setPlaying(false), clip).catch(() => {
      setPlaying(false)
      setFailed(true)
    })
  }
  return (
    <Modal title="Transponera loop" close={close}>
      <strong>{sound.name}</strong>
      <div className="pitchSummary" aria-live="polite">
        <span>
          Original <b>{loopKey(sound)}</b>
        </span>
        {legacySpeed(next, p.bpm) ? (
          <span>Tonhöjden följer tempot</span>
        ) : (
          <>
            <span>{signed(shift)} halvtoner</span>
            <span>
              Resultat <b>{loopLabel(next, p)}</b>
            </span>
          </>
        )}
      </div>
      <label className="loopPitchSelect">
        Transponering
        <select
          aria-label="Transponering"
          value={pitch ?? 'legacy'}
          onChange={(e) => {
            stop()
            const value = e.target.value
            setPitch(
              value === 'auto' || value === 'previous'
                ? value
                : value === 'legacy'
                  ? undefined
                  : Number(value),
            )
          }}
        >
          {sound.loopPitch === undefined && <option value="legacy">Oförändrat äldre klipp</option>}
          {original === 'previous' && <option value="previous">Behåll tidigare Auto</option>}
          <option value="auto">Auto · {target ? 'följ ' + target : 'följ låten när du valt tonart'}</option>
          {Array.from({ length: 25 }, (_, i) => i - 12).map((n) => (
            <option value={n} key={n}>
              {n === 0 ? '0 · originaltonart' : signed(n) + ' · ' + loopLabel({ ...sound, loopPitch: n }, p)}
            </option>
          ))}
        </select>
      </label>
      <p>
        {pitch === 'previous'
          ? 'Bibliotekets tonart har rättats. Klippet följer låten som tidigare. Välj Auto för att använda den nya tonarten.'
          : pitch === 'auto' && target && target !== loopLabel(next, p)
            ? 'Loopen följer låtens parallelltonart och behåller dur eller moll. Ackorden kan ändå skilja sig.'
            : 'Auto följer låtens tonart. Ett eget värde ligger kvar även om du byter tonart.'}{' '}
        Tempot och ljudfilen behålls. Provlyssna spelar från klippets början i högst ett varv.
      </p>
      {failed && (
        <p className="danger" role="alert">
          Ljudet kunde inte spelas.
        </p>
      )}
      <div className="actions">
        <button onClick={listen}>
          {playing ? (
            <>
              <Square />
              Stoppa
            </>
          ) : (
            <>
              <Play />
              Provlyssna
            </>
          )}
        </button>
        <button className="primary" onClick={() => (pitch === original ? close() : apply(next))}>
          Använd
        </button>
      </div>
    </Modal>
  )
}
