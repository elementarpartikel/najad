import { useEffect, useRef, useState } from 'react'
import { Cable, Unplug } from 'lucide-react'
import { type Song, type Sound, transpose, noteName, pads } from './music'
import { press, unlock } from './audio'
import { Btn } from './components'

import { gm } from './drumMap'
// A port only listens while the instrument editor is open. No MIDI output or SysEx.
export function useMidi(
  sound: Sound,
  p: Song,
  enter: (n: number, v: number, stamp?: number) => void,
  leave: (n: number, stamp?: number) => void,
  message: (v: string) => void,
  fail: () => void,
) {
  const [access, set] = useState<MIDIAccess>(),
    [ports, update] = useState<MIDIInput[]>([]),
    [id, choose] = useState('')
  const [pending, wait] = useState(false),
    [keys, mark] = useState<number[]>([])
  const latest = useRef({ sound, p, enter, leave, message, fail })
  latest.current = { sound, p, enter, leave, message, fail }
  async function connect() {
    if (!navigator.requestMIDIAccess) {
      message('Web MIDI saknas. Öppna studion i Chrome via HTTPS eller localhost.')
      return
    }
    wait(true)
    try {
      unlock()
      const device = await navigator.requestMIDIAccess({ sysex: false })
      set(device)
    } catch {
      message('MIDI kunde inte aktiveras. Kontrollera webbplatsens behörigheter i Chrome.')
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    if (!access) return
    function refresh() {
      const inputs = Array.from(access!.inputs.values()).filter((i) => i.state === 'connected')
      update(inputs)
      choose((prev) => inputs.find((i) => i.id === prev)?.id ?? inputs[0]?.id ?? '')
      latest.current.message(
        inputs.length
          ? 'MIDI anslutet. Spela fritt eller starta en tagning.'
          : 'Anslut ett MIDI-keyboard med USB. Studion väntar på en enhet.',
      )
    }
    refresh()
    access.addEventListener('statechange', refresh)
    return () => access.removeEventListener('statechange', refresh)
  }, [access])
  const port = ports.find((i) => i.id === id)
  useEffect(() => {
    if (!port) return
    const held = new Map<number, { n: number; release: () => void; pedal: boolean }>(),
      sustain = new Set<number>()
    function display() {
      mark(Array.from(held.values(), (v) => v.n))
    }
    function stop(key: number, stamp?: number) {
      const old = held.get(key)
      if (!old) return
      held.delete(key)
      old.release()
      latest.current.leave(old.n, stamp)
    }
    function release(e?: Event) {
      for (const key of held.keys()) stop(key, e?.timeStamp)
      sustain.clear()
      display()
    }
    function receive(e: MIDIMessageEvent) {
      if (!e.data || e.data.length < 3) return
      const [status, pitch, value] = e.data,
        cmd = status & 240,
        ch = status & 15,
        key = ch * 128 + pitch
      const { sound, p, enter, fail, message } = latest.current
      const drum = sound.kind === 0
      if (cmd === 176) {
        if (pitch === 120 || pitch === 123) release(e)
        if (pitch === 64 && !drum) {
          if (value >= 64) sustain.add(ch)
          else {
            sustain.delete(ch)
            for (const [k, v] of held) if (v.pedal && k >> 7 === ch) stop(k, e.timeStamp)
            display()
          }
        }
        return
      }
      if (cmd === 128 || (cmd === 144 && value === 0)) {
        const old = held.get(key)
        if (!old) return
        if (!drum && sustain.has(ch)) old.pedal = true
        else {
          stop(key, e.timeStamp)
          display()
        }
        return
      }
      if (cmd !== 144) return
      const n = drum ? gm[pitch] : pitch - transpose(p)
      if (n === undefined) {
        message('Trummor använder MIDI 35–82 fördelade på fem ljud.')
        return
      }
      if (n < 0 || n > 127) {
        message('Tonen är utanför projektets omfång.')
        return
      }
      stop(key, e.timeStamp)
      for (const [k, v] of held) if (v.n === n) stop(k, e.timeStamp)
      const strength = value / 127
      held.set(key, { n, release: press(sound, p, n, fail, strength), pedal: false })
      enter(n, strength, e.timeStamp)
      display()
      message('MIDI · ' + (drum ? pads[n] : noteName(pitch)) + ' · anslag ' + value + '/127')
    }
    port.addEventListener('midimessage', receive)
    window.addEventListener('blur', release)
    return () => {
      port.removeEventListener('midimessage', receive)
      window.removeEventListener('blur', release)
      release()
    }
  }, [port, sound.voice, sound.kind, sound.sampler?.file])
  return {
    keys,
    controls: (
      <div className="midiControls">
        {!access ? (
          <button disabled={pending} onClick={connect} title="Anslut USB-keyboard">
            <Cable />
            {pending ? 'Väntar…' : 'MIDI'}
          </button>
        ) : (
          <>
            <select aria-label="MIDI-ingång" value={id} onChange={(e) => choose(e.target.value)}>
              {!ports.length && <option value="">Söker MIDI…</option>}
              {ports.map((i, k) => (
                <option key={i.id} value={i.id}>
                  {i.name || 'MIDI ' + (k + 1)}
                </option>
              ))}
            </select>
            <Btn
              label="Koppla från MIDI"
              onClick={() => {
                set(undefined)
                update([])
                message('MIDI frånkopplat.')
              }}
            >
              <Unplug />
            </Btn>
          </>
        )}
      </div>
    ),
  }
}
