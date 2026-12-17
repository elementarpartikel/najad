const prefix = self.registration.scope + 'najad-'
const cacheName = self.registration.scope + version
async function retrieve(f, req, previous) {
  // Reuse only bytes that match the new release, even from a legacy cache.
  if (previous && /\.(ogg|flac|wav)$/.test(f)) {
    const old = await previous.match(req, { ignoreVary: true })
    if (old) {
      const hash = await crypto.subtle.digest('SHA-256', await old.clone().arrayBuffer())
      if ('sha256-' + btoa(String.fromCharCode(...new Uint8Array(hash))) === integrity[f]) return old
    }
  }
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(req, { signal: AbortSignal.timeout(30000) })
      if (!response.ok) throw Error(f)
      return response
    } catch (error) {
      if (attempt >= 2) throw error
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)))
    }
  }
}
async function populate(repair = false) {
  const store = await caches.open(cacheName)
  const oldName = (await caches.keys()).find((key) => key.startsWith(prefix) && key !== cacheName)
  const previous = oldName && (await caches.open(oldName))
  const remaining = files.slice()
  try {
    await Promise.all(
      Array.from({ length: 10 }, async () => {
        while (remaining.length) {
          const f = remaining.shift()
          const req = new Request(new URL(f, self.registration.scope), {
            cache: 'reload',
            integrity: integrity[f],
            mode: 'same-origin',
          })
          if (repair && (await store.match(req, { ignoreVary: true }))) continue
          await store.put(req, await retrieve(f, req, previous))
        }
      }),
    )
  } catch (error) {
    remaining.length = 0
    if (!repair) await caches.delete(cacheName)
    throw error
  }
}
self.addEventListener('install', (event) => event.waitUntil(populate()))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return
  event.respondWith(
    (async () => {
      const store = await caches.open(cacheName)
      // Precached files are immutable and identical for all same-origin requests.
      // A module request may send Origin even when the preload did not (Vary: Origin).
      const hit = await store.match(event.request, { ignoreSearch: true, ignoreVary: true })
      if (!hit && event.request.mode === 'navigate') return store.match('index.html', { ignoreVary: true })
      return hit || fetch(event.request)
    })(),
  )
})
self.addEventListener('message', (e) => {
  if (e.data === 'repair')
    e.waitUntil(
      populate(true).then(
        () => e.source?.postMessage('repaired'),
        () => e.source?.postMessage('repair-failed'),
      ),
    )
  if (e.data === 'check')
    e.waitUntil(
      caches.open(cacheName).then(async (s) => {
        const keys = new Set((await s.keys()).map((x) => x.url))
        e.ports[0].postMessage(files.every((f) => keys.has(new URL(f, self.registration.scope).href)))
      }),
    )
})
