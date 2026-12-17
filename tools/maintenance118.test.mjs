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
  const store = {
    async match() {
      return bytes ? new Response(bytes) : undefined
    },
    async delete() {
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
  assert.deepEqual(messages, ['repaired'])
  assert.deepEqual(answers, [false, true])
})
