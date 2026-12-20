import { useEffect, useState, useSyncExternalStore } from 'react'

type State = 'ready' | 'loading' | 'error' | 'waiting' | 'uncontrolled'
let state: State = 'loading'
let registration: ServiceWorkerRegistration | undefined
let generation = 0
let timeout: number | undefined
const listeners = new Set<() => void>()
function publish(next: State) {
  clearTimeout(timeout)
  state = next
  if (next === 'loading') timeout = window.setTimeout(() => publish('error'), 240000)
  for (const notify of listeners) notify()
}
function check(worker: ServiceWorker, verify = false) {
  return new Promise<boolean>((resolve) => {
    const channel = new MessageChannel()
    function done(ok: boolean) {
      clearTimeout(timer)
      channel.port1.close()
      resolve(ok)
    }
    const timer = setTimeout(() => done(false), verify ? 120000 : 10000)
    channel.port1.onmessage = (e) => done(e.data === true)
    try {
      worker.postMessage(verify ? 'verify' : 'check', [channel.port2])
    } catch {
      done(false)
    }
  })
}
// A previous active worker cannot certify an installing or waiting release.
const watched = new WeakSet<ServiceWorker>()
function inspect() {
  const reg = registration
  if (!reg) return
  const token = ++generation
  const candidate = reg.installing ?? reg.waiting ?? reg.active
  if (!candidate) return publish('error')
  if (!watched.has(candidate)) {
    watched.add(candidate)
    let activated = candidate.state === 'activated'
    candidate.addEventListener('statechange', () => {
      if (reg !== registration) return
      if (candidate.state === 'activated') activated = true
      if (candidate.state === 'redundant' && !activated && !reg.installing && !reg.waiting) {
        ++generation
        publish('error')
      } else inspect()
    })
  }
  if (reg.waiting && !reg.installing && reg.active) return publish('waiting')
  if (candidate.state !== 'activated') return publish('loading')
  if (navigator.serviceWorker.controller !== candidate) return publish('uncontrolled')
  void check(candidate).then((ok) => {
    if (token === generation)
      publish(navigator.serviceWorker.controller !== candidate ? 'uncontrolled' : ok ? 'ready' : 'error')
  })
}
async function start(retry = false) {
  ++generation
  publish('loading')
  if (!import.meta.env.PROD || !navigator.serviceWorker) return publish('error')
  try {
    if (!registration || (!registration.active && !registration.waiting && !registration.installing)) {
      registration?.removeEventListener('updatefound', inspect)
      registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      registration.addEventListener('updatefound', inspect)
      navigator.serviceWorker.addEventListener('controllerchange', inspect)
    }
    const reg = registration
    // Finish the browser's update check before accepting an older active cache.
    if (!reg.installing && !reg.waiting && reg.active) {
      try {
        await reg.update()
      } catch {
        /* An offline launch still verifies the local cache. */
      }
      // File names alone cannot tell whether a cached response is readable.
      if (retry && !reg.installing && !reg.waiting && reg.active && navigator.serviceWorker.controller === reg.active) {
        reg.active.postMessage('repair')
        return
      }
    }
    inspect()
  } catch {
    publish('error')
  }
}
export function retryOffline() {
  void start(true)
}
export function useOffline() {
  return useSyncExternalStore(subscribe, () => state)
}
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export async function offline() {
  const reg = registration
  if (!reg?.active || reg.installing || reg.waiting || state !== 'ready') return false
  const worker = reg.active
  if (worker !== navigator.serviceWorker.controller) {
    publish('uncontrolled')
    return false
  }
  const token = generation
  const ok = await check(worker, true)
  if (
    token !== generation ||
    reg.installing ||
    reg.waiting ||
    worker !== reg.active ||
    worker !== navigator.serviceWorker.controller ||
    state !== 'ready'
  )
    return false
  publish(ok ? 'ready' : 'error')
  return ok
}
if (import.meta.env.PROD && navigator.serviceWorker) {
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.source !== registration?.active || registration?.installing || registration?.waiting) return
    if (e.data === 'repaired') inspect()
    else if (e.data === 'repair-failed' || e.data === 'damaged') {
      ++generation
      publish('error')
    }
  })
  void navigator.storage?.persist?.().catch(() => false)
}
void start()

const temporaryStorage = 'Tillfällig lagring. Webbläsaren kan rensa lokala data vid platsbrist.'
const lowStorage = (left: number) =>
  ' Lite utrymme kvar (' + Math.floor(left) + ' MiB). Hämta en kopia av projektet.'

export function StorageStatus() {
  const [message, set] = useState('Kontrollerar lagringsutrymme…')
  useEffect(() => {
    async function read() {
      const protectedStorage = await navigator.storage.persisted()
      const { usage, quota } = await navigator.storage.estimate()
      const left =
        quota !== undefined && usage !== undefined ? Math.max(0, quota - usage) / 1048576 : undefined
      set(
        (protectedStorage ? 'Beständig lagring beviljad.' : temporaryStorage) +
          (left !== undefined && left < 200 ? lowStorage(left) : ''),
      )
    }
    void read().catch(() => set('Det gick inte att kontrollera lagringsutrymmet. Hämta en projektkopia.'))
  }, [])
  // The dialog is vertically centered. Reserve the lines for the storage
  // warning so that a late estimate cannot move a button under the pointer.
  return (
    <p role="status" className="storageStatus" data-reserve={temporaryStorage + lowStorage(188)}>
      <span>{message}</span>
    </p>
  )
}
