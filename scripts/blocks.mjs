// The quiet parts of the page: numbers, languages, topics, merge box. Every picture has a wide and a phone layout.
import { contributions, languages as shares, profile, repoCount } from './data.mjs'
import { num, plural, shortDay } from './lib/words.mjs'
import { n } from './lib/svg.mjs'
import { COLUMN, PHONE, box, med, mono, oct, sans, semi, two, width } from './ui.mjs'

// ---------------------------------------------------------------- numbers, the lower end of the box around the calendar
export function numbers(t, alt) {
  const { streak, active, total, bestOfYear: best } = contributions, W = COLUMN, H = 92, h = H / W * PHONE
  const cells = [
    ['flame', streak, plural(streak, 'day') + ' in a row'],
    ['trophy', best?.count ?? 0, best ? `on ${shortDay(best.date)}, the best day` : 'on the best day'],
    ['calendar', active, `active ${plural(active, 'day')} in 12 weeks`],
    ['repo', repoCount, `public ${plural(repoCount, 'repository', 'repositories')}`],
  ]
  const small = [[total, 'last year'], [streak, 'day streak'], [best?.count ?? 0, 'best day'], [repoCount, plural(repoCount, 'public repo')]]
  const frame = (w, h) => `<path d="M.5 -9V${n(h - 7)}a6 6 0 0 0 6 6H${w - 6.5}a6 6 0 0 0 6-6V-9Z" fill="${t.page}" stroke="${t.line}"/><path d="M1 .5H${w - 1}" stroke="${t.line}"/>`
  const lines = (w, h) => [1, 2, 3].map((i) => `<path d="M${Math.round(w / 4 * i) + .5} 1V${n(h - 1)}" stroke="${t.line}"/>`).join('')
  const wide = frame(W, H) + lines(W, H) + cells.map(([icon, value, label], i) => {
    const x = W / 4 * (i + .5), left = x - (22 + width(num(value), 'semi', 20)) / 2
    return oct(icon, left, 28, 16, t.mut) + semi(num(value), left + 22, 43, 20, t.fg) + sans(label, x, 65, 12, t.mut, { anchor: 'middle' })
  }).join('')
  const narrow = frame(PHONE, h) + lines(PHONE, h) + small.map(([value, label], i) => {
    const x = PHONE / 4 * (i + .5)
    return semi(num(value), x, 15.5, 13, t.fg, { anchor: 'middle' }) + sans(label, x, 28, 11, t.mut, { anchor: 'middle' })
  }).join('')
  return two({ w: W, h: H, title: alt, wide, narrow })
}

// ---------------------------------------------------------------- languages and topics, as on the right side of a repository
/** Size of these two. They stand side by side, so side = 'l' or 'r' says where the gap between them is. */
export const SIDE = { w: 420, h: 146 }
const leftEdge = (side) => (side === 'l' ? 0 : 8)

export function languages(t, alt, side) {
  const { rows, total } = shares, gap = 2
  const draw = (x, w, { y, lead }) => {
    const out = [semi('Languages', x, 17, 16, t.fg), sans(`${num(Math.round(total / 1000))} KB of public code`, x + w, 17, 12, t.mut, { anchor: 'end' })]
    // The bar: small parts get at least 3 px, taken from the largest one
    const room = w - gap * (rows.length - 1), parts = rows.map(({ bytes }) => Math.max(3, bytes / total * room))
    parts[0] -= parts.reduce((a, b) => a + b) - room
    let at = x
    parts.forEach((part, i) => {
      const a = i === 0 ? 4 : 0, b = i === parts.length - 1 ? 3 : 0, straight = part - a - b // round ends
      out.push(`<path d="M${n(at + a)} 32h${n(straight)}${b ? `a${b} 4 0 0 1 0 8` : 'v8'}h${n(-straight)}${a ? `a${a} 4 0 0 1 0 -8` : 'v-8'}z" fill="${rows[i].color}"/>`)
      at += part + gap
    })
    rows.forEach(({ name, share, color }, i) => {
      const left = x + (i % 2) * (w / 2), line = y + Math.floor(i / 2) * lead
      out.push(`<circle cx="${n(left + 5)}" cy="${line - 4}" r="4" fill="${color}"/>`, semi(name, left + 16, line, 12, t.fg), sans(share, left + 16 + width(name, 'semi', 12) + 5, line, 12, t.mut))
    })
    return out.join('')
  }
  return two({ ...SIDE, title: alt, bp: 380, wide: draw(leftEdge(side), 412, { y: 66, lead: 24 }), narrow: draw(0, PHONE, { y: 57, lead: 18 }) })
}

/** "Next.js" -> "nextjs", "Tailwind CSS" -> "tailwindcss", "GitHub Actions" -> "github-actions", the way topics are written on GitHub */
const topicOf = (tool) => tool.toLowerCase().replace(' css', 'css').replaceAll(' ', '-').replaceAll('#', 'sharp').replaceAll('+', 'p').replace(/[^\p{L}\d-]/gu, '')
/** The tools, then the topics of the public repositories as far as there is room. All tools are shown, the picture grows with them. */
export function topics(t, alt, side) {
  const tools = profile.tools.map(topicOf)
  const layouts = { wide: { x: leftEdge(side), w: 412, y: 32, gap: 6, lead: 30 }, narrow: { x: 0, w: PHONE, y: 26, gap: 4, lead: 26 } }
  /** Pills in rows: { label, x, row, w }. Topics that would need more rows than allowed are left out. */
  const arrange = ({ w, gap }, extra = [], rows = Infinity) => {
    const pills = []
    let x = 0, row = 0
    for (const label of [...tools, ...extra]) {
      const pw = width(label, 'med', 12) + 20, wraps = x + pw > w + .5
      if (wraps && pills.length >= tools.length && row + 1 >= rows) continue
      if (wraps) { x = 0; row++ }
      pills.push({ label, x, row, w: pw })
      x += pw + gap
    }
    return pills
  }
  const rowsOf = (layout) => arrange(layout).at(-1).row + 1, scale = PHONE / SIDE.w
  const h = Math.ceil(Math.max(SIDE.h, 56 + rowsOf(layouts.wide) * 30, (29 + rowsOf(layouts.narrow) * 26) / scale))
  const draw = (layout, rows) => semi('Topics', layout.x, 17, 16, t.fg) + arrange(layout, profile.topics, rows).map((p) => {
    const x = layout.x + p.x, y = layout.y + p.row * layout.lead
    return `<rect x="${n(x)}" y="${y}" width="${n(p.w)}" height="22" rx="11" fill="${t.topic}"/>${med(p.label, x + 10, y + 15.2, 12, t.link)}`
  }).join('')
  return two({ w: SIDE.w, h, title: alt, bp: 380, wide: draw(layouts.wide, Math.floor((h - 56) / 30)), narrow: draw(layouts.narrow, Math.floor((h * scale - 29) / 26)) })
}

// ---------------------------------------------------------------- the end: everything may be merged
/** checks = [[name, note, label], ...], three of them fit on a phone */
export function merge(t, alt, checks, site) {
  const W = COLUMN, H = 317, visit = `Visit ${site}`, command = `open https://${site}`
  const disc = (x, y, r, k) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${t.solid}"/>` + oct('check', x - 8 * k, y - 8 * k, 16 * k, '#ffffff')
  const rule = (x, w, y) => `<path d="M${x} ${n(y)}h${w}" stroke="${t.line}"/>`

  // Wide: icon, box with an arrow to it, three parts
  const left = 56, w = W - left, text = left + 64, first = 68.5, second = first + checks.length * 38, third = second + 68
  const pill = (label, y) => {
    const pw = width(label, 'med', 12) + 16
    return `<rect x="${n(W - 16 - pw + .5)}" y="${y - 15.5}" width="${n(pw - 1)}" height="21" rx="10.5" fill="none" stroke="${t.line}"/>` + med(label, W - 24, y - .8, 12, t.mut, { anchor: 'end' })
  }
  const button = width(visit, 'med', 14) + 32, by = third + 17, cw = width(command, 'mono', 12) + 14
  const wide = `<rect width="40" height="40" rx="6" fill="${t.solid}"/>${oct('git-merge', 8, 8, 24, '#ffffff')}` + box(left, 0, w, H - 1, t)
    + `<path d="M${left + .5} 12L${left - 7.5} 20L${left + .5} 28" fill="${t.page}" stroke="${t.line}"/>`
    + disc(left + 32, 34, 16, 1) + semi('All checks have passed', text, 31, 16, t.fg) + sans(`${checks.length} successful checks`, text, 51, 14, t.mut) + oct('chevron-up', W - 32, 26, 16, t.mut)
    + `<path d="M${left + 1} ${first}h${w - 2}v${second - first}h-${w - 2}z" fill="${t.panel}"/>` + rule(left + 1, w - 2, first) + rule(left + 1, w - 2, second)
    + checks.map(([name, note, label], i) => {
      const y = first + i * 38 + 24
      return oct('check', left + 24, y - 12.5, 16, t.green) + med(name, text, y, 14, t.fg) + sans(note, text + width(name, 'med', 14) + 10, y, 14, t.mut) + (label ? pill(label, y) : '')
    }).join('')
    + disc(left + 32, second + 34, 16, 1) + semi('No conflicts with the base branch', text, second + 31, 16, t.fg) + sans('Visiting can be performed automatically.', text, second + 51, 14, t.mut) + rule(left + 1, w - 2, third)
    + `<rect x="${left + 16}" y="${by}" width="${n(button)}" height="32" rx="6" fill="${t.solid}"/>` + med(visit, left + 32, by + 21, 14, '#ffffff')
    + sans('You can also do this with the command line.', left + 16 + button + 14, by + 20.5, 12, t.mut)
    + `<rect x="${n(W - 16 - cw)}" y="${by + 5}" width="${n(cw)}" height="22" rx="6" fill="${t.panel}"/>` + mono(command, W - 23, by + 20, 12, t.fg, { anchor: 'end' })

  // Phone: without the middle part
  const small = width(visit, 'med', 12) + 24, fits = 9 + small + 12 + width(command, 'mono', 11) + 11 <= PHONE
  const narrow = box(0, 0, PHONE, n(H / W * PHONE - 1) * 1, t) + `<path d="M1 27.5h${PHONE - 2}v53h-${PHONE - 2}z" fill="${t.panel}"/>` + rule(1, PHONE - 2, 27.5) + rule(1, PHONE - 2, 80.5)
    + disc(17, 14, 8, .75) + semi('All checks have passed', 32, 18.3, 13, t.fg)
    + checks.map(([name, note], i) => {
      const y = 41.2 + i * 16.4, at = 32 + width(name, 'med', 11) + 6
      const short = at + width(note, 'sans', 11) < PHONE - 8 ? note : note.replace(/, [^,]*$/, '') // without the last part, if there is no room
      return oct('check', 11, 31 + i * 16.4, 12, t.green) + med(name, 32, y, 11, t.fg) + sans(short, at, y, 11, t.mut)
    }).join('')
    + `<rect x="9" y="87" width="${n(small)}" height="24" rx="6" fill="${t.solid}"/>` + med(visit, 21, 103.2, 12, '#ffffff') + (fits ? mono(command, PHONE - 11, 103, 11, t.mut, { anchor: 'end' }) : '')
  return two({ w: W, h: H, title: alt, wide, narrow })
}
