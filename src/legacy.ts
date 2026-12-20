import type { Song } from './music'

// Read-only compatibility with NAJ1 files and local snapshots through 0.14.1.
// The editor never needs this field on a live song.
type OldSong = Song & {
  lesson: {
    code?: string
    practised?: boolean
    id: string
    done: number[]
    task?: { exercise?: number; title: string; focus: string; steps: string[]; minutes: number }
    response?: string
    feedback?: string
  } | null
}

export const legacyNotice =
  'En ny musikkopia behåller ljud, noter, låttext och anteckningar. Äldre uppgifter, koder, svar och återkoppling utelämnas. Originalet lämnas orört.'

export function hasLegacy(song: Song | undefined): song is OldSong {
  return !!song && 'lesson' in song && song.lesson !== undefined
}

// Compare without modifying the title or the historical cut points below.
function comparable(text: string) {
  return text.normalize().trim().replace(/\s+/g, ' ').toLowerCase()
}

// Old built-in templates stored only an id. Keep the historical names
// independent of future changes to the current music templates.
const templateTitles = new Map([
  ['beat', 'Bygg ett beat'],
  ['pop', 'Fyra popackord'],
  ['voice', 'Sjung en refräng'],
  ['story', 'Berätta med ljud'],
  ['form', 'Vers och refräng'],
  ['mix', 'Mixa en ensemble'],
])

function containsField(title: string, field?: string) {
  if (typeof field !== 'string') return false
  const value = comparable(field)
  if (!value) return false
  if (value.length > 2) return title.includes(value)
  // A single letter or a pair of digits must be a separate token.
  for (let i = title.indexOf(value); i >= 0; i = title.indexOf(value, i + 1)) {
    if (
      !/[\p{L}\p{M}\p{N}]$/u.test(title.slice(0, i)) &&
      !/^[\p{L}\p{M}\p{N}]/u.test(title.slice(i + value.length))
    )
      return true
  }
  return false
}

// 0.14.1 shortened the title to 84 or 90 characters before appending a suffix.
// Check each generation before peeling off another suffix, as the original
// title could itself end in "(kopia)". Keep unrelated musical titles intact.
function inheritedTitle(title: string, task?: string) {
  const suffixes = [' (kopia)', ' (urval)', ' (återställd)', ' (flikkopia)', ' (musikkopia)']
  for (let first = true; ; first = false) {
    if (comparable(title) === task || / - (?:elevsvar|återkoppling)$/i.test(title)) return true
    const cut = !first && (title.length === 84 || title.length === 90)
    if (cut && task?.startsWith(comparable(title))) return true
    // Another copy can cut right through the preceding suffix.
    const at = title.lastIndexOf(' ')
    if (at < 0) return false
    const tail = title.slice(at).toLowerCase()
    if (!suffixes.some((s) => (cut ? s.startsWith(tail) : s === tail))) return false
    title = title.slice(0, at)
  }
}

// Keep the marker until callers have had the chance to detach the old id and
// file handle. Never reuse a previous export filename, which could include a code.
export function musicCopy(song: Song): Song {
  if (!hasLegacy(song)) return song
  const { lesson, ...copy } = song
  const title = copy.title.replace(/(?: \((?:flikkopia|musikkopia)\))+$/, '').trim()
  const normalized = comparable(title)
  const task = lesson && !lesson.task ? templateTitles.get(lesson.id) : lesson?.task?.title
  const privateTitle =
    inheritedTitle(copy.title.trim(), typeof task === 'string' ? comparable(task) : undefined) ||
    [lesson?.code, lesson?.response, lesson?.feedback].some((value) => containsField(normalized, value))
  copy.title = privateTitle || !title ? 'Musikkopia' : title.slice(0, 84) + ' (musikkopia)'
  return copy
}
