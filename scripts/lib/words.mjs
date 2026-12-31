// Numbers and dates as words
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const num = (value) => value.toLocaleString('en-US')
export const plural = (k, one, many = one + 's') => (k === 1 ? one : many)
/** count(1, 'day') -> "1 day", count(1200, 'day') -> "1,200 days" */
export const count = (k, one, many) => `${num(k)} ${plural(k, one, many)}`
/** 3 -> "three", from ten on in digits */
export const word = (k) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][k] ?? num(k)
/** ['A', 'B', 'C'] -> "A, B and C" */
export const list = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`)

/** Index of the month in an ISO date, 0 to 11 */
export const monthOf = (iso) => +iso.slice(5, 7) - 1
/** "Dec 25" */
export const shortDay = (iso) => `${MONTHS[monthOf(iso)].slice(0, 3)} ${+iso.slice(8)}`
/** "December 25th" */
export function longDay(iso) {
  const day = +iso.slice(8), ending = day > 10 && day < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][day % 10] || 'th'
  return `${MONTHS[monthOf(iso)]} ${day}${ending}`
}
