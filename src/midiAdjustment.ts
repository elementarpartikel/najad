// Additional compensation is local to this browser and independent of the microphone.
// Snapshot once per take so moving a slider elsewhere cannot change a held note's length.
const storageKey = 'najad-midi-adjustment'
export const limit = 250
let current = 0
try {
  const saved = Number(localStorage.getItem(storageKey))
  if (Number.isInteger(saved) && Math.abs(saved) <= limit) current = saved
} catch {
  // Private or managed browsers may not offer local storage.
}

export function midiAdjustment() {
  return current
}

export function setMidiAdjustment(ms: number) {
  current = ms
  try {
    localStorage.setItem(storageKey, String(ms))
    return true
  } catch {
    return false
  }
}
