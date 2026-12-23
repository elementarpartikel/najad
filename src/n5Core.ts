import type { N5Envelope, N5Osc, N5Patch, N5Wave } from './n5'
import { filterHz } from './filterScale.ts'

// Each octave has a table with twice as many harmonics. Fade in a table
// only when even its highest partial fits below Nyquist. Shared by all tracks.
const size = 1024
const banks = new Map<N5Wave, Float32Array[]>()
function bank(wave: N5Wave): Float32Array[] {
  const cached = banks.get(wave)
  if (cached) return cached
  const tables: Float32Array[] = []
  const sine = Float32Array.from({ length: size }, (_, i) => Math.sin((2 * Math.PI * i) / size))
  const sum = new Float32Array(size)
  for (let k = 1; k <= 64; k++) {
    const gain =
      wave === 'sine'
        ? +(k === 1)
        : wave === 'sawtooth'
          ? -2 / (k * Math.PI)
          : !(k & 1)
            ? 0
            : wave === 'square'
              ? 4 / (k * Math.PI)
              : (k % 4 === 1 ? 8 : -8) / (k * k * Math.PI ** 2)
    if (gain) for (let j = 0; j < size; j++) sum[j] += gain * sine[(k * j) & (size - 1)]
    if (!(k & (k - 1))) tables.push(sum.slice())
  }
  banks.set(wave, tables)
  return tables
}

function read(table: Float32Array, phase: number) {
  const i = phase | 0
  return table[i] + (table[(i + 1) & (size - 1)] - table[i]) * (phase - i)
}

function blend(low: Float32Array, high: Float32Array, mix: number, phase: number) {
  const y = read(low, phase)
  return y + (read(high, phase) - y) * mix
}

const period = 16 // control interval, independent of the host's block size
class Oscillator {
  phase = 0
  speed = 0
  level = 0
  private lo!: Float32Array
  private hi!: Float32Array
  private mix = 0
  private wave?: Float32Array[]
  private oldLow!: Float32Array
  private oldHigh!: Float32Array
  private oldMix = 0
  private fade = 0

  tune(tables: Float32Array[], hzPerSample: number, level: number, smooth: number) {
    if (smooth === 1) this.fade = 0
    else if (tables !== this.wave) {
      this.oldLow = this.lo
      this.oldHigh = this.hi
      this.oldMix = this.mix
      this.fade = 1
    }
    this.wave = tables
    const limit = 0.48 / hzPerSample
    const index = Math.max(0, Math.min(6, Math.floor(Math.log2(limit))))
    this.lo = tables[Math.max(0, index - 1)]
    this.hi = tables[index]
    this.mix = Math.min(1, Math.max(0, limit / (1 << index) - 1))
    this.speed = Math.min(0.48, hzPerSample) * size
    // Drop an inaudible oscillator instead of folding it down onto another note.
    const target = level * Math.min(1, Math.max(0, (0.48 - hzPerSample) * 25))
    this.level += (target - this.level) * smooth
  }

  next(fadeStep: number) {
    const phase = this.phase
    this.phase += this.speed
    if (this.phase >= size) this.phase -= size
    let value = blend(this.lo, this.hi, this.mix, phase)
    if (this.fade) {
      value += this.fade * (blend(this.oldLow, this.oldHigh, this.oldMix, phase) - value)
      this.fade = Math.max(0, this.fade - fadeStep)
    }
    return this.level * value
  }
}

// Advance through each stage by a fraction of its duration. Changing a time
// affects the remaining slope without resetting the stage or moving the gate.
class Envelope {
  value = 0
  progress = 0
  released = false
  private start = 0
  private sustain = 0
  private attack = 0
  private decay = 0
  private release = 0

  configure(p: N5Envelope, rate: number, smooth: number) {
    this.attack = 1 / Math.round(rate * p.attack)
    this.decay = 1 / Math.round(rate * p.decay)
    this.release = 1 / Math.round(rate * p.release)
    this.sustain += (p.sustain - this.sustain) * smooth
  }

  off() {
    if (this.released) return
    this.start = this.value
    this.released = true
    this.progress = 0
  }

  next() {
    if (this.released) {
      this.progress += this.release
      this.value = this.progress >= 1 - 1e-10 ? 0 : this.start * (1 - this.progress)
    } else if (this.progress < 1) {
      this.progress = Math.min(1, this.progress + this.attack)
      this.value = this.progress
    } else {
      this.progress = Math.min(2, this.progress + this.decay)
      this.value = 1 + (this.sustain - 1) * (this.progress - 1)
    }
  }
}

const tune = (osc: N5Osc) => 2 ** (osc.octave + osc.fine / 1200)

class Voice {
  readonly amp = new Envelope()
  readonly filter = new Envelope()
  readonly a = new Oscillator()
  readonly b = new Oscillator()
  readonly sub = new Oscillator()
  base = 0
  velocity = 0
  monitorPower = 0
  id = 0
  pendingOff = false
  order = 0
  age = 0
  random = 0
  lfo = 0
  drift = 0
  driftPhase = 0
  noise = 0
  gain = 0
  g = 0
  step = 0
  damping = 0
  band = 0
  low = 0
  morph = 0
  bandpass = 0
  mixFilter = false
  last = 0
  fade = 0
  offset = 0
  get level() {
    return this.amp.value * this.velocity
  }
  get released() {
    return this.pendingOff || this.amp.released
  }
}

export class N5Core {
  monitorLevel = 1
  private voices = Array.from({ length: 5 }, () => new Voice())
  private order = 0
  private smooth: number
  private mixStep: number
  private morph = 0
  private bandpass = 0
  private drift = 0
  private fadeStep: number
  private wavesA!: Float32Array[]
  private wavesB!: Float32Array[]
  private sub = bank('sine')
  private ratioA = 1
  private ratioB = 1
  private readonly rate: number
  private patch: N5Patch

  constructor(rate: number, patch: N5Patch) {
    this.rate = rate
    this.patch = patch
    this.smooth = 1 - Math.exp(-period / (rate * 0.003))
    this.mixStep = 1 - Math.exp(-1 / (rate * 0.003))
    this.fadeStep = 1 / (rate * 0.004)
    this.update(patch)
  }

  update(patch: N5Patch) {
    this.patch = patch
    this.wavesA = bank(patch.a.wave)
    this.wavesB = bank(patch.b.wave)
    this.ratioA = tune(patch.a)
    this.ratioB = tune(patch.b)
    this.morph = patch.version === 1 ? 0 : (patch.morph ?? 0)
    this.bandpass = patch.version !== 1 && patch.bandpass ? 1 : 0
    this.drift = patch.version === 1 ? 0 : (patch.drift ?? 0)
  }

  mask() {
    let active = 0
    for (let i = 0; i < 5; i++) if (this.voices[i].order) active |= 1 << i
    return active
  }

  isIdle() {
    return !this.mask()
  }

  on(id: number, pitch: number, velocity: number, monitor = false) {
    if (!Number.isFinite(pitch) || !(velocity > 0)) return
    let v = this.voices[0]
    for (const other of this.voices) {
      if (!other.order) {
        v = other
        break
      }
      if (
        other.released
          ? !v.released || other.level < v.level
          : !v.released && other.order < v.order
      )
        v = other
    }
    // Start the replacement at the preceding sample. Even successive steals
    // need only one bounded correction ramp per slot and no extra voices.
    v.offset = v.last
    v.fade = v.last ? 1 : 0
    v.id = id
    v.pendingOff = false
    v.order = ++this.order
    v.age = v.low = v.band = v.lfo = 0
    v.a.phase = v.b.phase = v.sub.phase = 0
    v.amp.value = v.filter.value = v.amp.progress = v.filter.progress = 0
    v.amp.released = v.filter.released = false
    const note = Math.max(0, Math.min(127, pitch))
    v.base = (440 * 2 ** ((note - 69) / 12)) / this.rate
    v.monitorPower = monitor ? Math.min(1.5, velocity) : 0
    v.velocity = monitor ? v.monitorPower * this.monitorLevel : Math.min(1.5, velocity)
    // Host event ids can differ between live monitoring and export.
    v.random = 0x6d2b79f5 ^ Math.round(100 * pitch)
    v.driftPhase = note * 2.4
  }

  off(id: number, minAge = 0) {
    for (const v of this.voices)
      if (v.order && v.id === id) {
        // A short tap can be stolen immediately, even during its minimum gate.
        if (v.age < minAge) {
          v.pendingOff = true
          return minAge - v.age
        }
        v.amp.off()
        v.filter.off()
        if (!v.age && !v.fade) v.order = 0
      }
    return 0
  }

  private control(v: Voice, frequency: number) {
    const p = this.patch
    const smooth = v.age ? this.smooth : 1
    // The five voices can include backing clips. Only the player's keys
    // and the edited clip follow the monitor knob, even after a silent attack.
    if (v.monitorPower) {
      const target = v.monitorPower * this.monitorLevel
      v.velocity += (target - v.velocity) * smooth
      if (Math.abs(target - v.velocity) < 1e-7) v.velocity = target
    }
    v.amp.configure(p.amp, this.rate, smooth)
    v.filter.configure(p.filter, this.rate, smooth)
    const mod = Math.sin(v.lfo) * p.lfoDepth
    v.lfo += (2 * Math.PI * period * p.lfoRate) / this.rate
    const f = v.base * (p.lfoTarget === 'pitch' ? 2 ** (mod / 12) : 1)
    // Independent slow pitch offsets, at most eight cents. Use note age
    // rather than the host clock or voice index, including when enabling mid-note.
    let a = f
    let b = f
    if (!v.age || Math.abs(v.drift - this.drift) < 1e-8) v.drift = this.drift
    else v.drift += (this.drift - v.drift) * smooth
    if (v.drift) {
      const time = (2 * Math.PI * v.age) / this.rate
      const amount = (8 * v.drift) / 1200
      a *= 2 ** (amount * Math.sin(0.13 * time + v.driftPhase))
      b *= 2 ** (amount * Math.sin(0.19 * time - v.driftPhase))
    }
    v.a.tune(this.wavesA, a * this.ratioA, p.a.level, smooth)
    v.b.tune(this.wavesB, b * this.ratioB, p.b.level, smooth)
    v.sub.tune(this.sub, a / 2, p.sub, smooth)
    v.noise += (p.noise - v.noise) * smooth
    const octaves = v.filter.value * p.envAmount + (p.lfoTarget === 'filter' ? 3 * mod : 0)
    const cutoff = Math.min(0.44, Math.max(20, frequency * 2 ** octaves) / this.rate)
    const q = 0.7 + 7 * p.resonance ** 2
    v.damping += (1 / q - v.damping) * smooth
    const target = Math.tan(Math.PI * cutoff)
    if (!v.age) v.g = target
    v.step = ((target - v.g) * smooth) / period
    v.gain += (0.175 / Math.sqrt(Math.max(1, q)) - v.gain) * smooth
    if (!v.age || Math.abs(v.morph - this.morph) < 1e-8) v.morph = this.morph
    if (!v.age || Math.abs(v.bandpass - this.bandpass) < 1e-8) v.bandpass = this.bandpass
    v.mixFilter = !!(v.morph || v.bandpass || this.morph || this.bandpass)
  }

  render(out: Float32Array, start: number, end: number, filter?: Float32Array) {
    out.fill(0, start, end)
    for (const v of this.voices) {
      if (!v.order) continue
      for (let i = start; i < end; i++) {
        if (!(v.age & (period - 1))) {
          // A constant AudioParam may have just one sample for the whole block.
          // Only the base frequency changes. Envelope and LFO still add octaves.
          const value = filter ? filter[filter.length === 1 ? 0 : i] : -1
          this.control(v, value < 0 ? this.patch.cutoff : filterHz(value))
        }
        v.age++
        v.amp.next()
        v.filter.next()
        v.random = (Math.imul(v.random, 1664525) + 1013904223) | 0
        const x =
          v.a.next(this.fadeStep) +
          v.b.next(this.fadeStep) +
          v.sub.next(this.fadeStep) +
          v.random * (v.noise / 2147483648)
        // All modes share the same two trapezoidal integrator states.
        v.g += v.step
        const band = (v.band + v.g * (x - v.low)) / (1 + v.g * (v.g + v.damping))
        const low = v.low + v.g * band
        v.band = 2 * band - v.band
        v.low = 2 * low - v.low
        let filtered = low
        if (v.mixFilter) {
          // LP + HP gives a notch with unity gain at both ends of the spectrum.
          // Smooth the two controls per sample, also when returning to a v1 patch.
          v.morph += (this.morph - v.morph) * this.mixStep
          v.bandpass += (this.bandpass - v.bandpass) * this.mixStep
          const high = x - low - v.damping * band
          const mix = 2 * v.morph
          filtered = mix < 1 ? low + mix * high : high + (2 - mix) * low
          filtered += (band - filtered) * v.bandpass
        }
        v.last = filtered * v.level * v.gain + v.offset * v.fade
        v.fade = Math.max(0, v.fade - this.fadeStep)
        out[i] += v.last
        if (v.amp.released && !v.amp.value && !v.fade) {
          v.order = 0
          break
        }
      }
    }
    for (let i = start; i < end; i++) {
      const x = out[i]
      if (Math.abs(x) > 0.8) out[i] = Math.sign(x) * (1 - 0.04 / (Math.abs(x) - 0.6))
    }
  }
}
