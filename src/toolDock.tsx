import { Btn } from './components'
import { Glyph } from './harbour'

export function simpleSetting(value?: boolean) {
  try {
    if (value !== undefined) localStorage.setItem('najad-simple', String(value))
    return (localStorage.getItem('najad-simple') ?? localStorage.getItem('najad-student')) === 'true'
  } catch {
    return false
  }
}

// Each row defines the action, icon, accessible name, caption and availability in simple mode.
const tools = [
  ['sound', 'sound', 'Ljudbibliotek', 'Ljud', true],
  ['templates', 'template', 'Musikmallar', 'Mallar', true],
  ['keys', 'keys', 'Spela instrument', 'Spela', true],
  ['drums', 'drums', 'Beat – Öppna trummaskin', 'Beat', true],
  ['vocals', 'vocals', 'Sångstudio', 'Sång', true],
  ['chords', 'chord', 'Ackordverktyg', 'Ackord', true],
  ['score', 'score', 'Noter – Noteditor', 'Noter', true],
  ['guitar', 'guitar', 'Gitarrstudio', 'Gitarr', false],
  ['sampler', 'sample', 'Sampler', 'Sampler', false],
  ['structure', 'form', 'Form – Låtstruktur', 'Form', false],
  ['text', 'text', 'Textstudio', 'Text', false],
  ['effect', 'effect', 'Effektbibliotek', 'Effekt', false],
  ['mix', 'mix', 'Mixer', 'Mixer', false],
] as const

type Tool = (typeof tools)[number][0]

export function ToolDock({
  simple,
  blocked,
  open,
  library,
  effects,
  text,
  mixer,
}: {
  simple: boolean
  blocked: boolean
  open: (tool: Tool) => void
  library: boolean
  effects: boolean
  text: boolean
  mixer: boolean
}) {
  const toggles: Partial<Record<Tool, boolean>> = { sound: library, effect: effects, text, mix: mixer }
  return (
    <nav className="dock" aria-label="Studioverktyg">
      {tools.map(
        ([tool, icon, label, name, basic]) =>
          (!simple || basic) && (
            <Btn
              key={tool}
              data-tool={tool}
              className="mixToggle"
              label={label}
              aria-pressed={toggles[tool]}
              disabled={blocked && toggles[tool] === undefined}
              onClick={() => open(tool)}
            >
              <Glyph name={icon} />
              <small>{name}</small>
            </Btn>
          ),
      )}
    </nav>
  )
}
