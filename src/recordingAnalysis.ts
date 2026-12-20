import { decode } from './audio'
import type { Song, Clip } from './music'

export type Profile = {
  pulse: { bpm?: number; offset?: number; uncertain: boolean }
  key?: string
  uncertain: boolean
  rows: number[][]
  frameSeconds: number
  duration: number
  peaks: number[]
}
export const maxSeconds = 90
const maxBytes = 24 * 1024 * 1024
export function maxStartMs(duration: number) {
  return Math.floor(duration * 1000 + 1e-7) - 100
}
// Don't offer another bar of accompaniment for a few milliseconds left by
// resampling or onset estimation. Never extend or shorten the source itself.
export function recordingBeats(duration: number, shift: number, bpm: number, bar: number) {
  const length = ((duration - shift) * bpm) / 60
  const complete = Math.floor(length / bar) * bar
  return complete && ((length - complete) * 60) / bpm < 0.02 ? complete : length
}
export function ownRecording(p: Song, c: Clip) {
  const { file, beats, seconds } = c.sound
  return !!file && !beats && !!seconds && Object.hasOwn(p.assets, file)
}
export function analysisLimit(p: Song, c: Clip) {
  if (c.sound.seconds! > maxSeconds || p.assets[c.sound.file!].size > maxBytes)
    return 'Hela ljudfilen får vara högst 90 sekunder och 24 MiB. Spara en kortare del som ett nytt ljud i ljudredigeraren.'
  if ((c.len * 60) / p.bpm < 0.25 - 1e-9)
    return 'Välj ett längre klipp. Analysen behöver minst en kvarts sekund.'
}

// decodeAudioData cannot be interrupted. Never stack decoders when switching
// clips rapidly, and leave the shared decoder available to ordinary playback.
let decoding = Promise.resolve()
function readRecording(blob: Blob, signal: AbortSignal) {
  const pending = decoding.then(() => {
    signal.throwIfAborted()
    return decode(blob)
  })
  decoding = pending.then(
    () => {},
    () => {},
  )
  return pending
}

export async function scanRecording(
  p: Song,
  c: Clip,
  signal: AbortSignal,
  status: (s: string) => void,
): Promise<Profile> {
  const limit = analysisLimit(p, c)
  if (limit) throw Error(limit)
  signal.throwIfAborted()
  const buffer = await readRecording(p.assets[c.sound.file!], signal)
  signal.throwIfAborted()
  const rate = buffer.sampleRate
  const start = Math.round(((c.offset * 60) / p.bpm) * rate)
  const count = Math.min(buffer.length - start, Math.round(((c.len * 60) / p.bpm) * rate))
  if (buffer.duration > maxSeconds || buffer.numberOfChannels > 2 || count < rate / 4)
    throw Error(
      'Välj en mono- eller stereofil på högst 90 sekunder med minst en kvarts sekund ljud i klippet.',
    )
  // Send only the audible slice. Transferring the actual playback buffer would detach it.
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => {
    const data = new Float32Array(count)
    buffer.copyFromChannel(data, index, start)
    return data
  })
  status('Söker pulsen…')
  const worker = new Worker(new URL('./analysis.worker.ts', import.meta.url), { type: 'module' })
  let timer: number | undefined
  try {
    return await new Promise<Profile>((resolve, reject) => {
      const fail = () =>
        reject(Error('Analysen kunde inte slutföras. Kontrollera offlinepaketet och försök igen.'))
      timer = window.setTimeout(fail, 30000)
      signal.onabort = () => reject(signal.reason)
      worker.onmessage = ({ data }: MessageEvent<string | Profile>) => {
        if (signal.aborted) return
        if (typeof data === 'string') status(data)
        else resolve(data)
      }
      worker.onerror = fail
      worker.onmessageerror = fail
      worker.postMessage(
        { channels, rate, project: { bpm: p.bpm, meter: p.meter } },
        channels.map((ch) => ch.buffer),
      )
    })
  } finally {
    signal.onabort = null
    clearTimeout(timer)
    worker.terminate()
  }
}
