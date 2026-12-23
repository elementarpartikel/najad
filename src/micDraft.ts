// Separate from project files, undo and version history. Array keys give exact
// project and recording boundaries even for imported names containing colons.
export type MicDraft = { project: string; id: string; title: string; time: number; type: string }
const pending = new WeakMap<Blob, MicDraft>()
const info = (d: MicDraft) => ['mic-info', d.project, d.id]
const parts = (d: MicDraft) => ['mic-part', d.project, d.id]
const range = (prefix: string[]) => IDBKeyRange.bound(prefix, [...prefix, []], false, true)
const lock = (d: MicDraft) => 'najad-mic-' + d.id

export function clearMicDrafts(store: IDBObjectStore, project: string) {
  store.delete(range(['mic-info', project]))
  store.delete(range(['mic-part', project]))
}

function remove(store: IDBObjectStore, draft: MicDraft) {
  store.delete(info(draft))
  store.delete(range(parts(draft)))
}

export function clearSavedMicDrafts(store: IDBObjectStore, project: string, assets: Record<string, Blob>) {
  for (const blob of Object.values(assets)) {
    const draft = pending.get(blob)
    if (draft?.project !== project) continue
    remove(store, draft)
    store.transaction.addEventListener('complete', () => pending.delete(blob), { once: true })
  }
}

function complete(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? Error('Inspelningen kunde inte skyddas.'))
  })
}

// Each MediaRecorder event adds only the new bytes. Stop at the first error:
// joining data across a gap could produce a broken file or misleading timing.
export function protectMic(database: Promise<IDBDatabase>, project: string, title: string, warn: () => void) {
  const draft: MicDraft = { project, title, time: Date.now(), id: crypto.randomUUID(), type: '' }
  let release: (() => void) | undefined
  let failed = false
  let index = 0
  const fail = () => {
    if (!failed) warn()
    failed = true
  }
  const ready = new Promise<void>((resolve, reject) => {
    navigator.locks
      .request(
        lock(draft),
        () =>
          new Promise<void>((done) => {
            release = done
            resolve()
          }),
      )
      .catch(reject)
  })
  let writes = ready.catch(fail)
  return {
    append(chunk: Blob) {
      writes = writes
        .then(async () => {
          if (failed) return
          const tx = (await database).transaction('session', 'readwrite')
          const store = tx.objectStore('session')
          try {
            if (!index) {
              draft.type = chunk.type
              store.put(draft, info(draft))
            }
            store.put(chunk, [...parts(draft), index++])
          } catch (error) {
            tx.abort()
            throw error
          }
          await complete(tx)
        })
        .catch(fail)
    },
    async finish(blob?: Blob) {
      await writes
      if (blob && index) pending.set(blob, draft)
      release?.()
    },
  }
}

export async function listMicDrafts(database: Promise<IDBDatabase>) {
  const tx = (await database).transaction('session', 'readonly')
  const request = tx.objectStore('session').getAll(range(['mic-info']))
  await complete(tx)
  const drafts: MicDraft[] = request.result
  if (!drafts.length) return []
  // A new draft always has a new id. Query after the snapshot, so even a
  // recording just started in a second tab cannot be offered for deletion.
  const held = new Set((await navigator.locks.query()).held?.map((item) => item.name))
  return drafts.filter((d) => !held.has(lock(d))).sort((a, b) => b.time - a.time)
}

export async function readMicDraft(database: Promise<IDBDatabase>, draft: MicDraft) {
  const tx = (await database).transaction('session', 'readonly')
  const request = tx.objectStore('session').getAll(range(parts(draft)))
  await complete(tx)
  if (!request.result.length) throw Error('Inspelningen finns inte kvar.')
  return new Blob(request.result, { type: draft.type || 'audio/webm' })
}

export async function discardMicDraft(database: Promise<IDBDatabase>, draft: MicDraft) {
  const tx = (await database).transaction('session', 'readwrite')
  remove(tx.objectStore('session'), draft)
  await complete(tx)
}

export async function discardUnplaced(database: Promise<IDBDatabase>, blob: Blob) {
  const draft = pending.get(blob)
  if (draft) await discardMicDraft(database, draft)
}
