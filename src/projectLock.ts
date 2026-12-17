// Hold a Web Lock until we leave a local project or the document closes.
// A competing tab can edit its own copy without touching the original.
let release: (() => void) | undefined
export class ProjectInUse extends Error {}
async function take(id: string) {
  if (!navigator.locks) return () => {}
  return new Promise<() => void>((resolve, reject) => {
    void navigator.locks
      .request('najad-project-' + id, { ifAvailable: true }, (lock) => {
        if (!lock) {
          reject(new ProjectInUse('Låten är öppen i en annan flik. Stäng den fliken först.'))
          return
        }
        return new Promise<void>((unlock) => resolve(unlock))
      })
      .catch(reject)
  })
}
export async function lockProject(id: string) {
  const next = await take(id)
  release?.()
  release = next
}
export async function editClosedProject(id: string, edit: () => Promise<void>) {
  const unlock = await take(id)
  try {
    await edit()
  } finally {
    unlock()
  }
}
