// Schreibt alle SVGs nach assets/ und dazu das README.md, damit Links, alt-Texte und Zahlen immer zu den Bildern passen.
// BRAND = anderer Schriftzug, der Teil zwischen Sternen ist fett ("stefan *gaier*" oder "*gaier*.net"), CONTRIB_FILE = andere Beitragsdaten, OUT_DIR = anderer Zielordner, auch für das README, BOXES = andere Farbe der Boxen (alle nur zum Testen nötig)
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { text, measure, wrap, icon, svg, read, write, n, attrs, esc, capHeight } from './lib/svg.mjs'

const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const kit = path.join(here, 'data')
const out = path.resolve(process.env.OUT_DIR || path.join(here, 'assets')), readmeDir = process.env.OUT_DIR ? out : here
const profile = read(path.join(kit, 'profile.json')), wordmark = process.env.BRAND || profile.brand, brand = wordmark.replaceAll('*', '')
const contrib = read(process.env.CONTRIB_FILE || path.join(kit, 'contributions.json'))

const BOXES = process.env.BOXES || profile.boxes || 'auto' // dark | light: die Boxen sehen immer gleich aus, auto: sie folgen dem Farbmodus des Besuchers

// ---------------------------------------------------------------- Farben
const THEMES = {
  dark: { bg: '#181d20', line: '#2d3539', soft: '#262d31', ghost: '#343d42', fg: '#fdfbf4', mut: '#9aa39b', key: '#b2bb50', green: '#769f33', lime: '#b2bb50', red: '#e0402a', dot: '#465056', tiers: ['#557a28', '#638b2e', '#769f33', '#b2bb50'], page: '#fdfbf4', pageMut: '#8d978f', pageKey: '#b2bb50' },
  light: { bg: '#fdfbf4', line: '#e2ddcd', soft: '#ece8da', ghost: '#e4dfcf', fg: '#181d20', mut: '#5f665f', key: '#527320', green: '#769f33', lime: '#b2bb50', red: '#e0402a', dot: '#c3c1b2', tiers: ['#7f9433', '#678c2b', '#4f7320', '#2f4a10'], page: '#181d20', pageMut: '#5f665f', pageKey: '#527320' },
}
const R = 14
const plate = (t, w, h, r, sw, a = {}) => `<rect${attrs(a)} x="${sw / 2}" y="${sw / 2}" width="${w - sw}" height="${h - sw}" rx="${r}" fill="${t.bg}" stroke="${t.line}" stroke-width="${sw}"/>`
const surface = (t, w, h) => plate(t, w, h, R, 1.5)
/** Volle Breite: am Handy schrumpft die Grafik auf 326/846, die Karten nur auf 326/420. Eigene Fläche, damit Ecken und Rahmen dort gleich aussehen. */
const surface2 = (t, w, h) => plate(t, w, h, R, 1.5, { class: 'w' }) + plate(t, w, h, 28, 3, { class: 'n' })
const mono = (s, x, y, size, fill, a = {}) => text(s, x, y, { font: 'mono400', size, fill, ...a })
const monoB = (s, x, y, size, fill, a = {}) => text(s, x, y, { font: 'mono700', size, fill, ...a })
/** Mehrere Farben in einer Mono-Zeile: [[text, farbe, fett?], ...] */
const run = (parts, x, y, size) => { let cx = x; return parts.map(([s, fill, bold]) => { const p = (bold ? monoB : mono)(s, cx, y, size, fill); cx += [...s].length * size * 0.6; return s.trim() ? p : '' }).join('') }

/** Icon; die beiden aus Haarlinien bekommen eine Kontur, damit sie neben den flächigen nicht verblassen */
const THIN = { postgresql: .7, openjdk: .7, gnubash: .5 }
const ico = (name, x, y, s, fill) => { const w = THIN[name], z = w ? s + 1 : s; return icon(name, x - (z - s) / 2, y - (z - s) / 2, z, { fill, stroke: w && fill, 'stroke-width': w, 'stroke-linejoin': w && 'round' }) }

const NARROW = '.n{display:none}@media(max-width:520px){.w{display:none}.n{display:inline}}'

// ---------------------------------------------------------------- Hero
const isoShade = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')
/** Ein Block: x,y = Mitte des Bodens, a = halbe Breite, h = Höhe, k = Helligkeit von Dach, linker und rechter Seite */
function block(x, y, a, h, col, k = [1, .72, .5]) {
  const b = a / 2, f = (d, s) => `<path d="${d}Z" fill="${s === 1 ? col : isoShade(col, s)}"/>`
  return f(`M${n(x - a)} ${n(y - h)}L${n(x)} ${n(y + b - h)}V${n(y + b)}L${n(x - a)} ${n(y)}`, k[1]) + f(`M${n(x + a)} ${n(y - h)}L${n(x)} ${n(y + b - h)}V${n(y + b)}L${n(x + a)} ${n(y)}`, k[2]) + f(`M${n(x)} ${n(y - b - h)}L${n(x + a)} ${n(y - h)}L${n(x)} ${n(y + b - h)}L${n(x - a)} ${n(y - h)}`, k[0])
}
/** Die letzten 12 Wochen als Stadt: je Tag ein Feld, höher heißt mehr Beiträge. x,y = obere Ecke des Bodens, a = halbe Feldbreite, top = größte Höhe, roof(x) = so weit nach oben darf ein Turm mit der rechten Kante x reichen */
function skyline(t, x, y, a, top, roof) {
  const { days, best } = stats(), off = 84 - days.length, max = Math.max(1, ...days.map((d) => d.count)), A = a * .86
  // Hohe Tage wandern jede Woche weiter nach hinten. Bevor einer oben anstößt, wird die ganze Stadt etwas niedriger.
  days.forEach((d, i) => { const c = Math.floor((i + off) / 7), r = (i + off) % 7; if (d.count) top = Math.min(top, (y + (c + r + 1) * a / 2 - A / 2 - 5 - roof(x + (c - r) * a + A)) / Math.sqrt(d.count / max)) })
  let floor = '', o = ''
  for (let k = 0; k < 84; k++) {
    const c = Math.floor(k / 7), r = k % 7, d = days[k - off], cx = x + (c - r) * a, cy = y + (c + r + 1) * a / 2
    if (d?.count) o += block(cx, cy, A, 5 + Math.sqrt(d.count / max) * top, d === best ? t.red : t.tiers[tierOf(d.count)])
    else floor += `M${n(cx)} ${n(cy - A / 2)}L${n(cx + A)} ${n(cy)}L${n(cx)} ${n(cy + A / 2)}L${n(cx - A)} ${n(cy)}Z`
  }
  return `<path d="${floor}" fill="${t.soft}"/>${o}`
}
/** Bild aus Blöcken, das aufrecht steht und nach rechts ansteigt. rows von oben nach unten, Zeichen: g = Grün, l = Limette, m = Grau */
function wall(t, rows, x, y, a) {
  const e = a * 1.12, w = rows[0].length, out = []
  for (let i = w - 1; i >= 0; i--) for (let k = 0; k < rows.length; k++) { const c = rows[rows.length - 1 - k][i]; if (c !== '.') out.push(block(x + i * a, y - i * a / 2 - k * e, a, e, { g: t.green, l: t.lime, m: t.dot }[c], [1.16, .55, 1])) }
  return out.join('')
}
const HERO_ALT = `${brand}. Builds web apps, websites, Discord bots. Stack: TypeScript, Svelte, Next.js, Node.js. Since ${profile.since}.` + ' Beside it the last 12 weeks of contributions as a small green skyline.'
/** Schriftzug in Stücken: [text, fett?, davor eine Lücke?] */
const WORD = wordmark.split('*').map((s, i) => [s.trim(), i % 2 === 1, /^\s/.test(s) || /\s$/.test(wordmark.split('*')[i - 1] ?? '')]).filter(([s]) => s)
const cap = (fs) => capHeight('mono400', fs)
/** Schriftzug ab x, höchstens Größe z und höchstens bis end. Reicht er fast bis dahin, schließt er genau dort ab. */
function wordAt(t, x, y, z, end) {
  const style = (z, bold) => bold ? { font: 'sans700', size: z } : { font: 'sans300', size: z, track: -z * .018 }
  const x0 = x - z * .049
  const lay = (z) => { let c = x0; const parts = WORD.map(([s, bold, gap]) => { if (gap) c += z * .2; const p = { s, bold, x: c, f: style(z, bold) }; c += measure(s, p.f); return p }); return { parts, end: c } }
  while (lay(z).end > end) z -= .25
  // Der Punkt vor "net" ist grün, wie der blaue Punkt im Logo der Website
  return lay(z).parts.map((p) => { const dot = p.s[0] === '.', w = dot ? measure('.', p.f) : 0; return (dot ? text('.', p.x - z * .015, y, { ...p.f, font: 'sans700', fill: t.lime }) : '') + text(dot ? p.s.slice(1) : p.s, p.x + (dot ? w * 1.06 : 0), y, { ...p.f, fill: p.bold ? t.fg : t.mut }) }).join('')
}
const cursor = (t, x, y, w, h) => `<rect class="cur" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${t.lime}"/>`
function hero(t) {
  // Oberkante, Unterkante und Ränder aller Teile fluchten: TOP, BOT, links X, rechts RX. Schriftzug und Zeilen links enden spätestens bei end
  const W = 846, H = 320, RX = 806, TOP = 37, BOT = 283, X = 40, end = 420
  const prompt = [[profile.login, t.key, 1], ['@', t.mut], ['github', t.key, 1], [' ~ $ ', t.mut], ['whoami', t.fg]]
  const since = [[String(profile.since), t.fg]]
  const list = (rows, x, y, pad, fs, lead) => rows.map(([k, v], i) => run([[k.padEnd(pad), t.mut], ...v], x, y - lead * (rows.length - 1 - i), fs)).join('')
  const FS = 17, LD = 26.5, NF = 30, NL = 43, PF = 24 // FS, LD: Schrift und Zeilenabstand am Desktop, PF, NF, NL: am Handy
  const wide = run(prompt, X, TOP + cap(FS), FS) + wordAt(t, X, 125, 82, end) + list([['builds', [['for web and Discord', t.fg]]], ['stack', [['TypeScript, Svelte,', t.fg]]], ['', [['Next.js, Node.js', t.fg]]], ['oss', [['tools for Dokploy', t.fg]]], ['since', since]], X, BOT, 9, FS, LD) + cursor(t, X + 14 * FS * .6, BOT - 16, 9.5, 20) + run([['last 12 weeks', t.mut]], RX - 13 * FS * .6, TOP + cap(FS), FS)
  const narrow = run(prompt, X, TOP + cap(PF), PF) + wordAt(t, X, 144, 86, end) + list([['stack', [['TypeScript', t.fg]]], ['oss', [['for Dokploy', t.fg]]], ['since', since]], X, BOT, 6, NF, NL) + cursor(t, X + 11 * NF * .6, BOT - 28, 17, 34)
  const art = skyline(t, 574, 84, 20.4, 104, (x) => x > RX - 13 * FS * .6 - 8 ? TOP + 24 : 22)
  return svg({
    w: W, h: H, title: brand, desc: HERO_ALT,
    css: NARROW + '.cur{animation:k 1.1s steps(1) infinite}@keyframes k{50%{opacity:0}}', defs: `<clipPath id="hc"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="${R - .75}"/></clipPath>`,
    body: surface2(t, W, H) + `<g clip-path="url(#hc)">${art}</g><g class="w">${wide}</g><g class="n">${narrow}</g>`,
  })
}

// ---------------------------------------------------------------- Bilder in den Boxen
// Aus Blöcken gebaut, je Projekt eins in der Reihenfolge aus profile.json: Haken, Käfer, Pluszeichen, Spielfeld
const ORN = [
  (t) => wall(t, ['......l', '.....ll', 'g...ll.', 'gg.ll..', '.gll...', '..l....'], 294, 140, 12.6),
  (t) => wall(t, ['.g...g.', '..ggg..', '.glglg.', 'ggggggg', 'g.ggg.g', '..g.g..'], 303, 129, 12.2),
  (t) => wall(t, ['..ll..', '..ll..', 'ggllgg', 'ggllgg', '..ll..', '..ll..'], 300, 134, 12.6),
  (t) => wall(t, ['.g.g.', 'ggggg', '.glg.', 'ggggg', '.g.g.'], 308, 134, 13.4),
]
/** Zwei möglichst gleich lange Zeilen (Eigennamen bleiben zusammen) */
function balance(str, max, opt) {
  const s = str.replace('my first game', 'my~first~game'), rows = Math.max(2, wrap(s, max, opt).length); let best = wrap(s, max, opt)
  for (let w = max; w > 80; w -= 4) { const l = wrap(s, w, opt); if (l.length > rows) break; best = l }
  return best.map((l) => l.replaceAll('~', ' '))
}
const CARD = 412, PAD = 4 // Karten 412 breit: so bleiben sie auch im 1280er-Fenster mit Bildlaufleiste (831 px) zu zweit in einer Reihe
/** Rundherum PAD Einheiten durchsichtig. Das ergibt den Abstand zwischen den Karten, und mit WIDE fluchten Hero und Beiträge mit ihnen. */
const WIDE = 828, pad = (s) => s.replace(/viewBox="0 0 (\d+) (\d+)" width="\d+" height="\d+"/, (_, w, h) => `viewBox="${-PAD} ${-PAD} ${+w + 2 * PAD} ${+h + 2 * PAD}" width="${+w + 2 * PAD}" height="${+h + 2 * PAD}"`)
const cardAlt = (p) => `${p.name}: ${p.text} ${p.stack.join(', ')}.`
function card(t, p, i) {
  const W = CARD, H = 256, M = 28, F = { font: 'sans500', size: 15.5 }
  const lines = balance(p.text, W - 2 * M, F)
  const ty = H - 30; let x = M, tech = ''
  p.stack.forEach((s, k) => {
    if (p.icons[k]) { tech += ico(p.icons[k], x, ty - 13, 16, t.key); x += 24 }
    tech += mono(s, x, ty, 14, t.mut); x += measure(s, { font: 'mono400', size: 14 }) + 20
  })
  const ref = `~/${p.id}`
  const arrow = p.url ? `<path d="M0 9L9 0M1.5 0H9V7.5" transform="translate(${n(M + ref.length * 8.4 + 9)} ${M + 2})" fill="none" stroke="${t.key}" stroke-width="1.8"/>` : ''
  return svg({
    w: W, h: H, title: cardAlt(p),
    defs: `<clipPath id="c"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="${R - .75}"/></clipPath>`,
    body: surface(t, W, H) + `<g clip-path="url(#c)">${ORN[i](t)}</g>`
      + mono(ref, M, M + 11, 14, t.key) + arrow
      + text(p.name, M - 1, 150, { font: 'sans700', size: 28, track: -.3, fill: t.fg })
      + lines.map((l, k) => text(l, M, 176 + k * 20.5, { ...F, fill: t.mut })).join('') + tech,
  })
}

// ---------------------------------------------------------------- Beiträge
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')
const plural = (k, one, many = one + 's') => (k === 1 ? one : many)
function stats() {
  const all = contrib.days, days = all.slice(-84)
  const total = all.reduce((a, d) => a + d.count, 0)
  let best = null; for (const d of days) if (d.count > 0 && (!best || d.count >= best.count)) best = d
  let i = all.length - 1; if (i >= 0 && !all[i].count) i-- // heute noch nichts: die Serie von gestern gilt weiter
  let streak = 0; while (i >= 0 && all[i].count) { streak++; i-- }
  return { days, total, best, streak, active: days.filter((d) => d.count).length }
}
/** Vier Stufen relativ zum zweitbesten Tag: der beste ist ohnehin rot, und ein Ausreißer macht so nicht alle anderen klein */
function tierOf(c) { const { days, best } = stats(), max = Math.max(1, ...days.filter((d) => d !== best).map((d) => d.count)); return Math.min(3, Math.floor(Math.sqrt(c / max) * 4 * 0.9999)) }
const short = (iso) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8)}`
/** Die Zahlen zu den Beiträgen */
function numbers(t) {
  const { total, best, streak, active } = stats(), num = (v) => v.toLocaleString('en-US'), W = 846, H = 142, M = 40, FS = 15.5 * .6
  const cols = [[num(total), plural(total, 'contribution'), 'in 12 months', t.fg], [num(best ? best.count : 0), 'best day', best ? short(best.date) : 'none yet', t.red], [num(streak), `${plural(streak, 'day')} in a row`, 'and counting', t.fg], [num(active), `active ${plural(active, 'day')}`, 'in 12 weeks', t.fg]]
  if (!streak) cols[2][2] = 'start today'
  const ws = cols.map(([v, a, b]) => Math.max(v.length * 25.2, a.length * FS, b.length * FS)), gap = (W - 2 * M - ws.reduce((x, y) => x + y)) / 3
  let cx = M; const wide = cols.map(([v, a, b, c], i) => { const x = cx; cx += ws[i] + gap; return monoB(v, x - 3, 66, 42, c) + mono(a, x, 92, 15.5, t.fg) + mono(b, x, 113, 15.5, t.mut) }).join('')
  const narrow = cols.slice(0, 3).map(([v, a, b, c], i) => { const x = M + [0, 310, 580][i]; return monoB(v, x - 4, 74, 58, c) + mono([a, 'best day', 'in a row'][i], x, 112, 27, t.mut) }).join('')
  return svg({ w: W, h: H, title: `${num(total)} ${plural(total, 'contribution')} in the last 12 months`, desc: numbersAlt(), css: NARROW, body: surface2(t, W, H) + `<g class="w">${wide}</g><g class="n">${narrow}</g>` })
}
function numbersAlt() {
  const { total, best, streak, active } = stats(), num = (v) => v.toLocaleString('en-US')
  return [`${num(total)} ${plural(total, 'contribution')} in the last 12 months.`, best && `Best day of the last 12 weeks: ${num(best.count)} on ${short(best.date)}.`, streak >= 1 && `${num(streak)} ${plural(streak, 'day')} in a row.`, `${active} active ${plural(active, 'day')} in 12 weeks.`].filter(Boolean).join(' ')
}

// ---------------------------------------------------------------- Werkzeuge als Import-Block
const TOOL_W = 144 // zwei nebeneinander passen noch auf ein Handy mit 360 px
const codeW = (parts) => Math.ceil(parts.reduce((a, [s]) => a + s.length, 0) * 8.4) + 16
function tool(t, [ic, name]) {
  const W = TOOL_W, H = 27, s = 14, short = name.replace('Tailwind CSS', 'Tailwind')
  return svg({ w: W, h: H, title: name, body: ico(ic, 22, 6, 15, t.pageKey) + mono(short, 44, 18.5, s, t.page) + mono(',', 44 + short.length * s * .6, 18.5, s, t.pageMut) })
}
function code(t, title, parts) {
  const W = codeW(parts)
  return svg({ w: W, h: 27, title, body: run(parts.map(([s, c, b]) => [s, t[c], b]), 13, 18.5, 14) })
}

// ---------------------------------------------------------------- Schreiben
const IMPORT = [['import', 'pageKey', 1], [' {', 'pageMut']], FROM = [['} ', 'pageMut'], ['from', 'pageKey', 1], [" '~/toolbox'", 'page']]
for (const [name, t] of Object.entries(THEMES)) {
  const own = BOXES === 'auto' || BOXES === name, box = (f, s) => own && write(out, `${f}-${name}.svg`, pad(s))
  box('hero', hero(t))
  box('numbers', numbers(t))
  profile.projects.forEach((p, i) => box(`card-${p.id}`, card(t, p, i)))
  profile.tools.forEach((x) => write(out, `tool-${x[0]}-${name}.svg`, tool(t, x)))
  write(out, `import-${name}.svg`, code(t, 'import', IMPORT))
  write(out, `from-${name}.svg`, code(t, 'from toolbox', FROM))
}

const pic = (f, alt, w) => `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${f}-dark.svg"><img src="assets/${f}-light.svg" alt="${esc(alt)}" width="${w}"></picture>`
/** Box: Bild mit eigener Fläche */
const box = (f, alt, w) => BOXES === 'auto' ? pic(f, alt, w) : `<img src="assets/${f}-${BOXES}.svg" alt="${esc(alt)}" width="${w}">`
const link = (p, img) => p.url ? `<a href="${esc(p.url)}">${img}</a>` : img // Link nur, wo profile.json eine url hat
const cards = profile.projects.map((p) => link(p, box(`card-${p.id}`, cardAlt(p), CARD)))
const NOTE = '<!-- Generated by scripts/build.mjs. Edit data/profile.json or the template in scripts/build.mjs, not this file. -->'
const intro = `<p align="center">${profile.intro}<br>It started in ${profile.since} with a tic-tac-toe game in Java. Today you find me at <a href="https://${profile.site}">${profile.site}</a>.</p>`
const toolbox = () => `<p>
${pic('import', 'import {', codeW(IMPORT))}<br>
${profile.tools.map(([id, name]) => pic(`tool-${id}`, name, TOOL_W)).join('\n')}<br>
${pic('from', "} from '~/toolbox'", codeW(FROM))}
</p>`
const boxes = () => `<p align="center">\n${cards.join('\n')}\n</p>`
write(readmeDir, 'README.md', [NOTE, `<p align="center">${box('hero', HERO_ALT, WIDE)}<br>${box('numbers', numbersAlt(), WIDE)}</p>`, intro, boxes(), toolbox()].join('\n\n') + '\n')
