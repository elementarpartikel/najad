// Equal distances on the automation lane represent equal pitch intervals.
export const filterHz = (value: number) => 40 * 400 ** value
export const filterPosition = (hz: number) => Math.log(hz / 40) / Math.log(400)
