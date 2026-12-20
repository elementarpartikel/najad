const prefix = self.registration.scope + 'najad-'
// A child scope (for example ./najad-pilot/) shares the origin's CacheStorage.
const previousRelease = (key) =>
  key.startsWith(prefix) &&
  key !== cacheName &&
  /^(?:v2-)?(?:\d+-)?[a-f0-9]{14}$/.test(key.slice(prefix.length))
// A waiting 0.11.5 worker must not recognise and delete this new install.
const cacheName = prefix + 'v2-' + version.slice('najad-'.length)
// A read exception can leave all file names in place. Keep the warning
// across worker restarts until a full repair has read the actual contents.
const recheck = new URL('.najad-recheck', self.registration.scope)
let needsRepair = false
// Integrity covers the bytes, but a browser also checks the media type before
// running modules and loading stylesheets. HTML is supplied by the build.
function usable(f, response) {
  if (!response.ok) return false
  if (!/\.(js|css|html|svg)$/.test(f)) return true
  const type = response.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (f.endsWith('.html')) return type === 'text/html'
  if (f.endsWith('.svg')) return type === 'image/svg+xml'
  if (f.endsWith('.css')) return type === 'text/css'
  return /^(?:(?:application|text)\/(?:x-)?(?:java|ecma)script|text\/(?:javascript1\.[0-5]|jscript|livescript))$/.test(type)
}
async function matches(f, response, preserve = true) {
  if (!usable(f, response)) return false
  const hash = await crypto.subtle.digest(
    'SHA-256',
    await (preserve ? response.clone() : response).arrayBuffer(),
  )
  return 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(hash))) === integrity[f]
}
async function retrieve(f, req, previous, signal) {
  // Static hosts may inject a toolbar into HTML. Cache the exact build instead.
  if (Object.hasOwn(pages, f)) {
    const response = new Response(pages[f], {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: data:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'self'; form-action 'self'",
        'Permissions-Policy': 'microphone=(self), midi=(self), camera=()',
      },
    })
    if (!(await matches(f, response))) throw Error(f)
    return response
  }
  // Reuse only bytes that match the new release, even from a legacy cache.
  if (previous && /\.(ogg|flac|wav)$/.test(f)) {
    try {
      const old = await caches.match(req, { cacheName: previous, ignoreVary: true })
      if (old && (await matches(f, old))) return old
    } catch {
      // An unreadable old cache is not a reason to block a new installation.
    }
  }
  for (let attempt = 0; ; attempt++) {
    try {
      signal.throwIfAborted()
      const response = await fetch(req, { signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]) })
      if (!usable(f, response)) throw Error(f)
      return response
    } catch (error) {
      if (signal.aborted || attempt >= 2) throw error
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)))
    }
  }
}
async function populate(repair = false) {
  let existing, store
  const remaining = files.slice()
  const controller = new AbortController()
  let jobs = []
  try {
    existing = await caches.keys()
    store = await caches.open(cacheName)
    const previous = existing.findLast(previousRelease)
    jobs = Array.from({ length: repair ? 3 : 10 }, async () => {
      while (remaining.length) {
        const f = remaining.shift()
        const req = new Request(new URL(f, self.registration.scope), {
          cache: 'reload',
          integrity: integrity[f],
          mode: 'same-origin',
        })
        if (repair && (await intact(store, req, f).catch(() => false))) continue
        const response = await retrieve(f, req, previous, controller.signal)
        controller.signal.throwIfAborted()
        await store.put(req, response)
        if (repair && !(await intact(store, req, f))) throw Error(f)
      }
    })
    await Promise.all(jobs)
    // A deleted Cache object can still accept writes but is no longer addressable.
    if (!(await caches.has(cacheName))) throw Error('Offlinecachen försvann under installationen.')
    if (repair || existing.includes(cacheName)) {
      await store.delete(recheck)
      needsRepair = false
    }
    if (!(await complete())) throw Error('En fil försvann medan offlinepaketet förbereddes.')
  } catch (error) {
    remaining.length = 0
    controller.abort()
    await Promise.allSettled(jobs)
    if (repair) await flagReadError(store)
    else if (store && !existing.includes(cacheName)) await caches.delete(cacheName)
    throw error
  }
}
self.addEventListener('install', (event) => event.waitUntil(populate()))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      // Take the snapshot BEFORE checking for another installation. A newer
      // worker can already be downloading when this waiting worker activates.
      // Cache order alone is insufficient when rolling back to a previous build.
      const keys = await caches.keys()
      if (keys.includes(cacheName) && !self.registration.installing && !self.registration.waiting)
        for (const key of keys) if (previousRelease(key)) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return
  event.respondWith(
    (async () => {
      const path = new URL(event.request.url).pathname
      const scope = self.registration.scope
      const home = event.request.mode === 'navigate' && path === new URL(scope).pathname
      let store
      try {
        store = await caches.open(cacheName)
        // A module request may send Origin even when the preload did not (Vary: Origin).
        const hit = await store.match(event.request, { ignoreSearch: true, ignoreVary: true })
        // Chrome may reject an entry even when its cache key and bytes are
        // intact. Treat a bad type like a read error and try the network.
        if (hit) {
          if (!usable(path, hit)) throw Error(path)
          return hit
        }
        if (home) {
          const index = await store.match(new URL('index.html', scope), { ignoreVary: true })
          if (index) {
            if (!usable('index.html', index)) throw Error('index.html')
            return index
          }
        }
      } catch {
        if (home || files.some((f) => new URL(f, scope).pathname === path)) await flagReadError(store)
      }
      // A file can disappear after startup. Don't keep displaying a green
      // status just because the network is currently covering the gap.
      if (home || files.some((f) => new URL(f, scope).pathname === path)) await damaged()
      return fetch(event.request)
    })(),
  )
})
async function damaged() {
  if (repairing) return
  const clients = await self.clients.matchAll({ type: 'window' })
  if (!repairing) for (const client of clients) client.postMessage('damaged')
}
async function flagReadError(store) {
  needsRepair = true
  // A transient error listing or opening caches can happen before the first
  // file is checked. Try once to retain the warning across worker restarts.
  store ??= await caches.open(cacheName).catch(() => undefined)
  await store?.put(recheck, new Response('1')).catch(() => {})
}
async function intact(store, req, name) {
  const hit = await store.match(req, { ignoreVary: true })
  return !!hit && matches(name, hit, false)
}
async function complete() {
  // Reopen by name. A detached handle can keep answering after eviction.
  const store = await caches.open(cacheName)
  const keys = new Set((await store.keys()).map((x) => x.url))
  return !needsRepair && !keys.has(recheck.href) &&
    files.every((f) => keys.has(new URL(f, self.registration.scope).href))
}
async function verify(names) {
  const store = await caches.open(cacheName).catch(() => undefined)
  if (!store) {
    await flagReadError()
    await damaged()
    return false
  }
  const pending = names.slice()
  let ok = true
  let unreadable = false
  // Keep the remaining queue running even when one disk read fails.
  await Promise.all(
    Array.from({ length: Math.min(3, names.length) }, async () => {
      while (pending.length) {
        const name = pending.pop()
        const url = new URL(name, self.registration.scope)
        try {
          const hit = await store.match(url, { ignoreVary: true })
          if (!hit) ok = false
          else if (!(await matches(name, hit, false))) {
            ok = false
            // Discard only confirmed mismatches. Leave a possibly healthy
            // file in place on an I/O error until we can replace it.
            await store.delete(url, { ignoreVary: true })
          }
        } catch {
          ok = false
          unreadable = true
        }
      }
    }),
  )
  // A file read early in the scan can disappear before the last read.
  // Only a full scan needs this final inventory, never a single sound check.
  if (ok && names === files) {
    try {
      ok = await complete()
    } catch {
      ok = false
      unreadable = true
    }
  }
  if (unreadable) await flagReadError(store)
  if (!ok) await damaged()
  return ok
}
// A verification can delete a corrupt entry. Finish those deletes before
// repairing and let checks requested during a repair see the repaired bytes.
let maintenance = Promise.resolve()
function enqueue(task) {
  const result = maintenance.then(task)
  maintenance = result.catch(() => {})
  return result
}
let repairing, checking
self.addEventListener('message', (e) => {
  if (e.data === 'verify' && e.ports[0]) {
    if (!checking) {
      const current = enqueue(() => verify(files)).finally(() => {
        if (checking === current) checking = undefined
      })
      checking = current
    }
    e.waitUntil(
      checking.then(
        (ok) => e.ports[0].postMessage(ok),
        () => e.ports[0].postMessage(false),
      ),
    )
  }
  if (typeof e.data?.verifySound === 'string') {
    const name = files.find(
      (f) => /\.(ogg|flac|wav)$/.test(f) && new URL(f, self.registration.scope).href === e.data.verifySound,
    )
    if (name) e.waitUntil(enqueue(() => verify([name])))
  }
  if (e.data === 'repair') {
    if (!repairing) checking = undefined
    repairing ??= enqueue(async () => {
      try {
        const result = await populate(true).then(
          () => 'repaired',
          () => 'repair-failed',
        )
        for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage(result)
      } finally {
        repairing = undefined
      }
    })
    e.waitUntil(repairing)
  }
  if (e.data === 'check' && e.ports[0]) {
    // A quick key check cannot certify the contents while another tab
    // repairs them. The repaired message triggers a fresh check in all tabs.
    if (repairing || needsRepair) return e.ports[0].postMessage(false)
    e.waitUntil(
      complete()
        .then((ok) => e.ports[0].postMessage(ok && !repairing && !needsRepair))
        .catch(() => e.ports[0].postMessage(false)),
    )
  }
})
