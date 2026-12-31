// The cards of the pinned projects: mark, name and text, a scene that shows what the project does, and facts about the repository
import MARKS from './lib/marks.json' with { type: 'json' } // the logos of the tools, as in their repositories: [colour, path, width of the outline]
import { colorOf, repoTopics } from './data.mjs'
import { num, plural } from './lib/words.mjs'
import { n } from './lib/svg.mjs'
import { stop } from './lib/log.mjs'
import { GRID, sceneOf } from './scenes.mjs'
import { PHONE, box, fit, med, mono, oct, sans, semi, two, width, wrap } from './ui.mjs'

/** The text of a card in two lines of nearly the same length, so that no single word stands at the end. A short text breaks after its colon. */
function balance({ id, text }, max) {
  let best = wrap(text, max, 'sans', 12)
  if (best.length > 2 || best.some((line) => width(line, 'sans', 12) > max)) stop(`data/profile.json: the "text" of project "${id}" is too long, it has to fit into two lines of about 45 letters.`)
  if (best.length === 1) {
    const colon = text.indexOf(': ')
    return colon < 0 ? best : [text.slice(0, colon + 1), text.slice(colon + 2)]
  }
  for (let w = max; w > max * .6; w -= 4) {
    const lines = wrap(text, w, 'sans', 12)
    if (lines.length > 2) break
    best = lines
  }
  return best
}

/** The mark of a tool on its own ground, or else an icon */
function tile(t, project, x, y, size) {
  if (!Object.hasOwn(MARKS, project.id)) return box(x, y, size, size, t, { rx: size * .2, fill: t.panel }) + oct(project.repo ? 'repo' : 'link', x + size * .27, y + size * .27, size * .46, t.mut)
  const [ground, edge] = t.tile, colors = { lime: '#b2bb50', green: '#769f33', gap: ground }, mark = MARKS[project.id]
  const points = mark.flatMap(([, d]) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]))
  const middle = (axis) => { const v = points.map((p) => p[axis]); return (Math.min(...v) + Math.max(...v)) / 2 }
  return box(x, y, size, size, t, { rx: size * .2, fill: ground, stroke: edge })
    + `<g transform="translate(${n(x + size / 2)} ${n(y + size / 2)})scale(${(size * .7 / 231).toFixed(4)})translate(${n(-middle(0))} ${n(-middle(1))})">`
    + mark.map(([color, d, outline]) => `<path d="${d}" fill="${colors[color]}"${outline ? ` stroke="${colors[color]}" stroke-width="${outline}"` : ''}/>`).join('') + '</g>'
}

/** What a card says, for people who do not see it */
export const describe = (project) => `${project.name}: ${project.text} ${sceneOf(project).alt}`.trim()

/** Size of a card. Two of them stand side by side, so side = 'l' or 'r' says where the gap between them is. */
export const CARD = { w: 420, h: 272 }
/** project = { id, name, text, motto, url, repo }, see data.mjs. repo is missing if the project is not a repository of the account. */
export function card(t, project, alt, side) {
  const repo = project.repo ?? {}, name = repo.name ?? project.name, language = Object.keys(repo.languages ?? {})[0], scene = sceneOf(project)
  // In the corner: the first topic from profile.json that the repository has, or else the year of its last commit
  const topic = repoTopics.find((label) => repo.topics?.includes(label)), label = topic ?? String(repo.year ?? '')
  const draw = (x, w, big) => {
    const pad = big ? 16 : 12, left = x + pad, right = x + w - pad, h = big ? 256 : 191, column = left + (big ? GRID.wide : GRID.narrow).text
    const out = [box(x, 0, w, h, t), tile(t, project, left, big ? 17 : 10, big ? 48 : 24)]

    const size = big ? 12 : 11, ph = big ? 20 : 18, py = big ? 14 : 13, pw = width(label, 'med', size) + ph - 4, room = right - column
    const pill = label && width(name, 'semi', 14) + 10 + pw <= room
    out.push(semi(fit(name, room, 'semi', 14), column, big ? 29 : 27, 14, t.link))
    if (pill) out.push(`<rect x="${n(right - pw + .5)}" y="${py + .5}" width="${n(pw - 1)}" height="${ph - 1}" rx="${(ph - 1) / 2}"${topic ? ` fill="${t.topic}"` : ` fill="none" stroke="${t.line}"`}/>` + med(label, right - pw / 2, py + ph / 2 + size * .355, size, topic ? t.link : t.mut, { anchor: 'middle' }))
    const start = big ? column : left
    balance(project, right - start).forEach((line, i) => out.push(sans(line, start, 47.5 + i * (big ? 17 : 14.5), 12, t.mut)))

    const top = big ? 84 : 71, facts = language || repo.tag || repo.commits || project.motto
    const { body, css } = scene.draw(t, left, top, w - 2 * pad, big, facts ? undefined : h - pad - top)
    out.push(body)

    // Language, version or commits, licence, and the motto on the right: as far as there is room
    const foot = h - (big ? 16.5 : 11)
    let at = left
    const item = (icon, text, gap = 18) => {
      const end = at + gap + width(text, 'sans', 12)
      if (end > right) return
      out.push(icon(at), sans(text, at + gap, foot, 12, t.mut))
      at = end + 14
    }
    if (language) item((ix) => `<circle cx="${n(ix + 6)}" cy="${foot - 4}" r="5.5" fill="${colorOf(language)}"/>`, language, 17)
    if (repo.tag) item((ix) => oct('tag', ix, foot - 11.3, 14, t.mut), repo.tag)
    else if (repo.commits) item((ix) => oct('git-commit', ix - 1, foot - 12.3, 16, t.mut), `${num(repo.commits)} ${plural(repo.commits, 'commit')}`)
    if (repo.licence && big) item((ix) => oct('law', ix, foot - 11.3, 14, t.mut), repo.licence)
    if (project.motto && at + width(project.motto, 'mono', size) <= right) out.push(mono(project.motto, right, foot, size, t.motto, { anchor: 'end' }))
    return { body: out.join(''), css }
  }
  const wide = draw(side === 'l' ? 0 : 8, 412, true), narrow = draw(0, PHONE, false)
  return two({ ...CARD, title: alt, bp: 380, css: wide.css, wide: wide.body, narrow: narrow.body })
}
