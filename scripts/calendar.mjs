// The contribution calendar that stands up into a city, with one floor per contribution.
//
// It is real geometry, drawn with CSS transforms in SVG. A camera without perspective flies from "straight above" to
// "street level" while blocks grow out of the squares, and back again:
//   Ground: translate(position) scale(zoom, zoom * sin(tilt)) rotate(turn). Turn 0 and tilt 90 give the flat calendar.
//   Up:     in the ground plane, "up" is the vector (-sin(turn), -cos(turn)) * cot(tilt). The walls are skewed along it
//           and the roofs are moved along it, so all edges meet at any moment.
import { contributions, days } from './data.mjs'
import { MONTHS, longDay, monthOf, num, plural } from './lib/words.mjs'
import { n } from './lib/svg.mjs'
import { stop } from './lib/log.mjs'
import { COLUMN, PHONE, med, mix, oct, sans, semi, two, width, wrap } from './ui.mjs'

// ---------------------------------------------------------------- small maths
const RAD = Math.PI / 180
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a, b, k) => a + (b - a) * k
/** Soft start and end */
const smooth = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10) }
/** cubic-bezier(a, b, c, d) of CSS as a function */
const bezier = (a, b, c, d) => (x) => {
  x = clamp(x)
  const curve = (p, q, s) => 3 * (1 - s) ** 2 * s * p + 3 * (1 - s) * s * s * q + s ** 3
  let low = 0, high = 1, s = x
  for (let i = 0; i < 40; i++) { if (curve(a, c, s) < x) low = s; else high = s; s = (low + high) / 2 }
  return curve(b, d, s)
}
const rise = bezier(.3, 0, .12, 1), fall = bezier(.6, 0, .55, 1)
/** Short number for CSS: 0.5 -> .5 */
const f = (value, digits = 4) => String(+value.toFixed(digits)).replace(/^(-?)0\./, '$1.')

// ---------------------------------------------------------------- choreography, in seconds
export const LOOP = 18
const UP = { at: 1, takes: 2.3 }, DOWN = { at: 14.1, takes: 2.3 } // the camera
const GROW = { at: 2, takes: 1.4, spread: 1.05 }, SINK = { at: 13.5, takes: 1.15, spread: .6 } // the blocks, one group after the other
const CITY = { turn: -31, tilt: 34 }, ORBIT = { turn: -24, tilt: 37.5 } // where the slow flight around the city starts and ends
const STILL = GROW.at + GROW.takes + GROW.spread // the picture without animation: the city is just finished

/** Camera at a time. city = 0 for the flat calendar, 1 for the city */
function camera(time) {
  const up = smooth((time - UP.at) / UP.takes), down = smooth((time - DOWN.at) / DOWN.takes)
  const orbit = smooth((time - UP.at - UP.takes) / (DOWN.at - UP.at - UP.takes)), city = up * (1 - down)
  return { city, turn: lerp(CITY.turn, ORBIT.turn, orbit) * city, tilt: lerp(90, lerp(CITY.tilt, ORBIT.tilt, orbit), city) }
}
/** Height of a block from 0 to 1. order = 0 for the first group of blocks, 1 for the last */
const grown = (time, order) => rise((time - GROW.at - GROW.spread * order) / GROW.takes) * (1 - fall((time - SINK.at - SINK.spread * (1 - order)) / SINK.takes))
const upVector = ({ turn, tilt }) => { const cot = 1 / Math.tan(tilt * RAD); return [-cot * Math.sin(turn * RAD), -cot * Math.cos(turn * RAD)] }

/**
 * Keys of an animation: 120 samples a second, of which only the needed ones are kept.
 * values(time) = the numbers inside the CSS functions, the browser moves them in straight lines from key to key.
 * place(values) = where they put things, in px. No sample may be further off than the tolerance.
 */
function keysOf(values, place, tolerance = .16) {
  const last = LOOP * 120, keep = new Set([0, last])
  const samples = Array.from({ length: last + 1 }, (_, i) => { const v = values(i / last * LOOP); return { v, at: place(v) } })
  const split = (a, b) => {
    let worst = 0, middle = -1
    for (let i = a + 1; i < b; i++) {
      const k = (i - a) / (b - a), guess = place(samples[a].v.map((v, j) => lerp(v, samples[b].v[j], k)))
      const error = Math.max(0, ...guess.map((v, j) => Math.abs(v - samples[i].at[j])))
      if (error > worst) { worst = error; middle = i }
    }
    if (worst > tolerance && middle > 0) { keep.add(middle); split(a, middle); split(middle, b) }
  }
  split(0, last)
  return [...keep].sort((a, b) => a - b).map((i) => ({ time: i / last * LOOP, v: samples[i].v }))
}
/** @keyframes for transforms. Neighbouring keys with the same value share a block. */
function keyframes(name, keys, transform) {
  const blocks = []
  for (const { time, v } of keys) {
    const at = +(time / LOOP * 100).toFixed(2) + '%', css = transform(v)
    if (blocks.at(-1)?.css === css) blocks.at(-1).at[1] = at
    else blocks.push({ at: [at], css })
  }
  return `@keyframes ${name}{${blocks.map((b) => `${b.at.join()}{transform:${b.css}}`).join('')}}`
}
const run = (name) => `.${name}{animation:${name} ${LOOP}s linear infinite}`

// ---------------------------------------------------------------- squares of the calendar
const PITCH = 13 // a square of 10 and a gap of 3
const firstWeekday = new Date(days[0].date + 'T00:00Z').getUTCDay()
const cells = days.map((d, i) => ({ ...d, week: Math.floor((i + firstWeekday) / 7), day: (i + firstWeekday) % 7, level: d.count && Math.max(1, d.level) }))
const WEEKS = cells.at(-1).week + 1
const active = cells.filter((c) => c.count)
/** The day with the tooltip */
const marked = cells.find((c) => c.date === contributions.best?.date) ?? cells.at(-1)
const tooltip = [`${marked.count ? num(marked.count) : 'No'} ${plural(marked.count, 'contribution')}`, `on ${longDay(marked.date)}.`]
/** Month names, without those that have less than two weeks of room */
const months = (() => {
  const names = []
  for (let week = 0; week < WEEKS; week++) {
    const month = monthOf(cells.find((c) => c.week === week).date)
    if (names.at(-1)?.month !== month) names.push({ month, week })
  }
  return names.filter((m, i) => (names[i + 1]?.week ?? WEEKS) - m.week >= 2)
})()

// Only the last weeks stay in the picture when the camera comes closer. Older squares keep flat.
const TOWN_WEEKS = 36
const town = active.filter((c) => c.week >= WEEKS - TOWN_WEEKS)
const GROUPS = clamp(town.length, 1, 9)
const groupOf = (c) => (town.length < 2 ? 0 : Math.round(town.indexOf(c) / (town.length - 1) * (GROUPS - 1)))
const orderOf = (group) => (GROUPS < 2 ? 0 : group / (GROUPS - 1))

// ---------------------------------------------------------------- one view of the city
/**
 * flat, city   { zoom, x, y } of the anchor, which is the right end of the calendar in the middle row
 * clear        [[x, y], ...] left of x no block rises above y, because there is text
 * floor        px per contribution at most
 * weeks        number of weeks with blocks
 * tip          with tooltip, which stays left of this x
 */
function view(id, t, { flat, city, clear, floor, weeks, tip }) {
  const anchorX = WEEKS * PITCH - 3, anchorY = 3.5 * PITCH - 1.5
  const blocks = town.filter((c) => c.week >= WEEKS - weeks)
  const cellX = (c) => c.week * PITCH, cellY = (c) => c.day * PITCH

  // Camera of this view, and where a point of the ground is in the picture
  const pose = (time) => {
    const c = camera(time)
    return { ...c, zoom: flat.zoom * (city.zoom / flat.zoom) ** c.city, x: lerp(flat.x, city.x, c.city), y: lerp(flat.y, city.y, c.city) }
  }
  const project = (p, x, y, height = 0) => {
    const sin = Math.sin(p.turn * RAD), cos = Math.cos(p.turn * RAD), dx = x - anchorX, dy = y - anchorY
    return [p.x + p.zoom * (dx * cos - dy * sin), p.y + p.zoom * ((dx * sin + dy * cos) * Math.sin(p.tilt * RAD) - height * Math.cos(p.tilt * RAD))]
  }
  const still = pose(STILL)

  // Heights: one floor per contribution, as high as the room above allows. Next to a huge day the scale bends (power < 1),
  // so that the day does not flatten all others.
  const most = Math.max(1, ...blocks.map((c) => c.count))
  const median = blocks.map((c) => c.count).sort((a, b) => a - b)[blocks.length >> 1] || 1
  const power = median / most >= .06 ? 1 : clamp(Math.log(.06) / Math.log(median / most), .45, 1), linear = power === 1
  const room = (c) => Math.min(...[still, pose(DOWN.at)].map((p) => {
    const [x, y] = project(p, cellX(c) + 5, cellY(c) + 5), top = clear.find(([edge]) => x < edge)[1]
    return (y - 5 * p.zoom * .6 - top - (tip && c === marked ? 46 : 0)) / p.zoom / Math.cos(p.tilt * RAD)
  }))
  const unit = Math.min((linear ? floor : floor * 50 / most ** power) / still.zoom / Math.cos(still.tilt * RAD), ...blocks.map((c) => Math.max(8, room(c)) / c.count ** power))
  const heightOf = (c) => (linear ? unit * c.count : Math.max(1.6, unit * c.count ** power))

  // Floors come in stacks of 1, 2, 4, 8 ..., so a high block costs no more bytes than a low one
  const floors = linear && unit * still.zoom > 1.2
  const stack = (side, j) => `<path id="${id}${side}${j}" d="${Array.from({ length: 2 ** j }, (_, i) => {
    const y = f((i + .6) * unit, 2), h = f(unit * .4, 2)
    return side ? `M${y}-10h${h}v10h-${h}z` : `M0 ${y}h10v${h}h-10z`
  }).join('')}"/>`
  const stacks = floors ? Array.from({ length: Math.floor(Math.log2(most)) + 1 }, (_, j) => stack(0, j) + stack(1, j)).join('') : ''

  // A block has three sides, drawn in their real size and folded up by the classes l, f and r
  const wall = (c, side) => {
    const h = f(heightOf(c), 2), color = mix(t.dusk, t.level[c.level], t.wall[side])
    const plain = `<path d="${side ? `M0-10H${h}V.1H0Z` : `M0 0H10V${h}H0Z`}" fill="${color}"/>`
    if (!floors) return plain
    let uses = '', at = 0
    for (let j = 0; 2 ** j <= c.count; j++) {
      if (!(Math.floor(c.count / 2 ** j) % 2)) continue
      uses += `<use href="#${id}${side}${j}"${at ? ` ${side ? 'x' : 'y'}="${f(at * unit, 2)}"` : ''}/>`
      at += 2 ** j
    }
    return `${plain}<g fill="${mix(color, t.lamp || t.level[c.level], t.floor[side])}">${uses}</g>`
  }
  const block = (c) => {
    const g = groupOf(c)
    return `<g transform="translate(${cellX(c)} ${cellY(c) + 10})" fill="${t.level[c.level]}" style="--h:${f(heightOf(c), 2)}"><g class="l l${g}">${wall(c, 1)}</g><g class="f f${g}">${wall(c, 0)}</g>`
      + `<g class="r r${g}"><path class="q" d="M0-10h10v10H0z"/><use href="#roof"/></g></g>`
  }

  // The ground: names, empty squares, squares that are too old for a block
  const names = months.filter((m) => flat.x + (m.week * PITCH - anchorX) * flat.zoom > 6).map((m) => sans(MONTHS[m.month].slice(0, 3), m.week * PITCH, -8, 12, t.fg)).join('')
  const weekdays = id === 'w' ? ['Mon', 'Wed', 'Fri'].map((d, i) => sans(d, -31, (i * 2 + 1) * PITCH + 9, 12, t.fg)).join('') : ''
  const ground = `<g class="m" opacity=".6">${names}</g>${weekdays}<use href="#tiles" stroke="${t.rim}" stroke-width="4"/><use href="#tiles" fill="${t.level[0]}" stroke="${t.level[0]}" stroke-width="2"/>`
    + active.filter((c) => !blocks.includes(c)).map((c) => `<use href="#roof" x="${cellX(c)}" y="${cellY(c) + 10}" fill="${t.level[c.level]}"/>`).join('')

  // The tooltip rides on the roof of the best day. Its box slides along the arrow when the edge of the picture comes close.
  let bubble = '', bubbleCss = ''
  if (tip) {
    const w = Math.max(...tooltip.map((l) => width(l, 'med', 12))) + 18, h = tooltip.length * 17.4 + 10, rides = blocks.includes(marked)
    const arrow = (time) => {
      const p = pose(time), [x, y] = project(p, cellX(marked) + 5, cellY(marked) + 5, rides ? heightOf(marked) * grown(time, orderOf(groupOf(marked))) : 0)
      return [x, y - p.zoom * 5 * Math.sin(p.tilt * RAD) * .5 - 4]
    }
    const slide = (time) => [Math.min(w / 2 - 16, tip - w / 2 - arrow(time)[0]), 0]
    const move = (name, values) => run(name) + keyframes(name, keysOf(values, (v) => v), (v) => `translate(${v.map((x) => f(x, 2) + 'px').join()})`)
    bubbleCss = move('t', arrow) + move('b', slide)
    bubble = `<g class="t" transform="translate(${arrow(STILL).map(n).join(' ')})"><g class="u"><path d="M-6 -6.5H6L0 0Z" fill="${t.tip}"/><g class="b" transform="translate(${n(slide(STILL)[0])} 0)">`
      + `<rect x="${n(-w / 2)}" y="${n(-6 - h)}" width="${n(w)}" height="${n(h)}" rx="6" fill="${t.tip}"/>${tooltip.map((l, i) => med(l, 0, -6 - h + 17 + i * 17.4, 12, t.tipFg, { anchor: 'middle' })).join('')}</g></g></g>`
  }

  // The flight of the camera. Only what can be seen has to be exact, so the corners are taken at the edge of the picture.
  const corners = [[0, 0], [anchorX, 0], [0, 88], [anchorX, 88]].map(([x, y]) => [Math.max(x - anchorX, -(flat.x + 20) / flat.zoom), y - anchorY])
  const flight = keysOf(
    (time) => { const p = pose(time); return [p.x, p.y, p.zoom, p.zoom * Math.sin(p.tilt * RAD), p.turn] },
    ([x, y, a, b, turn]) => {
      const sin = Math.sin(turn * RAD), cos = Math.cos(turn * RAD)
      return corners.flatMap(([u, v]) => { const far = a > 1.2 * flat.zoom && u < -400 ? .4 : 1; return [x + a * far * (u * cos - v * sin), y + b * far * (u * sin + v * cos)] })
    },
  )
  const css = run('c' + id) + keyframes('c' + id, flight, ([x, y, a, b, turn]) => `translate(${f(x, 2)}px,${f(y, 2)}px) scale(${f(a)},${f(b)}) rotate(${f(turn, 3)}deg)`)
  const place = `translate(${n(still.x)} ${n(still.y)}) scale(${f(still.zoom)} ${f(still.zoom * Math.sin(still.tilt * RAD))}) rotate(${f(still.turn, 3)})`
  return {
    floors, stacks, bubble, css: css + bubbleCss,
    // The page colour below hides the border of the box behind squares and month names. Blocks are drawn from back to front.
    body: `<g class="c${id}" transform="${place}"><g transform="translate(${-anchorX} ${-anchorY})"><path d="M-2.5 -21H${anchorX + 2.5}V${7 * PITCH - .5}H-2.5Z" fill="${t.page}"/>${ground}`
      + `${[...blocks].sort((a, b) => a.day - b.day || b.week - a.week).map(block).join('')}</g></g>`,
  }
}

/** Movement of the blocks in the ground plane, the same for both views. --h is the height of a block. */
function motion() {
  const now = camera(STILL), [x0, y0] = upVector(now), tall = 150 // px, about the tallest block
  const lean = (x, y) => Math.atan2(y, x) / RAD
  const out = [`.l{transform:skewY(${f(lean(x0, y0))}deg) scaleX(${f(x0)})}.f{transform:skewX(${f(now.turn)}deg) scaleY(${f(y0)})}.r{transform:translate(calc(var(--h)*${f(x0)}px),calc(var(--h)*${f(y0)}px))}`]
  for (let g = 0; g < GROUPS; g++) {
    const order = orderOf(g), from = GROW.at + GROW.spread * order, to = SINK.at + SINK.spread * (1 - order) + SINK.takes
    const at = (time) => { const c = camera(clamp(time, from, to)), [x, y] = upVector(c), k = grown(time, order); return { turn: c.turn, lean: lean(x, y), x: x * k, y: y * k } }
    const skewed = ([angle, size]) => [size * tall, size * tall * Math.tan(angle * RAD)]
    out.push(run('f' + g), run('l' + g), run('r' + g),
      keyframes('f' + g, keysOf((time) => { const p = at(time); return [p.turn, p.y] }, skewed), ([angle, y]) => `skewX(${f(angle, 2)}deg) scaleY(${f(y)})`),
      keyframes('l' + g, keysOf((time) => { const p = at(time); return [p.lean, p.x] }, skewed), ([angle, x]) => `skewY(${f(angle, 2)}deg) scaleX(${f(x)})`),
      keyframes('r' + g, keysOf((time) => { const p = at(time); return [p.x, p.y] }, (v) => v.map((x) => x * tall)), (v) => `translate(${v.map((x) => `calc(var(--h)*${f(x)}px)`).join()})`))
  }
  // Fades: opacity goes from "off" to "on" between a and b, and back between c and d
  const fade = (name, [a, b, c, d], off, on) => {
    const at = (time) => n(Math.round(time / LOOP * 1e5) / 1e3).replace(/^0\./, '.') + '%'
    return `${run(name)}@keyframes ${name}{0%,${at(a)}{opacity:${off}}${at(b)},${at(c)}{opacity:${on}}${at(d)},100%{opacity:${off}}}`
  }
  const landed = DOWN.at + DOWN.takes
  out.push(
    fade('q', [UP.at + .5, GROW.at, SINK.at + SINK.takes, landed - .4], 0, 1), // squares get sharp corners
    fade('u', [.6, .8, landed + .1, landed + .35], 0, 1), // tooltip
    fade('o', [UP.at, UP.at + .6, landed - .7, landed - .1], 1, 0), // text below the flat calendar
    fade('m', [UP.at, UP.at + UP.takes, DOWN.at, landed], 1, .6), // month names
    fade('i', [GROW.at + 1, GROW.at + 1.6, SINK.at, SINK.at + .4], 0, 1), // text below the city
  )
  return out.join('')
}

// ---------------------------------------------------------------- the picture
const W = COLUMN, H = 408
/** headline = text for up to two lines, facts = [[icon, text, colour], ...]. Returns the picture and the number of floors in it, 0 if they are not to scale. */
export function calendar(t, { alt, headline, facts }) {
  const lines = wrap(headline, 410, 'semi', 32)
  if (lines.length > 2 || lines.some((l) => width(l, 'semi', 32) > 410)) stop('data/profile.json: "headline" is too long, it has to fit into two lines of about 28 letters.')
  for (const [, text] of facts) if (width(text, 'sans', 14) > 240) stop(`The line "${text}" next to the calendar is too long, please shorten it in data/profile.json.`)

  // Wide: text on the left, the calendar in a box below, the city rises next to the text
  const top = 226, base = 383, long = WEEKS * PITCH - 3, left = Math.round((W - long - 31) / 2) + 31, right = left + long
  const wide = view('w', t, { flat: { zoom: 1, x: right, y: 264 + 44 }, city: { zoom: 2.62, x: 724, y: 196 }, clear: [[280, top], [425, 84], [1e4, 12]], floor: 3.1, weeks: TOWN_WEEKS, tip: W - 4 })
  let x = right - width('More', 'sans', 12)
  const legend = [sans('More', x, base, 12, t.mut)]
  x -= 6
  for (let i = 4; i >= 0; i--) { x -= 10; legend.push(`<rect x="${n(x)}" y="${n(base - 9.2)}" width="10" height="10" rx="2" fill="${t.level[i]}"/>`); x -= 3 }
  x -= 3 + width('Less', 'sans', 12)
  legend.push(sans('Less', x, base, 12, t.mut))
  // Box without a lower edge, which comes with the numbers below
  const frame = (w, h, y) => `<path d="M.5 ${n(h + 5)}V${y + 6.5}a6 6 0 0 1 6-6H${w - 6.5}a6 6 0 0 1 6 6V${n(h + 5)}" fill="${t.page}" stroke="${t.line}"/>`
  const big = lines.map((l, i) => semi(l, 0, 28 + i * 40, 32, t.fg)).join('')
    + facts.map(([icon, text, color], i) => oct(icon, 0, 98 + i * 26, 16, t.mut) + sans(text, 24, 111 + i * 26, 14, t[color])).join('')
    + sans(`${num(contributions.total)} ${plural(contributions.total, 'contribution')} in the last year`, 0, 213, 16, t.fg)
    + frame(W, H, top) + `<g class="o" opacity="0">${sans('Redrawn every day', left - 31, base, 12, t.mut)}</g>${legend.join('')}`
    + (wide.floors ? `<g class="i">${sans('One floor per contribution', x - 16, base, 12, t.mut, { anchor: 'end' })}</g>` : '')
    + `<g clip-path="url(#cw)">${wide.body}</g>${wide.bubble}`

  // Phone: only the headline and the calendar
  const h = H / W * PHONE, zoom = .9
  const narrow = view('n', t, { flat: { zoom, x: 300, y: 61 + 44 * zoom }, city: { zoom: 1.42, x: 272, y: 84 }, clear: [[212, 40], [1e4, 3]], floor: 2, weeks: 28 })
  const small = lines.map((l, i) => semi(l, 0, 14 + i * 20, 16, t.fg)).join('') + frame(PHONE, h, 42) + `<g clip-path="url(#cn)">${narrow.body}</g>`

  const tiles = `<path id="tiles" stroke-linejoin="round" d="${cells.filter((c) => !c.count).map((c) => `M${c.week * PITCH + 2} ${c.day * PITCH + 2}h6v6h-6z`).join('')}"/><rect id="roof" y="-10" width="10" height="10" rx="2"/>`
  const clip = (id, w, h) => `<clipPath id="${id}"><path d="M1 0H${w - 1}V${n(h)}H1Z"/></clipPath>`
  const picture = two({ w: W, h: H, title: alt, css: wide.css + narrow.css + motion(), defs: tiles + wide.stacks + narrow.stacks + clip('cw', W, H) + clip('cn', PHONE, h), wide: big, narrow: small })
  return { picture, floors: wide.floors ? town.reduce((sum, c) => sum + c.count, 0) : 0 }
}
