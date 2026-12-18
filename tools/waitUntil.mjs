import { setTimeout as delay } from 'node:timers/promises'

// Playwright's waitForFunction checks the predicate before awaiting it.
// A promise resolving to false is truthy. Poll the resolved value instead.
export async function waitUntil(page, predicate, arg, { timeout = 30000 } = {}) {
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('Tidsgräns för ' + predicate + ' (' + arg + ')')), timeout)
  })
  try {
    while (!(await Promise.race([page.evaluate(predicate, arg), deadline]))) {
      await Promise.race([delay(50), deadline])
    }
  } finally {
    clearTimeout(timer)
  }
}
