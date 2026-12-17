const prefix = self.registration.scope + 'najad-'
const cacheName = self.registration.scope + version
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const store = await caches.open(cacheName)
      // Limit in-flight requests. A failed install must leave the active version intact.
      const remaining = files.slice()
      try {
        await Promise.all(
          Array.from({ length: 10 }, async () => {
            while (remaining.length) {
              const f = remaining.shift()
              const req = new Request(new URL(f, self.registration.scope), {
                cache: 'reload',
                integrity: integrity[f] || '',
              })
              const response = await fetch(req)
              if (!response.ok) throw Error(f)
              await store.put(req, response)
            }
          }),
        )
      } catch (error) {
        remaining.length = 0
        await caches.delete(cacheName)
        throw error
      }
    })(),
  ),
)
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
  if (e.data === 'check')
    e.waitUntil(
      caches.open(cacheName).then(async (s) => {
        const keys = new Set((await s.keys()).map((x) => x.url))
        e.ports[0].postMessage(files.every((f) => keys.has(new URL(f, self.registration.scope).href)))
      }),
    )
})
