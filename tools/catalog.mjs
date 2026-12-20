import fs from 'node:fs'
import assert from 'node:assert/strict'
const corrections = JSON.parse(fs.readFileSync('src/loopCorrections.json', 'utf8'))
const data = (name) => JSON.parse(fs.readFileSync('checks/audio/' + name + '.json'))
const { raw, licenses, packs } = data('electronic'),
  acoustic = data('acoustic'),
  stats = data('measure')
const title = (x) => x.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase())
const sounds = [],
  voices = []
const categoryKind = {
  Gitarr: 7,
  Strängar: 7,
  Stråkar: 8,
  Blås: 9,
  Bleckblås: 9,
  Kör: 10,
  Slagverk: 11,
  Tangenter: 2,
  Bas: 1,
  Trummor: 0,
  Trumljud: 4,
  Effekter: 6,
}
const kind = (cat) => categoryKind[cat] ?? 3
const wordNames = {
  acidline: 'Acid Line',
  darkdrone: 'Dark Drone',
  glassarp: 'Glass Arp',
  housebass: 'House Bass',
  italooctaves: 'Italo Octaves',
  minimalpulse: 'Minimal Pulse',
  technostab: 'Techno Stab',
  fatbass: 'Fat Bass',
  fogdrone: 'Fog Drone',
  glasspad: 'Glass Pad',
  ringbells: 'Ring Bells',
  deepsub: 'Deep Sub',
  glasshall: 'Glass Hall',
  nightpad: 'Night Pad',
  rainneon: 'Rain Neon',
  stringschoir: 'Strings & Choir',
  berlinfive: 'Berlin Five',
  flutepent: 'Flute Pent',
  lowchoir: 'Low Choir',
  bellmotif: 'Bell Motif',
  brassfanfare: 'Brass Fanfare',
  pwmarp: 'PWM Arp',
  stringpad: 'String Pad',
  syncphrase: 'Sync Phrase',
  synthpopbass: 'Synthpop Bass',
  choirchords: 'Choir Chords',
  formantbass: 'Formant Bass',
  lalalead: 'La La Lead',
  tinecomp: 'Tine Comp',
  whisperpad: 'Whisper Pad',
  epchords: 'EP Chords',
  funkbass: 'Funk Bass',
  harpsiarp: 'Harpsi Arp',
  dubthrows: 'Dub Throws',
  foldbass: 'Fold Bass',
  frozentail: 'Frozen Tail',
  halflight: 'Half Light',
  lowswell: 'Low Swell',
  slowweight: 'Slow Weight',
  tapechords: 'Tape Chords',
  dnbbreak: 'Drum & Bass',
  minimalwave: 'Minimal Wave',
  newbeat: 'New Beat',
  coldarp: 'Cold Arp',
  coldtremolo: 'Cold Tremolo',
  downstrokes: 'Downstrokes',
  icecathedral: 'Ice Cathedral',
  nightdrive: 'Night Drive',
  wirestabs: 'Wire Stabs',
  ebm: 'EBM',
}
for (const f of raw) {
  const { id, from, pkg } = f
  const meta = stats[id]
  const [_, group, file] = from.split('/')
  const [pack, part, key, level] = file.slice(0, -4).split('_')
  const bpm = Number(file.match(/(\d+)bpm/)?.[1])
  const tone = file.match(/bpm_([A-G]b?m?)_/)?.[1]
  const isLoop = group === 'Loops'
  const effect = group === 'Fx_Wet'
  const family =
    pkg === 'Pallor' || /^(drums|kick|snare|hihat|zapTom|noiseSnare|closedhat|openhat)$/i.test(part)
      ? bpm
        ? 'Trummor'
        : 'Trumljud'
      : pkg === 'Thrum'
        ? 'Gitarr'
        : pkg === 'AT303' || /bass|sub|acid|squelch|lowswell/i.test(part)
          ? 'Bas'
          : /choir|monks|lala/i.test(part)
            ? 'Kör'
            : /tine|chord|piano|harpsi|organ/i.test(part)
              ? 'Tangenter'
              : /string/i.test(part)
                ? 'Stråkar'
                : /pad|drone|cathedral|swell/i.test(part)
                  ? 'Pad'
                  : /laser|thunder|zap|siren/i.test(part)
                    ? 'Effekter'
                    : 'Synth'
  const base = part === 'marimba' ? 'Marimba Groove' : wordNames[part] || title(part)
  const texture = key.startsWith('Mur')
  const fx = effect
    ? ' · ' + title((texture ? key : file.slice(0, -4).split('_').at(-1)).replace(/^(Tar|Hal|Mur)/, ''))
    : ''
  const name =
    base +
    (bpm
      ? ''
      : texture
        ? ' ' + level
        : ' ' + key + (Number(level.slice(1)) < 85 ? ' mjuk' : level === 'v127' ? ' hård' : '')) +
    fx
  const beats = bpm ? Math.round((meta.duration * bpm) / 60) : 0
  if (bpm && Math.abs((meta.duration * bpm) / 60 - beats) > 0.04)
    console.log('Timing', file, beats, (meta.duration * bpm) / 60)
  const loop = isLoop || (bpm && Math.abs((meta.duration * bpm) / 60 - beats) < 0.04)
  const correction = corrections['@' + id]
  if (correction) assert.equal(tone, correction.from, file)
  const s = {
    name,
    kind: kind(family),
    category: family,
    file: '@' + id,
    seconds: meta.duration,
    bars: meta.bars,
    pack,
    fx: effect || undefined,
    beats: loop ? beats : undefined,
    key: correction?.to ?? tone,
    bpm: bpm || undefined,
  }
  sounds.push(s)
}
for (const s of sounds) {
  if (sounds.filter((x) => x.name === s.name).length >= 2) {
    const dupes = sounds.filter((x) => x.name === s.name)
    for (const d of dupes) d.name += ' · ' + d.pack
  }
}
function zone(id, root) {
  const meta = stats[id]
  return {
    file: '@' + id,
    root,
    offset: +meta.offset.toFixed(5),
    gain: +(52 / Math.max(1, ...meta.bars)).toFixed(3),
  }
}
for (const { name, category, repo, files } of acoustic) {
  const zones = files.map((f) => {
    const { note, confidence } = stats[f.id]
    // The source libraries use different conventions for middle C.
    const nominal =
      f.note - (['Flygel', 'Elpiano FM', 'Fiol', 'Fiol pizzicato', 'Konsertharpa'].includes(name) ? 12 : 0)
    const root =
      name === 'Vibrafon' ? nominal : Math.abs(note - nominal) < 1.1 && confidence > 0.75 ? note : nominal
    return zone(f.id, root)
  })
  voices.push({ name, kind: kind(category), category, pack: repo, zones })
}
const electric = [
  ['Elgitarr ren', 'Gitarr', 'Thrum', 'CleanNote'],
  ['Elgitarr dist', 'Gitarr', 'Thrum', 'CrunchNote'],
  ['Twang', 'Gitarr', 'Thrum', 'TwangNote'],
  ['Barytongitarr', 'Bas', 'Thrum', 'BaritoneNote'],
  ['Syrabas', 'Bas', 'AT20V', 'AcidBass'],
  ['Pulsbas', 'Bas', 'AT101V', 'PulseBass'],
  ['Funkbas', 'Bas', 'ATMD', 'FatBass'],
  ['Subbas', 'Bas', 'DeviceNTI', 'SineSub'],
  ['Synthbas', 'Bas', 'AT700', 'Bass700'],
  ['Elpiano', 'Tangenter', 'ATMD', 'ElectricPiano'],
  ['Klockpiano', 'Tangenter', 'ATFS1', 'TinePiano'],
  ['Ljus kör', 'Kör', 'AT330', 'FemaleChoir'],
  ['Mörk kör', 'Kör', 'AT330', 'MaleChoir'],
  ['Vokalkör', 'Kör', 'ATFS1', 'VowelChoir'],
  ['Retrostråkar', 'Stråkar', 'AT330', 'EnsembleStrings'],
  ['Glasmarimba', 'Slagverk', 'ATFS1', 'GlassMarimba'],
  ['Neon Lead', 'Synth', 'AT101V', 'ClassicLead'],
  ['Poly Pluck', 'Synth', 'AT101V', 'PolyPluck'],
  ['Sågtand', 'Synth', 'AT700', 'FatSawLead'],
  ['Resonans', 'Synth', 'AT20V', 'ResoPluck'],
]
for (const [name, category, pack, part] of electric) {
  const zones = []
  for (const f of raw.filter((x) => x.from.includes('/OneShots/' + pack + '_' + part + '_'))) {
    const [, , key, v] = f.from.split('/').at(-1).split('_')
    if (parseInt(v.slice(1)) < 85) continue
    const pitch = 'C Db D Eb E F Gb G Ab A Bb B'.split(' ').indexOf(key.slice(0, -1))
    assert(pitch >= 0)
    zones.push(zone(f.id, pitch + 12 * (1 + Number(key.at(-1)))))
  }
  assert(zones.length >= 2, name)
  voices.push({ name, category, pack, kind: kind(category), zones })
}
for (const style of ['Breakbeat', 'DarkWave', 'EBM', 'Industrial', 'MinimalWave', 'Synthpop']) {
  const zones = ['OpenHat', 'ClosedHat', 'Clap', 'Snare', 'Kick'].map((hit, i) =>
    zone(raw.find((f) => f.from.includes('/OneShots/Pallor_' + hit + '_' + style + '_v11')).id, i),
  )
  voices.push({ name: 'Kit ' + title(style), category: 'Trummor', pack: 'Pallor', kind: 0, zones })
}
assert.equal(new Set(sounds.map((s) => s.name)).size, sounds.length)
assert.equal(sounds.length, 522)
assert.equal(voices.length, 56)
fs.writeFileSync('src/collection.json', JSON.stringify({ sounds, voices }))
fs.writeFileSync(
  'public/sounds/sources.json',
  JSON.stringify(
    {
      license: 'CC0-1.0',
      acousticSource: 'Versilian Studios LLC',
      source: 'https://audiotools.com.ar/samplepack/',
      processing:
        'Ogg Opus at 48 kHz. Versilian instrument zones use the first four seconds in mono. Output filenames are id.ogg.',
      packs,
      licenses,
      raw,
      acoustic,
    },
    null,
    2,
  ),
)
console.log('Catalog', voices.length, sounds.length, sounds.filter((s) => s.beats).length)
