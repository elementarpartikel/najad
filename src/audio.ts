import { n5Tail } from './n5'
import { N5Player, loadN5, melodic, usesN5 } from './n5Audio'
export type KeyInput = () => AudioNode | N5Player
import { classicVoice, patchVoice } from './live'
import { masterBus, peakGain } from './master'
import { tailFrames, tailSeconds } from './levels'
import { drumGain, stereoKit, toneCoefficient, type PatternJob } from './pattern'
import { renderQueued, stretchQueued } from './patternQueue'
import { generatePeaks } from '@waveform-playlist/core'
import { type Clip, type Song, type Sound, type Track, groupFor, muted, drumKit, end, bound } from './music'
import { ampChain } from './amp'
import { voiceByName } from './bank'
import { automate, valueAt, type Segment } from './curves'
import { rack } from './effects'
import { connectSum, sharedFx, sharedTail } from './sharedFx'
import { barLength, transpose, struckAt, type Cycle } from './music'
import { drumSource } from './drumSources'
import { loopKey, loopShift } from './loopKey'
import { sameSynth } from './synth'
import { mixAt, mixCorners } from './clipMix'

let context: AudioContext
export function device() {
  if (!context || context.state === 'closed') context = new AudioContext({ latencyHint: 'interactive' })
  return context
}
export function unlock() {
  const ac = device()
  if (ac.state !== 'running') void ac.resume().catch(() => {})
  return ac
}
// A suspended device may reject resume(), never settle, or stay suspended.
// In particular, starting a buffer source is not proof of working audio.
export async function runningDevice(ac = device()) {
  if (ac.state !== 'running') {
    let timer: number | undefined
    try {
      await Promise.race([
        ac.resume(),
        new Promise<void>((_, reject) => {
          timer = window.setTimeout(() => reject(Error('Ljudenheten svarade inte.')), 6000)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  if (ac.state !== 'running') throw Error('Ljudenheten är pausad.')
  return ac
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
function lookup({ buffers }: ReturnType<typeof pool>, key: string | Sound) {
  const hit = buffers.get(key)
  if (hit) {
    buffers.delete(key)
    buffers.set(key, hit)
  }
  return hit
}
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
  const hit = lookup(cache, key)
  if (hit) return Promise.resolve(hit)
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
// Preserve the original CC0 files on disk. A few have non-zero DC and
// abrupt boundaries. Filter once on decode, with one shared gain for stereo.
function conditionHit(buf: AudioBuffer) {
  const rate = buf.sampleRate
  const a = Math.exp((-2 * Math.PI * 12) / rate)
  let peak = 0
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const data = buf.getChannelData(ch)
    let prev = 0,
      y = 0
    for (let i = 0; i < data.length; i++) {
      y = data[i] - prev + a * y
      prev = data[i]
      data[i] = y * Math.min(1, i / 22, (data.length - 1 - i) / 44)
      peak = Math.max(peak, Math.abs(data[i]))
    }
  }
  if (peak > 0.9)
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const data = buf.getChannelData(ch)
      for (let i = 0; i < data.length; i++) data[i] *= 0.9 / peak
    }
  return buf
}
function sample(name: string, signal?: AbortSignal) {
  // Share completed audio globally, but never let a cancelled fetch block
  // the next audition of the same loop or instrument.
  return cached(name, load, signal)
  async function load() {
    const sonic = /^sonic:[a-z0-9_]+$/.test(name)
    const url = sonic
      ? './sonic/' + name.slice(6) + '.flac'
      : /^~\d+-\d+$/.test(name)
        ? './timbres/' + name.slice(1) + '.wav'
        : /^@[a-f0-9]{12}$/.test(name)
          ? './sounds/' + name.slice(1) + '.ogg'
          : './pack/' + encodeURIComponent(name) + '.flac'
    try {
      const r = await fetch(url, { signal })
      if (!r.ok) throw Error('Ljudfil saknas')
      const bytes = await r.arrayBuffer()
      signal?.throwIfAborted()
      const buf = await decoder.decodeAudioData(bytes)
      signal?.throwIfAborted()
      return sonic ? conditionHit(buf) : buf
    } catch (error) {
      signal?.throwIfAborted()
      // A decode failure can also mean low memory. Let the worker check the bytes first.
      navigator.serviceWorker?.controller?.postMessage({ verifySound: new URL(url, document.baseURI).href })
      throw error
    }
  }
}
const patternKeys = new WeakMap<Sound, string>()
function patternKey(s: Sound) {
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
      s.drumPan,
      s.swing,
      s.sampler,
      s.synth,
    ])
    patternKeys.set(s, signature)
  }
  return signature
}
// Both prepare() and source() must group the same versions of a loop.
// Older projects used speed for FX, including wet takes of pitched loops.
function loopPlan(s: Sound, p: Song) {
  const keyed = s.loopPitch !== undefined && !!loopKey(s)
  const pitch = keyed ? loopShift(s, p) : 0
  const seconds =
    s.beats && (pitch || (s.bpm && s.bpm !== p.bpm && s.kind !== 0 && (!s.fx || keyed)))
      ? (60 * s.beats) / p.bpm
      : 0
  return { seconds, pitch, key: seconds ? s.file + ':' + seconds + ':' + pitch : s.file! }
}
export function source(s: Sound, p: Song, signal?: AbortSignal): Promise<AudioBuffer> {
  // Only an audition owns its downloads. Editor playback, warmup and live
  // keys can all be waiting for the same sample when a transport stops.
  const fetchSignal = signal === previewJob?.controller.signal ? signal : undefined
  if (s.file) {
    if (p.assets[s.file]) return decode(p.assets[s.file])
    const { seconds, pitch, key } = loopPlan(s, p)
    if (seconds)
      return cached(
        key,
        async () => stretchQueued(await sample(s.file!, fetchSignal), seconds, signal, pitch),
        signal,
      )
    return sample(s.file, fetchSignal)
  }
  if (s.sampler && !p.assets[s.sampler.file]) return Promise.reject(Error('Sampling saknas'))
  const shift = s.kind === 0 ? 0 : transpose(p)
  let kitAssets = ''
  for (const id of s.drums ?? []) {
    if (!id.startsWith('user-')) continue
    const blob = p.assets[drumSource(id).file]
    if (!blob) return Promise.reject(Error('Eget trumljud saknas'))
    kitAssets += assetKey(blob) + '|'
  }
  const barSteps = barLength(p) * 4
  const key =
    'sequence:' +
    p.bpm +
    ':' +
    shift +
    ':' +
    (s.sampler ? assetKey(p.assets[s.sampler.file]) : '') +
    (s.swing ? barSteps + ':' : '') +
    kitAssets +
    patternKey(s)
  return cached(
    key,
    async () => {
      const buf = await sequence(
        shift ? { ...s, notes: s.notes!.map(([x, n, l, v]) => [x, bound(n + shift, 0, 127), l, v]) } : s,
        p.bpm,
        barSteps,
        p.assets,
        s.sampler ? await decode(p.assets[s.sampler.file]) : undefined,
        signal,
        fetchSignal,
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
  return {
    file: zone.file,
    offset: zone.offset,
    gain: zone.file.startsWith('sonic:') ? zone.gain : zone.gain * [0.43, 0.34, 0.82, 0.9, 1.42][n],
  }
}
// Only rendered clips bake in tone. Live keys and the transport share the
// unfiltered hit even when the timbre slider moves between two strikes.
function drumBuffer(s: Sound, n: number, assets: Song['assets'], tone = 1, signal?: AbortSignal) {
  const { file, gain, offset } = drumSample(s, n)
  const view = file.startsWith('user-') ? drumSource(file) : undefined
  const own = view && assets[view.file]
  if (!own && view) return Promise.reject(Error('Eget trumljud saknas'))
  const key = 'hit:' + (own ? assetKey(own) + ':' : '') + file + ':' + offset + ':' + gain + ':' + tone
  return (
    lookup(libraryPool, key) ??
    cached(
      key,
      async () => {
        const buffer = own ? await decode(own) : await sample(file, signal)
        const src = buffer.getChannelData(0)
        const right =
          (own || file.startsWith('sonic:')) && buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null
        const start = view?.start ?? Math.round(offset * 44100)
        if (start >= src.length) throw Error('Trumljudet börjar efter ljudfilens slut')
        const buf = decoder.createBuffer(1, Math.min(src.length - start, view?.frames ?? 55125), 44100)
        const data = buf.getChannelData(0)
        const a = toneCoefficient(tone)
        let y = 0
        for (let i = 0; i < data.length; i++) {
          const value = right ? (src[start + i] + right[start + i]) / 2 : src[start + i]
          y += (value - y) * a
          data[i] = y * gain * Math.min(1, i / 12, (data.length - i) / 265)
        }
        return buf
      },
      signal,
    )
  )
}
async function sequence(
  sound: Sound,
  bpm: number,
  barSteps: number,
  assets: Song['assets'],
  user?: AudioBuffer,
  signal?: AbortSignal,
  fetchSignal?: AbortSignal,
) {
  signal?.throwIfAborted()
  const job: PatternJob = { sound, bpm, barSteps, signals: [] }
  if (user) job.signals.push(user.getChannelData(0))
  else if (sound.kind === 0) {
    const buffers = await Promise.all(
      [0, 1, 2, 3, 4].map((n) => drumBuffer(sound, n, assets, sound.tone, fetchSignal)),
    )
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
      const buffers = await Promise.all(files.map((file) => sample(file, fetchSignal)))
      job.signals = buffers.map((buf) => buf.getChannelData(0))
    }
  }
  const data = await renderQueued(job, signal)
  const channels = stereoKit(sound) ? 2 : 1
  const frames = data.length / channels
  const buf = decoder.createBuffer(channels, frames, 44100)
  for (let ch = 0; ch < channels; ch++) buf.copyToChannel(data.subarray(ch * frames, (ch + 1) * frames), ch)
  return buf
}
const shapes = new WeakMap<AudioBuffer, Map<number, number[]>>()
export function waveform(buf: AudioBuffer, n: number) {
  const entries = shapes.get(buf) ?? new Map<number, number[]>()
  const existing = entries.get(n)
  if (existing) return existing
  const width = Math.max(1, Math.ceil(buf.length / n))
  const bins: number[] = []
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const peaks = generatePeaks(buf.getChannelData(ch), width, 16)
    for (let i = 0; i < peaks.length; i += 2)
      bins[i / 2] = Math.max(bins[i / 2] ?? 0, Math.abs(peaks[i]) / 32768, Math.abs(peaks[i + 1]) / 32768)
  }
  if (entries.size >= 3) entries.delete(entries.keys().next().value!)
  entries.set(n, bins)
  shapes.set(buf, entries)
  return bins
}
function timbreFilter(ac: BaseAudioContext, tone = 1) {
  const a = toneCoefficient(tone, ac.sampleRate)
  return a === 1 ? ac.createGain() : ac.createIIRFilter([a], [1, a - 1])
}
// An IIRFilterNode can take longer to construct than the rest of a chord.
// Sum live synth voices before this linear filter just as the worker does.
const patchOutput = new WeakMap<AudioNode, { tone: number; filter: AudioNode }>()
function patchBus(ac: AudioContext, tone = 1, output: AudioNode = ac.destination) {
  if (tone === 1) return output
  const current = patchOutput.get(output)
  if (current?.tone === tone) return current.filter
  const filter = timbreFilter(ac, tone)
  filter.connect(output)
  patchOutput.set(output, { tone, filter })
  return filter
}
// The preview bus sends a centred mono hit at unity to both speakers.
// Compensate for the equal-power centre of a StereoPanner on that bus.
function panHit(ac: AudioContext, source: AudioNode, gain: GainNode, pan = 0) {
  if (!pan) {
    source.connect(gain)
    return 1
  }
  const panner = ac.createStereoPanner()
  panner.pan.value = pan
  source.connect(panner).connect(gain)
  return Math.SQRT2
}
// Editor-only preparation uses the existing LRU and the same in-flight requests
// as press(). Do not leave a trail of queued samples after changing instruments.
let warming = 0
let backlog: (() => Promise<AudioBuffer> | AudioBuffer)[] = []
function feedWarmup() {
  while (warming < 2 && backlog.length) {
    const next = backlog.shift()!
    warming++
    // A speculative failure is retried and reported on a real press.
    void Promise.resolve()
      .then(next)
      .catch(() => {})
      .finally(() => {
        warming--
        feedWarmup()
      })
  }
}
// Compressed excerpts can reference a long recording even in a small file.
function smallWav(asset?: Blob) {
  return asset?.type === 'audio/wav' && asset.size <= 2 * 1024 * 1024
}
let instrumentSession = 0
let selectedInstrument = ''
export function warmInstrument(sound: Sound, p: Song, base: number) {
  const identity = JSON.stringify([sound.kind, sound.voice, sound.sampler?.file, sound.synth])
  if (identity !== selectedInstrument) {
    selectedInstrument = identity
    instrumentSession++
  }
  // The dialog opens in a user gesture. Some browsers still need the first key.
  try {
    unlock()
  } catch {
    // press() reports a missing device without blocking editing.
  }
  const queue: typeof backlog = []
  if (sound.sampler) {
    const asset = p.assets[sound.sampler.file]
    if (smallWav(asset)) queue.push(() => decode(asset))
  } else if (sound.kind === 0) {
    for (const n of [4, 3, 1, 2, 0]) {
      selectDrum(sound, n)
      const file = drumSample(sound, n).file
      if (file.startsWith('user-') && !smallWav(p.assets[drumSource(file).file])) continue
      queue.push(() => drumBuffer(sound, n, p.assets))
    }
  } else {
    const voice = sound.voice ? voiceByName.get(sound.voice) : undefined
    if (voice) {
      const center = base + transpose(p) + 12
      const zones = [...voice.zones].sort((a, b) => Math.abs(a.root - center) - Math.abs(b.root - center))
      for (const file of new Set(zones.map((z) => z.file))) {
        if (queue.length === 5) break
        queue.push(() => sample(file))
      }
    }
  }
  backlog = queue
  feedWarmup()
  return () => {
    queue.length = 0
  }
}

// Independent voices allow chords and simultaneous touchscreen input. Bound
// polyphony even with a sustain pedal and fast changes of octave.
let keySession = 0
// Prefer retiring a fading note to cutting a key that is still held.
const sounding = new Set<() => void>()
const fading = new Set<() => void>()
function stopKeys() {
  keySession++
  for (const stop of sounding) stop()
}
// Row selection can change while an audition is waiting for its sample.
const drumKey = (s: Sound, n: number) => [s.voice, s.drums?.[n], n].join(':')
const latestDrum = new Map<number, { key: string }>()
function selectDrum(s: Sound, n: number) {
  const key = drumKey(s, n)
  const previous = latestDrum.get(n)
  // Repeated strikes share the selection, returning to it after a change does not.
  if (previous?.key === key) return previous
  const row = { key }
  latestDrum.set(n, row)
  return row
}
export function press(sound: Sound, p: Song, n: number, fail: () => void, velocity = 1, input?: KeyInput) {
  const token = keySession
  const instrument = instrumentSession
  const drums = sound.kind === 0
  const row = drums ? selectDrum(sound, n) : undefined
  const pitch = drums ? n : bound(n + transpose(p), 0, 127)
  const voice = !sound.sampler && !drums && sound.voice ? voiceByName.get(sound.voice) : undefined
  const zone = voice?.zones.reduce((a, b) => (Math.abs(a.root - pitch) <= Math.abs(b.root - pitch) ? a : b))
  let released = false
  let release: (() => void) | undefined
  const current = () =>
    token === keySession && instrument === instrumentSession && (!row || latestDrum.get(n) === row)
  function report() {
    if (current()) fail()
  }
  try {
    const ac = device()
    const output = input?.()
    if (output instanceof N5Player) {
      if (ac.state !== 'running') void runningDevice(ac).catch(report)
      output.setLevel(sound.level ?? 1)
      return output.press(pitch, velocity)
    }
    const asset = sound.sampler && p.assets[sound.sampler.file]
    if (sound.sampler && !asset) throw Error('Sampling saknas')
    const buffer = asset
      ? (lookup(recordingPool, assetKey(asset)) ?? largeRecordings.get(asset)?.deref() ?? decode(asset))
      : drums
        ? drumBuffer(sound, n, p.assets)
        : zone
          ? (lookup(libraryPool, zone.file) ?? sample(zone.file))
          : undefined
    const start = (buf?: AudioBuffer) => {
      if (released || !current()) return
      if (ac.state !== 'running') return report()
      const gain = ac.createGain()
      let level = (output ? 1 : 0.5 * p.master) * velocity * (sound.level ?? 1)
      let sources: AudioScheduledSourceNode[]
      let noteOff: ((now: number) => void) | undefined
      let tail = sound.sampler ? 0.04 : sound.kind === 2 || sound.kind === 8 ? 0.23 : 0.14
      if (buf) {
        const node = ac.createBufferSource()
        node.buffer = buf
        sources = [node]
        if (drums) {
          const hit = (sound.tone ?? 1) === 1 ? node : node.connect(timbreFilter(ac, sound.tone))
          level *= panHit(ac, hit, gain, sound.drumPan?.[n]) * drumGain(sound, n)
        } else {
          // Pattern synthesis reads channel zero of an instrument sample.
          // Keep the original stereo buffer for ordinary audio clips.
          const mono = output && buf.numberOfChannels > 1 ? node.connect(ac.createChannelSplitter(1)) : node
          mono.connect(timbreFilter(ac, sound.tone)).connect(gain)
          level *= sound.sampler ? 0.8 : zone!.gain * (sound.kind === 1 ? 1.12 : 0.72)
          node.playbackRate.value = 2 ** ((pitch - (sound.sampler?.root ?? zone!.root)) / 12)
          node.loop = sound.sampler?.loop ?? false
        }
        gain.gain.value = level
        gain.connect(output ?? ac.destination)
        node.start(0, zone?.offset ?? 0)
      } else if (sound.synth) {
        gain.gain.value = level
        gain.connect(patchBus(ac, sound.tone, output))
        const synth = patchVoice(ac, sound.synth, pitch, gain)
        sources = synth.sources
        tail = synth.tail
        noteOff = synth.release
      } else {
        const filter = timbreFilter(ac, sound.tone)
        filter.connect(gain)
        gain.gain.value = level
        gain.connect(output ?? ac.destination)
        const synth = classicVoice(ac, sound.kind, pitch, filter)
        sources = synth.sources
        tail = synth.tail
      }
      let end = Infinity
      function fade(duration: number, releaseEnvelope?: (now: number) => void) {
        const at = ac.currentTime
        if (at + duration >= end) return
        end = at + duration
        if (releaseEnvelope) releaseEnvelope(at)
        else gain.gain.setTargetAtTime(0, at, duration / 6)
        for (const node of sources) node.stop(end)
      }
      const forget = () => {
        sounding.delete(cut)
        fading.delete(cut)
      }
      const cut = () => {
        forget()
        fade(0.012)
      }
      sources[0].onended = () => {
        forget()
        end = 0
      }
      if (sounding.size >= 32) {
        const retire = fading.values().next().value ?? sounding.values().next().value!
        retire()
      }
      sounding.add(cut)
      if (!drums)
        release = () => {
          if (sounding.has(cut)) fading.add(cut)
          fade(tail, noteOff)
        }
    }
    // A cache hit on an active context must start before any UI work or
    // Promise callbacks. Cold sounds still check note-off and dialog lifetime.
    if (ac.state !== 'running') {
      void Promise.all([buffer, runningDevice(ac)])
        .then(([b]) => start(b))
        .catch(report)
    } else if (buffer instanceof Promise) void buffer.then(start).catch(report)
    else start(buffer)
  } catch {
    report()
  }
  return () => {
    // Pad release never silences a one-shot, even while decoding. Explicit
    // stop, instrument changes and row replacements still invalidate current().
    if (drums) return
    released = true
    release?.()
  }
}
// The equal-power calculation in renderPattern sends a centred hit to
// each speaker at 1/sqrt(2). Feed the rack at the original mono level.
export const clipGain = (sound: Sound) => (stereoKit(sound) ? Math.SQRT2 : 1)
// Stereo panning needs a position-dependent correction to match the mono
// pan law. Recordings that are already stereo must never get that correction.
const kitCurve = Float32Array.from(
  { length: 1025 },
  (_, i) => 0.5 / Math.cos(((1 - Math.abs(i / 512 - 1)) * Math.PI) / 4),
)
function trackPan(ac: BaseAudioContext, input: GainNode, liveMono: boolean, splitKit: boolean) {
  const pan = ac.createStereoPanner()
  input.connect(pan)
  if (splitKit) {
    // Keep the correction valid after the last stereo clip has ended.
    pan.channelCountMode = 'explicit'
    const position = ac.createConstantSource(),
      curve = ac.createWaveShaper()
    const dry = ac.createGain(),
      stereo = ac.createGain(),
      output = ac.createGain()
    const normalized = ac.createGain()
    normalized.gain.value = 0
    curve.curve = kitCurve
    position.offset.value = 0
    position.connect(pan.pan)
    position.connect(curve).connect(normalized.gain)
    position.start()
    pan.connect(normalized).connect(dry).connect(output)
    pan.connect(stereo).connect(output)
    let active: boolean | undefined
    function update(next: boolean, now: number) {
      if (next === active) return
      // Stereo effects already upmix mono. Keep the existing level there.
      if (active === undefined) {
        dry.gain.value = next ? 0 : 1
        stereo.gain.value = next ? 1 : 0
      } else {
        dry.gain.setTargetAtTime(next ? 0 : 1, now, 0.008)
        stereo.gain.setTargetAtTime(next ? 1 : 0, now, 0.008)
      }
      active = next
    }
    return {
      output,
      params: [position.offset],
      update,
      clear: () => position.stop(),
    }
  }
  const params = [pan.pan]
  if (!liveMono) return { output: pan, params }
  const output = ac.createGain()
  pan.connect(output)
  let previous: boolean | undefined
  let blend: { mono: GainNode; stereo: GainNode; active: boolean } | undefined
  function update(active: boolean, now: number, hasStereo: boolean) {
    if (!blend && hasStereo) {
      // Reverb and compression can turn mono into stereo. Downmix before
      // panning, so the dry level follows the same curve even at the edges.
      const monoPan = ac.createStereoPanner()
      monoPan.channelCount = 1
      // Retain both curves even if Reverb is removed from the rack entirely.
      pan.channelCountMode = 'explicit'
      params.push(monoPan.pan)
      const mono = ac.createGain(),
        stereo = ac.createGain()
      const initial = previous ?? active
      mono.gain.value = initial ? 0 : 1
      stereo.gain.value = initial ? 1 : 0
      pan.disconnect(output)
      pan.connect(stereo).connect(output)
      input.connect(monoPan).connect(mono).connect(output)
      blend = { mono, stereo, active: initial }
    }
    previous = active
    if (blend && blend.active !== active) {
      blend.active = active
      blend.mono.gain.setTargetAtTime(active ? 0 : 1, now, 0.008)
      blend.stereo.gain.setTargetAtTime(active ? 1 : 0, now, 0.008)
    }
  }
  return { output, params, update }
}
function clearChannel(ch: Channel) {
  for (const path of ch.paths) {
    path.fx.clear()
    path.pan.clear?.()
  }
}
type SignalPath = {
  envelope: GainNode
  input: GainNode
  fx: ReturnType<typeof rack>
  gain: GainNode
  pan: ReturnType<typeof trackPan>
}
type Channel = {
  previous?: Track
  analysers?: AnalyserNode[]
  paths: SignalPath[]
  output: AudioNode
}
type InstrumentChannel = {
  id: string
  drums: boolean
  sampler?: boolean
  player?: N5Player
  fail?: () => void
}
function mixer(
  ac: BaseAudioContext,
  p: Song,
  data: Awaited<ReturnType<typeof prepare>>,
  instrument?: InstrumentChannel,
) {
  const stereoTracks = new Set<string>(),
    monoTracks = new Set<string>(),
    pannedKits = new Set<string>()
  for (const { id, c, buf } of data) {
    if (buf.numberOfChannels === 1) monoTracks.add(id)
    else if (stereoKit(c.sound)) pannedKits.add(id)
    else stereoTracks.add(id)
  }
  if (instrument) {
    monoTracks.add(instrument.id)
    if (instrument.drums) pannedKits.add(instrument.id)
  }
  for (const t of p.tracks) if (t.instrument) monoTracks.add(t.id)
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
  function path(t: Track, stereo: boolean, splitKit: boolean): SignalPath {
    const liveMono = ac instanceof AudioContext && !stereo && !splitKit
    const gain = ac.createGain(),
      envelope = ac.createGain()
    gain.connect(envelope)
    const input = ac.createGain()
    const pan = trackPan(ac, envelope, liveMono, splitKit)
    const pre = t.amp ? ampChain(ac, input, t.amp).output : input
    return { envelope, input, fx: rack(ac, pre, gain, p.bpm, liveMono), gain, pan }
  }
  for (const t of p.tracks) {
    const stereo = stereoTracks.has(t.id)
    const kit = pannedKits.has(t.id)
    const mixed = stereo && (monoTracks.has(t.id) || kit)
    // Native stereo and equal-power sources need different pan laws AFTER
    // distortion and delay. Only duplicate processors when both are audible.
    const first = path(t, stereo && !mixed, kit)
    const paths = [first]
    let output: AudioNode = first.pan.output
    if (mixed) {
      paths.push(path(t, true, false))
      output = ac.createGain()
      for (const signal of paths) signal.pan.output.connect(output)
    }
    channels.set(t.id, { paths, output })
  }
  const shared = sharedFx(ac, master, channels)
  function input(id: string, stereo = false) {
    const paths = channels.get(id)!.paths
    return ((stereo && paths[1]) || paths[0]).input
  }
  const players = new Map<string, N5Player>()
  for (const t of p.tracks) {
    if (!t.instrument) continue
    const here = instrument?.id === t.id && !instrument.drums && !instrument.sampler
    if (here || t.clips.some((c) => melodic(c.sound))) {
      players.set(
        t.id,
        (here && instrument?.player) ||
          new N5Player(ac, input(t.id), t.instrument, here ? instrument?.fail : undefined),
      )
    }
  }
  let project = p
  let segments: Segment[] = []
  function plan(t: Track, ch: SignalPath, part: Segment) {
    if (!t.automation) return
    automate(ch.envelope.gain, t.automation.Volym, part)
    for (const param of ch.pan.params) automate(param, t.automation.Panorering, part, (v) => 2 * v - 1)
    ch.fx.automate(t.effects, t.automation, part)
  }
  function planFilter(cutoff: AudioParam, t: Track, part: Segment) {
    const curve = t.automation?.Filterfrekvens
    if (!curve?.points.length || curve.disabled) return
    // Worklet gates round to the nearest frame. AudioParam starts on the
    // first frame at or after its time. Align them also at loop boundaries.
    // Keep the preceding ramp strictly before the next start, even when
    // floating-point arithmetic would otherwise reverse two coincident events.
    const rate = ac.sampleRate
    const early = Math.max(0, (Math.round(part.when * rate) - 0.25) / rate)
    const end = (Math.round((part.when + (part.to - part.from) * part.beat) * rate) - 0.75) / rate
    const to = Math.min(part.to, part.from + (end - part.when) / part.beat)
    // Prime the first attack without shifting any later punch-in ramps.
    if (early < part.when) cutoff.setValueAtTime(valueAt(curve.points, part.from), early)
    if (to > part.from) automate(cutoff, curve, { ...part, to })
  }
  function scheduleCurves(part: Segment) {
    segments = segments.filter((s) => s.when + (s.to - s.from) * s.beat > ac.currentTime)
    segments.push(part)
    for (const t of project.tracks) {
      const ch = channels.get(t.id)
      if (ch) for (const signal of ch.paths) plan(t, signal, part)
      // One instrument per track, even when the mixer has two signal paths.
      // Leave idle keys under direct panel control.
      const cutoff = players.get(t.id)?.cutoff
      if (cutoff && part.to > part.from) planFilter(cutoff, t, part)
    }
  }
  function update(song: Song) {
    project = song
    const now = ac.currentTime
    const remaining = segments.flatMap((s) => {
      const when = Math.max(now, s.when)
      const from = s.from + (when - s.when) / s.beat
      return from < s.to ? [{ ...s, when, from }] : []
    })
    bus?.update(song.mastering, now)
    master.gain.value = song.master * 0.6
    shared.update(song)
    for (const t of song.tracks) {
      const channel = channels.get(t.id)
      if (!channel) continue
      const volume = muted(t, song) ? 0 : t.volume * (groupFor(t, song)?.volume ?? 1)
      for (const ch of channel.paths) ch.gain.gain.value = volume
      // Fader and solo changes must leave already scheduled ramps intact.
      const prev = channel.previous
      channel.previous = t
      if (prev && prev.pan === t.pan && prev.automation === t.automation && prev.effects === t.effects)
        continue
      const curves = remaining.length ? t.automation : undefined
      if (prev && prev.automation?.Filterfrekvens !== t.automation?.Filterfrekvens) {
        const cutoff = players.get(t.id)?.cutoff
        if (cutoff) {
          cutoff.cancelScheduledValues(now)
          const curve = curves?.Filterfrekvens
          if (!curve?.points.length || curve.disabled) cutoff.setValueAtTime(-1, now)
          else for (const part of remaining) planFilter(cutoff, t, part)
        }
      }
      for (const ch of channel.paths) {
        const stereo = ch.fx.update(t.effects, now, t.automation)
        ch.pan.update?.(stereo, now, !!t.effects?.some((e) => e.type === 'Reverb' || e.type === 'Kompressor'))
        for (const param of ch.pan.params) {
          param.cancelAndHoldAtTime(now)
          if (!curves?.Panorering?.points.length || curves.Panorering.disabled)
            param.setValueAtTime(t.pan, now)
        }
        ch.envelope.gain.cancelScheduledValues(now)
        if (!curves?.Volym?.points.length || curves.Volym.disabled) ch.envelope.gain.setValueAtTime(1, now)
        for (const part of remaining) plan(t, ch, part)
      }
    }
  }
  update(p)
  const outputs: AudioNode[] = Array.from(channels.values(), (ch) => ch.output)
  if (ac instanceof OfflineAudioContext) outputs.push(...shared.outputs())
  connectSum(ac, outputs, master)
  function close() {
    shared.close()
    players.forEach((player) => player.close())
    channels.forEach(clearChannel)
    output.disconnect()
    master.disconnect()
  }
  function remove(id: string) {
    const channel = channels.get(id)
    if (!channel) return
    channel.output.disconnect()
    players.get(id)?.close()
    players.delete(id)
    shared.remove(id)
    clearChannel(channel)
    channels.delete(id)
  }
  return {
    input,
    close,
    remove,
    players,
    channels,
    update,
    levels,
    scheduleCurves,
    masterSettings: bus?.update,
  }
}
type Mix = ReturnType<typeof mixer>
export async function prepare(p: Song, from = 0, to = Infinity, signal?: AbortSignal) {
  signal?.throwIfAborted()
  // Keep each result until the entire arrangement is ready, even if the LRU
  // evicts it. Imported copies can have distinct Sound objects for the same audio.
  type Job = { sound: Sound; buf?: AudioBuffer }
  const files = new Map<string | Blob, Job>()
  const patterns = new Map<string | Blob, Job>()
  function job(sound: Sound) {
    const queue = sound.file ? files : patterns
    const key = sound.file ? (p.assets[sound.file] ?? loopPlan(sound, p).key) : patternKey(sound)
    const existing = queue.get(key)
    if (existing) return existing
    const task: Job = { sound }
    queue.set(key, task)
    return task
  }
  const entries = p.tracks.flatMap((t) =>
    t.clips
      .filter((c) => c.start + c.len > from && c.start < to && !(t.instrument && melodic(c.sound)))
      .map((c) => ({ id: t.id, c, task: job(c.sound) })),
  )
  // Overlap the single synthesis worker with decoding. Each slot takes a
  // distinct job and helps the other queue when its own runs out.
  const fileJobs = files.values()
  const patternJobs = patterns.values()
  await Promise.all(
    Array.from({ length: Math.min(4, files.size + patterns.size) }, async (_, i) => {
      const first = i === 0 ? patternJobs : fileJobs
      const second = i === 0 ? fileJobs : patternJobs
      for (;;) {
        signal?.throwIfAborted()
        const task = first.next().value ?? second.next().value
        if (!task) return
        task.buf = await source(task.sound, p, signal)
      }
    }),
  )
  return entries.map(({ id, c, task }) => ({ id, c, buf: task.buf! }))
}
function fadeClip(
  gain: AudioParam,
  level: number,
  when: number,
  duration: number,
  bpm: number,
  clip?: Pick<Clip, 'mix' | 'len'>,
  skip = 0,
) {
  const fade = Math.min(0.003, duration / 3)
  // A rounded source start can precede its first automation event by one
  // frame. Keep the gain silent even on that frame (also for delayed echoes).
  gain.value = 0
  if (clip?.mix) {
    // Protect exposed cuts, including cycle restarts. A fade from/to zero
    // already does this. Lengthening a short crossfade would create a dip.
    const from = mixAt(clip, skip, bpm) > 1e-8 ? fade : 0
    const to = mixAt(clip, skip + duration, bpm) > 1e-8 ? duration - fade : duration
    const ramp = (t: number) => gain.linearRampToValueAtTime(level * mixAt(clip, skip + t, bpm), when + t)
    gain.setValueAtTime(0, when)
    if (from > 0) ramp(from)
    for (const corner of mixCorners(clip, bpm)) {
      const local = corner - skip
      if (local > from && local < to) ramp(local)
    }
    if (to < duration) ramp(to)
    gain.linearRampToValueAtTime(0, when + duration)
    return
  }
  gain
    .setValueAtTime(0, when)
    .linearRampToValueAtTime(level, when + fade)
    .setValueAtTime(level, when + duration - fade)
    .linearRampToValueAtTime(0, when + duration)
}
function schedule(
  ac: BaseAudioContext,
  mix: Mix,
  p: Song,
  data: Awaited<ReturnType<typeof prepare>>,
  from: number,
  when: number,
  to = Infinity,
  hold?: (node: AudioBufferSourceNode, id: string) => void,
  tracks = true,
  edited?: string,
) {
  if (tracks && mix.players.size)
    for (const t of p.tracks) mix.players.get(t.id)?.schedule(p, t.clips, from, to, when, edited)
  const beat = 60 / p.bpm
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
    const level = clipGain(c.sound)
    const mono = buf.numberOfChannels === 1 || level !== 1
    node.connect(gain).connect(mix.input(id, !mono))
    fadeClip(gain.gain, level, t, duration, p.bpm, c, skip * beat)
    const offset = (c.offset + skip) * beat * ratio
    node.start(t, node.loop ? offset % buf.duration : offset)
    node.stop(t + duration)
    hold?.(node, id)
  }
}
let live: (Mix & { playbackEnd: () => number }) | undefined,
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
    channel.output.connect(split)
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
  stopKeys()
  serial++
  preparing?.controller.abort()
  preparing = undefined
  clearInterval(metronome)
  clickBus?.disconnect()
  clickBus = undefined
  live?.close()
  live = undefined
}
// A fractional start interpolates every sample, even at matching source
// and device rates. Quantize only the shared origin, never the beat grid.
function frameTime(ac: AudioContext, delay: number) {
  return Math.round((ac.currentTime + delay) * ac.sampleRate) / ac.sampleRate
}
const loopAhead = () => (document.hidden ? 1.25 : 0.4)
export async function play(
  p: Song,
  from: number,
  click: boolean,
  onStart?: (delay: number) => void,
  region?: Cycle,
) {
  halt()
  const token = serial
  const request = (preparing = { controller: new AbortController(), song: p })
  let data: Awaited<ReturnType<typeof prepare>>, ac: AudioContext
  try {
    // Queue independent cache and worker jobs before constructing the device.
    // Both calls still start synchronously in the original user gesture.
    const [ready, running] = await Promise.all([
      prepare(p, region?.start ?? from, region?.end, request.controller.signal),
      runningDevice(),
      usesN5(p) ? loadN5(device()) : undefined,
    ])
    data = ready
    ac = running
    if (ac.state !== 'running') throw Error('Ljudenheten är pausad.')
  } catch (e) {
    if (token !== serial) return false
    request.controller.abort()
    throw e
  } finally {
    if (preparing === request) preparing = undefined
  }
  if (token !== serial) return false
  // A track may be removed while a source is still being decoded.
  if (request.song.tracks.length < p.tracks.length) {
    const keep = new Set(request.song.tracks.map((t) => t.id))
    data = data.filter((entry) => keep.has(entry.id))
  }
  p = request.song
  const mix = mixer(ac, p, data)
  const playing = new Map<AudioBufferSourceNode, string>()
  let ringingUntil = 0
  let finish: number | undefined
  live = {
    ...mix,
    playbackEnd: () => (finish ??= Math.max(ringingUntil, sharedEnd(p, end(p), from))),
    update(song) {
      // Preserve effects already fed by a track, even when it goes silent.
      if (!region && !onStart && p.tracks.some((t) => t.sends)) {
        ringingUntil = Math.max(ringingUntil, sharedEnd(p, Math.min(rawBeat(), clickEnd), from))
      }
      finish = undefined
      if (song.tracks.length < p.tracks.length) {
        const keep = new Set(song.tracks.map((t) => t.id))
        data = data.filter((entry) => keep.has(entry.id))
        for (const [node, id] of playing)
          if (!keep.has(id)) {
            node.stop()
            playing.delete(node)
          }
        for (const id of mix.channels.keys()) if (!keep.has(id)) mix.remove(id)
        if (!onStart && !region) clickEnd = end(song)
      }
      p = song
      mix.update(p)
    },
    close() {
      for (const node of playing.keys()) node.stop()
      playing.clear()
      mix.close()
    },
  }
  if (click) {
    clickBus = ac.createGain()
    clickBus.gain.value = p.master * 0.6
    clickBus.connect(ac.destination)
  }
  bpm = p.bpm
  cycle = region
  const start = frameTime(ac, 0.035),
    seconds = 60 / bpm
  origin = start - from * seconds
  const step = p.meter === '6/8' ? 0.5 : 1
  let clickEnd = onStart || region ? Infinity : end(p)
  let nextBeat = from
  // Schedule future passes against the audio clock, independent of animation frames.
  function pass(at: number, offset: number) {
    schedule(ac, mix, p, data, offset, origin + at * seconds, region?.end, (node, id) => {
      playing.set(node, id)
      node.onended = () => playing.delete(node)
    })
  }
  pass(from, from)
  let nextPass = region?.end ?? Infinity
  const tick = () => {
    if (!live || token !== serial) return
    const until = (ac.currentTime + loopAhead() - origin) / seconds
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
      if (beat >= clickEnd) break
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
let previewJob: { controller: AbortController; nodes: AudioScheduledSourceNode[] } | undefined
export function quiet() {
  stopKeys()
  const job = previewJob
  previewJob = undefined
  if (!job) return
  job.controller.abort()
  for (const node of job.nodes) node.stop()
}
export function preview(
  sound: Sound | Sound[],
  p: Song,
  ended: () => void,
  clip?: Pick<Clip, 'offset' | 'len' | 'mix'>,
  instrument?: Track['instrument'],
) {
  // The pitch dialog previews at most one pass. The assistant may need
  // several passes of the same loop under a longer chord progression.
  const beats = clip && !Array.isArray(sound) ? Math.min(clip.len, sound.beats ?? clip.len) : undefined
  return playPreview([sound], p, ended, beats, clip?.offset, clip, instrument)
}
export function previewHarmony(c: Clip, accompaniment: Sound | undefined, p: Song, ended: () => void) {
  // The assistant passes a slice. Its id still identifies the original track.
  const instrument =
    c.id && melodic(c.sound)
      ? p.tracks.find((t) => t.instrument && t.clips.some((part) => part.id === c.id))?.instrument
      : undefined
  const parts = accompaniment ? [c.sound, accompaniment] : [c.sound]
  return playPreview(parts, p, ended, c.len, c.offset, c, instrument)
}
async function playPreview(
  parts: (Sound | Sound[])[],
  p: Song,
  ended: () => void,
  beats?: number,
  offset = 0,
  clip?: Pick<Clip, 'len' | 'mix'>,
  instrument?: Track['instrument'],
) {
  quiet()
  const controller = new AbortController()
  const { signal } = controller
  const nodes: AudioScheduledSourceNode[] = []
  previewJob = { controller, nodes }
  try {
    const [ac, ...buffers] = await Promise.all([
      runningDevice(),
      ...parts.map((sound, i) => {
        if (Array.isArray(sound)) return renderPack(sound, p, signal)
        if (!i && instrument && melodic(sound)) return loadN5(device()).then(() => ({ sound, instrument }))
        return source(sound, p, signal)
      }),
    ])
    if (signal.aborted) return false
    if (ac.state !== 'running') throw Error('Ljudenheten är pausad.')
    // Both parts must be ready before choosing their shared start time.
    // Keep them separate to reuse the cache and avoid rendering another mix.
    const when = frameTime(ac, instrument ? 0.035 : 0.005)
    let remaining = parts.length
    function done() {
      if (!signal.aborted && --remaining === 0) {
        previewJob = undefined
        ended()
      }
    }
    for (const [i, buf] of buffers.entries()) {
      if ('instrument' in buf) {
        const { sound, instrument } = buf
        const len = beats ?? sound.beats!
        const gain = ac.createGain()
        gain.gain.value = 0.5 * p.master
        gain.connect(ac.destination)
        const player = new N5Player(ac, gain, instrument, () => {
          if (signal.aborted) return
          quiet()
          ended()
        })
        signal.addEventListener('abort', () => player.close(), { once: true })
        player.schedule(p, [{ start: 0, offset, len, sound }], 0, len, when)
        // A worklet has no ended event. Follow the audio clock through the release.
        const clock = ac.createConstantSource()
        clock.offset.value = 0
        clock.connect(gain)
        clock.onended = () => {
          if (signal.aborted) return
          player.close()
          done()
        }
        clock.start(when)
        nodes.push(clock)
        clock.stop(when + (len * 60) / p.bpm + n5Tail(instrument))
        continue
      }
      const sound = parts[i]
      const cycle = !Array.isArray(sound) && sound.beats
      const node = ac.createBufferSource()
      const gain = ac.createGain()
      node.buffer = buf
      node.playbackRate.value = cycle ? (buf.duration * p.bpm) / 60 / cycle : 1
      gain.gain.value = 0.5 * p.master * (Array.isArray(sound) ? 1 : clipGain(sound))
      node.connect(gain).connect(ac.destination)
      node.onended = done
      if (beats !== undefined) {
        // Recordings run at normal speed and end at EOF. Only a loop wraps
        // and scales buffer seconds independently of the playback envelope.
        const beat = 60 / p.bpm
        const unit = cycle ? buf.duration / cycle : beat
        const start = i === 0 ? (cycle ? offset % cycle : offset) * unit : 0
        const duration = cycle ? beats * beat : Math.max(0, Math.min(beats * beat, buf.duration - start))
        fadeClip(gain.gain, gain.gain.value, when, duration, p.bpm, i === 0 ? clip : undefined)
        node.loop = !!cycle
        node.start(when, start, cycle ? beats * unit : duration)
      } else node.start()
      nodes.push(node)
    }
    return true
  } catch (error) {
    // A superseded preview cannot clear a newer selection on a late failure.
    if (signal.aborted) return false
    quiet()
    throw error
  }
}
async function renderPack(parts: Sound[], p: Song, signal: AbortSignal) {
  const ac = new OfflineAudioContext(1, Math.ceil((44100 * 60 * 8) / p.bpm), 44100)
  const data = await Promise.all(parts.map((s) => source(s, p, signal)))
  signal.throwIfAborted()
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
// A stopped editor monitors one track at the playhead. Keep solo decisions
// from the full arrangement even when no backing tracks are instantiated.
function monitorSong(p: Song, track: Track) {
  return { ...p, tracks: [{ ...track, mute: muted(track, p) }] }
}
export function instrumentMonitor(p: Song, track: Track, at: number, drums: boolean, fail?: () => void) {
  const ac = device()
  const graph = mixer(ac, monitorSong(p, track), [], { id: track.id, drums, fail })
  graph.scheduleCurves({ from: at, to: at, when: ac.currentTime, beat: 60 / p.bpm })
  const player = drums ? undefined : graph.players.get(track.id)
  return { player, input: player ?? graph.input(track.id), close: graph.close }
}

// Drum hits are scheduled a short distance ahead so the grid stays editable.
export function editorTransport(
  p: Song,
  read: () => Sound,
  at: number,
  recording: boolean,
  countIn: boolean,
  click: boolean,
  fail: () => void,
  region?: { offset: number; length: number },
  target?: Track,
  jam = false,
  edited?: string,
) {
  const ac = device(),
    sound = read(),
    unit = 15 / p.bpm,
    patternSteps = sound.beats! * 4,
    offset = region?.offset ?? 0,
    total = region?.length ?? patternSteps
  const bus = ac.createGain()
  bus.gain.value = p.master * 0.5
  bus.connect(ac.destination)
  // Keys and editor patterns enter the same channel as timeline notes.
  // Leave the metronome on its own bus so a muted track still has a count-in.
  const monitorOutput = target ? ac.createGain() : bus
  const player =
    target?.instrument && melodic(sound)
      ? new N5Player(ac, monitorOutput, target.instrument, fail)
      : undefined
  player?.setLevel(sound.level ?? 1)
  // Keep the click and backing separate. Shape the editor signal live without
  // re-rendering a full pattern or retaining one drum buffer per slider step.
  const instrument = ac.createGain()
  let tone = sound.tone ?? 1,
    level = sound.level ?? 1
  instrument.gain.value = level
  function branch(value: number) {
    const filter = timbreFilter(ac, value)
    const mix = ac.createGain()
    instrument.connect(filter).connect(mix).connect(monitorOutput)
    return { filter, mix }
  }
  let active = branch(tone)
  let retiring: typeof active | undefined
  let fadeEnd = 0
  function monitor(s: Sound) {
    const now = ac.currentTime
    const nextTone = s.tone ?? 1,
      nextLevel = s.level ?? 1
    if (level !== nextLevel) {
      instrument.gain.cancelScheduledValues(now).setTargetAtTime(nextLevel, now, 0.008)
      level = nextLevel
    }
    // IIR coefficients are immutable. Crossfade between at most two filters.
    if (retiring) {
      if (now < fadeEnd) return
      instrument.disconnect(retiring.filter)
      retiring.mix.disconnect()
      retiring = undefined
    }
    if (tone !== nextTone) {
      retiring = active
      active = branch(nextTone)
      fadeEnd = now + 0.008
      retiring.mix.gain.setValueAtTime(1, now).linearRampToValueAtTime(0, fadeEnd)
      active.mix.gain.setValueAtTime(0, now).linearRampToValueAtTime(1, fadeEnd)
      tone = nextTone
    }
  }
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
    if (target) monitorOutput.disconnect()
    if (backing) backing.close()
    else player?.close()
    for (const node of sources) node.stop()
    sources.clear()
  }
  const time = () => (ac.currentTime - origin) / unit
  // Keep only the current kit in the transport. Older hits remain subject
  // to the normal bounded cache, even when auditioning many own sounds.
  const bank = new Map<number, { id: string; buffer: AudioBuffer }>()
  const currentDrum = (id: string, n: number) => !stopped && id === drumKey(read(), n)
  async function load(s: Sound, n: number) {
    const id = drumKey(s, n)
    if (bank.get(n)?.id === id) return
    try {
      const buffer = await drumBuffer(s, n, p.assets)
      if (currentDrum(id, n)) bank.set(n, { id, buffer })
    } catch (error) {
      if (currentDrum(id, n)) throw error
    }
  }
  async function start() {
    const drums = sound.kind === 0
    const [data, buf] = await Promise.all([
      recording ? prepare(p, at, at + total / 4, controller.signal) : Promise.resolve([]),
      !player && !jam && !drums && sound.notes!.length
        ? source({ ...sound, tone: undefined, level: undefined }, p, controller.signal)
        : Promise.resolve(null),
      drums && !jam ? Promise.all([0, 1, 2, 3, 4].map((n) => load(sound, n))) : null,
      runningDevice(ac),
      player || (recording && usesN5(p)) ? loadN5(ac) : undefined,
    ])
    if (stopped) return
    if (ac.state !== 'running') throw Error('Ljudenheten är pausad.')
    if (target) {
      const song = recording ? p : monitorSong(p, target)
      backing = mixer(ac, song, data, { id: target.id, drums, player, sampler: !!sound.sampler })
      // Keys can sound during count-in, before the first scheduled segment.
      backing.scheduleCurves({ from: at, to: at, when: ac.currentTime, beat: unit * 4 })
      monitorOutput.connect(backing.input(target.id))
    } else if (recording) backing = mixer(ac, p, data)
    const bar = barLength(p) * 4
    const lead = recording && countIn ? bar : 0
    origin = frameTime(ac, 0.045 + lead * unit)
    if (backing)
      schedule(ac, backing, p, data, at, origin, at + total / 4, hold, recording, jam ? edited : undefined)
    if (jam) return
    function n5Pass(step: number, late = 0) {
      if (!player) return
      const len = (total - late) / 4
      player.schedule(
        p,
        [{ start: 0, offset: (offset + late) / 4, len, sound: read() }],
        0,
        len,
        origin + step * unit,
        true,
      )
    }
    n5Pass(0)
    let playing: { node: AudioBufferSourceNode; gain: GainNode } | undefined
    function playPattern(buf: AudioBuffer) {
      const node = ac.createBufferSource()
      let playback = buf
      const step = buf.duration / patternSteps
      let startAt = offset * step
      // Only a trimmed loop crossing the pattern boundary needs a contiguous copy.
      // Recording makes just one pass and can wrap the original source directly.
      if (!recording && total < patternSteps) {
        if (offset + total <= patternSteps) {
          node.loopStart = startAt
          node.loopEnd = (offset + total) * step
        } else {
          const frames = Math.max(1, Math.round((total / patternSteps) * buf.length))
          const first = Math.round((offset / patternSteps) * buf.length)
          const slice = ac.createBuffer(buf.numberOfChannels, frames, buf.sampleRate)
          for (let i = 0; i < buf.numberOfChannels; i++) {
            const src = buf.getChannelData(i)
            const tail = src.subarray(first, first + frames)
            slice.getChannelData(i).set(tail)
            slice.getChannelData(i).set(src.subarray(0, frames - tail.length), tail.length)
          }
          playback = slice
          startAt = 0
        }
      }
      node.buffer = playback
      node.playbackRate.value = playback === buf ? step / unit : playback.duration / (total * unit)
      node.loop = true
      const gain = ac.createGain()
      node.connect(gain).connect(instrument)
      const start = playing ? Math.max(origin, ac.currentTime + 0.006) : origin
      const finish = recording ? origin + total * unit : Infinity
      if (start >= finish) return
      if (playing) {
        const end = Math.min(finish, start + 0.008)
        playing.gain.gain.setValueAtTime(1, start).linearRampToValueAtTime(0, end)
        playing.node.stop(end)
        gain.gain.setValueAtTime(0, start).linearRampToValueAtTime(1, end)
        // Continue at the same musical instant, including a cut that starts
        // partway through the source and wraps into its beginning.
        const elapsed = ((start - origin) / unit) % total
        // playbackRate is float32. At the end of a trimmed loop its rounding
        // can wrap into the discarded prefix. Locate the step in the loop itself.
        if (node.loopEnd > node.loopStart) {
          startAt = node.loopStart + elapsed * step
          if (startAt >= node.loopEnd) startAt = node.loopStart
        } else {
          const advance = playback === buf ? elapsed * step : (elapsed / total) * playback.duration
          startAt = (startAt + advance) % playback.duration
        }
      }
      node.start(start, startAt)
      if (recording) node.stop(finish)
      hold(node)
      playing = { node, gain }
    }
    if (buf) playPattern(buf)
    let patch = sound.synth
    let rendering = false
    // At most one replacement in flight. Drop superseded results and read
    // the latest sliders on the next tick, without restarting the transport.
    async function updatePatch(s: Sound) {
      if (!playing || rendering || (!s.synth && !patch) || (patch && s.synth && sameSynth(patch, s.synth)))
        return
      rendering = true
      const current = () => {
        const next = read().synth
        return !stopped && (next === s.synth || (next && s.synth && sameSynth(next, s.synth)))
      }
      try {
        const buffer = await source({ ...s, tone: undefined, level: undefined }, p, controller.signal)
        if (current()) {
          playPattern(buffer)
          patch = s.synth
        }
      } catch {
        if (current()) fail()
      } finally {
        rendering = false
      }
    }
    // A cut can start in a drum's decay and wrap once into the next pattern.
    const spans = [{ from: offset, to: Math.min(offset + total, patternSteps), local: 0 }]
    if (offset + total > patternSteps)
      spans.push({ from: 0, to: offset + total - patternSteps, local: patternSteps - offset })
    let next = -lead,
      nextCurve = total
    function tick() {
      const now = time()
      if (stopped || (recording && now >= total)) return
      const s = read()
      monitor(s)
      if (!drums) void updatePatch(s)
      const until = Math.min(recording ? total : Infinity, now + 0.115 / unit)
      if (backing && target && !recording) {
        // Queue N-5 and its automation together, with the same margin as the
        // timeline. Drum hits and the click keep their shorter edit window.
        // A split clip can be only a millionth of a beat long. Bound work
        // per tick and keep the original phase when catching up below.
        const passUntil = Math.min(player ? now + loopAhead() / unit : until, Math.max(0, now) + 64 * total)
        if (nextCurve + total <= now) nextCurve = Math.floor(now / total) * total
        while (nextCurve < passUntil) {
          const late = Math.max(0, now - nextCurve)
          n5Pass(nextCurve + late, late)
          backing.scheduleCurves({
            from: at + late / 4,
            to: at + total / 4,
            when: origin + (nextCurve + late) * unit,
            beat: unit * 4,
          })
          nextCurve += total
        }
      }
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
        const failed = () => {
          if (!stopped) fail()
        }
        for (let i = 0; i < 5; i++) void load(s, i).catch(failed)
        for (const span of spans)
          for (const [x, n, , v] of s.notes!) {
            const onset = struckAt(x, s, bar)
            if (onset >= span.to) continue
            const start = Math.max(onset, span.from)
            const local = span.local + (start - span.from)
            const pos = local + Math.max(0, Math.ceil((next - local) / total)) * total
            if (pos < next || pos >= until) continue
            const t = origin + pos * unit,
              skip = (start - onset) * unit,
              duration = (span.to - start) * unit
            const hit = (buffer: AudioBuffer) => {
              if (stopped || t < ac.currentTime - 0.05 || skip >= buffer.duration) return
              const node = ac.createBufferSource(),
                gain = ac.createGain()
              node.buffer = buffer
              const balance = panHit(ac, node, gain, s.drumPan?.[n])
              gain.connect(instrument)
              const level = balance * drumGain(s, n, v) * (!s.voice && !s.drums?.[n] && x % 4 !== 0 ? 0.8 : 1)
              const fade = Math.min(0.003, duration / 3)
              gain.gain.value = level
              if (skip) gain.gain.setValueAtTime(0, t).linearRampToValueAtTime(level, t + fade)
              if (skip + duration < buffer.duration)
                gain.gain.setValueAtTime(level, t + duration - fade).linearRampToValueAtTime(0, t + duration)
              node.start(t, skip, duration)
              hold(node)
            }
            const entry = bank.get(n)
            const id = drumKey(s, n)
            if (entry?.id === id) hit(entry.buffer)
            else
              void Promise.resolve()
                .then(() => drumBuffer(s, n, p.assets))
                .then((buffer) => {
                  if (currentDrum(id, n)) hit(buffer)
                })
                .catch(() => {
                  if (currentDrum(id, n)) failed()
                })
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
  // Keep the audio clock as the reference. Input timestamps share the page's
  // performance time origin and tell us how long a queued event waited.
  // Let the device settle during preparation and count-in. Once playing
  // begins, a revised latency estimate must not shorten a held note or move
  // the following attacks relative to the first one.
  let takeDelay: number | undefined
  const noteTime = (stamp?: number, delay = takeDelay ?? outputDelay(ac)) => {
    const wait = stamp && stamp > 0 ? Math.max(0, performance.now() - stamp) / 1000 : 0
    return time() - (delay + wait) / unit
  }
  // Take alone decides whether the attack belongs to this recording. In
  // particular, a negative MIDI adjustment can move it past the downbeat.
  function startNote(stamp: number | undefined, accept: (position: number) => boolean) {
    const delay = takeDelay ?? outputDelay(ac)
    if (!accept(noteTime(stamp, delay))) return false
    takeDelay = delay
    return true
  }
  return {
    time: recording ? noteTime : time,
    noteTime,
    startNote,
    stop,
    total,
    player,
    input: () => (target ? (player ?? monitorOutput) : undefined),
  }
}
export function playbackEnd(p: Song) {
  return live?.playbackEnd() ?? sharedEnd(p, end(p), 0)
}
function sharedEnd(p: Song, at: number, from: number) {
  return at + (extraSeconds(p, true, at, from) * p.bpm) / 60
}
export function extraSeconds(p: Song, sharedOnly = false, last = end(p), from = 0) {
  let seconds = 0
  for (const track of p.tracks) {
    const tail = sharedTail(p, track.sends)
    const release =
      track.instrument && track.clips.some((c) => melodic(c.sound)) ? n5Tail(track.instrument) : 0
    if ((sharedOnly && !tail && !release) || muted(track, p) || !track.clips.length) continue
    let stop = from
    for (const c of track.clips) if (c.start < last) stop = Math.max(stop, Math.min(last, c.start + c.len))
    if (stop <= from) continue
    seconds = Math.max(seconds, tailSeconds(track, p.bpm) + tail + release - ((last - stop) * 60) / p.bpm)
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
  // Render the full timeline but don't decode files on muted or non-solo tracks.
  // Live playback still prepares every track so mute/solo can change during playback.
  const audible = { ...p, tracks: p.tracks.filter((t) => !muted(t, p)) }
  if (usesN5(audible)) await loadN5(ac)
  const data = await prepare(audible)
  schedule(ac, mixer(ac, audible, data), audible, data, 0, 0)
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
