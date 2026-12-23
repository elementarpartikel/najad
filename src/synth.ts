// The voice identifier is intentionally unknown to pre-0.20 readers.
// Their NAJ1 import then asks for an update instead of substituting a voice.
export const synthVoice = 'Najad Synth 1'
export const synthRanges = {
  cutoff: [80, 16000, 10],
  resonance: [0.5, 6, 0.1],
  detune: [0, 30, 1],
  attack: [2, 1500, 1],
  decay: [10, 2000, 10],
  sustain: [0, 1, 0.01],
  release: [10, 2500, 10],
  rate: [0.2, 12, 0.1],
  vibrato: [0, 50, 1],
  fm: [0, 4, 0.05],
  ratio: [1, 6, 1],
} as const
const waves = ['sine', 'triangle', 'sawtooth', 'square'] as const
type Parameter = keyof typeof synthRanges
export type SynthPatch = { version: 1; wave: (typeof waves)[number] } & Record<Parameter, number>
const keys = Object.keys(synthRanges) as Parameter[]

export function isSynthPatch(v: unknown): v is SynthPatch {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  const p = v as SynthPatch
  return (
    Object.keys(p).length === keys.length + 2 &&
    p.version === 1 &&
    waves.includes(p.wave) &&
    Number.isInteger(p.ratio) &&
    keys.every((key) => {
      const [min, max] = synthRanges[key]
      return Number.isFinite(p[key]) && p[key] >= min && p[key] <= max
    })
  )
}
export const sameSynth = (a: SynthPatch, b: SynthPatch) =>
  a.version === b.version && a.wave === b.wave && keys.every((k) => a[k] === b[k])

// Give slow pads time to reach the attack peak on a fixed-length audition.
export const auditionMs = (patch: SynthPatch | undefined, usual: number) =>
  patch ? Math.max(300, patch.attack + 160) : usual

// Times in ms, cutoff and LFO rate in Hz, detune and vibrato in cents.
function preset(name: string, wave: SynthPatch['wave'], values: Partial<Record<Parameter, number>>) {
  const patch: SynthPatch = {
    version: 1,
    wave,
    cutoff: 4800,
    resonance: 0.7,
    detune: 0,
    attack: 8,
    decay: 280,
    sustain: 0.62,
    release: 200,
    rate: 5,
    vibrato: 0,
    fm: 0,
    ratio: 2,
    ...values,
  }
  return { name, patch }
}

export const synthPresets = [
  preset('Analog · Bärnsten', 'sawtooth', {
    cutoff: 1800,
    resonance: 0.9,
    detune: 7,
    attack: 18,
    release: 250,
  }),
  preset('Analog · Mjuk puls', 'square', { cutoff: 950, detune: 4, attack: 32, decay: 480, sustain: 0.42 }),
  preset('Synthpop · Nattlinjen', 'sawtooth', {
    cutoff: 3600,
    detune: 12,
    sustain: 0.48,
    release: 120,
    vibrato: 6,
  }),
  preset('Synthpop · Neonpuls', 'square', {
    cutoff: 2600,
    resonance: 1.3,
    decay: 160,
    sustain: 0.24,
    release: 90,
  }),
  preset('FM-klocka · Droppar', 'sine', {
    cutoff: 10800,
    attack: 3,
    decay: 790,
    sustain: 0.08,
    release: 740,
    fm: 1.25,
    ratio: 4,
  }),
  preset('FM-klocka · Kristall', 'sine', {
    cutoff: 12400,
    attack: 4,
    decay: 1200,
    sustain: 0.14,
    release: 1050,
    fm: 1.7,
    ratio: 6,
  }),
  preset('Elpiano · Kväll', 'sine', {
    cutoff: 3400,
    decay: 990,
    sustain: 0.22,
    release: 300,
    fm: 0.65,
    detune: 3,
  }),
  preset('Elpiano · Tines', 'sine', {
    cutoff: 6200,
    attack: 4,
    decay: 680,
    sustain: 0.16,
    release: 230,
    fm: 1.1,
    ratio: 3,
  }),
  preset('Pluck · Pärlor', 'triangle', { cutoff: 5400, attack: 2, decay: 170, sustain: 0.04, release: 90 }),
  preset('Pluck · Koppar', 'sawtooth', {
    cutoff: 2400,
    resonance: 1.6,
    detune: 6,
    attack: 3,
    decay: 230,
    sustain: 0.03,
    release: 140,
  }),
  preset('Digital · Arkad', 'square', {
    cutoff: 7200,
    attack: 3,
    decay: 90,
    sustain: 0.38,
    release: 60,
    vibrato: 10,
    rate: 7,
  }),
  preset('Digital · Prisma', 'sine', {
    cutoff: 8400,
    decay: 420,
    sustain: 0.4,
    fm: 2.2,
    ratio: 3,
    vibrato: 5,
  }),
  preset('Bas · Djup', 'triangle', { cutoff: 520, attack: 5, decay: 180, sustain: 0.78, release: 90 }),
  preset('Bas · Syra', 'sawtooth', {
    cutoff: 730,
    resonance: 2.2,
    attack: 4,
    decay: 150,
    sustain: 0.45,
    release: 80,
  }),
  preset('Stråkar · Ensemble', 'sawtooth', {
    cutoff: 3100,
    attack: 180,
    decay: 480,
    sustain: 0.75,
    release: 580,
    detune: 9,
    vibrato: 8,
    rate: 5.4,
  }),
  preset('Stråkar · Sammet', 'triangle', {
    cutoff: 1600,
    attack: 280,
    decay: 690,
    sustain: 0.8,
    release: 830,
    detune: 14,
    vibrato: 7,
  }),
  preset('Atmosfär · Dimma', 'sine', {
    cutoff: 1300,
    detune: 17,
    attack: 510,
    decay: 1400,
    sustain: 0.72,
    release: 1600,
    rate: 0.6,
    vibrato: 12,
    fm: 0.4,
  }),
  preset('Atmosfär · Tidvatten', 'sawtooth', {
    cutoff: 940,
    detune: 20,
    attack: 750,
    decay: 900,
    sustain: 0.52,
    release: 1900,
    rate: 0.3,
    vibrato: 17,
  }),
]
