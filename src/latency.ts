// Additional offset in milliseconds for the current headset or audio interface.
const key = 'najad-recording-adjustment'
export function adjustment() {
  try {
    return Math.max(-250, Math.min(250, Number(localStorage.getItem(key)) || 0))
  } catch {
    return 0
  }
}
export function setAdjustment(value: number) {
  try {
    localStorage.setItem(key, String(value))
    return true
  } catch {
    return false
  }
}
