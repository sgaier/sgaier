// The scenes on the cards of the pinned projects: each shows in a few seconds what the tool does, then the result stays.
//
// A project gets the scene with its "id" from SCENES. A project without one gets a plain picture with its languages and topics.
// All scenes share the loop of the calendar and play one after the other while the city stands. The picture without animation
// is the end of the story, so the animations only say what is different before that.
import { sharesOf } from './data.mjs'
import { LOOP } from './calendar.mjs'
import { num, plural } from './lib/words.mjs'
import { n } from './lib/svg.mjs'
import { box, fit, languageBar, med, mix, mono, oct, sans, semi, width } from './ui.mjs'

/**
 * Every scene is a box with a strip on top, where it happens, and the result below. All of them have the same height.
 * h, strip     height of the box and of its strip
 * pad          space at the sides
 * title, font  first line in the strip, size of small text
 * sign         radius of the round sign below the strip
 * text         column of the text beside it, the same as for the name of the card
 * head         size of the first line of the result
 * up, down     its two lines, measured from the middle
 */
export const GRID = {
  wide: { h: 130, strip: 66, pad: 12, title: 18, font: 12, sign: 16, text: 60, head: 14, up: 4, down: 13.5 },
  narrow: { h: 91, strip: 52, pad: 9, title: 14, font: 11, sign: 9, text: 33, head: 12, up: 2.5, down: 11.5 },
}

// ---------------------------------------------------------------- time, in seconds
const START = { rollout: 4.4, 'cve-watch': 7.2, doctor: 9.2, tictactoe: 11.2 }
const at = (time) => n(time / LOOP * 100) + '%'
/** keys = [[[times], css], ...] */
const animate = (name, keys, ease = 'ease') => `.${name}{animation:${name} ${LOOP}s ${ease} infinite}@keyframes ${name}{${keys.map(([times, css]) => `${times.map(at).join()}{${css}}`).join('')}}`
/** Part of the result: goes away when the story starts and comes back at a time */
const comes = (name, start, time, takes = .25) => animate(name, [[[0, start], 'opacity:1'], [[start + .2, time], 'opacity:0'], [[time + takes, LOOP], 'opacity:1']])
/** Only there from a to b, so it is drawn with HIDDEN */
const visits = (name, a, b) => animate(name, [[[0, a], 'opacity:0'], [[a + .2, b], 'opacity:1'], [[b + .2, LOOP], 'opacity:0']])
const turns = (name, a, b) => animate(name, [[[0, a], 'transform:rotate(0deg)'], [[b, LOOP], `transform:rotate(${Math.round((b - a) / .9) * 360}deg)`]], 'linear')

// ---------------------------------------------------------------- parts
const HIDDEN = ' opacity="0"'
const group = (name, body, more = '') => `<g class="${name}"${more}>${body}</g>`
const stroke = (d, color, more = '') => `<path d="${d}" fill="none" stroke="${color}"${more}/>`

/** The box with its strip */
const stage = (t, x, y, w, h, strip) => box(x, y, w, h, t)
  + `<path d="M${n(x + 1)} ${n(y + strip)}V${n(y + 6.5)}a5.5 5.5 0 0 1 5.5-5.5H${n(x + w - 6.5)}a5.5 5.5 0 0 1 5.5 5.5V${n(y + strip)}z" fill="${t.panel}"/>`
  + stroke(`M${n(x + 1)} ${n(y + strip + .5)}h${n(w - 2)}`, t.line)
/** Title of a strip. Dokploy stands out, it is what the tools are for. */
const title = (t, icon, label, x, y, size) => {
  const main = label === 'Dokploy'
  return oct(icon, x, y - size * .84, size, t.mut) + (main ? med : sans)(label, x + size + 5, y, size, main ? t.fg : t.mut)
}
/** Round sign with a white icon */
const disc = (x, y, r, fill, icon) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}"/>` + oct(icon, x - r * .57, y - r * .57, r * 1.14, '#ffffff')
/** Round icon on a disc in the colour of the ground, so that it covers what is below */
const badge = (icon, x, y, r, fill, ground) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 1.06)}" fill="${ground}"/>` + oct(icon, x - r, y - r, r * 2, fill)
/** The sign of GitHub for "in progress" */
const spinner = (t, x, y, r, ground, name) => `<g transform="translate(${n(x)} ${n(y)})scale(${n(r / 8 * 100) / 100})" fill="${t.wait}"><circle r="8.6" fill="${ground}"/>`
  + `<circle r="7" fill="none" stroke="${t.wait}" stroke-width="2" opacity=".4"/><circle r="4"/><path class="${name}" d="M6 0a6 6 0 0 0-6-6v-2a8 8 0 0 1 8 8z"/></g>`
/** Two lines next to a sign */
const says = (t, g, x, y, first, second) => semi(first, x, y - g.up, g.head, t.fg) + sans(second, x, y + g.down, g.font, t.mut)

// ---------------------------------------------------------------- the scenes
// alt        what the scene tells, for people who do not see it
// draw(t, x, y, w, big) -> { body, css }. big = the wide layout. Both layouts use the same css, so the names have to match.
// What happens is documented in the repositories of the tools: README.md and docs/, for the game main.java.
const SCENES = {
  // Build, try out and push on GitHub, deploy on Dokploy. The run only turns green when the site itself answers with the new version.
  rollout: {
    alt: 'Build, try out and push run on GitHub, then Dokploy deploys. Your site answers with v2, and only then the run turns green.',
    draw(t, x, y, w, big) {
      const g = big ? GRID.wide : GRID.narrow, start = START.rollout, end = start + 4.7
      const steps = [['Build', .3, 1], ['Try out', 1, 1.7], ['Push', 1.7, 2.3], ['Deploy', 2.5, 3.4], ['Your site', 3.4, 4.3]].map(([label, a, b]) => ({ label, from: start + a, to: start + b, half: width(label, 'sans', g.font) / 2 }))
      // The first label begins and the last one ends at the padding of the box. "Dokploy" begins where its first step begins.
      const r = big ? 9 : 7, cy = y + (big ? 35.5 : 26.5), first = x + g.pad + steps[0].half, gap = (x + w - g.pad - steps[4].half - first) / 4
      const wall = Math.round(first + gap * 3 - steps[3].half - g.pad)
      const out = [stage(t, x, y, w, g.h, g.strip), stroke(`M${wall + .5} ${y + 1}V${n(y + g.strip)}`, t.line), title(t, 'mark-github', 'GitHub', x + g.pad, y + g.title, g.font), title(t, 'server', 'Dokploy', wall + g.pad, y + g.title, g.font)]
      steps.forEach(({ label }, i) => {
        const cx = first + gap * i, length = n(gap - 2 * r - 10)
        if (i < 4) out.push(`<g transform="translate(${n(cx + r + 5)} ${cy})">${stroke(`M0 0H${length}`, t.line, ' stroke-width="2"')}<path class="l${i}" d="M0-1H${length}V1H0z" fill="${t.green}"/></g>`)
        out.push(`<circle cx="${n(cx)}" cy="${cy}" r="${r - 1}" fill="${t.panel}" stroke="${t.line}" stroke-width="2"/>`)
        out.push(group(`a${i}`, spinner(t, cx, cy, r, t.panel, `r${i}`), HIDDEN), group(`c${i}`, badge('check-circle-fill', cx, cy, r, t.green, t.panel)))
        out.push(sans(label, cx, y + g.strip - (big ? 9 : 7), g.font, t.fg, { anchor: 'middle' }))
      })
      const middle = y + (g.strip + g.h) / 2 + .5, sign = x + g.pad + g.sign, text = x + g.text
      const version = (label, edge, color) => {
        const vw = big ? 50 : 44, vh = big ? 22 : 19, left = x + w - g.pad - vw, inner = big ? 9 : 8
        return `<rect x="${n(left + .5)}" y="${n(middle - vh / 2 + .5)}" width="${vw - 1}" height="${vh - 1}" rx="${(vh - 1) / 2}" fill="none" stroke="${edge}"/>`
          + oct('tag', left + inner, middle - g.font / 2, g.font, color) + med(label, left + vw - inner, middle + g.font * .36, g.font, color, { anchor: 'end' })
      }
      out.push(group('p', spinner(t, sign, middle, g.sign, t.page, 'rr') + says(t, g, text, middle, 'Your site still runs v1', 'Run in progress') + version('v1', t.line, t.mut), HIDDEN))
      out.push(group('v', disc(sign, middle, g.sign, t.solid, 'check') + says(t, g, text, middle, 'Your site runs v2', 'It answered three times in a row') + version('v2', t.solid, t.green)))
      const css = steps.map(({ from, to }, i) => visits(`a${i}`, from, to) + turns(`r${i}`, from, to + .2) + comes(`c${i}`, start, to, .2)
        + (i < 4 ? animate(`l${i}`, [[[0, start], 'transform:none'], [[start + .25, to], 'transform:scaleX(0)'], [[to + .25, LOOP], 'transform:none']]) : '')).join('')
      return { body: out.join(''), css: css + visits('p', start + .2, end) + turns('rr', start, end + .2) + comes('v', start, end + .2) }
    },
  },

  // The scan goes through the containers of a server. One of them needs attention: one message.
  'cve-watch': {
    alt: 'Six containers on a Dokploy server, one is red, one message: Webshop / production / storefront, nginx:1.21.0, libwebp6: exploited CVE-2023-4863. Fix: Pull a newer image and redeploy.',
    draw(t, x, y, w, big) {
      const g = big ? GRID.wide : GRID.narrow, start = START['cve-watch'], many = 6, hit = 3
      const tw = big ? 48 : 38, th = big ? 28 : 22, gap = (w - 2 * g.pad - many * tw) / (many - 1), top = y + (big ? 27 : 20.5), left = (i) => x + g.pad + i * (tw + gap)
      const tile = (i, fill, edge, color) => `<rect x="${n(left(i) + .5)}" y="${top + .5}" width="${tw - 1}" height="${th - 1}" rx="5" fill="${fill}" stroke="${edge}"/>` + oct('container', left(i) + tw / 2 - 8, top + th / 2 - 8, 16, color)
      const out = [stage(t, x, y, w, g.h, g.strip), title(t, 'server', 'Dokploy', x + g.pad, y + g.title, g.font)]
      for (let i = 0; i < many; i++) out.push(tile(i, t.page, t.line, t.mut))
      const hx = left(hit) + tw / 2, edge = y + g.strip
      out.push(group('h', tile(hit, t.stop, t.stop, '#ffffff') + mono('nginx:1.21.0', hx, y + g.title, g.font, t.red, { anchor: 'middle' })))
      // Four corners that hop from container to container. --d is the way from one to the next.
      const c = 7, over = big ? 3.5 : 2.5, x0 = left(0) - over, y0 = top - over, x1 = x0 + tw + 2 * over, y1 = y0 + th + 2 * over
      const corners = `M${x0} ${y0 + c}V${y0 + 3}a3 3 0 0 1 3-3h${c - 3}M${n(x1 - c)} ${y0}h${c - 3}a3 3 0 0 1 3 3v${c - 3}M${n(x1)} ${y1 - c}v${c - 3}a3 3 0 0 1-3 3h-${c - 3}M${x0 + c} ${y1}h-${c - 3}a3 3 0 0 1-3-3v-${c - 3}`
      out.push(group('z', `<path class="y" d="${corners}" fill="none" stroke="${t.link}" stroke-width="2" stroke-linecap="round" style="--d:${n(tw + gap)}px"/>`, HIDDEN))
      const middle = y + (g.strip + g.h) / 2 + .5, sign = x + g.pad + g.sign, text = x + g.text, right = x + w - g.pad
      out.push(group('p', spinner(t, sign, middle, g.sign, t.page, 'rr') + says(t, g, text, middle, 'Daily scan', 'Every running image'), HIDDEN))
      const service = 'Webshop / production / storefront', reason = 'libwebp6: exploited CVE-2023-4863'
      const message = big
        ? semi(service, text, edge + 19.5, 13, t.fg) + sans(reason, text, edge + 36, g.font, t.mut)
          + med('Fix:', text, edge + 52.5, g.font, t.link) + sans('Pull a newer image and redeploy.', text + width('Fix: ', 'med', g.font), edge + 52.5, g.font, t.mut)
          + `<circle cx="${right - 4}" cy="${edge + 15.2}" r="4" fill="${t.link}"/>` + sans('1 message', right - 13, edge + 19.5, g.font, t.mut, { anchor: 'end' })
        : says(t, g, text, middle, service, reason) + med('Fix', right, middle + g.down, g.font, t.link, { anchor: 'end' })
      const arrow = `<path d="M${n(hx - 7)} ${edge + 1.5}L${n(hx)} ${edge - 5.5}L${n(hx + 7)} ${edge + 1.5}" fill="${t.page}" stroke="${t.line}"/>`
      out.push(group('v', arrow + disc(sign, middle, g.sign, t.stop, 'alert') + message))
      const go = start + .5, hop = .36, end = go + many * hop + .2
      const hops = Array.from({ length: many }, (_, i) => [[...(i ? [] : [0]), go + i * hop + (i ? .14 : 0), go + (i + 1) * hop, ...(i === many - 1 ? [LOOP] : [])], `transform:translateX(calc(var(--d)*${i}))`])
      return { body: out.join(''), css: animate('y', hops) + visits('z', start + .3, go + many * hop) + comes('h', start, go + hit * hop + .1, .15) + visits('p', start + .2, end) + turns('rr', start, end + .2) + comes('v', start, end + .2) }
    },
  },

  // The 19 checks in the order of the README, with the result that is printed there. It comes from a test server.
  doctor: {
    alt: '19 checks on a Dokploy server: 3 critical, 4 warning, 1 info, 11 ok. auth-secret, etc-dokploy-perms and traefik-version, each with its fix.',
    draw(t, x, y, w, big) {
      const g = big ? GRID.wide : GRID.narrow, start = START.doctor, strip = big ? 52 : 42
      const LEVEL = { o: ['check', t.green], c: ['x-circle-fill', t.red], w: ['alert-fill', t.amber], i: ['info', t.link] }, checks = [...'occcwooioooooowowow'].map((k) => LEVEL[k])
      const out = [stage(t, x, y, w, g.h, strip), title(t, 'server', 'Dokploy', x + g.pad, y + g.title, g.font)]
      const r = big ? 7 : 5.5, step = (w - 2 * g.pad - 2 * r) / (checks.length - 1), cy = y + (big ? 35 : 28), when = (i) => start + .4 + i * .13, end = when(checks.length)
      checks.forEach(([icon, color], i) => {
        const cx = x + g.pad + r + i * step
        out.push(`<circle cx="${n(cx)}" cy="${cy}" r="${n(r * .4)}" fill="${t.line}"/>`, group(`c${i}`, badge(icon, cx, cy, r, color, t.panel)))
      })
      // In the corner: how many checks while it runs, then the sum, written from right to left
      const right = x + w - g.pad, s = big ? 6 : 5.5
      let edge = right
      const sum = [['11 ok', t.green], ['1 info', t.link], ['4 warning', t.amber], ['3 critical', t.red]].map(([label, color]) => {
        const text = med(label, edge, y + g.title, g.font, color, { anchor: 'end' })
        edge -= width(label, 'med', g.font) + (big ? 10 : 7)
        return text
      })
      out.push(group('p', sans(`${checks.length} checks`, right - 2 * s - 6, y + g.title, g.font, t.mut, { anchor: 'end' }) + spinner(t, right - s, y + g.title - g.font * .36, s, t.panel, 'rr'), HIDDEN), group('v', sum.join('')))
      // Findings: number of the check, its name, what is wrong. The phone has room for two.
      const rows = [[1, 'auth-secret', 'the login secret is public'], [3, 'etc-dokploy-perms', 'writable by every user'], [14, 'traefik-version', 'runs 3.6.1, Dokploy ships 3.8.3']].slice(0, big ? 3 : 2), rh = (g.h - strip - 1) / rows.length
      rows.forEach(([i, name, note], k) => {
        const base = y + strip + 1 + rh * (k + .5) + 4.2, left = x + g.pad + 2 * r + 7, [icon, color] = checks[i]
        if (k) out.push(stroke(`M${x + 1} ${n(y + strip + .5 + rh * k)}h${w - 2}`, t.soft))
        out.push(group(`e${i}`, oct(icon, x + g.pad, base - 4.2 - r, 2 * r, color) + med(name, left, base, g.font, t.fg) + sans(note, left + width(name, 'med', g.font) + 7, base, g.font, t.mut) + med('Fix', right, base, g.font, t.link, { anchor: 'end' })))
      })
      return { body: out.join(''), css: checks.map((_, i) => comes(`c${i}`, start, when(i), .12)).join('') + rows.map(([i]) => comes(`e${i}`, start, when(i) + .1)).join('') + visits('p', start + .2, end) + turns('rr', start, end + .2) + comes('v', start, end + .2) }
    },
  },

  // A game on squares of the calendar. X begins. The program really prints "null" for a field without a move.
  tictactoe: {
    alt: 'A game on the squares of the contribution calendar: 1, 2, 5, 3, 9, X wins.',
    draw(t, x, y, w, big) {
      const g = big ? GRID.wide : GRID.narrow, start = START.tictactoe, moves = [1, 2, 5, 3, 9], when = (i) => start + .6 + i * .42, end = when(moves.length)
      const cell = big ? 32 : 24, gap = big ? 5 : 4, margin = (g.h - 3 * cell - 2 * gap) / 2, split = x + g.h // the board is a square on the left
      const out = [box(x, y, w, g.h, t), `<path d="M${split + .5} ${y + 1}H${x + w - 6.5}a5.5 5.5 0 0 1 5.5 5.5V${y + g.strip}H${split + .5}z" fill="${t.panel}"/>`, stroke(`M${split + .5} ${y + 1}v${g.h - 2}M${split + 1} ${y + g.strip + .5}H${x + w - 1}`, t.line)]
      const dark = t.name === 'dark', X = { fill: t.level[dark ? 2 : 3], ink: dark ? mix(t.level[4], '#ffffff', .6) : '#ffffff' }, O = { fill: t.level[1], ink: t.level[4] }, player = (move) => (move % 2 ? O : X)
      const mark = (move, cx, cy, r) => {
        const { ink } = player(move)
        return move % 2 ? `<circle cx="${n(cx)}" cy="${n(cy)}" r="${r}" fill="none" stroke="${ink}" stroke-width="3"/>` : stroke(`M${n(cx - r)} ${n(cy - r)}l${2 * r} ${2 * r}m0-${2 * r}l-${2 * r} ${2 * r}`, ink, ' stroke-width="3" stroke-linecap="round"')
      }
      for (let i = 0; i < 9; i++) {
        const cx = x + margin + (i % 3) * (cell + gap), cy = y + margin + Math.floor(i / 3) * (cell + gap), move = moves.indexOf(i + 1), played = move >= 0
        out.push(`<rect x="${n(cx)}" y="${n(cy)}" width="${cell}" height="${cell}" rx="4" fill="${t.level[0]}"/>`)
        if (big) out.push(mono('null', cx + cell / 2, cy + cell / 2 + 4, 11, t.mut, { anchor: 'middle', ...(played && { class: `n${move}`, opacity: 0 }) }))
        if (played) out.push(group(`c${move}`, `<rect x="${n(cx - .5)}" y="${n(cy - .5)}" width="${cell + 1}" height="${cell + 1}" rx="4.5" fill="${player(move).fill}"/>` + mark(move, cx + cell / 2, cy + cell / 2, cell * .2)))
      }
      const left = split + (big ? 16 : 11), key = big ? 26 : 20
      out.push(title(t, 'code', 'main.java', left, y + g.title, g.font))
      moves.forEach((field, move) => {
        const cx = left + move * (key + 6), cy = y + (big ? 28 : 21.5), { fill, ink } = player(move)
        out.push(`<rect x="${cx + .5}" y="${cy + .5}" width="${key - 1}" height="${key - 1}" rx="4" fill="${t.page}" stroke="${t.line}"/>`)
        out.push(group(`c${move}`, `<rect x="${cx}" y="${cy}" width="${key}" height="${key}" rx="4" fill="${fill}"/>` + med(field, cx + key / 2, cy + key / 2 + g.font * .36, g.font, ink, { anchor: 'middle' })))
      })
      const middle = y + (g.strip + g.h) / 2 + .5, sign = left + g.sign, text = sign + g.sign + (big ? 14 : 7)
      out.push(group('p', spinner(t, sign, middle, g.sign, t.page, 'rr') + says(t, g, text, middle, 'X begins', 'Two players, one keyboard'), HIDDEN))
      out.push(group('v', disc(sign, middle, g.sign, t.solid, 'check') + says(t, g, text, middle, 'X wins', big ? 'Empty fields print null' : 'After five moves')))
      const css = moves.map((_, i) => comes(`c${i}`, start, when(i), .15) + animate(`n${i}`, [[[0, start + .2], 'opacity:0'], [[start + .35, when(i) - .1], 'opacity:1'], [[when(i), LOOP], 'opacity:0']])).join('')
      return { body: out.join(''), css: css + visits('p', start + .2, end) + turns('rr', start, end + .2) + comes('v', start, end + .2) }
    },
  },
}

// ---------------------------------------------------------------- without a scene of its own
/** A repository: languages in the strip, below its topics, or else its commits */
function repository({ repo }) {
  const { total, rows } = sharesOf(repo.languages), topics = repo.topics ?? []
  const commits = repo.commits ? `${num(repo.commits)} ${plural(repo.commits, 'commit')}` : 'Public repository', last = repo.year ? `Last commit in ${repo.year}` : 'On GitHub'
  return {
    alt: `${rows.map((l) => `${l.name} ${l.share}`).join(', ')}. ${topics.length ? `Topics: ${topics.join(', ')}.` : `${commits}. ${last}.`}`,
    draw(t, x, y, w, big) {
      const g = big ? GRID.wide : GRID.narrow, left = x + g.pad, right = x + w - g.pad, middle = y + (g.strip + g.h) / 2 + .5
      const out = [stage(t, x, y, w, g.h, g.strip), title(t, 'code', 'Languages', left, y + g.title, g.font), sans(`${num(Math.max(1, Math.round(total / 1000)))} KB`, right, y + g.title, g.font, t.mut, { anchor: 'end' })]
      out.push(languageBar(rows, left, y + (big ? 28 : 21), w - 2 * g.pad))
      let at = left
      for (const { name, share, color } of rows) {
        const nw = width(name, 'med', g.font), base = y + g.strip - (big ? 11 : 8), end = at + 13 + nw + 5 + width(share, 'sans', g.font)
        if (end > right) break
        out.push(`<circle cx="${n(at + 4)}" cy="${n(base - 4)}" r="4" fill="${color}"/>`, med(name, at + 13, base, g.font, t.fg), sans(share, at + 18 + nw, base, g.font, t.mut))
        at = end + 14
      }
      if (!topics.length) {
        const sign = left + g.sign
        out.push(disc(sign, middle, g.sign, t.solid, 'git-commit'), says(t, g, x + g.text, middle, commits, last))
        return { body: out.join(''), css: '' }
      }
      // Pills in up to two rows on the desktop, one on the phone
      const ph = big ? 22 : 20, rowsOfPills = [[]]
      let px = 0
      for (const label of topics) {
        const pw = width(label, 'med', g.font) + ph - 2
        if (pw > right - left) continue
        if (px + pw > right - left) {
          if (!big || rowsOfPills.length === 2) continue
          rowsOfPills.push([])
          px = 0
        }
        rowsOfPills.at(-1).push({ label, px, pw })
        px += pw + 6
      }
      const top = middle - (rowsOfPills.length * (ph + 6) - 6) / 2
      rowsOfPills.forEach((row, i) => row.forEach(({ label, px, pw }) => {
        const py = top + i * (ph + 6)
        out.push(`<rect x="${n(left + px)}" y="${n(py)}" width="${n(pw)}" height="${ph}" rx="${ph / 2}" fill="${t.topic}"/>`, med(label, left + px + pw / 2, py + ph / 2 + g.font * .355, g.font, t.link, { anchor: 'middle' }))
      }))
      return { body: out.join(''), css: '' }
    },
  }
}

/** Anything else: a browser window with the address. It fills the card if there are no facts below it. */
function website({ name, url }) {
  const address = url ? url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '') : name
  return {
    alt: '',
    draw(t, x, y, w, big, h = (big ? GRID.wide : GRID.narrow).h) {
      const g = big ? GRID.wide : GRID.narrow, strip = big ? 38 : 28, bar = big ? 22 : 18, left = x + g.pad, right = x + w - g.pad, from = left + (big ? 56 : 44)
      const out = [stage(t, x, y, w, h, strip)]
      for (let i = 0; i < 3; i++) out.push(`<circle cx="${n(left + 4 + i * (big ? 14 : 12))}" cy="${n(y + strip / 2 + .5)}" r="4" fill="${t.line}"/>`)
      out.push(`<rect x="${n(from + .5)}" y="${n(y + (strip - bar) / 2 + 1)}" width="${n(right - from - 1)}" height="${bar - 1}" rx="${(bar - 1) / 2}" fill="${t.page}" stroke="${t.line}"/>`)
      out.push(oct(url ? 'link' : 'code', from + 9, y + strip / 2 + .5 - g.font / 2, g.font, t.mut), sans(fit(address, right - from - 2 * g.font - 14, 'sans', g.font), from + 14 + g.font, y + strip / 2 + .5 + g.font * .36, g.font, t.fg))
      // The page itself, only as shapes
      const top = y + strip + g.pad + (big ? 2 : 1), bottom = y + h - g.pad - 1, picture = w * .32, text = left + picture + (big ? 18 : 12), lead = (bottom - top - 6) / 3
      out.push(`<rect x="${n(left)}" y="${n(top)}" width="${n(picture)}" height="${n(bottom - top)}" rx="4" fill="${t.panel}"/>`)
      for (const [i, part] of [.55, 1, .9, .4].entries()) out.push(`<rect x="${n(text)}" y="${n(top + i * lead)}" width="${n((right - text) * part)}" height="6" rx="3" fill="${i ? t.soft : t.line}"/>`)
      return { body: out.join(''), css: '' }
    },
  }
}

/** The scene of a project from data.mjs: { alt, draw } */
export function sceneOf(project) {
  if (Object.hasOwn(SCENES, project.id)) return SCENES[project.id]
  return project.repo && Object.keys(project.repo.languages ?? {}).length ? repository(project) : website(project)
}
