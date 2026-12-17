import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const { sha, tree } = JSON.parse(readFileSync('phazite-tree.json', 'utf8').replace(/^\uFEFF/, ''))
if (sha !== 'fc8450d7f43b1bebccc4c37e674318c20ae4bc19') throw Error('Unknown revision')
const files = tree.filter((f) => /^pack\/[a-zA-Z0-9 /]+\.(flac|json|txt)$/.test(f.path))
mkdirSync('public/pack', { recursive: true })
mkdirSync('src', { recursive: true })
const data = files
  .filter((f) => f.path.endsWith('.flac'))
  .map((f) => [f.path.split('/').at(-1).slice(0, -5), f.path.split('/').at(-2)])
writeFileSync('src/samples.json', JSON.stringify(data, null, 2))
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (files.length) {
      const f = files.shift()
      const dest = 'public/pack/' + f.path.split('/').at(-1)
      const valid = (b) =>
        b.length === f.size &&
        createHash('sha1')
          .update('blob ' + f.size + '\0')
          .update(b)
          .digest('hex') === f.sha
      try {
        if (valid(readFileSync(dest))) continue
      } catch {}
      for (let i = 0; i < 4; i++) {
        try {
          const r = await fetch(
            'https://raw.githubusercontent.com/august-byrne/phazite-sounds/' + sha + '/' + f.path,
            { signal: AbortSignal.timeout(18000) },
          )
          const b = Buffer.from(await r.arrayBuffer())
          if (!r.ok || !valid(b)) throw Error(f.path + ' ' + r.status)
          writeFileSync(dest, b)
          break
        } catch (e) {
          if (i === 3) {
            console.error(e)
            process.exitCode = 1
          }
        }
      }
    }
  }),
)
console.log(data.length + ' ljud')
