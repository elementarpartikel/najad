import type { N5Patch } from './n5'

// One mono send per instrument after the five voices, before the track mixer.
// No clock, randomness or dependence on render block size.
class Reflection {
  private memory: Float32Array
  private index = 0
  private low = 0
  private feedback: number
  constructor(rate: number, seconds: number) {
    this.memory = new Float32Array(Math.round(rate * seconds))
    this.feedback = 0.001 ** (seconds / 1.15)
  }
  next(x: number) {
    const y = this.memory[this.index]
    this.low += 0.62 * (y - this.low)
    this.memory[this.index] = x + this.low * this.feedback
    if (++this.index === this.memory.length) this.index = 0
    return y
  }
}

export class N5Effects {
  private delay: Float32Array
  private phase = 0
  private index = 0
  private lines: Reflection[]
  private chorus: number
  private room: number
  private remaining = 0
  private smooth: number
  private step: number
  private rate: number
  constructor(rate: number, p: N5Patch, playing = false) {
    this.rate = rate
    if (playing) this.remaining = rate * 2
    this.delay = new Float32Array(Math.ceil(rate * 0.024))
    this.lines = [0.0297, 0.0371, 0.0411, 0.0437].map((d) => new Reflection(rate, d))
    this.smooth = 1 - Math.exp(-1 / (0.009 * rate))
    this.step = (2 * Math.PI * 0.51) / rate
    this.room = p.room ?? 0
    this.chorus = p.chorus ?? 0
  }

  process(out: Float32Array, p: N5Patch) {
    const chorus = p.chorus ?? 0,
      room = p.room ?? 0
    if (!this.remaining) {
      this.chorus = chorus
      this.room = room
    }
    const delay = this.delay,
      size = delay.length
    for (let i = 0; i < out.length; i++) {
      const dry = out[i]
      if (dry) this.remaining = this.rate * 2
      else if (this.remaining > 0) this.remaining--
      else continue
      this.chorus += (chorus - this.chorus) * this.smooth
      this.room += (room - this.room) * this.smooth
      // Fractional tap. Start modulation at first signal, also for offline rendering.
      const tap = this.index + size - this.rate * (0.016 + 0.003 * Math.sin(this.phase))
      this.phase += this.step
      if (this.phase >= 2 * Math.PI) this.phase -= 2 * Math.PI
      const whole = Math.floor(tap)
      const k = whole >= size ? whole - size : whole
      const value = delay[k] + (tap - whole) * (delay[k + 1 === size ? 0 : k + 1] - delay[k])
      delay[this.index] = dry
      if (++this.index === size) this.index = 0
      const x = dry + this.chorus * (0.43 * value - 0.19 * dry)
      const lines = this.lines
      const wet = lines[0].next(x) + lines[1].next(x) - lines[2].next(x) - lines[3].next(x)
      const y = x + this.room * (wet * 0.19 - x * 0.18)
      out[i] = Math.max(-1, Math.min(1, y))
    }
    return !!(this.remaining || chorus || room)
  }
}
