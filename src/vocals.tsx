import { useEffect, useRef, useState, useMemo, type PointerEvent } from 'react'
import { Mic, Play, Square, Upload, AudioLines } from 'lucide-react'
import { type Song, type Sound, type Clip, keyNames, uid } from './music'
import { region } from './wave'
import { decode, runningDevice, encodeWav, waveform } from './audio'
import { Range } from './components'
import './vocal210.css'

const playbackError = 'Ljudenheten kunde inte starta. Kontrollera ljudinställningarna.'
const presets = [
  { name: 'Ren röst', label: 'Lätt korrigering', tune: 0.35, noise: 0.28, high: 0, low: 0, comp: 0, echo: 0 },
  { name: 'Pop', label: 'Tydlig och jämn', tune: 0.78, noise: 0.42, high: 4, low: -3, comp: 4, echo: 0.09 },
  { name: 'Varm', label: 'Mjuk och nära', tune: 0.45, noise: 0.35, high: -2, low: 3, comp: 3, echo: 0 },
  { name: 'Rymd', label: 'Brett eko', tune: 0.65, noise: 0.45, high: 3, low: -3, comp: 3, echo: 0.32 },
  { name: 'Tal', label: 'Podd och berättande', tune: 0, noise: 0.56, high: 3, low: -5, comp: 5, echo: 0 },
]
async function finish(data: Float32Array, index: number) {
  const spec = presets[index],
    delay = index === 1 ? 0.085 : 0.235,
    tail = spec.echo ? delay * Math.ceil(Math.log(0.0001) / Math.log(spec.echo)) : 0,
    ac = new OfflineAudioContext(1, data.length + Math.ceil(44100 * tail), 44100)
  const buffer = ac.createBuffer(1, data.length, 44100)
  buffer.getChannelData(0).set(data)
  const src = ac.createBufferSource()
  src.buffer = buffer
  let node: AudioNode = src
  if (index) {
    const hp = ac.createBiquadFilter(),
      low = ac.createBiquadFilter(),
      high = ac.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 70
    low.type = 'lowshelf'
    low.frequency.value = 300
    low.gain.value = spec.low
    high.type = 'highshelf'
    high.frequency.value = 2900
    high.gain.value = spec.high
    const comp = ac.createDynamicsCompressor()
    comp.threshold.value = -19
    comp.ratio.value = spec.comp
    comp.attack.value = 0.008
    comp.release.value = 0.15
    node = src.connect(hp).connect(low).connect(high).connect(comp)
    if (spec.echo) {
      const echo = ac.createDelay(),
        returnGain = ac.createGain()
      echo.delayTime.value = delay
      returnGain.gain.value = spec.echo
      node.connect(echo).connect(returnGain).connect(echo)
      returnGain.connect(ac.destination)
    }
  }
  node.connect(ac.destination)
  src.start()
  return ac.startRendering()
}

// Keep the full source timeline, including stereo outside the selection.
// The worker and effects only receive the requested phrase. A separate
// harmony must be silent elsewhere. Echo is bounded by the selection too.
function insertPhrase(input: AudioBuffer, wet: Float32Array, start: number, end: number, split: boolean) {
  const result = new AudioBuffer({
    numberOfChannels: split ? 1 : input.numberOfChannels,
    sampleRate: input.sampleRate,
    length: input.length,
  })
  const fade = Math.round(input.sampleRate * 0.012)
  for (let ch = 0; ch < result.numberOfChannels; ch++) {
    const dst = result.getChannelData(ch)
    if (!split) dst.set(input.getChannelData(ch))
    for (let i = start; i < end; i++) {
      const mix = Math.min(1, (i - start) / fade, (end - 1 - i) / fade)
      dst[i] += mix * (wet[i - start] - dst[i])
    }
  }
  return result
}

type Selection = { from: string; to: string }

function frame(value: string, rate: number) {
  return value.trim() ? Math.round(Number(value) * rate) : NaN
}

function seconds(i: number, rate: number) {
  return String(+(i / rate).toFixed(5))
}

export function Vocals({
  song,
  selected,
  capture,
  takes,
  apply,
  separate,
}: {
  song: Song
  selected?: Clip
  capture: () => void
  takes: (clip?: Clip) => void
  separate: (at: number, s: Sound, b: Blob) => void
  apply: (c: Clip | undefined, s: Sound, b: Blob) => void
}) {
  const clips = song.tracks.flatMap((t) => t.clips.filter((c) => c.sound.file).map((c) => ({ t, c })))
  const [clip, pick] = useState<Clip | undefined>(
    selected?.sound.file ? selected : (clips.find(({ c }) => c.sound.kind === 5)?.c ?? clips[0]?.c),
  )
  const [input, load] = useState<AudioBuffer>(),
    [output, set] = useState<AudioBuffer>()
  const [name, rename] = useState(''),
    [preset, style] = useState(0),
    [strength, tune] = useState(0.35),
    [gate, noise] = useState(0.28),
    [key, scale] = useState(song.tonality ?? keyNames[0])
  const [speed, retune] = useState(0.38),
    [harmony, interval] = useState(0),
    [blend, level] = useState(0.35)
  const [trace, plot] = useState<number[][]>([]),
    [split, layer] = useState(false)
  const [selection, select] = useState<Selection>({ from: '0', to: '0' })
  const [context, whole] = useState(false)
  const rate = input?.sampleRate ?? 44100
  const start = frame(selection.from, rate)
  const end = frame(selection.to, rate)
  const partial = !!input && (start !== 0 || end !== input.length)
  const valid = !!input && (!partial || (start >= 0 && end <= input.length && end - start >= rate * 0.05))
  const [busy, wait] = useState(''),
    [status, msg] = useState(''),
    [playing, listen] = useState('')
  const fromField = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null),
    node = useRef<AudioBufferSourceNode | null>(null),
    worker = useRef<Worker | null>(null),
    token = useRef(0)
  function stop() {
    token.current++
    node.current?.stop()
    node.current = null
    listen('')
  }
  function reset() {
    stop()
    worker.current?.terminate()
    worker.current = null
    set(undefined)
    plot([])
    wait('')
    msg('')
  }
  async function read(src: Clip | File) {
    reset()
    const id = token.current
    if (src instanceof File) layer(false)
    pick(src instanceof File ? undefined : src)
    load(undefined)
    wait('Läser ljud…')
    try {
      const b = src instanceof File ? await decode(src) : await region(src, song)
      if (token.current !== id) return
      if (b.duration > 300.01) throw Error('Använd högst fem minuter ljud.')
      select({ from: '0', to: seconds(b.length, b.sampleRate) })
      whole(false)
      load(b)
      rename((src instanceof File ? src.name : src.sound.name).slice(0, 55))
    } catch (e) {
      if (token.current === id) msg(e instanceof Error ? e.message : 'Ljudet kunde inte läsas.')
    } finally {
      if (token.current === id) wait('')
    }
  }
  useEffect(() => {
    if (clip) void read(clip)
    return () => {
      token.current++
      node.current?.stop()
      worker.current?.terminate()
    }
  }, [])
  async function play(b: AudioBuffer, label: string) {
    stop()
    if (playing === label) return
    const id = token.current
    listen(label)
    msg((previous) => (previous === playbackError ? '' : previous))
    try {
      const ac = await runningDevice()
      if (id !== token.current) return
      const n = ac.createBufferSource(),
        g = ac.createGain()
      n.buffer = b
      g.gain.value = song.master * 0.7
      n.connect(g).connect(ac.destination)
      n.onended = () => {
        if (node.current === n) stop()
      }
      if (partial && !context) {
        const now = ac.currentTime
        const duration = (end - start) / rate
        const gain = g.gain.value
        g.gain
          .setValueAtTime(0, now)
          .linearRampToValueAtTime(gain, now + 0.003)
          .setValueAtTime(gain, now + duration - 0.003)
          .linearRampToValueAtTime(0, now + duration)
        n.start(now, start / rate, duration)
      } else n.start()
      node.current = n
    } catch {
      if (id !== token.current) return
      stop()
      msg(playbackError)
    }
  }
  function settingsChanged() {
    if (input) reset()
  }
  function choose(next: Selection) {
    reset()
    select(next)
    whole(false)
  }
  function process() {
    if (!input || !valid) return
    reset()
    wait('Analyserar rösten…')
    const id = token.current
    const fail = () => {
      if (id === token.current) {
        reset()
        msg('Bearbetningen misslyckades. Prova ett kortare klipp.')
      }
    }
    try {
      const w = new Worker(new URL('./vocal.worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      const data = new Float32Array(end - start)
      for (let c = 0; c < input.numberOfChannels; c++) {
        const channel = input.getChannelData(c)
        for (let i = 0; i < data.length; i++) data[i] += channel[start + i] / input.numberOfChannels
      }
      const idx = keyNames.indexOf(key)
      const notes =
        idx <= 0
          ? Array.from({ length: 12 }, (_, i) => i)
          : (idx <= 12 ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10]).map((n) => (n + idx - 1) % 12)
      w.onmessage = async (e) => {
        if (token.current !== id) return
        if (e.data.progress !== undefined) {
          wait('Analyserar · ' + e.data.progress + ' %')
          return
        }
        w.terminate()
        wait('Mixar rösten…')
        try {
          // Ren röst has no post-effects. Splice the worker's samples directly
          // instead of rendering another pair of buffers for a long phrase.
          const b = partial && preset === 0 ? undefined : await finish(e.data.out, preset)
          if (id !== token.current) return
          set(partial ? insertPhrase(input, b?.getChannelData(0) ?? e.data.out, start, end, split) : b)
          plot(e.data.trace)
          wait('')
          msg(
            e.data.voiced
              ? 'Tonhöjd hittades i ' +
                  e.data.voiced +
                  (partial ? ' % av avsnittet.' : ' % av klippet.') +
                  ' Jämför före och efter.'
              : 'Ingen tydlig ton hittades. Övrig bearbetning är klar.',
          )
        } catch {
          fail()
        }
      }
      w.onerror = fail
      w.postMessage(
        {
          data,
          rate: input.sampleRate,
          scale: notes,
          strength,
          gate,
          speed,
          harmony,
          split,
          blend: split ? 1 : blend,
        },
        [data.buffer],
      )
    } catch {
      fail()
    }
  }
  function save(extra: boolean) {
    if (!output) return
    const sound: Sound = {
      file: 'user-' + uid(),
      name: name + ' · ' + (split ? 'Kör' : presets[preset].name),
      seconds: output.duration,
      kind: 5,
      category: 'Egen sång',
    }
    if (extra && clip) separate(clip.start, sound, encodeWav(output))
    else apply(clip, sound, encodeWav(output))
  }
  return (
    <div className="vocals">
      <div className="voiceSource">
        <select
          aria-label="Sångklipp"
          value={clip?.id ?? ''}
          onChange={(e) => void read(clips.find(({ c }) => c.id === e.target.value)!.c)}
        >
          <option disabled value="">
            {input && !clip ? name : 'Välj ett ljudklipp'}
          </option>
          {clips.map(({ c, t }) => (
            <option key={c.id} value={c.id}>
              {t.name} · {c.sound.name} · {((c.start * 60) / song.bpm).toFixed(1)} s
            </option>
          ))}
        </select>
        <input
          hidden
          ref={file}
          type="file"
          accept="audio/*,.wav,.mp3,.ogg,.webm,.flac"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void read(f)
            e.target.value = ''
          }}
        />
        <button onClick={() => file.current?.click()}>
          <Upload />
          Importera röst
        </button>
        <button onClick={capture}>
          <Mic />
          Spela in sång
        </button>
        <button
          onClick={() => {
            if (output && !confirm('Lämna Sångstudio utan att lägga in den bearbetade rösten?')) return
            reset()
            takes(clip)
          }}
        >
          Tagningar
        </button>
      </div>
      {input ? (
        <>
          <VoiceShape input={input} name={name} start={start} end={end} valid={valid} choose={choose} />
          {input.numberOfChannels <= 2 && (
            <div className="voiceInterval">
              {(['from', 'to'] as const).map((field) => (
                <label key={field}>
                  {field === 'from' ? 'Från (s)' : 'Till (s)'}
                  <input
                    ref={field === 'from' ? fromField : undefined}
                    aria-label={field === 'from' ? 'Sång från sekunder' : 'Sång till sekunder'}
                    aria-invalid={!valid}
                    type="number"
                    min="0"
                    max={seconds(input.length, rate)}
                    step="0.001"
                    value={selection[field]}
                    onChange={(e) => choose({ ...selection, [field]: e.target.value })}
                  />
                </label>
              ))}
              <button
                onClick={() => {
                  choose({ from: '0', to: seconds(input.length, rate) })
                  fromField.current?.focus()
                }}
                disabled={!partial}
              >
                Välj hela
              </button>
              {partial && valid && (
                <label>
                  <input
                    type="checkbox"
                    checked={context}
                    onChange={(e) => {
                      stop()
                      whole(e.target.checked)
                    }}
                    disabled={!!busy}
                  />
                  Lyssna på hela klippet
                </label>
              )}
            </div>
          )}
          {!valid && <p role="alert">Markera minst 0,05 sekunder inom klippet eller välj hela.</p>}
          {trace.some((a) => a.length) && <PitchTrace trace={trace} harmony={!!harmony} partial={partial} />}
        </>
      ) : (
        <p>
          Välj en inspelning av en ensam röst. Vid ny inspelning hörs kompet i studion. Använd hörlurar och
          stoppa med fyrkanten.
        </p>
      )}
      <div className="voicePresets">
        {presets.map((s, i) => (
          <button
            key={i}
            aria-pressed={preset === i}
            onClick={() => {
              settingsChanged()
              style(i)
              noise(s.noise)
              tune(s.tune)
            }}
          >
            <b>{s.name}</b>
            <small>{s.label}</small>
          </button>
        ))}
      </div>
      <div className="voiceSettings">
        <label>
          Skala
          <select
            aria-label="Skala för tonhöjd"
            value={key}
            onChange={(e) => {
              settingsChanged()
              scale(e.target.value)
            }}
          >
            {keyNames.map((k, i) => (
              <option key={k} value={k}>
                {i ? k : 'Kromatisk'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tonhöjdskorrigering · {Math.round(strength * 100)} %
          <Range
            label="Tonhöjdskorrigering"
            value={strength}
            set={(v) => {
              settingsChanged()
              tune(v)
            }}
          />
        </label>
        <label>
          Brusgrind · {Math.round(gate * 100)} %
          <Range
            label="Brusgrind"
            value={gate}
            set={(v) => {
              settingsChanged()
              noise(v)
            }}
          />
        </label>
      </div>
      <div className="voiceSettings choirSettings">
        <label>
          Körstämma
          <select
            aria-label="Körstämma"
            value={harmony}
            onChange={(e) => {
              settingsChanged()
              interval(+e.target.value)
              layer(false)
            }}
          >
            <option value="0">Ingen kör</option>
            <option value="2">Ters över</option>
            <option value="-2">Ters under</option>
            <option value="4">Kvint över</option>
            <option value="-7">Oktav under</option>
          </select>
        </label>
        <label>
          Reaktionshastighet · {Math.round(speed * 100)} %
          <Range
            label="Reaktionshastighet"
            value={speed}
            set={(v) => {
              settingsChanged()
              retune(v)
            }}
          />
        </label>
        {harmony !== 0 ? (
          <div className="blend">
            <label>
              Körandel · {split ? 100 : Math.round(blend * 100)} %
              {!split && (
                <Range
                  label="Körandel"
                  value={blend}
                  set={(v) => {
                    settingsChanged()
                    level(v)
                  }}
                />
              )}
            </label>
            {clip && (
              <label className="voiceSplit">
                <input
                  type="checkbox"
                  aria-label="Eget körspår"
                  checked={split}
                  onChange={(e) => {
                    settingsChanged()
                    layer(e.target.checked)
                  }}
                />
                Eget körspår
              </label>
            )}
          </div>
        ) : (
          <p>Låg hastighet ger mjukare tonbyten.</p>
        )}
      </div>
      <p>
        {harmony !== 0 &&
          (key === keyNames[0] ? 'Kromatisk skala använder fasta intervall. ' : 'Kören följer vald skala. ')}
        Brusgrinden dämpar tysta partier mellan orden.{' '}
        {partial
          ? 'Bara avsnittet bearbetas i mono med mjuka kanter. Även ekot slutar inom markeringen. '
          : 'Bearbetningen görs i mono efter inspelningen. '}
        {split
          ? 'En separat stämma läggs vid originalklippet.'
          : clip
            ? 'Använd sång ersätter klippet. Lägg till sångspår behåller originalet.'
            : 'Resultatet hamnar på ett nytt spår vid markören.'}
      </p>
      <div className="labStatus" role={status === playbackError ? 'alert' : 'status'}>
        {busy || status}
      </div>
      <div className="actions">
        <button disabled={!valid || !!busy} onClick={() => play(input!, 'före')}>
          {playing === 'före' ? <Square /> : <Play />}Före
        </button>
        <button disabled={!output || !!busy} onClick={() => play(output!, 'efter')}>
          {playing === 'efter' ? <Square /> : <Play />}Efter
        </button>
        {busy ? (
          <button onClick={reset}>Avbryt</button>
        ) : (
          <button className={output ? '' : 'primary'} disabled={!valid} onClick={process}>
            <AudioLines />
            Bearbeta röst
          </button>
        )}
        {clip && !split && (
          <button disabled={!output} onClick={() => save(true)}>
            Lägg till sångspår
          </button>
        )}
        <button className={output ? 'primary' : ''} disabled={!output} onClick={() => save(split)}>
          {split ? 'Lägg till körspår' : 'Använd sång'}
        </button>
      </div>
    </div>
  )
}

function PitchTrace({ trace, harmony, partial }: { trace: number[][]; harmony: boolean; partial: boolean }) {
  const tones = trace.flat()
  const lo = Math.min(...tones) - 1,
    range = Math.max(...tones) - lo + 1
  const path = (column: number) =>
    trace
      .map((frame, i) =>
        frame.length
          ? (trace[i - 1]?.length ? 'L' : 'M') +
            ((i * 550) / trace.length).toFixed(2) +
            ' ' +
            (72 - ((frame[column] - lo) * 72) / range).toFixed(2)
          : '',
      )
      .join(' ')
  return (
    <div className="voiceShape">
      <b>
        Tonhöjd{partial && ' i avsnittet'} · <span style={{ color: '#bcc9e5' }}>Original</span> / Målröst{' '}
        {harmony && <span style={{ color: '#ffbe87' }}>/ Kör</span>}
      </b>
      <svg
        role="img"
        aria-label="Beräknade toner före och efter korrigering"
        viewBox="0 0 550 72"
        preserveAspectRatio="none"
      >
        {[0, 1, ...(harmony ? [2] : [])].map((i) => (
          <path
            key={i}
            d={path(i)}
            stroke={['#bcc9e5', 'currentColor', '#ffbe87'][i]}
            strokeWidth={i === 0 ? 2 : 1.5}
            fill="none"
          />
        ))}
      </svg>
    </div>
  )
}
function VoiceShape({
  input,
  name,
  start,
  end,
  valid,
  choose,
}: {
  input: AudioBuffer
  name: string
  start: number
  end: number
  valid: boolean
  choose: (next: Selection) => void
}) {
  const path = useMemo(() => {
    const bins = waveform(input, 550),
      max = Math.max(0.001, ...bins)
    return bins
      .map((n, i) => 'M' + (i * 550) / bins.length + ' ' + (36 - (n / max) * 34) + 'v' + (n / max) * 68)
      .join('')
  }, [input])
  const selectable = input.numberOfChannels <= 2 && input.duration > 0.05
  function drag(e: PointerEvent<SVGSVGElement>) {
    if (!selectable || e.button !== 0 || !e.isPrimary) return
    const el = e.currentTarget
    const { left, width } = el.getBoundingClientRect()
    const position = (x: number) => Math.round(Math.max(0, Math.min(1, (x - left) / width)) * input.length)
    const first = position(e.clientX)
    el.setPointerCapture(e.pointerId)
    const update = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== e.pointerId || !el.hasPointerCapture(e.pointerId)) return
      const last = position(ev.clientX)
      if (Math.abs(first - last) < input.sampleRate * 0.05) return
      choose({
        from: seconds(Math.min(first, last), input.sampleRate),
        to: seconds(Math.max(first, last), input.sampleRate),
      })
    }
    el.onpointermove = update
    el.onpointerup = update
    el.onlostpointercapture = () => {
      el.onpointerup = el.onpointermove = el.onlostpointercapture = null
    }
  }
  const x = (n: number) => (n / input.length) * 550
  return (
    <div className="voiceShape">
      <b>
        {name} · {+input.duration.toFixed(3)} s{selectable && ' · Dra för att välja avsnitt'}
      </b>
      <svg
        className={selectable ? 'voiceSelect' : undefined}
        onPointerDown={drag}
        viewBox="0 0 550 72"
        preserveAspectRatio="none"
      >
        <path stroke="currentColor" strokeWidth=".8" d={path} />
        {valid && (start > 0 || end < input.length) && (
          <>
            <rect x={0} width={x(start)} height="72" fill="#060815b0" />
            <rect x={x(end)} width={550 - x(end)} height="72" fill="#060815b0" />
            <rect
              x={x(start)}
              width={x(end - start)}
              height="72"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
      </svg>
    </div>
  )
}
