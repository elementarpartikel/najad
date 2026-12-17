import { useEffect, useState } from 'react'
const labels = {
  moreContrast: 'Hög kontrast',
  largeRead: 'Större text och knappar i menyer och lektioner',
  still: 'Minskad rörelse',
  visual: 'Bildstöd i musikskolan',
}
const keys = Object.keys(labels) as (keyof typeof labels)[]
const storageKey = 'najad-access-v1'
function initial() {
  const saved = { moreContrast: false, largeRead: false, still: false, visual: false }
  try {
    const obj = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    for (const k of keys) saved[k] = obj?.[k] === true
  } catch {}
  return saved
}
export function useAccess() {
  const [prefs, set] = useState(initial),
    [warning, warn] = useState(false)
  useEffect(() => {
    for (const k of keys) document.documentElement.classList.toggle(k, prefs[k])
  }, [prefs])
  function toggle(k: keyof typeof labels) {
    const next = { ...prefs, [k]: !prefs[k] }
    set(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      warn(false)
    } catch {
      warn(true)
    }
  }
  return { prefs, warning, toggle }
}
export function Access({ prefs, warning, toggle }: ReturnType<typeof useAccess>) {
  return (
    <div className="accessPrefs">
      <p>Ändringarna syns direkt och gäller den här webbläsarprofilen.</p>
      {keys.map((k) => (
        <label key={k} className="tick">
          <input type="checkbox" checked={prefs[k]} onChange={() => toggle(k)} />
          {labels[k]}
        </label>
      ))}
      {warning && <p role="alert">Inställningarna gäller bara tills sidan stängs.</p>}
      <h3>Arbeta med tangentbordet</h3>
      <p>
        Tryck Tab i början av sidan för att hoppa till tidslinjen eller uppspelningen. Använd Enter för att
        välja ett klipp och F2 för att redigera toner eller inspelat ljud.
      </p>
      <p>
        Håll ned Skift och tryck på vänster- eller högerpil för att flytta markeringen ett steg. Ctrl + D gör
        en kopia. Esc stänger en dialog.
      </p>
      <p>
        Minskad rörelse stänger av automatisk rullning vid uppspelning. Bildstöd visar slag och toner som både
        bild och text.
      </p>
    </div>
  )
}
