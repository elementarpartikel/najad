import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { Script } from 'node:vm'

const folder = new URL('./site/', import.meta.url)
const files = readdirSync(folder)
const read = (name) => readFileSync(new URL(name, folder), 'utf8')
const html = read('index.html')
const css = read('style.css')
new Script(read('demo.js'))
const app = 'https://najad-studio.netlify.app/'
const links = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1])
assert.equal(links.filter((url) => url === app).length, 4)
assert(links.includes(app + 'pilot.html'), 'Offlineguiden saknas')
assert.match(html, /Arkiv → Kontrollera enheten/)
assert.doesNotMatch(html, /skola|skoldator|elev|lärar|klassrum|lektion|bedömning/i)
for (const link of links) {
  if (link.startsWith('#')) assert(html.includes('id="' + link.slice(1) + '"'), link)
  else if (link.startsWith('https:'))
    assert([app, app + 'pilot.html', 'https://github.com/elementarpartikel/najad'].includes(link), link)
  else assert(files.includes(link), link)
}
const fonts = [...css.matchAll(/url\(["']?([^"')]+)["']?\)/g)]
assert.equal(fonts.length, 2)
for (const [, font] of fonts) {
  assert(font.endsWith('.woff2'), font)
  assert(files.includes(font), font)
  assert(files.includes(font.replace('.woff2', '-LICENSE.txt')))
}
assert(!files.some((name) => name === 'sw.js' || name.endsWith('.najad')))
console.log('Najads huvudsida har lokala resurser och rätt länkar till appen.')
