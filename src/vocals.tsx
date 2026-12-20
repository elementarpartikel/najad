import { useEffect, useRef, useState, useMemo } from 'react'
import { Mic, Play, Square, Upload, AudioLines } from 'lucide-react'
import { type Song, type Sound, type Clip, keyNames, uid } from './music'
import { region } from './wave'
import { decode, runningDevice, encodeWav, waveform } from './audio'
import { Range } from './components'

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
export function Vocals({
  song,
  selected,
  capture,
  apply,
  separate,
}: {
  song: Song
  selected?: Clip
  capture: () => void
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
  const [busy, wait] = useState(''),
    [status, msg] = useState(''),
    [playing, listen] = useState('')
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
      n.start()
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
  function process() {
    if (!input) return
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
      const data = new Float32Array(input.length)
      for (let c = 0; c < input.numberOfChannels; c++) {
        const channel = input.getChannelData(c)
        for (let i = 0; i < data.length; i++) data[i] += channel[i] / input.numberOfChannels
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
          const b = await finish(e.data.out, preset)
          if (id !== token.current) return
          set(b)
          plot(e.data.trace)
          wait('')
          msg(
            e.data.voiced
              ? 'Tonhöjd hittades i ' + e.data.voiced + ' % av klippet. Jämför före och efter.'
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
      </div>
      {input ? (
        trace.length && trace.some((a) => a.length) ? (
          <PitchTrace trace={trace} harmony={!!harmony} />
        ) : (
          <VoiceShape input={input} name={name} />
        )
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
        Brusgrinden dämpar tysta partier mellan orden. Bearbetningen görs i mono efter inspelningen.{' '}
        {split
          ? 'En separat stämma läggs vid originalklippet.'
          : clip
            ? 'Det valda klippet ersätts. Du kan ångra.'
            : 'Resultatet hamnar på ett nytt spår vid markören.'}
      </p>
      <div className="labStatus" role={status === playbackError ? 'alert' : 'status'}>
        {busy || status}
      </div>
      <div className="actions">
        <button disabled={!input || !!busy} onClick={() => play(input!, 'före')}>
          {playing === 'före' ? <Square /> : <Play />}Före
        </button>
        <button disabled={!output || !!busy} onClick={() => play(output!, 'efter')}>
          {playing === 'efter' ? <Square /> : <Play />}Efter
        </button>
        {busy ? (
          <button onClick={reset}>Avbryt</button>
        ) : (
          <button className={output ? '' : 'primary'} disabled={!input} onClick={process}>
            <AudioLines />
            Bearbeta röst
          </button>
        )}
        <button
          className={output ? 'primary' : ''}
          disabled={!output}
          onClick={() => {
            if (output)
              (split && clip ? separate.bind(null, clip.start) : apply.bind(null, clip))(
                {
                  file: 'user-' + uid(),
                  name: name + ' · ' + (split ? 'Kör' : presets[preset].name),
                  seconds: output.duration,
                  kind: 5,
                  category: 'Egen sång',
                },
                encodeWav(output),
              )
          }}
        >
          {split ? 'Lägg till körspår' : 'Använd sång'}
        </button>
      </div>
    </div>
  )
}

function PitchTrace({ trace, harmony }: { trace: number[][]; harmony: boolean }) {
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
        Tonhöjd · <span style={{ color: '#bcc9e5' }}>Original</span> / Målröst{' '}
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
function VoiceShape({ input, name }: { input: AudioBuffer; name: string }) {
  const path = useMemo(() => {
    const bins = waveform(input, 550),
      max = Math.max(0.001, ...bins)
    return bins
      .map((n, i) => 'M' + (i * 550) / bins.length + ' ' + (36 - (n / max) * 34) + 'v' + (n / max) * 68)
      .join('')
  }, [input])
  return (
    <div className="voiceShape">
      <b>
        {name} · {input.duration.toFixed(1)} s
      </b>
      <svg viewBox="0 0 550 72" preserveAspectRatio="none">
        <path stroke="currentColor" strokeWidth=".8" d={path} />
      </svg>
    </div>
  )
}
