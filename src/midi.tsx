import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Cable, Unplug } from 'lucide-react'
import { type Song, type Sound, transpose, noteName, pads } from './music'
import { press, unlock } from './audio'
import { Btn } from './components'
import { liveValue, useLiveValue, type LiveValue } from './liveValue'
import { gm } from './drumMap'
import { limit, midiAdjustment, setMidiAdjustment } from './midiAdjustment'
import './midi.css'

export { midiAdjustment }

function MidiSettings({ recording }: { recording: boolean }) {
  const [open, show] = useState(false)
  const [ms, set] = useState(midiAdjustment)
  const [saved, remember] = useState(true)
  const button = useRef<HTMLButtonElement>(null)
  const slider = useRef<HTMLInputElement>(null)
  function change(value: number) {
    set(value)
    remember(setMidiAdjustment(value))
  }
  useLayoutEffect(() => {
    if (recording) show(false)
    else if (open) {
      slider.current?.focus({ preventScroll: true })
      slider.current?.parentElement?.scrollIntoView({ block: 'nearest' })
    }
  }, [open, recording])
  function close() {
    show(false)
    button.current?.focus()
  }
  const position = ms > 0 ? ms + ' ms tidigare' : ms < 0 ? -ms + ' ms senare' : '0 ms'
  return (
    <div
      className="midiSettings"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault()
          e.stopPropagation()
          close()
        }
      }}
    >
      <button
        type="button"
        ref={button}
        disabled={recording}
        aria-label="MIDI-inställningar"
        title="Justera MIDI-inspelning"
        aria-description={position}
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        {ms > 0 ? '+' : ''}
        {ms} ms
      </button>
      {open && !recording && (
        <div className="midiAdjust" role="group" aria-label="Justera MIDI-inspelning" tabIndex={-1}>
          <strong>Justera MIDI-inspelning</strong>
          <p>
            Hamnar tonerna för sent? Öka värdet för att placera dem tidigare. Bara nya MIDI-tagningar
            påverkas. Ljudet när du spelar är oförändrat.
          </p>
          <input
            type="range"
            ref={slider}
            min={-limit}
            max={limit}
            value={ms}
            style={{ '--value': 50 + (50 * ms) / limit + '%' } as CSSProperties}
            aria-label="MIDI-justering i millisekunder"
            aria-valuetext={position}
            onChange={(e) => change(Number(e.currentTarget.value))}
            onKeyDown={(e) => {
              if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key))
                e.stopPropagation()
            }}
          />
          <b>{position}</b>
          {!saved && <p role="status">Inställningen gäller bara i det här fönstret.</p>}
          <div>
            <button type="button" onClick={() => change(0)}>
              Återställ till 0 ms
            </button>
            <button type="button" onClick={close}>
              Klar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function MidiHit({ hit }: { hit: LiveValue<string> }) {
  return (
    <span className="midiHit" title="Senaste MIDI-ton och anslag">
      {useLiveValue(hit)}
    </span>
  )
}

// A port only listens while the instrument editor is open. No MIDI output or SysEx.
export function useMidi(
  sound: Sound,
  p: Song,
  enter: (n: number, v: number, stamp?: number) => void,
  leave: (n: number, stamp?: number) => void,
  message: (v: string) => void,
  fail: () => void,
  recording = false,
  input?: import('./audio').KeyInput,
  sessionId = 0,
) {
  const [access, set] = useState<MIDIAccess>(),
    [ports, update] = useState<MIDIInput[]>([]),
    [id, choose] = useState('')
  const [pending, wait] = useState(false),
    [keys] = useState(() => liveValue<number[]>([]))
  const [lastHit] = useState(() => liveValue(''))
  const latest = useRef({ sound, p, enter, leave, message, fail, input })
  useLayoutEffect(() => {
    latest.current = { sound, p, enter, leave, message, fail, input }
  })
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
    let active: MIDIInput[] | undefined
    function refresh() {
      const inputs = Array.from(access!.inputs.values()).filter((i) => i.state === 'connected')
      if (active && inputs.length === active.length && inputs.every((v, i) => active![i] === v)) return
      active = inputs
      update(inputs)
      choose((prev) => prev || inputs[0]?.id || '')
    }
    refresh()
    access.addEventListener('statechange', refresh)
    return () => access.removeEventListener('statechange', refresh)
  }, [access])
  // Never start recording another device just because the selected one vanished.
  const port = ports.find((i) => i.id === id)
  useEffect(() => {
    if (!access) return
    latest.current.message(
      port
        ? recording
          ? 'MIDI anslutet.'
          : 'MIDI anslutet. Spela fritt eller starta en tagning.'
        : ports.length
          ? 'Återanslut ditt keyboard eller välj en annan MIDI-ingång.'
          : 'Anslut ett MIDI-keyboard med USB. Studion väntar på en enhet.',
    )
  }, [access, port, ports.length])
  // Pedal position follows the selected input even when changing instruments.
  const pedals = useRef(new Set<number>())
  useLayoutEffect(() => {
    pedals.current.clear()
    // Removing a midimessage listener alone leaves Chrome's device port open.
    // Close only on device change or exit. An instrument change keeps the port.
    return () => {
      void port?.close?.().catch(() => {})
    }
  }, [access, port])
  useLayoutEffect(() => {
    if (!port || !access) return
    // A single editor pitch may be sent on two MIDI channels by a layered keyboard.
    // Share that voice until its last owner releases it. Each channel has its own pedal.
    const held = new Map<number, { n: number; pedal: boolean }>()
    const voices = new Map<number, () => void>()
    const sustain = pedals.current
    let frame = 0,
      label = ''
    function display() {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        lastHit.set(label)
        const pressed = [...voices.keys()]
        const prev = keys.read()
        if (prev.length !== pressed.length || prev.some((n, i) => n !== pressed[i])) keys.set(pressed)
      })
    }
    function endVoice(n: number, stamp?: number) {
      voices.get(n)?.()
      voices.delete(n)
      latest.current.leave(n, stamp)
    }
    function stop(key: number, stamp?: number) {
      const old = held.get(key)
      if (!old) return
      held.delete(key)
      for (const v of held.values()) if (v.n === old.n) return
      endVoice(old.n, stamp)
    }
    function release(e?: Event) {
      for (const key of held.keys()) stop(key, e?.timeStamp)
      sustain.clear()
      label = ''
      display()
    }
    function disconnected(e: Event) {
      if (port!.state !== 'connected' || access!.inputs.get(port!.id) !== port) release(e)
    }
    function hidden(e: Event) {
      if (document.hidden) release(e)
    }
    function receive(e: MIDIMessageEvent) {
      if (!e.data || document.hidden || port!.state !== 'connected' || access!.inputs.get(port!.id) !== port)
        return
      if (e.data[0] === 255) return release(e)
      if (e.data.length < 3) return
      const [status, pitch, value] = e.data,
        cmd = status & 240,
        ch = status & 15,
        key = ch * 128 + pitch
      const { sound, p, enter, fail, message, input } = latest.current
      const drum = sound.kind === 0
      if (cmd === 176) {
        const all = pitch === 120 || pitch === 123
        if (pitch === 64 && !drum && value >= 64) sustain.add(ch)
        else if (all || pitch === 121 || (pitch === 64 && !drum)) {
          sustain.delete(ch)
          for (const [k, v] of held) if (k >> 7 === ch && (all || v.pedal)) stop(k, e.timeStamp)
          display()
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
      if (cmd !== 144 || !document.hasFocus()) return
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
      // Re-strike a sustained pitch, keeping other channels' pedal ownership.
      // A physically held key on another channel still shares a single attack.
      if (voices.has(n)) {
        let pressed = false
        for (const [k, v] of held) {
          if (v.n !== n) continue
          if (drum) held.delete(k)
          else if (!v.pedal) pressed = true
        }
        if (!pressed) endVoice(n, e.timeStamp)
      }
      held.set(key, { n, pedal: false })
      if (!voices.has(n)) {
        const strength = value / 127
        voices.set(n, press(sound, p, n, fail, strength, input))
        enter(n, strength, e.timeStamp)
        label = (drum ? pads[n] : noteName(pitch)) + ' · ' + value + '/127'
      }
      display()
    }
    port.addEventListener('midimessage', receive)
    access.addEventListener('statechange', disconnected)
    window.addEventListener('blur', release)
    window.addEventListener('pagehide', release)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      port.removeEventListener('midimessage', receive)
      access.removeEventListener('statechange', disconnected)
      window.removeEventListener('blur', release)
      window.removeEventListener('pagehide', release)
      document.removeEventListener('visibilitychange', hidden)
      for (const key of held.keys()) stop(key)
      cancelAnimationFrame(frame)
      lastHit.set('')
      if (keys.read().length) keys.set([])
    }
  }, [access, port, sound.voice, sound.kind, sound.sampler?.file, sessionId])
  return {
    keys,
    connected: !!port,
    controls: (
      <div className="midiControls">
        {!access ? (
          <button disabled={pending} onClick={connect} title="Anslut USB-keyboard">
            <Cable />
            {pending ? 'Väntar…' : 'MIDI'}
          </button>
        ) : (
          <>
            <select aria-label="MIDI-ingång" value={port?.id ?? ''} onChange={(e) => choose(e.target.value)}>
              {!port && (
                <option disabled value="">
                  {ports.length ? 'Välj ingång…' : 'Söker MIDI…'}
                </option>
              )}
              {ports.map((i, k) => (
                <option key={i.id} value={i.id}>
                  {i.name || 'MIDI ' + (k + 1)}
                </option>
              ))}
            </select>
            <MidiSettings recording={recording} />
            <Btn
              label="Koppla från MIDI"
              onClick={() => {
                set(undefined)
                update([])
                choose('')
                message('MIDI frånkopplat.')
              }}
            >
              <Unplug />
            </Btn>
            <MidiHit hit={lastHit} />
          </>
        )}
      </div>
    ),
  }
}
