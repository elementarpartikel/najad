import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'

test('Reparation väntar in borttagning och kontrollen därefter läser nya byte', async () => {
  const handlers = {},
    messages = [],
    answers = []
  const scope = 'https://studio.test/najad/'
  const name = 'drums.ogg'
  const deleting = Promise.withResolvers()
  const resume = Promise.withResolvers()
  let bytes = 'skadat'
  let fetches = 0
  let inventories = 0
  const store = {
    async keys() {
      inventories++
      return bytes ? [{ url: scope + name }] : []
    },
    async match() {
      return bytes ? new Response(bytes) : undefined
    },
    async delete(url) {
      if (url.href !== scope + name) return false
      deleting.resolve()
      await resume.promise
      bytes = undefined
    },
    async put(req, response) {
      bytes = await response.text()
    },
  }
  runInNewContext(readFileSync('tools/worker.js', 'utf8'), {
    self: {
      registration: { scope },
      addEventListener(event, handle) {
        handlers[event] = handle
      },
      clients: { matchAll: async () => [{ postMessage: (value) => messages.push(value) }] },
    },
    caches: { has: async () => true, keys: async () => [], open: async () => store },
    files: [name],
    version: 'najad-test',
    pages: {},
    integrity: { [name]: 'sha256-' + createHash('sha256').update('helt').digest('base64') },
    URL,
    crypto,
    btoa,
    Request,
    Response,
    AbortController,
    AbortSignal,
    async fetch() {
      fetches++
      return new Response('helt')
    },
  })
  function send(data) {
    let done
    handlers.message({
      data,
      ports: [{ postMessage: (ok) => answers.push(ok) }],
      waitUntil(p) {
        done = p
      },
    })
    return done
  }
  const check = send('verify')
  await deleting.promise
  const repair = send('repair')
  const again = send('repair')
  const sound = send({ verifySound: scope + name })
  const after = send('verify')
  resume.resolve()
  await Promise.all([check, repair, again, sound, after])
  assert.equal(bytes, 'helt')
  assert.equal(fetches, 1)
  assert.equal(inventories, 2, 'Reparation och lyckad full kontroll listar filerna, inte ett enskilt ljud')
  assert.deepEqual(messages, ['repaired'])
  assert.deepEqual(answers, [false, true])
})

test('Läsfel lämnar filerna kvar, stoppar inte resten av kontrollen och kan repareras', async () => {
  const scope = 'https://studio.test/najad/'
  const files = ['bad.ogg', 'ok.ogg', 'transient.ogg', 'disk.ogg', 'entry.ogg']
  const data = new Map(files.map((file) => [scope + file, file]))
  const integrity = Object.fromEntries(
    files.map((name) => [name, 'sha256-' + createHash('sha256').update(name).digest('base64')]),
  )
  const bad = scope + files[0]
  const transient = scope + files[2]
  const disk = scope + files[3]
  const entry = scope + files[4]
  const faults = new Set([transient, disk, entry])
  const messages = []
  const fetched = []
  let online = false
  const store = {
    async keys() {
      return [...data.keys()].map((url) => ({ url }))
    },
    async match(key) {
      const url = key.href ?? key.url
      if (!data.has(url)) return
      const response = new Response(data.get(url))
      if (faults.has(url)) {
        const fail = () => { throw new DOMException('Läsfel', 'NotReadableError') }
        if (url === entry) fail()
        response.arrayBuffer = fail
      }
      return response
    },
    async delete(key) {
      return data.delete(key.href ?? key.url)
    },
    async put(key, response) {
      const url = key.href ?? key.url
      data.set(url, await response.text())
      faults.delete(url)
    },
  }
  function boot() {
    const handlers = {}
    runInNewContext(readFileSync('tools/worker.js', 'utf8'), {
      self: {
        registration: { scope },
        addEventListener(event, handle) {
          handlers[event] = handle
        },
        clients: { matchAll: async () => [{ postMessage: (value) => messages.push(value) }] },
      },
      caches: { has: async () => true, keys: async () => [], open: async () => store },
      version: 'najad-test',
      pages: {},
      files, integrity, URL, crypto, btoa, Request, Response, AbortController, AbortSignal,
      setTimeout: (callback) => queueMicrotask(callback),
      async fetch(req) {
        if (!online) throw new TypeError('Nätet är avstängt')
        fetched.push(req.url)
        return new Response(req.url.slice(scope.length))
      },
    })
    return async (data) => {
      let done, answer
      handlers.message({
        data,
        ports: [{ postMessage: (ok) => { answer = ok } }],
        waitUntil(p) { done = p },
      })
      await done
      return answer
    }
  }
  const send = boot()
  assert.equal(await send('check'), true)
  assert.equal(await send('verify'), false)
  assert(messages.includes('damaged'))
  assert.equal(await boot()('check'), false, 'Alla nycklar finns kvar men en läsning misslyckades')
  assert(files.every((file) => data.has(scope + file)))
  await send('repair')
  assert.equal(messages.at(-1), 'repair-failed')
  assert.equal(await boot()('check'), false)
  assert(files.every((file) => data.get(scope + file) === file), 'Omförsök utan nät ska bevara filerna')
  online = true
  data.set(bad, 'Trasigt')
  assert.equal(await send('verify'), false)
  assert(!data.has(bad), 'Även filer efter tre läsfel ska undersökas')
  faults.delete(transient)
  const repaired = boot()
  await repaired('repair')
  assert.deepEqual(fetched.sort(), [bad, disk, entry].sort())
  assert.equal(data.size, files.length)
  assert.equal(await repaired('check'), true)
  assert.equal(await repaired('verify'), true)
  assert.equal(messages.at(-1), 'repaired')
})

// Keep all keys present and make the browser return HTML for the icon.
// The response bytes alone are valid, so only a real repair can fix the type.
function iconCache() {
  const scope = 'https://studio.test/najad/'
  const icon = scope + 'icon.svg'
  const svg = '<svg/>'
  const data = new Map([[icon, new Response(svg, { headers: { 'Content-Type': 'text/html' } })]])
  const messages = []
  let fetches = 0
  const store = {
    keys: async () => [...data.keys()].map((url) => ({ url })),
    match: async (req) => data.get(req.url ?? req.href)?.clone(),
    put: async (req, response) => data.set(req.url ?? req.href, response),
    delete: async (req) => data.delete(req.url ?? req.href),
  }
  const caches = { has: async () => true, keys: async () => [], open: async () => store }
  function boot() {
    const handlers = {}
    runInNewContext(readFileSync('tools/worker.js', 'utf8'), {
      self: {
        registration: { scope },
        addEventListener(event, handle) { handlers[event] = handle },
        clients: { matchAll: async () => [{ postMessage: (value) => messages.push(value) }] },
      },
      caches, version: 'najad-test', files: ['icon.svg'], pages: {},
      integrity: { 'icon.svg': 'sha256-' + createHash('sha256').update(svg).digest('base64') },
      URL, crypto, btoa, Request, Response, AbortController, AbortSignal,
      async fetch(req) {
        assert.equal(req.url, icon)
        fetches++
        return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } })
      },
    })
    return async (data) => {
      let done, answer
      handlers.message({
        data,
        ports: [{ postMessage: (value) => { answer = value } }],
        waitUntil(p) { done = p },
      })
      await done
      return answer
    }
  }
  return { boot, store, caches, messages, fetches: () => fetches }
}

test('Förlorad fil under reparation och frikopplad cache under kontroll kan inte få grönt', async () => {
  const { boot, store, caches, messages } = iconCache()
  const send = boot()
  const read = store.match
  store.match = async (req) => {
    const hit = await read(req)
    if (hit?.headers.get('Content-Type') === 'image/svg+xml') {
      await store.delete(req)
      store.match = read
    }
    return hit
  }
  await send('repair')
  assert.equal(messages.at(-1), 'repair-failed')
  await send('repair')
  assert.equal(messages.at(-1), 'repaired')
  assert.equal(await send('verify'), true)
  // The current handle still returns every key, the named cache no longer does.
  store.match = async (req) => {
    const hit = await read(req)
    caches.open = async () => ({ keys: async () => [] })
    return hit
  }
  assert.equal(await send('verify'), false)
  assert.equal(messages.at(-1), 'damaged')
})

test('Nyckelkontrollen kan inte ge grönt under reparation av fel medietyp', async () => {
  const { boot, store, messages, fetches } = iconCache()
  const send = boot()
  const started = Promise.withResolvers()
  const resume = Promise.withResolvers()
  const match = store.match
  let reads = 0
  store.match = async (req) => {
    reads++
    started.resolve()
    await resume.promise
    return match(req)
  }
  assert.equal(await send('check'), true)
  assert.equal(reads, 0, 'Vanlig snabbstart ska slippa läsa alla filer')
  const keys = store.keys
  const reading = Promise.withResolvers()
  const release = Promise.withResolvers()
  store.keys = async () => {
    reading.resolve()
    await release.promise
    return keys()
  }
  const earlier = send('check')
  await reading.promise
  const repair = send('repair')
  await started.promise
  release.resolve()
  assert.equal(await earlier, false, 'En tidigare påbörjad kontroll måste också se reparationen')
  assert.equal(await send('check'), false, 'Alla nycklar finns kvar men reparation pågår')
  const verify = send('verify')
  resume.resolve()
  await repair
  assert.equal(await verify, true)
  assert.equal(await send('check'), true)
  assert.equal(fetches(), 1)
  assert.deepEqual(messages, ['repaired'])
})

test('Otillgänglig cache behåller varning i minnet och kan repareras efter återkomst', async () => {
  const { caches, boot, messages } = iconCache()
  const send = boot()
  const open = caches.open
  caches.open = async () => {
    throw new DOMException('Lagring otillgänglig', 'NotReadableError')
  }
  await send('repair')
  assert.deepEqual(messages, ['repair-failed'])
  caches.open = open
  assert.equal(await send('check'), false)
  await send('repair')
  assert.equal(await send('check'), true)
  assert.deepEqual(messages, ['repair-failed', 'repaired'])
})

for (const method of ['keys', 'open']) {
  test('Fel vid caches.' + method + ' under reparation kvarstår tills nytt försök lyckas', async () => {
    const { caches, boot, messages, fetches } = iconCache()
    const send = boot()
    const ok = caches[method]
    caches[method] = async () => {
      caches[method] = ok
      throw new DOMException('Försök igen', 'NotReadableError')
    }
    await send('repair')
    assert.deepEqual(messages, ['repair-failed'])
    assert.equal(await send('check'), false)
    const next = boot()
    assert.equal(await next('check'), false, 'Varning efter worker-omstart')
    await next('repair')
    assert.equal(await next('check'), true)
    assert.equal(await boot()('check'), true)
    assert.equal(fetches(), 1)
    assert.deepEqual(messages, ['repair-failed', 'repaired'])
  })
}
