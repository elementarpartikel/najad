// Optional: restore the original archives and recordings used for the bundled sounds.
import fs from 'node:fs'
import { createHash } from 'node:crypto'
const { packs, acoustic } = JSON.parse(fs.readFileSync('public/sounds/sources.json'))
const dir = 'checks/audio/'
fs.mkdirSync(dir + 'wav', { recursive: true })
async function verify(file, url, sha256) {
  const path = dir + file
  let data
  if (fs.existsSync(path)) data = fs.readFileSync(path)
  else {
    const res = await fetch(url)
    if (!res.ok) throw Error('Kunde inte hämta ' + url)
    data = Buffer.from(await res.arrayBuffer())
  }
  if (createHash('sha256').update(data).digest('hex') !== sha256) throw Error('Fel kontrollsumma för ' + file)
  if (!fs.existsSync(path)) fs.writeFileSync(path, data)
}
for (const [id, p] of Object.entries(packs)) {
  if (!/^[a-zA-Z0-9]+$/.test(id)) throw Error('Ogiltigt namn')
  await verify(id + '.zip', p.url, p.sha256)
}
for (const [i, v] of acoustic.entries())
  for (const [j, z] of v.files.entries())
    await verify('wav/' + i + '-' + j + '.wav', z.from, z.originalSHA256)
fs.writeFileSync(dir + 'selected.json', JSON.stringify(acoustic))
console.log('Kontrollsummor för 11 originalpaket och 140 instrumentinspelningar godkända.')
