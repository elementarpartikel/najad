import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronDown, Heart, Volume2, X } from 'lucide-react'
import { Btn } from './components'
import { sameSynth, synthPresets, synthRanges, type SynthPatch } from './synth'
import { maxFavoriteName, maxSynthFavorites, useSynthFavorites, type SynthFavorite } from './synthFavorites'
import './synthStudio.css'

type Props = {
  focusTrial?: boolean
  patch?: SynthPatch
  change: (p: SynthPatch, group?: string) => void
  disabled: boolean
  close: () => void
  audition: (p: SynthPatch) => void
}

const waves = {
  sine: ['Sinus', 'M0 10 Q5 -5 10 10 T20 10 T30 10 T40 10'],
  triangle: ['Triangel', 'M0 10 L5 2 L15 18 L25 2 L35 18 L40 10'],
  sawtooth: ['Sågtand', 'M0 18 L19 2 V18 L38 2 V18'],
  square: ['Fyrkant', 'M1 18 V2 H11 V18 H21 V2 H31 V18 H40'],
}
const settings = {
  cutoff: ['Filter', ' Hz', 'Högre värde släpper igenom fler ljusa övertoner.'],
  attack: ['Anslag', ' ms', 'Tid tills tonen når full styrka.'],
  release: [
    'Utsläpp',
    ' ms',
    'Tid tills tonen tystnar efter tangentsläpp. I låten slutar tonen senast vid mönstrets eller klippets slut.',
  ],
  resonance: ['Resonans', ' Q', 'Förstärk tonerna nära filtrets gräns.'],
  detune: ['Svävning', ' cent', 'Låt två lätt förstämda toner klinga tillsammans.'],
  decay: ['Avklingning', ' ms', 'Tid från anslagets topp till hållnivån.'],
  sustain: ['Hållnivå', ' %', 'Styrka när du håller ner tangenten.'],
  vibrato: ['Vibrato', ' cent', 'Hur mycket tonhöjden rör sig.'],
  rate: ['LFO-hastighet', ' Hz', 'Hur snabbt vibratot rör sig.'],
  fm: ['FM-djup', '', 'Hur mycket en andra våg färgar tonen.'],
  ratio: ['FM-förhållande', ' ×', 'Den andra vågens frekvens i förhållande till grundtonen.'],
}
const number = new Intl.NumberFormat('sv-SE')

export function SynthStudio({ patch, change, disabled, close, audition, focusTrial }: Props) {
  const [more, expand] = useState(false)
  const [library, show] = useState(false)
  const current = patch ?? synthPresets[0].patch
  const preset = patch ? synthPresets.findIndex((p) => sameSynth(p.patch, patch)) : -1

  function slider(key: keyof typeof settings) {
    const [label, unit, hint] = settings[key]
    const [min, max, step] = synthRanges[key]
    const value = current[key]
    const text = number.format(key === 'sustain' ? value * 100 : value) + unit
    return (
      <label title={hint}>
        <span>
          {label} <b aria-hidden="true">{text}</b>
        </span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          aria-valuetext={text}
          aria-description={hint}
          disabled={disabled}
          style={{ '--value': ((value - min) * 100) / (max - min) + '%' } as CSSProperties}
          onChange={(e) => change({ ...current, [key]: e.target.valueAsNumber }, key)}
        />
      </label>
    )
  }
  return (
    <div className="synthStudio" id="synth-studio" role="region" aria-label="Syntstudio">
      <div className="synthHead">
        <button autoFocus={focusTrial} disabled={disabled} onClick={() => audition(current)}>
          <Volume2 /> Prova ton
        </button>
        <select
          aria-label="Förinställning"
          value={preset}
          disabled={disabled}
          onChange={(e) => change(synthPresets[+e.target.value].patch)}
        >
          <option value={-1} disabled>
            {patch ? 'Egen klang' : 'Välj förinställning'}
          </option>
          {synthPresets.map(({ name }, i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
        <button aria-expanded={more} onClick={() => expand(!more)}>
          <ChevronDown /> Fördjupning
        </button>
        <button aria-expanded={library} onClick={() => show(!library)}>
          <Heart /> Mina klanger
        </button>
        <Btn label="Fäll ihop Syntstudio" onClick={close}>
          <X />
        </Btn>
      </div>
      {!patch && (
        <p>Prova {synthPresets[0].name}. Välj en klang eller ändra ett reglage för att byta instrument.</p>
      )}
      {library && <Favorites patch={patch} change={change} disabled={disabled} audition={audition} />}
      <div className="synthGrid">
        <label>
          <span>
            Vågform
            <svg width="40" height="20" aria-hidden="true">
              <path d={waves[current.wave][1]} stroke="currentColor" fill="none" strokeWidth="2" />
            </svg>
          </span>
          <select
            disabled={disabled}
            value={current.wave}
            aria-label="Vågform"
            onChange={(e) => change({ ...current, wave: e.target.value as SynthPatch['wave'] })}
          >
            {Object.entries(waves).map(([id, [name]]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {slider('cutoff')}
        {slider('attack')}
        {slider('release')}
        {more && (
          <>
            {slider('resonance')}
            {slider('detune')}
            {slider('decay')}
            {slider('sustain')}
            {slider('vibrato')}
            {slider('rate')}
            {slider('fm')}
            {slider('ratio')}
          </>
        )}
      </div>
    </div>
  )
}

// Selecting an entry for renaming or deletion must never load it into the clip.
function Favorites({ patch, change, disabled, audition }: Omit<Props, 'close'>) {
  const { favorites, add, rename, remove, error, label } = useSynthFavorites()
  const [selected, select] = useState<SynthFavorite>()
  const stale =
    selected &&
    !favorites.some(
      (item) =>
        item.id === selected.id && item.name === selected.name && sameSynth(item.patch, selected.patch),
    )
  const [name, setName] = useState('')
  const [deleting, confirm] = useState<SynthFavorite>()
  const [busy, setBusy] = useState(false)
  const [status, report] = useState('')
  const picker = useRef<HTMLSelectElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const blocked = disabled || busy || !!error

  useLayoutEffect(() => {
    if (!stale) return
    // A rename or deletion elsewhere can remove the focused form or
    // confirmation. Never pull focus back from a control the musician chose.
    confirm(undefined)
    if (document.activeElement === document.body) picker.current?.focus()
  }, [stale])

  function choose(next?: SynthFavorite) {
    select(next)
    setName(next?.name ?? '')
    confirm(undefined)
    report('')
  }

  async function save(operation: () => Promise<string>, message: string) {
    if (blocked || stale) return
    setBusy(true)
    report('')
    const problem = await operation()
    setBusy(false)
    if (!problem) choose()
    report(problem || message)
    requestAnimationFrame(() => {
      if (document.activeElement === document.body)
        (problem && input.current ? input.current : picker.current)?.focus()
    })
  }

  return (
    <div className="synthFavorites" role="group" aria-label="Mina klanger">
      <p>
        Favoriter sparas i den här webbläsaren. Klippet får en egen kopia av klangen.
        {selected && !stale && ' Välj Ny favorit för att spara en ny klang.'}
      </p>
      <div className="synthRow">
        <select
          ref={picker}
          aria-label="Välj favorit"
          value={stale ? 'stale' : (selected?.id ?? '')}
          disabled={blocked}
          onChange={(e) => choose(favorites.find((item) => item.id === e.target.value))}
        >
          {stale && (
            <option value="stale" disabled>
              Välj favorit igen
            </option>
          )}
          <option value="">
            Ny favorit ({favorites.length}/{maxSynthFavorites})
          </option>
          {favorites.map((item) => (
            <option key={item.id} value={item.id}>
              {label(item)}
            </option>
          ))}
        </select>
        {selected && !stale && (
          <>
            <Btn label="Prova favorit" disabled={blocked} onClick={() => audition(selected.patch)}>
              <Volume2 />
            </Btn>
            <button disabled={blocked} onClick={() => change(selected.patch)}>
              Använd favorit
            </button>
          </>
        )}
      </div>
      {stale ? null : deleting ? (
        <div className="synthRow">
          <strong>Ta bort ”{label(deleting)}” från Mina klanger?</strong>
          <button
            autoFocus
            disabled={busy}
            onClick={() => {
              confirm(undefined)
              picker.current?.focus()
            }}
          >
            Avbryt
          </button>
          <button disabled={blocked} onClick={() => save(() => remove(deleting), 'Favoriten togs bort.')}>
            Ja, ta bort
          </button>
        </div>
      ) : selected || patch ? (
        <form
          className="synthRow"
          onSubmit={(e) => {
            e.preventDefault()
            if (selected) save(() => rename(selected, name), 'Favoriten har bytt namn.')
            else if (patch) save(() => add(name, patch), 'Favoriten sparades.')
          }}
        >
          <input
            ref={input}
            aria-label="Favoritnamn"
            placeholder="Favoritnamn"
            maxLength={maxFavoriteName}
            value={name}
            disabled={blocked}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" disabled={blocked}>
            {selected ? 'Byt namn' : 'Spara favorit'}
          </button>
          {selected && (
            <button type="button" disabled={blocked} onClick={() => confirm(selected)}>
              Ta bort favorit
            </button>
          )}
        </form>
      ) : (
        <p>Välj en syntklang innan du sparar en favorit.</p>
      )}
      <div role="status">{error || (stale ? 'Favoriten ändrades i en annan flik. Välj igen.' : status)}</div>
    </div>
  )
}
