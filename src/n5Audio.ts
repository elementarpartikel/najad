import moduleURL from './n5Worklet.ts?worker&url'
import type { N5Patch } from './n5'
import { usesTrackInstrument, bound, type Clip, type Song, type Sound, transpose } from './music'

export type N5Hit = {
  at: number
  raw: number
  onset: number
  end: number
  limit: number
  period: number
  order: number
  pitch: number
  power: number
  monitor: boolean
}
export type N5Message =
  | { type: 'on'; id: number; pitch: number; power: number }
  | { type: 'off'; id: number }
  | { type: 'hits'; hits: N5Hit[] }
  | { type: 'patch'; patch: N5Patch }
  | { type: 'level'; level: number }
  | { type: 'stop' }
const loading = new WeakMap<BaseAudioContext, Promise<void>>()
const ready = new WeakSet<BaseAudioContext>()
export function loadN5(ac: BaseAudioContext) {
  const pending = loading.get(ac)
  if (pending) return pending
  if (!ac.audioWorklet)
    return Promise.reject(Error('N-5 kräver en ljudenhet på en säker adress eller localhost.'))
  const task = ac.audioWorklet.addModule(moduleURL).then(
    () => {
      ready.add(ac)
    },
    (cause) => {
      loading.delete(ac)
      throw Error('Det gick inte att ladda ljudmodulen för N-5. Kontrollera offlinestatusen.', { cause })
    },
  )
  loading.set(ac, task)
  return task
}
export const melodic = usesTrackInstrument
export const usesN5 = (p: Song) => p.tracks.some((t) => t.instrument && t.clips.some((c) => melodic(c.sound)))
export class N5Player {
  private node?: AudioWorkletNode
  private closed = false
  private key = 0
  private level = 1
  private order = 0
  private queue: N5Message[] = []
  onVoices?: (mask: number) => void
  private offline: boolean
  constructor(
    private ac: BaseAudioContext,
    private output: AudioNode,
    private patch: N5Patch,
    private fail?: () => void,
  ) {
    this.offline = ac instanceof OfflineAudioContext
    if (!this.offline) {
      if (ready.has(ac)) this.connect([])
      else
        void loadN5(ac)
          .then(() => this.connect([]))
          .catch(() => {
            if (!this.closed) fail?.()
          })
    }
  }
  private connect(hits: N5Hit[]) {
    if (this.closed) return
    const node = (this.node = new AudioWorkletNode(this.ac, 'najad-n5', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      processorOptions: { patch: this.patch, hits, report: !!this.fail },
    }))
    node.onprocessorerror = () => {
      if (!this.closed) this.fail?.()
    }
    node.port.onmessage = (e) => {
      if (!this.closed) this.onVoices?.(e.data)
    }
    node.connect(this.output)
    for (const m of this.queue) node.port.postMessage(m)
    this.queue = []
  }
  private send(m: N5Message) {
    if (this.closed) return
    if (this.node) this.node.port.postMessage(m)
    else this.queue.push(m)
  }
  get cutoff() {
    return this.node?.parameters.get('cutoff')
  }
  update(patch: N5Patch) {
    if (this.patch !== patch) {
      this.patch = patch
      this.send({ type: 'patch', patch })
    }
  }
  setLevel(level: number) {
    if (level !== this.level) {
      this.level = level
      this.send({ type: 'level', level })
    }
  }
  press(pitch: number, power: number) {
    const id = --this.key
    this.send({ type: 'on', id, pitch, power })
    return () => this.send({ type: 'off', id })
  }
  schedule(
    p: Song,
    clips: (Pick<Clip, 'start' | 'offset' | 'len' | 'sound'> & { id?: string })[],
    from: number,
    to: number,
    when: number,
    edited?: string | true,
  ) {
    const hits: N5Hit[] = []
    const rate = this.ac.sampleRate,
      frames = (60 * rate) / p.bpm,
      shift = transpose(p)
    for (const c of clips) {
      const s = c.sound
      if (!melodic(s)) continue
      const monitor = edited === true || (edited !== undefined && edited === c.id)
      const left = Math.max(c.start, from),
        right = Math.min(c.start + c.len, to)
      if (left >= right) continue
      const phase = c.offset + left - c.start,
        period = s.beats!
      const start = when * rate + (left - from) * frames,
        limit = when * rate + (right - from) * frames
      for (const [x, n, d, v = 1] of s.notes!) {
        if (!v) continue
        const local = x / 4,
          stop = Math.min(period, (x + d) / 4)
        const cycle = Math.floor((phase - stop + 1e-8) / period) + 1
        const raw = start + (local + cycle * period - phase) * frames
        const end = start + (stop + cycle * period - phase) * frames
        if (Math.round(raw) >= Math.round(limit) || end <= start || stop <= local) continue
        hits.push({
          raw,
          // Seeking restarts sustained notes together. Keep their ages relative
          // to the audible start of each clip, including a trimmed first cycle.
          onset: Math.round(Math.max(raw, start + (c.start - left) * frames)),
          at: Math.max(start, raw),
          end,
          limit,
          period: period * frames,
          order: this.order++,
          pitch: bound(n + shift, 0, 127),
          monitor,
          power: monitor ? v : v * (s.level ?? 1),
        })
      }
    }
    if (!hits.length) return
    if (this.offline && !this.node) this.connect(hits)
    else this.send({ type: 'hits', hits })
  }
  close() {
    this.send({ type: 'stop' })
    this.closed = true
    this.queue = []
    this.node?.disconnect()
    this.node?.port.close()
    this.onVoices = undefined
  }
}
