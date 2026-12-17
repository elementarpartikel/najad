// Optional maintenance tool. See README for the pinned, local input files.
const fs = require('node:fs'),
  crypto = require('node:crypto'),
  { execFileSync } = require('node:child_process')
const work = 'checks/audio/',
  dest = 'public/sounds/'
const { unzipSync } = require('../checks/audio/node_modules/fflate')
const ff = process.env.FFMPEG || work + 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
function run(args, input) {
  return execFileSync(ff, ['-loglevel', 'error', '-threads', '1', ...args], {
    input,
    maxBuffer: 16000000,
    windowsHide: true,
  })
}
const hash = (data) => crypto.createHash('sha256').update(data).digest('hex')
const raw = [],
  licenses = {},
  packs = {}
fs.mkdirSync(dest, { recursive: true })
function convert(bytes, from, voice = false) {
  const id = hash(from).slice(0, 12)
  const path = dest + id + '.ogg'
  if (!fs.existsSync(path)) {
    const args = [
      '-i',
      voice || 'pipe:0',
      '-map_metadata',
      '-1',
      '-vn',
      '-ar',
      '48000',
      '-c:a',
      'libopus',
      '-compression_level',
      '5',
      '-b:a',
      voice ? '64k' : '80k',
    ]
    if (voice) args.push('-ac', '1', '-t', '4')
    run([...args, '-y', path], voice ? undefined : bytes)
  }
  return { id, from, originalSHA256: hash(bytes), sha256: hash(fs.readFileSync(path)) }
}
if (!process.argv.includes('--instruments')) {
  for (const zip of fs
    .readdirSync(work)
    .filter((x) => x.endsWith('.zip'))
    .sort()) {
    const pkg = zip.slice(0, -4),
      content = fs.readFileSync(work + zip)
    const data = unzipSync(content, {
      filter: (f) => /\/(OneShots|Fx_Wet|Loops)\/.*\.wav$|\/README\.txt$/i.test(f.name),
    })
    const readme = Buffer.from(data[Object.keys(data).find((x) => x.endsWith('README.txt'))]).toString()
    if (!readme.includes('CC0')) throw Error(pkg)
    licenses[pkg] = readme
    packs[pkg] = {
      url: 'https://audiotools.com.ar/downloads/AudioTools-SamplePack-' + pkg + '.zip',
      sha256: hash(content),
    }
    for (const [from, bytes] of Object.entries(data))
      if (from.endsWith('.wav')) raw.push({ pkg, ...convert(bytes, from) })
    console.log(pkg, raw.length)
  }
  fs.writeFileSync(work + 'electronic.json', JSON.stringify({ packs, licenses, raw }))
}
const voices = JSON.parse(fs.readFileSync(work + 'selected.json'))
for (const [i, voice] of voices.entries())
  for (const [j, f] of voice.files.entries()) {
    const b = fs.readFileSync(work + 'wav/' + i + '-' + j + '.wav')
    const sha = crypto
      .createHash('sha1')
      .update('blob ' + b.length + '\0')
      .update(b)
      .digest('hex')
    if (f.sha !== sha) throw Error(f.path)
    const from =
      'https://raw.githubusercontent.com/sgossner/' +
      voice.repo +
      '/' +
      voice.sha +
      '/' +
      f.path.split('/').map(encodeURIComponent).join('/')
    Object.assign(f, convert(b, from, work + 'wav/' + i + '-' + j + '.wav'))
  }
fs.writeFileSync(work + 'acoustic.json', JSON.stringify(voices))
console.log('Done', voices.length)
