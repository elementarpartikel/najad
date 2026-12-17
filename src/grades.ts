export const grades = ['Åk 1–3', 'Åk 4–6', 'Åk 7–9'] as const
export const courses = [
  [10, 0, 11, 1, 12, 2, 3, 13],
  [14, 15, 4, 16, 5, 17, 6, 7],
  [8, 18, 19, 20, 9, 21, 22, 23],
]
export const exerciseCount = courses.flat().length
export const gradeOf = (index: number) => courses.findIndex((group) => group.includes(index))
