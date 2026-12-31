// The look of GitHub in small: colours, text, icons, boxes, and the frame that holds a wide and a phone layout
import FONTS from './lib/glyphs.json' with { type: 'json' }
import OCTICONS from './lib/octicons.json' with { type: 'json' }
import { attrs, n, svg } from './lib/svg.mjs'
import { stop } from './lib/log.mjs'

/** Width of the page column in px */
export const COLUMN = 840
/** Width of the column on a phone. All phone layouts are drawn in this size. */
export const PHONE = 310

export const THEMES = {
  dark: {
    name: 'dark', page: '#0d1117', panel: '#151b23', line: '#3d444d', soft: '#2a313c', fg: '#f0f6fc', mut: '#9198a1',
    link: '#4493f8', green: '#3fb950', amber: '#d29922', red: '#f85149', topic: '#121d2f',
    solid: '#238636', wait: '#d29922', stop: '#da3633', // surfaces: done, in progress, failed
    tip: '#3d444d', tipFg: '#f0f6fc',
    level: ['#151b23', '#033a16', '#196c2e', '#2ea043', '#56d364'], // squares of the calendar, from none to many contributions
    rim: '#1c232c', // around empty squares
    dusk: '#02060c', wall: [.62, .36], floor: [.42, .34], // colour of the shadow, how light the two walls and their floors are
    tile: ['#181d20', '#2d3539'], motto: '#b2bb50', // behind the mark of a project and around it, the words at the end of its card
  },
  light: {
    name: 'light', page: '#ffffff', panel: '#f6f8fa', line: '#d1d9e0', soft: '#e6eaef', fg: '#1f2328', mut: '#59636e',
    link: '#0969da', green: '#1a7f37', amber: '#9a6700', red: '#d1242f', topic: '#ddf4ff',
    solid: '#1f883d', wait: '#bf8700', stop: '#cf222e',
    tip: '#25292e', tipFg: '#ffffff',
    level: ['#eff2f5', '#aceebb', '#4ac26b', '#2da44e', '#116329'],
    rim: '#e4e8ec',
    dusk: '#0a2413', wall: [.86, .68], lamp: '#ffffff', floor: [.17, .12],
    tile: ['#fdfbf4', '#e2ddcd'], motto: '#527320',
  },
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
/** Colour between a (k = 0) and b (k = 1) */
export const mix = (a, b, k) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('')

// ---------------------------------------------------------------- text
// Text is drawn as shapes, so it looks the same on every device. Fonts: sans, med and semi are Mona Sans 400, 500 and 600,
// mono is JetBrains Mono. Each letter is stored once per file and placed with <use>. Its id is the key of the font and the character code.
const KEYS = { s: 'sans', d: 'med', b: 'semi', m: 'mono' }

function glyph(font, char, text) {
  return FONTS[font].glyphs[char] ?? stop(`There is no shape for "${char}" in the text "${text}". Please use plain letters, digits and signs.`)
}
const kern = (font, a, b) => FONTS[font].kerning[a + b] || 0

const writer = (key) => (text, x, y, size, fill, { anchor, ...rest } = {}) => {
  const font = KEYS[key], chars = [...String(text)]
  let shapes = '', at = 0
  chars.forEach((char, i) => {
    const [advance, shape] = glyph(font, char, text)
    if (shape) shapes += `<use href="#${key}${char.codePointAt(0).toString(36)}"${at ? ` x="${Math.round(at)}"` : ''}/>`
    at += advance + kern(font, char, chars[i + 1])
  })
  const w = at * size / 1000, left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x
  return `<g transform="translate(${n(left)} ${n(y)})scale(${size / 1000})"${attrs({ fill, ...rest })}>${shapes}</g>`
}
/** sans(text, x, y of the baseline, size, colour, { anchor: 'middle' | 'end', other attributes }) */
export const sans = writer('s'), med = writer('d'), semi = writer('b'), mono = writer('m')

export function width(text, font, size) {
  const chars = [...String(text)], k = size / 1000
  return chars.reduce((w, char, i) => w + (glyph(font, char, text)[0] * k + kern(font, char, chars[i + 1]) * k), 0)
}
/** Lines that are not wider than max */
export function wrap(text, max, font, size) {
  const lines = []
  let line = ''
  for (const word of text.split(' ')) {
    const longer = line ? `${line} ${word}` : word
    if (line && width(longer, font, size) > max) { lines.push(line); line = word } else line = longer
  }
  return line ? [...lines, line] : lines
}
/** The text, or as much of it as fits, with "…" at the end */
export function fit(text, max, font, size) {
  if (width(text, font, size) <= max) return text
  const chars = [...text]
  while (chars.length && width(chars.join('') + '…', font, size) > max) chars.pop()
  return chars.join('') + '…'
}

/** The same path with relative coordinates, which is shorter. The shapes only use M L H V Q C Z and whole numbers. */
function shorten(path) {
  let x = 0, y = 0, startX = 0, startY = 0, out = ''
  for (const [, cmd, rest] of path.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
    if (cmd === 'Z') { out += 'z'; x = startX; y = startY; continue }
    const values = (rest.match(/-?\d+/g) || []).map(Number), step = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6 }[cmd]
    for (let i = 0; i < values.length; i += step) {
      const part = values.slice(i, i + step).map((v, j) => v - (cmd === 'V' || (cmd !== 'H' && j % 2) ? y : x))
      if (cmd === 'H') x = values[i]
      else if (cmd === 'V') y = values[i]
      else { x = values[i + step - 2]; y = values[i + step - 1] }
      if (cmd === 'M' && !i) { startX = x; startY = y }
      out += cmd.toLowerCase() + part.join(' ').replace(/ -/g, '-')
    }
  }
  // l1 2l3 4 -> l1 2 3 4
  return out.replace(/([a-z])([^a-z]+)(?:\1([^a-z]+))+/g, (all, cmd) => cmd + all.slice(1).split(cmd).map((v, i) => (i && v[0] !== '-' ? ' ' + v : v)).join(''))
}
/** Definitions of all letters that body uses */
function letters(body) {
  const ids = new Set([...body.matchAll(/href="#([sdbm][0-9a-z]+)"/g)].map((m) => m[1]))
  return [...ids].map((id) => `<path id="${id}" d="${shorten(FONTS[KEYS[id[0]]].glyphs[String.fromCodePoint(parseInt(id.slice(1), 36))][1])}"/>`).join('')
}

// ---------------------------------------------------------------- icons, boxes, frame
/** Octicon, x and y = top left */
export function oct(name, x, y, size, fill) {
  const path = OCTICONS[name] ?? stop(`There is no icon "${name}" in scripts/lib/octicons.json.`)
  return `<path d="${path}" transform="translate(${n(x)} ${n(y)})${size === 16 ? '' : ` scale(${n(size / 16 * 100) / 100})`}"${attrs({ fill })}/>`
}
/** Rounded box with a border of 1 px */
export const box = (x, y, w, h, t, a = {}) => `<rect x="${n(x + .5)}" y="${n(y + .5)}" width="${n(w - 1)}" height="${n(h - 1)}"${attrs({ rx: 6, fill: t.page, stroke: t.line, ...a })}/>`

/** The bar of languages: 8 px high, round ends, rows from data.mjs. Small parts get at least 3 px, taken from the largest one. */
export function languageBar(rows, x, y, w) {
  const gap = 2, room = w - gap * (rows.length - 1), total = rows.reduce((sum, { bytes }) => sum + bytes, 0)
  const parts = rows.map(({ bytes }) => Math.max(3, bytes / total * room))
  parts[0] -= parts.reduce((a, b) => a + b) - room
  let at = x
  return parts.map((part, i) => {
    const a = i === 0 ? 4 : 0, b = i === parts.length - 1 ? 3 : 0, straight = part - a - b, left = at
    at += part + gap
    return `<path d="M${n(left + a)} ${n(y)}h${n(straight)}${b ? `a${b} 4 0 0 1 0 8` : 'v8'}h${n(-straight)}${a ? `a${a} 4 0 0 1 0 -8` : 'v-8'}z" fill="${rows[i].color}"/>`
  }).join('')
}

/**
 * One picture with two layouts: wide, and narrow for phones, which is drawn PHONE px wide and scaled up. The picture shows the
 * narrow one when it is displayed at bp px or less. Safari never starts animations in a group with display:none, hence visibility.
 */
export function two({ w, h, title, wide, narrow, css = '', defs = '', bp = w * .78 }) {
  const body = `<g class="w">${wide}</g><g class="n"><g transform="scale(${n(w / PHONE * 1000) / 1000})">${narrow}</g></g>`
  const swap = `.n{visibility:hidden}@media(max-width:${Math.round(bp)}px){.w{visibility:hidden}.n{visibility:visible}}`
  return svg({ w, h, title, css: swap + css, defs: defs + letters(body), body })
}
