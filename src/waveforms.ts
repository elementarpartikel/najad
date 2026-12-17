import { decode, waveform } from './audio'

// Limit the file reads as well as the decodes. Copies and zoom changes can
// share an ongoing decode, even when the file is larger than the audio cache.
type Request = { bins: number; show: (bars: number[]) => void }
const jobs = new Map<Blob, Set<Request>>()
const waiting = new Set<Blob>()
let active = 0

async function draw(blob: Blob, requests: Set<Request>) {
  active++
  try {
    const buffer = await decode(blob)
    for (const { bins, show } of requests) show(waveform(buffer, bins))
  } catch {
    for (const { show } of requests) show([])
  } finally {
    active--
    jobs.delete(blob)
    pump()
  }
}

function pump() {
  while (active < 2 && waiting.size) {
    const blob = waiting.values().next().value!
    waiting.delete(blob)
    void draw(blob, jobs.get(blob)!)
  }
}

export function requestWaveform(blob: Blob, bins: number, show: Request['show']) {
  const request = { bins, show }
  const requests = jobs.get(blob) ?? new Set<Request>()
  requests.add(request)
  if (!jobs.has(blob)) {
    jobs.set(blob, requests)
    waiting.add(blob)
    pump()
  }
  return () => {
    requests.delete(request)
    if (!requests.size && jobs.get(blob) === requests && waiting.delete(blob)) jobs.delete(blob)
  }
}
