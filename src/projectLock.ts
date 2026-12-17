// Hold a Web Lock until we leave a local project or the document closes.
// A competing tab can edit its own copy without touching the original.
let release: (() => void) | undefined
export class ProjectInUse extends Error {}
async function take(id: string, boot = false) {
  if (!navigator.locks) return () => {}
  // Chrome can still be releasing the previous document's lock on reload.
  // Only startup waits briefly. Commands on closed projects stay nonblocking.
  const options = boot ? { signal: AbortSignal.timeout(350) } : { ifAvailable: true }
  return new Promise<() => void>((resolve, reject) => {
    void navigator.locks
      .request('najad-project-' + id, options, (lock) => {
        if (!lock) {
          reject(new ProjectInUse('Låten är öppen i en annan flik. Stäng den fliken först.'))
          return
        }
        return new Promise<void>((unlock) => resolve(unlock))
      })
      .catch(reject)
  })
}
let held: string | undefined
let switching = Promise.resolve()
// Hold both locks while loading. An unreadable or cancelled target must
// leave the current song locked and editable in its original tab.
export function lockProject(id: string, prepare?: () => Promise<boolean>) {
  const result = switching.then(async () => {
    if (held === id) return prepare ? prepare() : true
    const next = await take(id, !prepare)
    if (prepare) {
      let accepted = false
      try {
        accepted = await prepare()
        if (!accepted) return false
      } finally {
        if (!accepted) next()
      }
    }
    release?.()
    held = id
    release = next
    return true
  })
  switching = result.then(
    () => {},
    () => {},
  )
  return result
}
export async function editClosedProject(id: string, edit: () => Promise<void>) {
  const unlock = await take(id)
  try {
    await edit()
  } finally {
    unlock()
  }
}
