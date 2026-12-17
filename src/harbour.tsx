// Small single-stroke pictograms, drawn for the Najad tool rail.
const lines = {
  sound: 'M2 14q3 0 4-6t4 3l2 6q2 6 4-4t6-3 M3 19h4M17 5h4',
  effect: 'M3 16Q6 16 7 11T11 8M9 17Q12 17 13 12T17 9M15 18Q18 18 19 13T23 10M5 5v4M3 7h4',
  mix: 'M4 20V10m0-4V3m8 17v-5m0-4V3m8 17V9m0-4V3M2 8h4m4 5h4m4-6h4',
  keys: 'M2 6q10-4 20 0v12q-10 4-20 0ZM7 5v7m4-7v7m6-7v7M9 16v3m6-3v3',
  drums: 'M3 10q8-5 18 0v7q-9 5-18 0Zm0 0q8 6 18 0M6 3l6 7m6-8-4 5M8 14v4m8-4v4',
  score: 'M3 7h10M3 11h18M3 15h18M3 19h18M17 3v11q-5-2-5 2t5-1',
  guitar:
    'M12 8l7-6 3 3-7 7q2 4-2 5-2 6-7 4t-4-7q1-3 5-3 0-5 5-3Zm-1 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0m-6 3 3 3M17 4l3 3',
  sample: 'M7 3H3v18h4m10 0h4V3h-4M7 11v3m3-7v10m4-12v14m3-9v4',
  vocals: 'M4 13c1 10 15 10 16 0M12 20v2M8 10V6c0-5 8-5 8 0v5c0 6-8 6-8 1M9 7h2m2 3h2',
  chord: 'M2 16q10-8 20 0M6 17V9m6 5V5m6 12V9M4 8h4v2H4zm6-5h4v2h-4zm6 5h4v2h-4z',
  template: 'M2 7l10-4 10 4-10 4zM2 12l10 4 10-4M2 17l10 4 10-4',
  form: 'M3 6h7v4H3zm9 0h9v4h-9zM3 14h12v4H3zm14 0h4v4h-4z',
  text: 'M4 5h11M4 10h8m-8 5h5m-5 5h6m2-1 1-4 7-7 2 2-7 7z',
  learn: 'M3 4q6-1 9 3 4-4 9-3v14q-4-1-9 2-4-3-9-2zM12 7v13M6 12l2-2 1 3m6 0 1-3 2 2',
  file: 'M14 4H5v16h14v-6m-9-1 9-9m-6 0h6v6',
  history: 'M3 11a9 9 0 1 1 2 7m-2-7v-5m0 5h5m4-4v6l4 2',
}
export function Glyph({ name }: { name: keyof typeof lines }) {
  return (
    <svg
      className="nGlyph"
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={lines[name]} />
    </svg>
  )
}
// The empty timeline is also the drop target for loops and local audio.
export function StartSurface({
  loops,
  synth,
  record,
  importFile,
  blocked,
  libraryOpen,
}: {
  loops: () => void
  synth: () => void
  record: () => void
  importFile: () => void
  blocked: boolean
  libraryOpen: boolean
}) {
  return (
    <div className="startSurface">
      <svg className="horizon" viewBox="0 0 270 79" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="sunrise" x2="0" y2="1">
            <stop stopColor="#ffde9e" />
            <stop offset="1" stopColor="#ff9277" />
          </linearGradient>
          <linearGradient id="spray">
            <stop stopColor="#50dcca" stopOpacity="0" />
            <stop offset=".34" stopColor="#50dcca" />
            <stop offset=".68" stopColor="#72dedd" />
            <stop offset="1" stopColor="#829eff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle cx="142" cy="40" r="37" stroke="#ffd69925" />
        <path d="M116 41a26 26 0 0 1 52 0q-22 12-52 0" fill="url(#sunrise)" />
        <path d="M80 24h7m-3.5-3.5v7m107-11h5m-2.5-2.5v5" stroke="#ffe0ad" strokeWidth="1.5" />
        {Array.from({ length: 6 }, (_, i) => (
          <path
            key={i}
            d={`M0 54 Q52 ${64 - i * 2} 94 ${35 + i * 5} C135 ${13 + i * 7} 153 ${85 - i * 2} 203 ${44 + i * 3} Q239 ${21 + i * 6} 270 54`}
            stroke="url(#spray)"
            strokeWidth="1.6"
          />
        ))}
      </svg>
      <h2>Dra hit en loop eller ljudfil</h2>
      <p>
        {libraryOpen
          ? 'Tryck på ▶ för att lyssna. Klicka på loopens namn för att lägga till den.'
          : 'Välj ett färdigt ljud, spela själv eller spela in.'}
      </p>
      <div className="startActions">
        <button disabled={blocked} onClick={loops}>
          <Glyph name="sound" />
          Hitta loopar
        </button>
        <button disabled={blocked} onClick={synth}>
          <Glyph name="keys" />
          Spela synth
        </button>
        <button disabled={blocked} onClick={record}>
          <Glyph name="vocals" />
          Spela in röst
        </button>
        <button disabled={blocked} onClick={importFile}>
          <Glyph name="file" />
          Importera fil
        </button>
      </div>
    </div>
  )
}
