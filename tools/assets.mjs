import { target } from './synthesize.mjs'
import sharp from 'sharp'
import fs from 'node:fs'
const svg = fs.readFileSync('public/icon.svg', 'utf8')
for (const n of [192, 512])
  await sharp(Buffer.from(svg), { density: 400 })
    .resize(n, n)
    .png()
    .toFile(target + '/' + n + '.png')
await sharp(
  Buffer.from(
    svg
      .replace('rx="33"', 'rx="0"')
      .replace('<circle', '<g transform="translate(16 16) scale(.75)"><circle')
      .replace('</svg>', '</g></svg>'),
  ),
  { density: 400 },
)
  .resize(512)
  .png()
  .toFile(target + '/mask.png')
let text =
  'Najad Studio • Tredjepartslicenser\nPhazite Sounds (CC0) – se pack/sources.json och pack/LICENSE.txt.\n'
text += 'Sonic Pi · 39 ljud (CC0 1.0) – se sonic/sources.json för upphov, källor och kontrollsummor.\nhttps://github.com/sonic-pi-net/sonic-pi/blob/f4ea2710e19212138a50f590373894f1341fe656/LICENSE.md#samples\n'
text +=
  'Audio Tools, Versilian Community Sample Library och VSCO 2 Community Edition (CC0 1.0) – se sounds/sources.json.\nhttps://audiotools.com.ar/samplepack/\nhttps://github.com/sgossner/VCSL\nhttps://github.com/sgossner/VSCO-2-CE\nhttps://creativecommons.org/publicdomain/zero/1.0/\n'
for (const name of [
  'react',
  'react-dom',
  'scheduler',
  '@fontsource-variable/inter',
  '@fontsource-variable/space-grotesk',
  '@waveform-playlist/core',
  'lucide-react',
  'midi-file',
  'abcjs',
]) {
  const dir = 'node_modules/' + name + '/'
  text +=
    '\n\n' + name + '\n' + fs.readFileSync(dir + fs.readdirSync(dir).find((f) => /^LICENSE/i.test(f)), 'utf8')
}
// Keep the self-registering worklet and its embedded WASM together.
fs.copyFileSync('node_modules/signalsmith-stretch/SignalsmithStretch.mjs', target + '/stretch.js')
const mit = fs.readFileSync('node_modules/abcjs/LICENSE.md', 'utf8')
text +=
  '\n\nsignalsmith-stretch · MIT License\nCopyright (c) 2022 Geraint Luff / Signalsmith Audio Ltd.\n\n' +
  mit.slice(mit.indexOf('Permission is hereby granted'))
fs.writeFileSync(target + '/licenses.txt', text)
