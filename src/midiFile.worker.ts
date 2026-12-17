import { parseMidi } from 'midi-file'
import type { Note } from './music'

export type Lane = { name: string; drums: boolean; program: number; notes: Note[] }
export type MidiSong = { bpm: number; meter: string; lanes: Lane[]; changes: boolean }
function decode(data: ArrayBuffer): MidiSong {
  const view = new DataView(data)
  if (
    view.byteLength < 14 ||
    view.getUint32(0) !== 0x4d546864 ||
    view.getUint32(4) < 6 ||
    view.getUint16(8) > 1 ||
    view.getUint16(10) > 128 ||
    !view.getUint16(12) ||
    view.getUint16(12) >= 32768
  )
    throw Error('Välj en MIDI-fil av typ 0 eller 1 med musikalisk tidsbas (PPQ), högst 128 spår.')
  let at = view.getUint32(4) + 8
  for (let i = 0; i < view.getUint16(10); i++) {
    if (at + 8 > data.byteLength || view.getUint32(at) !== 0x4d54726b) throw Error('Ett MIDI-spår saknas.')
    at += view.getUint32(at + 4) + 8
    if (at > data.byteLength) throw Error('Filen är ofullständig.')
  }
  const { header, tracks } = parseMidi(new Uint8Array(data))
  const lanes: Lane[] = []
  let bpm = 120,
    meter = '4/4',
    firstTempo = Infinity,
    firstMeter = Infinity,
    changes = false,
    count = 0
  for (const events of tracks) {
    let tick = 0,
      name = ''
    const programs = new Uint8Array(16),
      pedal = new Set<number>(),
      parts = new Map<number, Lane>()
    const active = new Map<number, Note>(),
      sustained = new Map<number, Note[]>()
    const finish = (n: Note, end: number) => {
      n[2] = Math.max(0.01, end - n[0])
    }
    for (const e of events) {
      tick += e.deltaTime
      const x = (4 * tick) / header.ticksPerBeat!
      if (!Number.isFinite(x) || e.deltaTime < 0 || x > 65536)
        throw Error('Ogiltig eller för lång MIDI-tidslinje.')
      if (e.type === 'setTempo' && e.microsecondsPerBeat > 0) {
        if (firstTempo !== Infinity) changes = true
        if (tick < firstTempo) {
          firstTempo = tick
          bpm = Math.round(60000000 / e.microsecondsPerBeat)
        }
      }
      if (e.type === 'timeSignature') {
        if (firstMeter !== Infinity) changes = true
        if (tick < firstMeter) {
          firstMeter = tick
          meter = e.numerator + '/' + e.denominator
        }
      }
      if (e.type === 'trackName') {
        name = e.text
          .slice(0, 100)
          .replace(/[\x00-\x1f]/g, '')
          .trim()
        try {
          name = new TextDecoder('utf-8', { fatal: true }).decode(
            Uint8Array.from(name, (c) => c.charCodeAt(0)),
          )
        } catch {
          /* Latin-1 */
        }
      }
      if (!('channel' in e)) continue
      const ch = e.channel
      if (e.type === 'programChange') programs[ch] = e.programNumber
      if (e.type === 'controller' && e.controllerType === 64) {
        if (e.value >= 64) pedal.add(ch)
        else {
          pedal.delete(ch)
          sustained.get(ch)?.forEach((n) => finish(n, x))
          sustained.delete(ch)
        }
      }
      if (e.type !== 'noteOn' && e.type !== 'noteOff') continue
      const pitch = e.noteNumber,
        key = ch * 128 + pitch,
        prev = active.get(key)
      if (!(pitch >= 0 && pitch < 128 && e.velocity >= 0 && e.velocity <= 127))
        throw Error('Ogiltig not i filen.')
      if (prev) {
        if (pedal.has(ch)) {
          if (!sustained.has(ch)) sustained.set(ch, [])
          sustained.get(ch)!.push(prev)
        } else finish(prev, x)
        active.delete(key)
      }
      if (e.type === 'noteOn' && e.velocity) {
        if (++count > 30000) throw Error('Högst 30 000 toner per import. Dela upp låten i mindre filer.')
        if (!parts.has(ch)) parts.set(ch, { name, drums: ch === 9, program: programs[ch], notes: [] })
        const n: Note = [
          x,
          ch === 9
            ? [35, 36].includes(pitch)
              ? 4
              : [38, 40].includes(pitch)
                ? 3
                : pitch === 39
                  ? 2
                  : [46, 49, 51, 57].includes(pitch)
                    ? 0
                    : 1
            : pitch,
          1,
          Math.max(0.01, e.velocity / 100),
        ]
        parts.get(ch)!.notes.push(n)
        active.set(key, n)
      }
    }
    const end = (4 * tick) / header.ticksPerBeat!
    active.forEach((n) => finish(n, Math.max(n[0] + 1, end)))
    sustained.forEach((ns) => ns.forEach((n) => finish(n, end)))
    for (const [ch, l] of parts)
      lanes.push({ ...l, name: name && parts.size > 1 ? name + ' · ' + (ch + 1) : name })
  }
  if (!lanes.length || lanes.length > 128)
    throw Error('Filen behöver innehålla mellan 1 och 128 spelbara spår.')
  return { bpm, meter, lanes, changes }
}
self.onmessage = ({ data }) => {
  try {
    self.postMessage(decode(data))
  } catch (e) {
    self.postMessage({
      error: e instanceof Error && e.constructor === Error ? e.message : 'Kunde inte läsa MIDI-filen.',
    })
  }
}
