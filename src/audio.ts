import { masterBus, peakGain } from './master'
import { tailFrames, tailSeconds } from './levels'
import { drumGain, type PatternJob } from './pattern'
import { renderQueued } from './patternQueue'
import { generatePeaks } from '@waveform-playlist/core'
import { type Song, type Sound, groupFor, muted, drumKit, end, bound } from './music'
import { ampChain } from './amp'
import { voiceByName } from './bank'
import { automate, type Segment } from './curves'
import { rack } from './effects'
import { barLength, transpose, struckAt, type Cycle } from './music'
import { matchTempo } from './stretch'

let context: AudioContext
export function unlock() {
  context ??= new AudioContext({ latencyHint: 'interactive' })
  if (context.state !== 'running') void context.resume()
  return context
}
const decoder = new OfflineAudioContext(2, 1, 44100)
// Keep previews of an entire library from occupying hundreds of MB of RAM.
function pool(mib: number) {
  return { buffers: new Map<string | Sound, AudioBuffer>(), bytes: 0, limit: mib * 1024 * 1024 }
}
const libraryPool = pool(20)
const sequences = pool(12)
const recordingPool = pool(
  ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4) <= 2 ? 56 : 104,
)
const loading = new Map<string | Sound, Promise<AudioBuffer>>()
const byteSize = (b: AudioBuffer) => b.length * b.numberOfChannels * 4
const jobs = new WeakMap<AbortSignal, typeof loading>()
function cached(key: string | Sound, load: () => Promise<AudioBuffer>, signal?: AbortSignal) {
  const requests = signal ? (jobs.get(signal) ?? new Map<string | Sound, Promise<AudioBuffer>>()) : loading
  if (signal) jobs.set(signal, requests)
  const cache =
    typeof key === 'string' && key.startsWith('user:')
      ? recordingPool
      : typeof key === 'string' && key.startsWith('sequence:')
        ? sequences
        : libraryPool
  const { buffers } = cache
  const hit = buffers.get(key)
  if (hit) {
    buffers.delete(key)
    buffers.set(key, hit)
    return Promise.resolve(hit)
  }
  const pending = requests.get(key)
  if (pending) return pending
  const request = load()
    .then((b) => {
      if (buffers.has(key) || byteSize(b) > cache.limit) return b
      cache.bytes += byteSize(b)
      buffers.set(key, b)
      while (cache.bytes > cache.limit && buffers.size) {
        const first = buffers.keys().next().value!
        cache.bytes -= byteSize(buffers.get(first)!)
        buffers.delete(first)
      }
      return b
    })
    .finally(() => requests.delete(key))
  requests.set(key, request)
  return request
}
const personal = new WeakMap<Blob, string>()
let nextAsset = 0
function assetKey(blob: Blob) {
  let id = personal.get(blob)
  if (!id) {
    id = 'user:' + ++nextAsset
    personal.set(blob, id)
  }
  return id
}
const largeRecordings = new WeakMap<Blob, WeakRef<AudioBuffer>>()
export function decode(blob: Blob) {
  if (!blob) return Promise.reject(Error('Ljudfil saknas'))
  const recent = largeRecordings.get(blob)?.deref()
  if (recent) return Promise.resolve(recent)
  return cached(assetKey(blob), async () => {
    const data = await decoder.decodeAudioData(await blob.arrayBuffer())
    if (byteSize(data) > recordingPool.limit) largeRecordings.set(blob, new WeakRef(data))
    return data
  })
}
function sample(name: string) {
  return cached(name, async () => {
    const url = /^~\d+-\d+$/.test(name)
      ? './timbres/' + name.slice(1) + '.wav'
      : /^@[a-f0-9]{12}$/.test(name)
        ? './sounds/' + name.slice(1) + '.ogg'
        : './pack/' + encodeURIComponent(name) + '.flac'
    const r = await fetch(url)
    if (!r.ok) throw Error('Ljudfil saknas')
    return decoder.decodeAudioData(await r.arrayBuffer())
  })
}
const patternKeys = new WeakMap<Sound, string>()
export function source(s: Sound, p: Song, signal?: AbortSignal): Promise<AudioBuffer> {
  if (s.file) {
    if (p.assets[s.file]) return decode(p.assets[s.file])
    if (s.beats && s.bpm && s.bpm !== p.bpm && s.kind !== 0)
      return cached(s.file + ':' + p.bpm, async () =>
        matchTempo(await sample(s.file!), (60 * s.beats!) / p.bpm),
      )
    return sample(s.file)
  }
  if (s.sampler && !p.assets[s.sampler.file]) return Promise.reject(Error('Sampling saknas'))
  const shift = s.kind === 0 ? 0 : transpose(p)
  let signature = patternKeys.get(s)
  if (!signature) {
    signature = JSON.stringify([
      s.kind,
      s.voice,
      s.notes,
      s.beats,
      s.tone,
      s.level,
      s.drums,
      s.drumLevels,
      s.swing,
      s.sampler,
    ])
    patternKeys.set(s, signature)
  }
  const key =
    'sequence:' +
    p.bpm +
    ':' +
    shift +
    ':' +
    (s.sampler ? assetKey(p.assets[s.sampler.file]) : '') +
    signature
  return cached(
    key,
    async () => {
      const buf = await sequence(
        shift ? { ...s, notes: s.notes!.map(([x, n, l, v]) => [x, n + shift, l, v]) } : s,
        p.bpm,
        s.sampler ? await decode(p.assets[s.sampler.file]) : undefined,
        signal,
      )
      return buf
    },
    signal,
  )
}
function drumSample(s: Sound, n: number) {
  const voice = s.voice ? voiceByName.get(s.voice) : undefined
  const zone = voice?.zones.find((z) => z.root === n)
  const custom = s.drums?.[n]
  if (custom || !zone)
    return { file: custom || drumKit[n], offset: 0, gain: custom ? 0.72 : [0.28, 0.25, 0.5, 0.65, 0.95][n] }
  return { file: zone.file, offset: zone.offset, gain: zone.gain * [0.43, 0.34, 0.82, 0.9, 1.42][n] }
}
async function drumBuffer(s: Sound, n: number) {
  const { file, gain, offset } = drumSample(s, n)
  return cached('hit:' + file + ':' + offset + ':' + gain + ':' + (s.tone ?? 1), async () => {
    const src = (await sample(file)).getChannelData(0)
    const start = Math.round(offset * 44100)
    const buf = decoder.createBuffer(1, Math.min(src.length - start, 55125), 44100)
    const data = buf.getChannelData(0)
    const a = (s.tone ?? 1) === 1 ? 1 : 1 - Math.exp((-2 * Math.PI * 200 * 100 ** s.tone!) / 44100)
    let y = 0
    for (let i = 0; i < data.length; i++) {
      y += (src[start + i] - y) * a
      data[i] = y * gain * Math.min(1, i / 12, (data.length - i) / 265)
    }
    return buf
  })
}
async function sequence(sound: Sound, bpm: number, user?: AudioBuffer, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const job: PatternJob = { sound, bpm, signals: [] }
  if (user) job.signals.push(user.getChannelData(0))
  else if (sound.kind === 0) {
    const buffers = await Promise.all([0, 1, 2, 3, 4].map((n) => drumBuffer(sound, n)))
    job.signals = buffers.map((buf) => buf.getChannelData(0))
  } else {
    const voice = sound.voice ? voiceByName.get(sound.voice) : undefined
    if (voice) {
      const files: string[] = []
      job.zones = sound.notes!.map(([, n]) => {
        const zone = voice.zones.reduce((a, b) => (Math.abs(a.root - n) <= Math.abs(b.root - n) ? a : b))
        let index = files.indexOf(zone.file)
        if (index === -1) index = files.push(zone.file) - 1
        return { ...zone, index }
      })
      const buffers = await Promise.all(files.map(sample))
      job.signals = buffers.map((buf) => buf.getChannelData(0))
    }
  }
  const data = await renderQueued(job, signal)
  const buf = decoder.createBuffer(1, data.length, 44100)
  buf.copyToChannel(data, 0)
  return buf
}
const shapes = new WeakMap<AudioBuffer, Map<number, number[]>>()
export function waveform(buf: AudioBuffer, n: number) {
  const entries = shapes.get(buf) ?? new Map<number, number[]>()
  const existing = entries.get(n)
  if (existing) return existing
  const peaks = generatePeaks(buf.getChannelData(0), Math.max(1, Math.ceil(buf.length / n)), 16)
  const bins = []
  for (let i = 0; i < peaks.length; i += 2)
    bins.push(Math.max(Math.abs(peaks[i]), Math.abs(peaks[i + 1])) / 32768)
  if (entries.size >= 3) entries.delete(entries.keys().next().value!)
  entries.set(n, bins)
  shapes.set(buf, entries)
  return bins
}
// Independent note sources allow chords and simultaneous touchscreen input.
export function press(sound: Sound, p: Song, n: number, fail: () => void, velocity = 1) {
  const ac = unlock(),
    node = ac.createBufferSource(),
    gain = ac.createGain()
  let released = false,
    started = false
  const stop = () => {
    if (!started || sound.kind === 0) return
    const t = ac.currentTime + 0.07
    gain.gain.setTargetAtTime(0, t, 0.035)
    node.stop(t + 0.18)
  }
  const voice = sound.voice ? voiceByName.get(sound.voice) : undefined
  const drums = sound.kind === 0
  const pitch = drums ? n : n + transpose(p)
  const zone = voice?.zones.reduce((a, b) => (Math.abs(a.root - pitch) <= Math.abs(b.root - pitch) ? a : b))
  const key = { ...sound, notes: [[0, n, 12]] as [number, number, number][], beats: 4 }
  // Play a sample directly instead of generating a buffer for every keystroke.
  const buffer = sound.sampler
    ? decode(p.assets[sound.sampler.file])
    : drums
      ? drumBuffer(sound, n)
      : zone
        ? sample(zone.file)
        : source(key, p)
  void buffer
    .then((buf) => {
      node.buffer = buf
      let level = 0.5 * p.master * velocity
      if (drums) {
        node.connect(gain)
        level *= drumGain(sound, n) * (sound.level ?? 1)
      } else if (zone || sound.sampler) {
        const filter = ac.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = 200 * 100 ** (sound.tone ?? 1)
        node.connect(filter).connect(gain)
        level *=
          (sound.level ?? 1) * (zone?.gain ?? 1) * (sound.sampler ? 0.8 : sound.kind === 1 ? 1.12 : 0.72)
        if (sound.sampler) {
          node.playbackRate.value = 2 ** ((pitch - sound.sampler.root) / 12)
          node.loop = sound.sampler.loop
        } else if (zone) node.playbackRate.value = 2 ** ((pitch - zone.root) / 12)
      } else node.connect(gain)
      gain.gain.value = level
      gain.connect(ac.destination)
      node.start(0, drums ? 0 : (zone?.offset ?? 0))
      started = true
      if (released) stop()
    })
    .catch(fail)
  return () => {
    released = true
    stop()
  }
}
type Channel = {
  envelope: GainNode
  analysers?: AnalyserNode[]
  input: GainNode
  fx: ReturnType<typeof rack>
  gain: GainNode
  pan: StereoPannerNode
}
function mixer(ac: BaseAudioContext, p: Song) {
  const master = ac.createGain()
  const bus = p.mastering ? masterBus(ac, master) : undefined
  const output = bus?.output ?? master
  output.connect(ac.destination)
  const levels: AnalyserNode[] = []
  if (ac instanceof AudioContext) {
    const split = ac.createChannelSplitter(2)
    output.connect(split)
    for (let i = 0; i < 2; i++) {
      const analyser = ac.createAnalyser()
      analyser.fftSize = 512
      split.connect(analyser, i)
      levels.push(analyser)
    }
  }
  const channels = new Map<string, Channel>()
  for (const t of p.tracks) {
    const gain = ac.createGain(),
      pan = ac.createStereoPanner()
    const envelope = ac.createGain()
    gain.connect(envelope).connect(pan).connect(master)
    const input = ac.createGain()
    const pre = t.amp ? ampChain(ac, input, t.amp).output : input
    channels.set(t.id, { envelope, input, fx: rack(ac, pre, gain, p.bpm), gain, pan })
  }
  let project = p
  let segments: Segment[] = []
  function plan(part: Segment) {
    for (const t of project.tracks) {
      const ch = channels.get(t.id)
      if (!ch || !t.automation) continue
      automate(ch.envelope.gain, t.automation.Volym, part)
      automate(ch.pan.pan, t.automation.Panorering, part, (v) => 2 * v - 1)
      ch.fx.automate(t.effects, t.automation, part)
    }
  }
  function scheduleCurves(part: Segment) {
    segments = segments.filter((s) => s.when + (s.to - s.from) * s.beat > ac.currentTime)
    segments.push(part)
    plan(part)
  }
  function update(song: Song) {
    project = song
    bus?.update(song.mastering)
    master.gain.value = song.master * 0.6
    for (const t of song.tracks) {
      const ch = channels.get(t.id)
      if (ch) {
        ch.fx.update(t.effects)
        ch.gain.gain.value = muted(t, song) ? 0 : t.volume * (groupFor(t, song)?.volume ?? 1)
        ch.pan.pan.cancelScheduledValues(ac.currentTime)
        ch.pan.pan.setValueAtTime(t.pan, ac.currentTime)
        ch.envelope.gain.cancelScheduledValues(ac.currentTime)
        ch.envelope.gain.setValueAtTime(1, ac.currentTime)
      }
    }
    for (const s of segments) {
      const when = Math.max(ac.currentTime, s.when)
      const from = s.from + (when - s.when) / s.beat
      if (from < s.to) plan({ ...s, when, from })
    }
  }
  update(p)
  return { master, output, channels, update, levels, scheduleCurves, masterSettings: bus?.update }
}
type Mix = ReturnType<typeof mixer>
export async function prepare(p: Song, from = 0, to = Infinity, signal?: AbortSignal) {
  const entries = p.tracks.flatMap((t) =>
    t.clips.filter((c) => c.start + c.len > from && c.start < to).map((c) => ({ id: t.id, c })),
  )
  const data = new Array<{ id: string; c: (typeof entries)[number]['c']; buf: AudioBuffer }>(entries.length)
  let index = 0
  // Bound simultaneous fetch/decode operations on machines with little memory.
  await Promise.all(
    Array.from({ length: Math.min(4, entries.length) }, async () => {
      while (index < entries.length) {
        signal?.throwIfAborted()
        const i = index++,
          entry = entries[i]
        data[i] = { ...entry, buf: await source(entry.c.sound, p, signal) }
      }
    }),
  )
  return data
}
function schedule(
  ac: BaseAudioContext,
  mix: Mix,
  p: Song,
  data: Awaited<ReturnType<typeof prepare>>,
  from: number,
  when: number,
  to = Infinity,
) {
  const nodes: AudioBufferSourceNode[] = [],
    beat = 60 / p.bpm
  mix.scheduleCurves({ from, to, when, beat })
  for (const { id, c, buf } of data) {
    const skip = Math.max(0, from - c.start)
    if (skip >= c.len || c.start >= to) continue
    const node = ac.createBufferSource(),
      gain = ac.createGain()
    const t = when + Math.max(0, c.start - from) * beat,
      duration = (Math.min(c.len, to - c.start) - skip) * beat
    const ratio = c.sound.beats ? buf.duration / (c.sound.beats * beat) : 1
    node.buffer = buf
    node.loop = !!c.sound.beats
    node.playbackRate.value = ratio
    node.connect(gain).connect(mix.channels.get(id)!.input)
    const fade = Math.min(0.003, duration / 3)
    gain.gain
      .setValueAtTime(0, t)
      .linearRampToValueAtTime(1, t + fade)
      .setValueAtTime(1, t + duration - fade)
      .linearRampToValueAtTime(0, t + duration)
    const offset = (c.offset + skip) * beat * ratio
    node.start(t, node.loop ? offset % buf.duration : offset)
    node.stop(t + duration)
    nodes.push(node)
  }
  return nodes
}
let live: Mix | undefined,
  playing: AudioBufferSourceNode[] = [],
  origin = 0,
  bpm = 100,
  serial = 0
let clickBus: GainNode | undefined
let metronome: ReturnType<typeof setInterval> | undefined
let cycle: Cycle | undefined
const rawBeat = () => Math.max(0, ((context.currentTime - origin) * bpm) / 60)
export const position = (b = rawBeat()) =>
  cycle && b >= cycle.end ? cycle.start + ((b - cycle.start) % (cycle.end - cycle.start)) : b
const samples = new Float32Array(512)
export function channelPeak(id: string) {
  const channel = live?.channels.get(id)
  if (!channel) return 0
  if (!channel.analysers) {
    const split = context.createChannelSplitter(2)
    channel.pan.connect(split)
    channel.analysers = [0, 1].map((i) => {
      const analyser = context.createAnalyser()
      analyser.fftSize = samples.length
      split.connect(analyser, i)
      return analyser
    })
  }
  let peak = 0
  for (const analyser of channel.analysers) {
    analyser.getFloatTimeDomainData(samples)
    for (const value of samples) peak = Math.max(peak, Math.abs(value))
  }
  return peak
}
export function peaks() {
  return (
    live?.levels.map((a) => {
      a.getFloatTimeDomainData(samples)
      let v = 0
      for (const n of samples) v = Math.max(v, Math.abs(n))
      return Math.sqrt(v)
    }) ?? [0, 0]
  )
}
export function monitorMaster(settings: Song['mastering']) {
  live?.masterSettings?.(settings)
}
const outputDelay = (ac: AudioContext) => (ac.baseLatency || 0) + (ac.outputLatency || 0)
let preparing: { controller: AbortController; song: Song } | undefined
export function mixChange(p: Song) {
  if (preparing) preparing.song = p
  live?.update(p)
  if (clickBus) clickBus.gain.value = p.master * 0.6
}
export function halt() {
  serial++
  preparing?.controller.abort()
  preparing = undefined
  clearInterval(metronome)
  clickBus?.disconnect()
  clickBus = undefined
  for (const node of playing) node.stop()
  playing = []
  live?.channels.forEach((ch) => ch.fx.clear())
  live?.output.disconnect()
  live?.master.disconnect()
  live = undefined
}
export async function play(
  p: Song,
  from: number,
  click: boolean,
  onStart?: (delay: number) => void,
  region?: Cycle,
) {
  halt()
  const token = serial,
    ac = unlock()
  const request = (preparing = { controller: new AbortController(), song: p })
  let data: Awaited<ReturnType<typeof prepare>>
  try {
    if (ac.state !== 'running') await ac.resume()
    data = await prepare(p, region?.start ?? from, region?.end, request.controller.signal)
  } catch (e) {
    if (token !== serial) return false
    request.controller.abort()
    throw e
  } finally {
    if (preparing === request) preparing = undefined
  }
  if (token !== serial) return false
  p = request.song
  live = mixer(ac, p)
  if (click) {
    clickBus = ac.createGain()
    clickBus.gain.value = p.master * 0.6
    clickBus.connect(ac.destination)
  }
  bpm = p.bpm
  cycle = region
  const start = ac.currentTime + 0.035,
    seconds = 60 / bpm
  origin = start - from * seconds
  const step = p.meter === '6/8' ? 0.5 : 1
  let nextBeat = from
  // Schedule future passes against the audio clock, independent of animation frames.
  function pass(at: number, offset: number) {
    const nodes = schedule(ac, live!, p, data, offset, origin + at * seconds, region?.end)
    for (const node of nodes) {
      playing.push(node)
      node.onended = () => {
        const i = playing.indexOf(node)
        if (i >= 0) playing.splice(i, 1)
      }
    }
  }
  pass(from, from)
  let nextPass = region?.end ?? Infinity
  const tick = () => {
    if (!live || token !== serial) return
    const until = (ac.currentTime + (document.hidden ? 1.25 : 0.4) - origin) / seconds
    if (region) {
      const size = region.end - region.start
      // Resume at the audible offset after a throttled timer, without replaying missed attacks.
      const now = rawBeat()
      if (nextPass < now) nextPass += Math.floor((now - nextPass) / size) * size
      while (nextPass < until) {
        const late = Math.max(0, now - nextPass)
        pass(nextPass + late, region.start + late)
        nextPass += size
      }
    }
    if (!click) return
    nextBeat = Math.max(nextBeat, rawBeat())
    while (nextBeat < until) {
      const local = position(nextBeat)
      const beat = Math.ceil(local / step - 1e-7) * step
      if (region && beat >= region.end) {
        nextBeat += region.end - local + 1e-8
        continue
      }
      nextBeat += beat - local
      const t = origin + nextBeat * seconds
      if (t >= ac.currentTime) {
        const osc = ac.createOscillator(),
          v = ac.createGain()
        osc.frequency.value = beat % barLength(p) === 0 ? 1500 : 950
        v.gain.setValueAtTime(0.42, t).exponentialRampToValueAtTime(0.001, t + 0.055)
        osc.connect(v).connect(clickBus!)
        osc.start(t)
        osc.stop(t + 0.06)
      }
      nextBeat += region ? Math.min(step, region.end - beat) + 1e-8 : step
    }
  }
  if (click || region) {
    tick()
    metronome = setInterval(tick, 85)
  }
  onStart?.(Math.max(0, start - ac.currentTime) + outputDelay(ac))
  return true
}
let previewNode: AudioBufferSourceNode | undefined,
  ticket = 0
export function quiet() {
  ticket++
  previewNode?.stop()
  previewNode = undefined
}
export async function preview(sound: Sound | Sound[], p: Song, ended: () => void) {
  quiet()
  const token = ticket,
    ac = unlock(),
    buf = Array.isArray(sound) ? await renderPack(sound, p) : await source(sound, p)
  if (token !== ticket) return
  const node = (previewNode = ac.createBufferSource()),
    gain = ac.createGain()
  node.buffer = buf
  node.playbackRate.value =
    !Array.isArray(sound) && sound.beats ? (buf.duration * p.bpm) / 60 / sound.beats : 1
  gain.gain.value = 0.5 * p.master
  node.connect(gain).connect(ac.destination)
  node.onended = () => {
    if (token === ticket) ended()
  }
  node.start()
}
async function renderPack(parts: Sound[], p: Song) {
  const ac = new OfflineAudioContext(1, Math.ceil((44100 * 60 * 8) / p.bpm), 44100)
  const data = await Promise.all(parts.map((s) => source(s, p)))
  for (const buf of data) {
    const node = ac.createBufferSource(),
      gain = ac.createGain()
    gain.gain.value = 0.65
    node.buffer = buf
    node.connect(gain).connect(ac.destination)
    node.start()
  }
  return ac.startRendering()
}
// Use the audio clock for both the backing track and key timestamps.
// Drum hits are scheduled a short distance ahead so the grid stays editable.
export function editorTransport(
  p: Song,
  read: () => Sound,
  at: number,
  recording: boolean,
  countIn: boolean,
  click: boolean,
  fail: () => void,
) {
  const ac = unlock(),
    sound = read(),
    unit = 15 / p.bpm,
    total = sound.beats! * 4
  const bus = ac.createGain()
  bus.gain.value = p.master * 0.5
  bus.connect(ac.destination)
  let backing: Mix | undefined,
    timer: number | undefined,
    stopped = false,
    origin = Infinity
  const controller = new AbortController()
  const sources = new Set<AudioScheduledSourceNode>()
  function hold(node: AudioScheduledSourceNode) {
    sources.add(node)
    node.onended = () => sources.delete(node)
  }
  function stop() {
    stopped = true
    controller.abort()
    window.clearInterval(timer)
    bus.disconnect()
    backing?.output.disconnect()
    backing?.master.disconnect()
    backing?.channels.forEach((c) => c.fx.clear())
    for (const node of sources) node.stop()
    sources.clear()
  }
  const time = () => (ac.currentTime - origin) / unit
  const bank = new Map<string, AudioBuffer>()
  const key = (s: Sound, n: number) => [s.voice, s.drums?.[n], s.tone, n].join(':')
  async function load(s: Sound, n: number) {
    const id = key(s, n)
    if (!bank.has(id)) bank.set(id, await drumBuffer(s, n))
  }
  async function start() {
    if (ac.state !== 'running') await ac.resume()
    if (stopped) return
    const drums = sound.kind === 0
    const [data, buf] = await Promise.all([
      recording ? prepare(p, at, at + total / 4, controller.signal) : Promise.resolve([]),
      !drums && sound.notes!.length ? source(sound, p, controller.signal) : Promise.resolve(null),
      drums ? Promise.all([0, 1, 2, 3, 4].map((n) => load(sound, n))) : null,
    ])
    if (stopped) return
    if (recording) backing = mixer(ac, p)
    const bar = barLength(p) * 4
    const lead = recording && countIn ? bar : 0
    origin = ac.currentTime + 0.045 + lead * unit
    if (backing) schedule(ac, backing, p, data, at, origin, at + total / 4).forEach(hold)
    if (buf) {
      const node = ac.createBufferSource()
      node.buffer = buf
      node.playbackRate.value = buf.duration / (total * unit)
      node.loop = !recording
      node.connect(bus)
      node.start(origin)
      hold(node)
    }
    let next = -lead
    function tick() {
      const now = time()
      if (stopped || (recording && now >= total)) return
      const until = Math.min(recording ? total : Infinity, now + 0.115 / unit)
      next = Math.max(next, now)
      if (until <= next) return
      const part = p.meter === '6/8' ? 2 : 4
      for (let x = Math.ceil(next / part) * part; x < until; x += part) {
        if (!click && x >= 0) continue
        const t = origin + x * unit,
          osc = ac.createOscillator(),
          gain = ac.createGain()
        osc.frequency.value = x % bar === 0 ? 1450 : 920
        osc.connect(gain).connect(bus)
        gain.gain.setValueAtTime(0.42, t).exponentialRampToValueAtTime(0.001, t + 0.055)
        osc.start(t)
        osc.stop(t + 0.06)
        hold(osc)
      }
      if (drums) {
        const s = read()
        for (let i = 0; i < 5; i++) void load(s, i).catch(fail)
        for (const [x, n, , v] of s.notes!) {
          const local = struckAt(x, s) % total
          const pos = local + Math.max(0, Math.ceil((next - local) / total)) * total
          if (pos < next || pos >= until) continue
          const t = origin + pos * unit
          const hit = (buffer: AudioBuffer) => {
            if (stopped || t < ac.currentTime - 0.05) return
            const node = ac.createBufferSource(),
              gain = ac.createGain()
            node.buffer = buffer
            node.connect(gain).connect(bus)
            gain.gain.value =
              drumGain(s, n, v) * (s.level ?? 1) * (!s.voice && !s.drums?.[n] && x % 4 !== 0 ? 0.8 : 1)
            node.start(t)
            hold(node)
          }
          const buffer = bank.get(key(s, n))
          if (buffer) hit(buffer)
          else void drumBuffer(s, n).then(hit).catch(fail)
        }
      }
      next = until
    }
    tick()
    timer = window.setInterval(tick, 35)
  }
  void start().catch(() => {
    if (!stopped) {
      stop()
      fail()
    }
  })
  // Only the playback path delays the beat heard by a keyboard player.
  const noteTime = () => time() - outputDelay(ac) / unit
  return { time: recording ? noteTime : time, noteTime, stop, total }
}
export function extraSeconds(p: Song) {
  const last = end(p)
  let seconds = 0
  for (const track of p.tracks) {
    if (muted(track, p) || !track.clips.length) continue
    const stop = track.clips.reduce((max, c) => Math.max(max, c.start + c.len), 0)
    seconds = Math.max(seconds, tailSeconds(track, p.bpm) - ((last - stop) * 60) / p.bpm)
  }
  return Math.min(10, seconds)
}
export async function wav(p: Song, includeTail = true) {
  const seconds = (end(p) * 60) / p.bpm
  if (!seconds || seconds > 600) throw Error('WAV-export stöder låtar upp till 10 minuter.')
  const rate = 44100,
    minimum = Math.ceil(seconds * rate),
    extra = includeTail ? extraSeconds(p) : 0,
    ac = new OfflineAudioContext(2, minimum + Math.ceil(extra * rate), rate)
  schedule(ac, mixer(ac, p), p, await prepare(p), 0, 0)
  const buffer = await ac.startRendering()
  const gain = p.mastering?.normalize ? peakGain(buffer) : 1
  const frames = extra
    ? tailFrames([buffer.getChannelData(0), buffer.getChannelData(1)], minimum, rate, gain)
    : minimum
  if (extra && frames === buffer.length) {
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel)
      const fade = Math.min(frames - minimum, Math.ceil(rate * 0.02))
      for (let j = 0; j < fade; j++) data[frames - 1 - j] *= j / fade
    }
  }
  return encodeWav(buffer, gain, frames)
}
export function encodeWav(rendered: AudioBuffer, gain = 1, frames = rendered.length) {
  const rate = rendered.sampleRate,
    channels = rendered.numberOfChannels
  const size = frames * 2 * channels
  const data = new ArrayBuffer(size + 44),
    view = new DataView(data)
  const str = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  const u32 = (at: number, n: number) => view.setUint32(at, n, true)
  const u16 = (at: number, n: number) => view.setUint16(at, n, true)
  str(0, 'RIFF')
  u32(4, size + 36)
  str(8, 'WAVEfmt ')
  u32(16, 16)
  u16(20, 1)
  u16(22, channels)
  u32(24, rate)
  u32(28, rate * 2 * channels)
  u16(32, 2 * channels)
  u16(34, 16)
  str(36, 'data')
  u32(40, size)
  for (let ch = 0; ch < channels; ch++) {
    const samples = rendered.getChannelData(ch)
    for (let i = 0; i < frames; i++)
      view.setInt16(44 + 2 * channels * i + 2 * ch, Math.round(bound(samples[i] * gain, -1, 1) * 32767), true)
  }
  return new Blob([data], { type: 'audio/wav' })
}
