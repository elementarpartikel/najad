import { useEffect, useRef, useState, useMemo, type PointerEvent, type CSSProperties } from 'react'
import {
  Play,
  Square,
  Upload,
  Undo2,
  ArrowLeftRight,
  AudioWaveform,
  KeyboardMusic,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { type Song, type Clip, type Sound, bound, uid } from './music'
import { decode, source, runningDevice, encodeWav, waveform } from './audio'
import { Btn } from './components'
import { transform } from './transform'

type Edit = {
  a: number
  b: number
  reverse: boolean
  normalize: boolean
  gain: number
  fadeIn: number
  fadeOut: number
  pitch: number
  tempo: number
  linked: boolean
  action: 'keep' | 'cut' | 'silence'
}
const reset: Edit = {
  a: 0,
  b: 1,
  reverse: false,
  normalize: false,
  gain: 0,
  fadeIn: 0,
  fadeOut: 0,
  pitch: 0,
  tempo: 1,
  linked: false,
  action: 'keep',
}
const rate = 44100
function TimeField({ value, label, change }: { value: number; label: string; change: (n: number) => void }) {
  const [draft, set] = useState<string>()
  return (
    <input
      type="number"
      step=".001"
      min={0}
      aria-label={label}
      value={draft ?? +value.toFixed(3)}
      onChange={(e) => {
        set(e.target.value)
        if (Number.isFinite(e.target.valueAsNumber)) change(e.target.valueAsNumber)
      }}
      onBlur={() => set(undefined)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
export async function region(c: Clip, p: Song) {
  const seconds = (c.len * 60) / p.bpm
  if (seconds > 300.001) throw Error('Dela klippet i delar på högst fem minuter först.')
  const buf = await source(c.sound, p)
  const ac = new OfflineAudioContext(
    Math.min(buf.numberOfChannels, 2),
    Math.max(1, Math.round(seconds * rate)),
    rate,
  )
  const node = ac.createBufferSource(),
    ratio = c.sound.beats ? (buf.duration * p.bpm) / (60 * c.sound.beats) : 1
  node.buffer = buf
  node.loop = !!c.sound.beats
  node.playbackRate.value = ratio
  node.connect(ac.destination)
  const offset = ((c.offset * 60) / p.bpm) * ratio
  node.start(0, node.loop ? offset % buf.duration : offset)
  return ac.startRendering()
}
function factor(s: Edit) {
  return s.linked ? 2 ** (s.pitch / 12) : s.tempo
}
async function process(buf: AudioBuffer, s: Edit, mono: boolean) {
  // Snap the endpoints to the nearest frame. Rounding them outwards can
  // make an exact 1.25 s selection one frame too long for the drum kit.
  const from = Math.round(s.a * buf.length),
    end = Math.round(s.b * buf.length)
  const count = s.action === 'keep' ? end - from : s.action === 'cut' ? buf.length - end + from : buf.length
  if (count < 1) throw Error('Markera ett kortare avsnitt så att det finns ljud kvar.')
  const speed = factor(s),
    expected = Math.max(1, Math.round(count / speed)),
    limit = rate * (mono ? 30 : 300)
  if (!Number.isFinite(expected)) throw Error('Kontrollera markeringen och tempot.')
  // Allow for rounding at both selection boundaries and resampling.
  if (expected > limit + Math.ceil(2 / speed))
    throw Error(mono ? 'Markera högst 30 sekunder för samplern.' : 'Resultatet får vara högst fem minuter.')
  const frames = Math.min(limit, expected)
  const src = Array.from({ length: Math.min(buf.numberOfChannels, 2) }, (_, i) => buf.getChannelData(i))
  const independent = !s.linked && (speed !== 1 || s.pitch !== 0)
  const data = Array.from({ length: mono ? 1 : src.length }, (_, ch) => {
    const dst = new Float32Array(count)
    if (s.action === 'keep') dst.set(src[ch].subarray(from, end))
    else {
      dst.set(src[ch].subarray(0, from))
      dst.set(src[ch].subarray(end), s.action === 'cut' ? from : end)
    }
    if (mono && src.length === 2) {
      for (let j = 0; j < count; j++) {
        const i = s.action === 'keep' ? from + j : s.action === 'cut' && j >= from ? j + end - from : j
        if (s.action !== 'silence' || i < from || i >= end) dst[j] = (dst[j] + src[1][i]) * 0.5
      }
    }
    if (s.action !== 'keep') {
      // Brief ramps avoid clicks at newly exposed edges.
      const right = s.action === 'cut' ? from : end
      for (let j = 0; j < 88; j++) {
        if (from > j) dst[from - 1 - j] *= j / 88
        if (right + j < count) dst[right + j] *= j / 88
      }
    }
    if (s.reverse) dst.reverse()
    return dst
  })
  const rendered = independent ? await transform(data, frames, speed, s.pitch) : data
  const out = new AudioBuffer({
    numberOfChannels: data.length,
    length: frames,
    sampleRate: rate,
  })
  // Stretching mixes neighbouring frames. Silence both the source (above)
  // and its interval on the output timeline before measuring the peak.
  const mute = s.action === 'silence' && (independent || speed !== 1)
  const muteStart = Math.round((s.reverse ? count - end : from) / speed)
  const muteEnd = Math.round((s.reverse ? count - from : end) / speed)
  let peak = 0
  for (let ch = 0; ch < rendered.length; ch++) {
    const dst = out.getChannelData(ch),
      source = rendered[ch]
    for (let j = 0; j < frames; j++) {
      const at = s.linked ? Math.min(j * speed, count - 1) : j,
        i = Math.floor(at),
        f = at - i
      const value = source[i] * (1 - f) + source[Math.min(i + 1, source.length - 1)] * f
      const edge = mute ? Math.max(0, muteStart - 1 - j, j - muteEnd) / 88 : 1
      dst[j] =
        value *
        Math.min(
          1,
          edge,
          j / Math.max(1, frames * s.fadeIn),
          (frames - 1 - j) / Math.max(1, frames * s.fadeOut),
        )
      peak = Math.max(peak, Math.abs(dst[j]))
    }
  }
  const gain = 10 ** (s.gain / 20) * (s.normalize && peak > 0.000001 ? 0.97 / peak : 1)
  for (let ch = 0; ch < out.numberOfChannels; ch++) {
    const dst = out.getChannelData(ch)
    for (let i = 0; i < frames; i++) dst[i] = bound(dst[i] * gain, -1, 1)
  }
  return out
}
export function Wave({
  p,
  clip,
  sampler,
  trim,
  apply,
  instrument,
  dirty,
}: {
  p: Song
  clip?: Clip
  sampler: boolean
  trim: (a: number, b: number, divide: boolean) => void
  apply: (s: Sound, b: Blob, copy: boolean) => void
  instrument: (s: Sound, b?: Blob) => void
  dirty: (changed: boolean) => void
}) {
  const [buffer, load] = useState<AudioBuffer>(),
    [name, rename] = useState(''),
    [edit, set] = useState(reset)
  const [error, warn] = useState(''),
    [busy, wait] = useState(false),
    [playing, hear] = useState(false),
    [zoom, scale] = useState(1)
  const [asSample, mode] = useState(sampler)
  const input = useRef<HTMLInputElement>(null),
    node = useRef<AudioBufferSourceNode | null>(null),
    version = useRef(0),
    renderRequest = useRef(0)
  const clips = p.tracks.flatMap((t) => t.clips.filter((c) => c.sound.file))
  const samples = Array.from(
    new Map(
      p.tracks.flatMap((t) =>
        t.clips.filter((c) => c.sound.sampler).map((c) => [c.sound.sampler!.file, c.sound]),
      ),
    ).values(),
  )
  const path = useMemo(() => {
    if (!buffer) return ''
    const peaks = waveform(buffer, Math.min(4096, 1024 * zoom))
    const max = Math.max(0.001, ...peaks)
    return peaks
      .map(
        (v, i) =>
          'M' + (1024 * i) / peaks.length + ' ' + (75 - (70 * v) / max) + 'v' + Math.max(1, (140 * v) / max),
      )
      .join('')
  }, [buffer, zoom])
  const seconds = buffer?.duration ?? 0
  const fraction = edit.b - edit.a
  const duration =
    (seconds * (edit.action === 'cut' ? 1 - fraction : edit.action === 'keep' ? fraction : 1)) / factor(edit)
  function stop() {
    renderRequest.current++
    node.current?.stop()
    node.current = null
    hear(false)
  }
  async function read(src: File | Clip) {
    stop()
    const token = ++version.current
    wait(true)
    warn('')
    load(undefined)
    try {
      const audio = src instanceof File ? await decode(src) : await region(src, p)
      if (audio.duration > 300.01) throw Error('Välj en ljudfil på högst fem minuter.')
      if (token !== version.current) return
      load(audio)
      rename((src instanceof File ? src.name : src.sound.name).slice(0, 60))
      set({ ...reset, b: sampler ? Math.min(1, 30 / audio.duration) : 1 })
      scale(1)
    } catch (e) {
      if (token === version.current) warn(e instanceof Error ? e.message : 'Kunde inte läsa ljudet.')
    } finally {
      if (token === version.current) wait(false)
    }
  }
  useEffect(() => {
    if (clip) void read(clip)
    return () => {
      version.current++
      node.current?.stop()
    }
  }, [])
  function change(patch: Partial<Edit>) {
    if (busy) return
    stop()
    warn('')
    dirty(true)
    set((s) => ({ ...s, ...patch }))
  }
  function select(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !buffer) return
    const el = e.currentTarget,
      rect = el.getBoundingClientRect()
    const x = (value: number) => bound((value - rect.left) / rect.width, 0, 1)
    const start = x(e.clientX),
      min = Math.min(1, 0.001 / seconds)
    const part = (e.target as HTMLElement).dataset.handle
    el.setPointerCapture(e.pointerId)
    const update = (ev: globalThis.PointerEvent) => {
      const at = x(ev.clientX)
      if (part === 'left') change({ a: bound(at, 0, edit.b - min) })
      else if (part === 'right') change({ b: bound(at, edit.a + min, 1) })
      else if (Math.abs(at - start) >= min) change({ a: Math.min(start, at), b: Math.max(start, at) })
    }
    el.onpointermove = update
    el.onlostpointercapture = () => {
      el.onpointermove = null
    }
  }
  const manual =
    edit.reverse ||
    edit.normalize ||
    edit.fadeIn ||
    edit.fadeOut ||
    edit.gain ||
    edit.pitch ||
    factor(edit) !== 1 ||
    edit.action !== 'keep' ||
    name !== clip?.sound.name.slice(0, 60)
  function useSelection(divide: boolean) {
    stop()
    try {
      trim(edit.a, edit.b, divide)
    } catch (e) {
      warn((e as Error).message)
    }
  }
  async function render(preview: boolean, copy = false) {
    if (playing && preview) {
      stop()
      return
    }
    if (!buffer || busy) return
    stop()
    warn('')
    const id = ++version.current
    const request = renderRequest.current
    const cancelled = () => version.current !== id || request !== renderRequest.current
    try {
      let ac: AudioContext | undefined
      if (preview) {
        hear(true)
        ac = await runningDevice().catch(() => {
          throw Error('Ljudenheten kunde inte starta. Kontrollera ljudinställningarna.')
        })
        if (cancelled()) return
      }
      // Stopping the audition cannot interrupt an offline render. Keep the
      // editor busy until it finishes, so another render cannot pile up.
      wait(true)
      const out = await process(buffer, edit, asSample)
      if (cancelled()) return
      if (ac) {
        if (ac.state !== 'running') throw Error('Ljudenheten är pausad. Försök igen.')
        const n = ac.createBufferSource(),
          g = ac.createGain()
        n.buffer = out
        g.gain.value = 0.65 * p.master
        n.connect(g).connect(ac.destination)
        n.onended = () => {
          if (node.current === n) {
            hear(false)
            node.current = null
          }
        }
        n.start()
        node.current = n
        return
      }
      const file = 'user-' + uid(),
        label = name.trim() || 'Eget ljud',
        blob = encodeWav(out)
      if (asSample)
        instrument(
          {
            kind: 3,
            name: label,
            category: 'Sampler',
            sampler: { file, root: 60, loop: false, name: label },
          },
          blob,
        )
      else
        apply(
          {
            name: label,
            kind: clip?.sound.kind ?? 6,
            file,
            seconds: out.duration,
            category: 'Eget ljud',
          },
          blob,
          copy,
        )
    } catch (e) {
      if (!cancelled()) {
        hear(false)
        warn(e instanceof Error ? e.message : 'Kunde inte bearbeta ljudet.')
      }
    } finally {
      if (version.current === id) wait(false)
    }
  }
  function slider(
    key: 'gain' | 'fadeIn' | 'fadeOut' | 'pitch' | 'tempo',
    label: string,
    min: number,
    max: number,
    suffix: string,
    factor = 1,
  ) {
    const v = Math.round(edit[key] * factor)
    return (
      <label>
        {label}
        <b>
          {v} {suffix}
        </b>
        <input
          type="range"
          min={min}
          max={max}
          aria-label={label}
          style={
            {
              '--value': ((v - min) / (max - min)) * 100 + '%',
            } as CSSProperties
          }
          value={v}
          onChange={(e) => change({ [key]: Number(e.target.value) / factor })}
        />
      </label>
    )
  }
  return (
    <div className={'waveEdit' + (busy ? ' working' : '')} aria-busy={busy}>
      {sampler && (
        <>
          <div className="sampleSources">
            <button className="primary" onClick={() => input.current?.click()}>
              <Upload />
              Välj ljudfil
            </button>
            <input
              type="file"
              accept="audio/*,.wav,.mp3,.ogg,.flac,.webm"
              hidden
              ref={input}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void read(f)
                e.target.value = ''
              }}
            />
            <select
              aria-label="Välj ljudklipp"
              value=""
              disabled={!clips.length}
              onChange={(e) => void read(clips[+e.target.value])}
            >
              <option value="" disabled>
                Från ett ljudspår
              </option>
              {clips.map((c, i) => (
                <option key={c.id} value={i}>
                  {c.sound.name} · {((c.len * 60) / p.bpm).toFixed(1)} s
                </option>
              ))}
            </select>
          </div>
          {!buffer && (
            <p>
              Välj en fil eller ett ljudklipp från låten. För att sampla din röst kan du först spela in med
              mikrofonen i studion.
            </p>
          )}
          {!!samples.length && (
            <div className="sampleList">
              Mina samplingar{' '}
              {samples.map((s) => (
                <button
                  key={s.sampler!.file}
                  onClick={() =>
                    instrument({
                      ...s,
                      notes: undefined,
                      name: s.sampler!.name,
                    })
                  }
                >
                  <KeyboardMusic />
                  {s.sampler!.name}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {busy && <p role="status">{buffer ? 'Bearbetar ljud på enheten…' : 'Förbereder vågformen…'}</p>}
      {buffer && (
        <>
          <div className="waveTools">
            <input
              aria-label="Ljudnamn"
              disabled={busy}
              maxLength={60}
              value={name}
              onChange={(e) => {
                rename(e.target.value)
                dirty(true)
              }}
            />
            <button
              className="resetWave"
              onClick={() => {
                stop()
                if (clip && !asSample) {
                  rename(clip.sound.name.slice(0, 60))
                  dirty(false)
                }
                set({ ...reset, b: asSample ? Math.min(1, 30 / seconds) : 1 })
                scale(1)
                warn('')
              }}
            >
              <Undo2 />
              Återställ
            </button>
            <Btn label="Zooma ut vågform" disabled={zoom === 1} onClick={() => scale(zoom / 2)}>
              <ZoomOut />
            </Btn>
            <Btn label="Zooma in vågform" disabled={zoom === 16} onClick={() => scale(zoom * 2)}>
              <ZoomIn />
            </Btn>
          </div>
          <div className="waveScroll">
            <div className="waveCanvas" style={{ width: zoom * 100 + '%' }} onPointerDown={select}>
              <svg viewBox="0 0 1024 150" preserveAspectRatio="none">
                <path d={path} fill="none" stroke="currentColor" strokeWidth={1 / Math.min(zoom, 4)} />
              </svg>
              <div
                className="waveSelection"
                style={{
                  left: edit.a * 100 + '%',
                  width: (edit.b - edit.a) * 100 + '%',
                }}
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                  <polyline
                    points={'0,100 ' + edit.fadeIn * 100 + ',2 ' + (100 - edit.fadeOut * 100) + ',2 100,100'}
                    stroke="#fff9"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    fill="none"
                  />
                </svg>
                <i data-handle="left" />
                <i data-handle="right" />
              </div>
            </div>
          </div>
          <div className="waveTimes">
            <label>
              Start{' '}
              <TimeField
                label="Markering start"
                value={edit.a * seconds}
                change={(v) =>
                  change({
                    a: bound(v / seconds, 0, Math.max(0, edit.b - 0.001 / seconds)),
                  })
                }
              />{' '}
              s
            </label>
            <label>
              Slut{' '}
              <TimeField
                label="Markering slut"
                value={edit.b * seconds}
                change={(v) =>
                  change({
                    b: bound(v / seconds, Math.min(1, edit.a + 0.001 / seconds), 1),
                  })
                }
              />{' '}
              s
            </label>
            <b>{(fraction * seconds).toFixed(3)} s</b>
            <button aria-pressed={edit.reverse} onClick={() => change({ reverse: !edit.reverse })}>
              <ArrowLeftRight />
              Baklänges
            </button>
            <button aria-pressed={edit.normalize} onClick={() => change({ normalize: !edit.normalize })}>
              <AudioWaveform />
              Normalisera
            </button>
          </div>
          {clip && !asSample && (
            <div className="waveCuts">
              <button disabled={busy || !!manual || fraction === 1} onClick={() => useSelection(false)}>
                Trimma på tidslinjen
              </button>
              <button disabled={busy || !!manual || fraction === 1} onClick={() => useSelection(true)}>
                Dela vid markeringen
              </button>
              <small>
                {manual
                  ? 'Återställ bearbetningen för att göra snitt i originalet.'
                  : 'Markera en del. Trimma behåller den på sin plats. Dela behåller också ljudet på båda sidor.'}
              </small>
            </div>
          )}
          <div className="waveOptions">
            <select
              aria-label="Redigera markering"
              value={edit.action}
              onChange={(e) => change({ action: e.target.value as Edit['action'] })}
            >
              <option value="keep">Behåll markeringen</option>
              <option value="cut">Ta bort markeringen</option>
              <option value="silence">Tysta markeringen</option>
            </select>
            <button aria-pressed={edit.linked} onClick={() => change({ linked: !edit.linked })}>
              {edit.linked ? 'Tonhöjd och tempo länkade' : 'Länka tonhöjd och tempo'}
            </button>
            <span>Resultat · {duration.toFixed(3)} s</span>
          </div>
          <div className="waveSliders splitPitch">
            {slider('gain', 'Förstärkning', -24, 12, 'dB')}
            {slider('fadeIn', 'Tona in', 0, 50, '%', 100)}
            {slider('fadeOut', 'Tona ut', 0, 50, '%', 100)}
            {slider('pitch', 'Tonhöjd', -12, 12, 'halvtoner')}
            {edit.linked ? (
              <label>
                Tempo <b>{Math.round(factor(edit) * 100)} %</b>
              </label>
            ) : (
              slider('tempo', 'Ljudtempo', 50, 200, '%', 100)
            )}
          </div>
          <p>
            {edit.action === 'keep'
              ? 'Bara det markerade ljudet behålls. '
              : edit.action === 'cut'
                ? 'Markeringen klipps bort och resten fogas ihop. '
                : 'Markeringen tystas. '}

            {asSample
              ? 'Upp till 30 sekunder sparas i mono. Spela originaltonen på C4.'
              : 'Bearbetningen utgår från källan. Spara på nytt spår behåller originalklippet. Använd på klipp ersätter det med en ny ljudfil vid samma startpunkt. Du kan ångra.'}
          </p>
        </>
      )}
      {error && (
        <p className="danger" role="alert">
          {error}
        </p>
      )}
      {buffer && (
        <div className="actions">
          <button disabled={busy && !playing} onClick={() => render(true)}>
            {playing ? <Square /> : <Play />}
            {playing ? 'Stoppa ljud' : 'Provlyssna'}
          </button>
          {!sampler && (
            <button
              aria-pressed={asSample}
              disabled={busy}
              onClick={() => {
                stop()
                if (!asSample && duration > 30)
                  set({
                    ...edit,
                    action: 'keep',
                    b: Math.min(edit.b, edit.a + (30 * factor(edit)) / seconds),
                  })
                mode(!asSample)
              }}
            >
              <KeyboardMusic />
              Använd i sampler
            </button>
          )}
          {clip && !asSample && (
            <button disabled={busy} onClick={() => render(false, true)}>
              Spara på nytt spår
            </button>
          )}
          <button disabled={busy} className="primary" onClick={() => render(false)}>
            {asSample ? 'Spela som instrument' : 'Använd på klipp'}
          </button>
        </div>
      )}
    </div>
  )
}
