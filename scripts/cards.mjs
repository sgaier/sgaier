// The pinned repositories
import CODE from './lib/code.json' with { type: 'json' } // up to 192 lines of the main file, each as "column,length,colour ..."
import { colorOf } from './data.mjs'
import { num, plural } from './lib/words.mjs'
import { n } from './lib/svg.mjs'
import { stop } from './lib/log.mjs'
import { PHONE, box, med, mono, oct, sans, semi, two, width, wrap } from './ui.mjs'

const SYNTAX = {
  dark: { c: '#656c76', k: '#ff7b72', s: '#a5d6ff', f: '#d2a8ff', n: '#79c0ff', v: '#ffa657', x: '#9198a1' },
  light: { c: '#a3abb4', k: '#cf222e', s: '#0a3069', f: '#6639ba', n: '#0550ae', v: '#953800', x: '#59636e' },
}
/** Up to two lines of nearly the same length, so that no single word stands at the end */
function balance(p, max) {
  let best = wrap(p.text, max, 'sans', 12)
  if (best.length > 2) stop(`data/profile.json: the "text" of project "${p.id}" is too long, it has to fit into two lines of about 45 letters.`)
  for (let w = max; best.length > 1 && w > max * .6; w -= 4) { const lines = wrap(p.text, w, 'sans', 12); if (lines.length > best.length) break; best = lines }
  return best
}
/** The code from far away, in pages next to each other */
function minimap(t, lines, x, y, w, { h, pages, gap }) {
  const rows = Math.ceil(Math.min(lines.length, pages * h / 2) / pages), lead = h / rows, page = (w - gap * (pages - 1)) / pages, k = page / 84, runs = {}
  lines.slice(0, rows * pages).forEach((line, i) => {
    const px = x + Math.floor(i / rows) * (page + gap), py = y + (i % rows) * lead
    for (const [column, length, color] of line.split(' ').filter(Boolean).map((r) => r.split(','))) {
      if (+column < 84) (runs[color] ||= []).push(`M${n(px + column * k)} ${n(py)}h${n(Math.max(.8, Math.min(+length, 84 - column) * k))}`)
    }
  })
  return Object.entries(runs).map(([color, d]) => `<path d="${d.join('')}" stroke="${SYNTAX[t.name][color]}" stroke-width="${n(lead * .62)}"/>`).join('')
}
/** One row of topics, for a repository without a minimap */
function pills(t, labels, x, y, w) {
  let at = x
  return labels.map((label) => {
    const pw = width(label, 'med', 12) + 20, left = at
    if (left + pw > x + w) return ''
    at += pw + 6
    return `<rect x="${n(left)}" y="${n(y)}" width="${n(pw)}" height="22" rx="11" fill="${t.topic}"/>${med(label, left + 10, y + 15.2, 12, t.link)}`
  }).join('')
}

/** Size of a card. Two of them stand side by side, so side = 'l' or 'r' says where the gap between them is. */
export const CARD = { w: 420, h: 200 }
/** project = { id, name, text, url, repo }, see data.mjs. repo is missing if the project is not on GitHub. */
export function card(t, project, alt, side) {
  const repo = project.repo ?? {}, code = CODE[project.id], language = Object.keys(repo.languages ?? {})[0], name = repo.name ?? project.name
  const draw = (x, w, h, s) => {
    const left = x + s.pad, right = x + w - s.pad, foot = h - s.pad - 2
    const out = [box(x, 0, w, h, t), oct('repo', left, s.pad + 1, 16, t.mut), semi(name, left + 24, s.pad + 14, 14, t.link)]
    // Version, or else the year of the last commit
    const label = repo.tag || String(repo.year ?? ''), color = repo.tag ? t.green : t.mut, lw = width(label, 'med', 12) + (repo.tag ? 32 : 16)
    if (label && left + 24 + width(name, 'semi', 14) + 10 < right - lw) {
      out.push(`<rect x="${n(right - lw + .5)}" y="${s.pad - 1.5}" width="${n(lw - 1)}" height="21" rx="10.5" fill="none" stroke="${repo.tag ? t.solid : t.line}"/>`)
      out.push(repo.tag ? oct('tag', right - lw + 8, s.pad + 3, 12, color) : '', med(label, right - 8, s.pad + 13.2, 12, color, { anchor: 'end' }))
    }
    balance(project, w - 2 * s.pad).forEach((line, i) => out.push(sans(line, left, s.pad + s.text + i * s.lead, 12, t.mut)))
    out.push(code ? minimap(t, code.rows, left, s.map.y, w - 2 * s.pad, s.map) : pills(t, repo.topics ?? [], left, s.map.y, w - 2 * s.pad))
    // Language, commits, licence, as far as there is room
    let at = left
    const item = (icon, text, gap = 19) => {
      const end = at + gap + width(text, 'sans', 12)
      if (end > right) return
      out.push(icon(at), sans(text, at + gap, foot, 12, t.mut))
      at = end + 14
    }
    if (language) item((x) => `<circle cx="${n(x + 6)}" cy="${foot - 4}" r="5.5" fill="${colorOf(language)}"/>`, language, 17)
    if (repo.commits) item((x) => oct('git-commit', x - 1, foot - 12.3, 16, t.mut), `${num(repo.commits)} ${plural(repo.commits, 'commit')}`)
    if (repo.licence) item((x) => oct('law', x - 1, foot - 12, 16, t.mut), repo.licence)
    if (code && s.file && at + width(code.file, 'mono', 11) < right) out.push(mono(code.file, right, foot, 11, t.mut, { anchor: 'end' }))
    return out.join('')
  }
  return two({
    ...CARD, title: alt, bp: 380,
    wide: draw(side === 'l' ? 0 : 8, 412, CARD.h - 16, { pad: 16, text: 41, lead: 18, map: { y: 92, h: 48, pages: 8, gap: 9 }, file: true }),
    narrow: draw(0, PHONE, +n(CARD.h * PHONE / CARD.w - 10), { pad: 12, text: 36, lead: 16, map: { y: 73.5, h: 30, pages: 6, gap: 8 } }),
  })
}
