import fs from 'node:fs'
import './sonic120.mjs'
import { createHash } from 'node:crypto'
const files = fs
  .readdirSync('dist', { recursive: true })
  .map((s) => s.replaceAll('\\', '/'))
  .filter((s) => fs.statSync('dist/' + s).isFile() && s !== 'sw.js')
if (files.filter((s) => s.startsWith('pack/') && s.endsWith('.flac')).length !== 85)
  throw Error('Ljudpaketet saknas')
if (files.filter((s) => s.startsWith('timbres/') && s.endsWith('.wav')).length !== 36)
  throw Error('Najads instrument saknas')
const { raw, acoustic } = JSON.parse(fs.readFileSync('dist/sounds/sources.json'))
const items = [...raw, ...acoustic.flatMap((v) => v.files)]
if (items.length !== 662 || new Set(items.map((x) => x.id)).size !== 662) throw Error('Fel antal ljud')
for (const { id, sha256 } of items) {
  const bytes = fs.readFileSync('dist/sounds/' + id + '.ogg')
  if (createHash('sha256').update(bytes).digest('hex') !== sha256) throw Error('Fel kontrollsumma för ' + id)
}
const sw = fs.readFileSync('tools/worker.js', 'utf8')
const hash = createHash('sha256').update(sw)
const integrity = {}
const pages = {}
for (const name of files.sort()) {
  const bytes = fs.readFileSync('dist/' + name)
  hash.update(name).update(bytes)
  if (name.endsWith('.html')) pages[name] = bytes.toString('utf8')
  integrity[name] = 'sha256-' + createHash('sha256').update(bytes).digest('base64')
}
fs.writeFileSync(
  'dist/sw.js',
  'const version="najad-' +
    hash.digest('hex').slice(0, 14) +
    '", files=' +
    JSON.stringify(files) +
    ', integrity=' +
    JSON.stringify(integrity) +
    ';\nconst pages=' +
    JSON.stringify(pages) +
    ';\n' +
    sw,
)
