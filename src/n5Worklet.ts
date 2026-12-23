import { N5Effects } from './n5Effects'
import { N5Core } from './n5Core'
import type { N5Patch } from './n5'
import type { N5Message, N5Hit } from './n5Audio'

declare const currentFrame: number
declare const sampleRate: number
declare class AudioWorkletProcessor {
  port: MessagePort
}
declare function registerProcessor(name: string, processor: typeof N5Processor): void

type Event = N5Hit | { at: number; id: number }
function before(a: Event, b: Event) {
  const delta = Math.round(a.at) - Math.round(b.at)
  if (delta) return delta < 0
  if ('id' in a) return !('id' in b) || a.id < b.id
  if ('id' in b) return false
  return a.onset === b.onset ? a.order < b.order : a.onset < b.onset
}

// The heap contains only the next occurrence of each repeated note and its
// pending release. Live key presses never have to wait behind a whole song.
class N5Processor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    // -1 leaves the patch in control. Zero is a valid curve value (40 Hz).
    return [{ name: 'cutoff', minValue: -1, maxValue: 1, defaultValue: -1 }]
  }
  private engine: N5Core
  private patch: N5Patch
  private effects?: N5Effects
  private heap: Event[] = []
  private serial = 0
  private mask = 0
  private stopped = false
  private report: boolean
  constructor({
    processorOptions: o,
  }: {
    processorOptions: { patch: N5Patch; hits: N5Hit[]; report: boolean }
  }) {
    super()
    this.patch = o.patch
    if (o.patch.chorus || o.patch.room) this.effects = new N5Effects(sampleRate, o.patch)
    this.engine = new N5Core(sampleRate, o.patch)
    this.report = o.report
    for (const hit of o.hits) this.push(hit)
    this.port.onmessage = ({ data: m }: { data: N5Message }) => {
      switch (m.type) {
        case 'patch':
          if (!this.effects && (m.patch.chorus || m.patch.room))
            this.effects = new N5Effects(sampleRate, this.patch, !this.engine.isIdle())
          this.patch = m.patch
          this.engine.update(m.patch)
          break
        case 'level':
          this.engine.monitorLevel = m.level
          break
        case 'on':
          this.engine.on(m.id, m.pitch, m.power, true)
          break
        case 'off': {
          // Both live messages can arrive before the first render quantum.
          // Count samples actually played, leaving scheduled releases exact.
          const wait = this.engine.off(m.id, Math.round(sampleRate * 0.005))
          if (wait) this.push({ id: m.id, at: currentFrame + wait })
          break
        }
        case 'hits':
          for (const hit of m.hits) this.push(hit)
          break
        case 'stop':
          this.stopped = true
          this.port.close()
      }
    }
  }
  private push(event: Event) {
    const q = this.heap
    let i = q.length
    while (i) {
      const parent = (i - 1) >> 1
      if (!before(event, q[parent])) break
      q[i] = q[parent]
      i = parent
    }
    q[i] = event
  }
  private pop() {
    const q = this.heap,
      first = q[0],
      last = q.pop()!
    if (q.length) {
      let i = 0
      while (2 * i + 1 < q.length) {
        let j = i * 2 + 1
        if (j + 1 < q.length && before(q[j + 1], q[j])) j++
        if (!before(q[j], last)) break
        q[i] = q[j]
        i = j
      }
      q[i] = last
    }
    if ('id' in first) {
      this.engine.off(first.id)
      return
    }
    const id = ++this.serial
    this.engine.on(id, first.pitch, first.power, first.monitor)
    this.push({ id, at: Math.max(first.at + 1, Math.min(first.limit, first.end)) })
    first.raw += first.period
    first.end += first.period
    first.at = first.raw
    first.onset = Math.round(first.raw)
    if (Math.round(first.at) < Math.round(first.limit)) this.push(first)
  }
  process(_inputs: Float32Array[][], outputs: Float32Array[][], params: { cutoff: Float32Array }) {
    if (this.stopped) return false
    const out = outputs[0][0]
    let i = 0
    while (i < out.length) {
      const next = this.heap[0]
      const end = next ? Math.min(out.length, Math.round(next.at) - currentFrame) : out.length
      if (end > i) {
        if (!this.engine.isIdle()) this.engine.render(out, i, end, params.cutoff)
        i = end
      } else this.pop()
    }
    if (this.effects && !this.effects.process(out, this.patch)) this.effects = undefined
    if (this.report && this.engine.mask() !== this.mask) {
      this.mask = this.engine.mask()
      this.port.postMessage(this.mask)
    }
    return true
  }
}
registerProcessor('najad-n5', N5Processor)
