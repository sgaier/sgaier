// "Konsole" für gaier: schreibt alle SVGs nach assets/ und dazu das README.md, damit Links, alt-Texte und Zahlen immer zu den Bildern passen.
// BRAND = anderer Schriftzug, der Teil zwischen Sternen ist fett ("stefan *gaier*" oder "*gaier*.net"), CONTRIB_FILE = andere Beitragsdaten, OUT_DIR = anderer Zielordner, auch für das README, VARIANT = andere Bilder in den Boxen, BOXES = andere Farbe der Boxen (alle nur zum Testen nötig)
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { text, measure, wrap, icon, svg, read, write, n, attrs, esc, capHeight } from './lib/svg.mjs'

const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const kit = path.join(here, 'data')
const out = path.resolve(process.env.OUT_DIR || path.join(here, 'assets')), readmeDir = process.env.OUT_DIR ? out : here
const profile = read(path.join(kit, 'profile.json')), wordmark = process.env.BRAND || profile.brand, brand = wordmark.replaceAll('*', '')
const contrib = read(process.env.CONTRIB_FILE || path.join(kit, 'contributions.json'))

const V = process.env.VARIANT || profile.variant // motive | zeichen | ausschnitte | muster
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

// ---------------------------------------------------------------- Logo-Teile
/** Stefans g> (Koordinaten aus dem Logo von gaier.net, 560 x 478): g in Schriftfarbe, Winkel zweifarbig, oben Grün, unten Limette. w = Breite */
const GLYPH_G = (fill) => `<g fill="none" stroke="${fill}"><circle cx="527" cy="554" r="115.5" stroke-width="62"/><path d="M790 356L606 724C586 764 550 794 505 794C470 794 425 778 400 736" stroke-width="67.6" clip-path="url(#go)"/></g>`
const GDEFS = '<clipPath id="go"><path d="M300 377H1000V977H300Z"/></clipPath><clipPath id="ga"><path d="M300 300H912.5V900H300Z"/></clipPath><clipPath id="gs"><path d="M300 300H1000V900H601.8L762.8 578H300Z"/></clipPath>'
const mark = (t, x, y, w) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(w / 551 * 10000) / 10000}) translate(-364 -377)"><g clip-path="url(#gs)" fill="none" stroke-width="57"><g clip-path="url(#ga)"><path d="M736.8 462.4L884 570.3" stroke="${t.green}"/><path d="M936 534.2L700 698" stroke="${t.bg}" stroke-width="81"/><path d="M936 534.2L610 760.6" stroke="${t.lime}"/></g></g>${GLYPH_G(t.fg)}</g>`
/** g ohne Winkel, Mitte bei 0,0, h = Höhe (im Logo 445 breit, 451 hoch) */
const gee = (fill, h, x = 0, y = 0) => `<g transform="translate(${n(x)} ${n(y)}) scale(${n(h / 451 * 1e5) / 1e5}) translate(-594.5 -602.5)">${GLYPH_G(fill)}</g>`
/** Winkel als einzelnes Zeichen, flächig, waagrecht geschnitten: h = Höhe, Mitte bei x,y. Zwei Farben mit Spalt oder eine Farbe ohne */
function chev(h, x, y, up, low = up, k = .8, w = .345) {
  const H = h / 2, dx = H * k * 1.144, W = h * w, X = x - (W + dx) / 2, Y = y - H, q = low === up ? 0 : W / 2 / dx, g = low === up ? 0 : h * .055 / Math.hypot(dx, H) * Math.hypot(1, H / dx)
  const p = (l) => 'M' + l.map(([a, b]) => `${n(X + a)} ${n(Y + b)}`).join('L') + 'Z'
  if (low === up) return `<path d="${p([[0, 0], [W, 0], [W + dx, H], [W, h], [0, h], [dx, H]])}" fill="${up}"/>`
  return `<path d="${p([[0, 0], [W, 0], [W + dx * (1 - q - g), H * (1 - q - g)], [dx * (1 - g), H * (1 - g)]])}" fill="${up}"/><path d="${p([[0, h], [W, h], [W + dx, H], [W + dx * (1 - q), H * (1 - q)]])}" fill="${low}"/>`
}

const NARROW = '.n{display:none}@media(max-width:520px){.w{display:none}.n{display:inline}}'

// ---------------------------------------------------------------- Hero
function board(t, c) {
  // Tic-Tac-Toe mit g und >: der letzte Zug (Mitte rechts) erscheint, dann leuchtet die Gewinnreihe von links nach rechts auf
  const s = c * 3, C = (i) => c * (i + 0.5), h = c * .58
  const grid = [1, 2].map((i) => `M${n(c * i)} 0V${n(s)}M0 ${n(c * i)}H${n(s)}`).join('')
  const body = `<path d="${grid}" stroke="${t.dot}" stroke-width="1.5"/>${[[0, 0], [2, 0], [1, 2]].map(([i, j]) => gee(t.fg, c * .68, C(i), C(j))).join('')}`
    + [0, 1, 2].map((i) => `<g class="${i === 2 ? 'mv' : ''}">${chev(h, C(i), C(1), t.green)}</g><g class="wi w${i}">${chev(h, C(i), C(1), t.key)}</g>`).join('').replaceAll('<g class="">', '<g>')
  const css = `.mv{animation:v 14s linear infinite}.wi{animation:14s linear infinite}.w0{animation-name:p}.w1{animation-name:q}.w2{animation-name:r}@keyframes v{0%,10%{opacity:0}12%,92%{opacity:1}97%,100%{opacity:0}}`
    + ['p', 'q', 'r'].map((k, i) => `@keyframes ${k}{0%,${20 + i * 2}%{opacity:0}${23 + i * 2}%,92%{opacity:1}97%,100%{opacity:0}}`).join('')
  return { defs: '', body, css }
}
const HERO_ALT = `${brand}. Builds ${V === 'zeichen' ? 'for web and Discord' : 'web apps, websites, Discord bots'}. Stack: TypeScript, Svelte, Next.js, Node.js. Since ${profile.since}. Site: ${profile.site}.${V === 'zeichen' ? ' Beside it a game of tic-tac-toe, won by three chevrons.' : ''}`
/** Schriftzug in Stücken: [text, fett?, davor eine Lücke?] */
const WORD = wordmark.split('*').map((s, i) => [s.trim(), i % 2 === 1, /^\s/.test(s) || /\s$/.test(wordmark.split('*')[i - 1] ?? '')]).filter(([s]) => s)
function hero(t) {
  // Linke Spalte: Zeichen. Rechte Spalte (X..RX): Oberkante, Unterkante und rechter Rand fluchten mit Zeichen und Spielfeld.
  const W = 846, H = 320, X = 356, RX = 806, TOP = 37, BOT = 283
  const site = [[profile.site, t.fg]], prompt = [[profile.login, t.key, 1], ['@', t.mut], ['github', t.key, 1], [' ~ $ ', t.mut], ['whoami', t.fg]]
  const cap = (fs) => capHeight('mono400', fs)
  // Schriftzug so groß, dass er bis zum rechten Rand reicht; kurze Namen höchstens so groß wie Platz nach oben ist
  const style = (z, bold) => bold ? { font: 'sans700', size: z } : { font: 'sans300', size: z, track: -z * .018 }
  const lay = (z) => { let x = X - 4; const parts = WORD.map(([s, bold, gap]) => { if (gap) x += z * .2; const p = { s, bold, x, f: style(z, bold) }; x += measure(s, p.f); return p }); return { parts, end: x } }
  let Z = 82; while (lay(Z).end > RX + 5) Z -= .25
  const wm = lay(Z), full = wm.end > RX - 30
  const word = (y) => wm.parts.map((p, i) => { const o = { ...p.f, fill: p.bold ? t.fg : t.mut }; return full && i && i === wm.parts.length - 1 ? text(p.s, RX + 5, y, { ...o, anchor: 'end' }) : text(p.s, p.x, y, o) }).join('')
  const list = (rows, pad, fs, lead) => rows.map(([k, v], i) => run([[k.padEnd(pad), t.mut], ...v], X, BOT - lead * (rows.length - 1 - i), fs)).join('')
  // Volle Fassung: das Spielfeld ist so hoch wie die Liste
  const FS = 17, L = 26.5, S = L * 4 + cap(FS)
  const game = V === 'zeichen'
  const wide = run(prompt, X, TOP + cap(FS), FS) + word(125) + (game ? list([
      ['builds', [['for web and Discord', t.fg]]],
      ['stack', [['TypeScript, Svelte,', t.fg]]],
      ['', [['Next.js, Node.js', t.fg]]],
      ['since', [[String(profile.since), t.fg]]],
      ['site', site],
    ], 9, FS, L) : list([
      ['builds', [['web apps, websites, Discord bots', t.fg]]],
      ['stack', [['TypeScript, Svelte, Next.js, Node.js', t.fg]]],
      ['since', [[String(profile.since), t.fg]]],
      ['site', site],
    ], 8, FS, L).replace(/^/, `<g transform="translate(0 ${-L})">`) + '</g>' + run(prompt.slice(0, 4), X, BOT, FS))
    + `<rect class="cur" x="${n(X + (game ? 10 + profile.site.length : profile.login.length + 12) * FS * .6)}" y="${BOT - 16}" width="9.5" height="20" fill="${t.lime}"/>`
  // Schmale Fassung (Handy): dieselbe Konsole mit weniger Zeilen in doppelter Schrift; die Eingabezeile ist so breit wie der Schriftzug
  const NF = 30, NL = 43, NS = NL * 2 + cap(NF), PF = (RX - X) / (profile.login.length + 18) / .6
  const narrow = run(prompt, X, TOP + cap(PF), PF) + word(144)
    + list([['stack', [[game ? 'TypeScript' : 'TypeScript, Svelte', t.fg]]], ['since', [[String(profile.since), t.fg]]], ['site', site]], 6, NF, NL)
    + `<rect class="cur" x="${n(X + (7 + profile.site.length) * NF * .6)}" y="${BOT - 28}" width="17" height="34" fill="${t.lime}"/>`
  const b = game ? board(t, S / 3) : { defs: '', body: '', css: '' }
  return svg({
    w: W, h: H, title: brand, desc: HERO_ALT,
    css: NARROW + `.bd{transform:translate(${n(RX - S)}px,${n(BOT - S)}px)}@media(max-width:520px){.bd{transform:translate(${n(RX - NS)}px,${n(BOT - NS)}px) scale(${n(NS / S)})}}.cur{animation:k 1.1s steps(1) infinite}@keyframes k{50%{opacity:0}}` + b.css, defs: b.defs + GDEFS,
    body: surface2(t, W, H) + mark(t, 37, TOP, 300) + `<g class="w">${wide}</g><g class="n">${narrow}</g>` + (game ? `<g class="bd">${b.body}</g>` : ''),
  })
}

// ---------------------------------------------------------------- Bilder in den Boxen
// Gezeichnet in Kartenkoordinaten. Alle stehen auf der Linie FOOT und sind oben und rechts vom Rand angeschnitten.
const FOOT = 113, EDGE = 412
/** Balken in der Schräge des g-Stiels (1:2), unten waagrecht auf FOOT */
const slash = (x, h, w, fill) => `<path d="M${n(x)} ${FOOT}L${n(x + h / 2)} ${n(FOOT - h)}h${w}L${n(x + w)} ${FOOT}Z" fill="${fill}"/>`
const cutFoot = (s) => `<g clip-path="url(#ft)">${s}</g>`
const logoAt = (t, k, x, y, g = GLYPH_G(t.ghost)) => `<g transform="translate(${n(x)} ${n(y)}) scale(${k}) translate(-527 -554)"><g clip-path="url(#gs)" fill="none" stroke-width="57"><g clip-path="url(#ga)"><path d="M736.8 462.4L884 570.3" stroke="${t.green}"/><path d="M936 534.2L700 698" stroke="${t.bg}" stroke-width="81"/><path d="M936 534.2L610 760.6" stroke="${t.lime}"/></g></g>${g}</g>`
const STEM = (fill) => `<path d="M790 356L540 856" stroke="${fill}" stroke-width="67.6" fill="none"/>`
const oval = (x, y, a, b, r, fill) => `<ellipse rx="${a}" ry="${b}" transform="translate(${x} ${y}) rotate(${r})" fill="${fill}"/>`
const ORNS = {
  // Die Formel des Logos: g + Zeichen. Statt des Winkels steht rechts vom Stiel ein Bild zum Projekt, rechts bündig mit dem Kartenrand.
  motive: [
    // Haken, Schild und Kreuz: zweifarbig mit Spalt wie der Winkel im Logo, der lange Strich des Hakens läuft parallel zum Stiel
    (t) => `<path d="M306 75H324L333.5 94L324.5 112Z" fill="${t.green}"/>` + slash(330, 72, 18, t.lime),
    (t) => `<path d="M350.5 41.8L322 51V74C322 93 335 106 350.5 113Z" fill="${t.green}"/><path d="M355.5 41.8L384 51V74C384 93 371 106 355.5 113Z" fill="${t.lime}"/>`,
    (t) => `<path d="M339 47H363V113H339Z" fill="${t.lime}"/><path d="M318 68H334V92H318ZM368 68H384V92H368Z" fill="${t.green}"/>`,
    (t) => { const c = 26, x = 384 - 3 * c, y = FOOT - 3 * c; return `<path d="M${x + c} ${y}V${FOOT}M${x + 2 * c} ${y}V${FOOT}M${x} ${y + c}H384M${x} ${y + 2 * c}H384" stroke="${t.green}" stroke-width="4"/>` + [0, 1, 2].map((i) => chev(16, x + (i + .5) * c + (i - 1) * 1.5, y + 1.5 * c, t.key)).join('') + [[0, 0], [2, 0], [1, 2]].map(([i, j]) => gee(t.mut, 16, x + (i + .5) * c + (i - 1) * 1.5, y + (j + .5) * c)).join('') },
  ].map((f) => (t) => gee(t.ghost, 132, 262, 47) + f(t)),
  // Zeichen aus der Konsole: g > // #
  zeichen: [
    (t) => gee(t.ghost, 226, 328, 0),
    (t) => chev(136, 330, 45, t.green, t.lime),
    (t) => slash(215, 130, 46, t.lime) + slash(281, 130, 46, t.green),
    (t) => slash(245, 130, 27, t.ghost) + slash(298, 130, 27, t.ghost) + [18, 66].map((y) => `<path d="M${n(240 + (FOOT - y) / 2 - 10)} ${y}H${n(340 + (FOOT - y) / 2)}l-11 22H${n(219 + (FOOT - y) / 2)}Z" fill="${t.ghost}"/>`).join(''),
  ],
  // Viermal dein g>, jedes Mal ein anderer Ausschnitt
  ausschnitte: [
    (t) => gee(t.ghost, 240, 324, -7),
    (t) => cutFoot(logoAt(t, .62, 142, 62, STEM(t.ghost))),
    (t) => cutFoot(logoAt(t, 1, 56, 26, STEM(t.ghost))),
    (t) => cutFoot(logoAt({ ...t, green: 'none', lime: 'none', bg: 'none' }, .66, 292, 40)),
  ],
  // Monogramm: g> im Wechsel als Muster, je Box leuchtet eine andere Stelle
  muster: [0, 1, 2, 3].map((i) => (t) => {
    let o = ''; const P = 44, R = 41, hot = [[1, 1], [0, 1], [1, 2], [0, 2]][i]
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const x = 208 + c * P * 2 + (r % 2) * P, y = 13 + r * R, lit = c === hot[0] && r === hot[1]; if (r < 1 && !c) { o += chev(25, x + 38, y + 1, t.ghost); continue } o += gee(lit ? t.fg : t.ghost, 36, x, y) + chev(25, x + 38, y + 1, lit ? t.green : t.ghost, lit ? t.lime : t.ghost) }
    return o
  }),
}
const ORN = ORNS[V]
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
    defs: `<clipPath id="c"><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="${R - .75}"/></clipPath><clipPath id="ft"><path d="M0 0H${W}V${FOOT}H0Z"/></clipPath>` + GDEFS,
    body: surface(t, W, H) + `<g clip-path="url(#c)">${ORN[i](t)}</g>`
      + mono(ref, M, M + 11, 14, t.key) + arrow
      + text(p.name, M - 1, 150, { font: 'sans700', size: 28, track: -.3, fill: t.fg })
      + lines.map((l, k) => text(l, M, 176 + k * 20.5, { ...F, fill: t.mut })).join('') + tech,
  })
}

// ---------------------------------------------------------------- Beiträge
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '), DAYS = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ')
const plural = (k, one, many = one + 's') => (k === 1 ? one : many)
function stats() {
  const all = contrib.days, days = all.slice(-84)
  const total = all.reduce((a, d) => a + d.count, 0)
  let best = null; for (const d of days) if (d.count > 0 && (!best || d.count >= best.count)) best = d
  let i = all.length - 1; if (i >= 0 && !all[i].count) i-- // heute noch nichts: die Serie von gestern gilt weiter
  let streak = 0; while (i >= 0 && all[i].count) { streak++; i-- }
  return { days, total, best, streak, active: days.filter((d) => d.count).length }
}
const SIGN = { motive: 'green dot', zeichen: 'green chevron', ausschnitte: 'green slash', muster: 'small green g' }[V]
const short = (iso) => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8)}`
function contributions(t) {
  const { days, total, best, streak, active } = stats()
  const W = 846, P = 36, GX = 84, GY = 112, M = 40, GB = GY + 7 * P, H = GB + M
  // Stufen relativ zum zweitbesten Tag: der beste ist ohnehin das rote g, und ein Ausreißer macht so nicht alle anderen klein
  const max = Math.max(1, ...days.filter((d) => d !== best).map((d) => d.count))
  const tier = (c) => Math.min(3, Math.floor(Math.sqrt(c / max) * 4 * 0.9999))
  const SIZE = [14, 18, 22.5, 27.5], NSIZE = [18, 22, 26, 30], k5 = (s) => n(s / 100 * 1000) / 1000
  // Ein Zeichen, 100 breit gedacht: je Variante ein Teil des Logos
  const sign = (c) => ({ motive: `<circle r="38" fill="${c}"/>`, zeichen: chev(82, 0, 0, c), ausschnitte: `<path d="M-46 41L-5 -41H46L5 41Z" fill="${c}"/>`, muster: gee(c, 100) })[V]
  const syms = SIZE.map((s, k) => `<g id="x${k}" transform="scale(${k5(s)})">${sign(t.tiers[k])}</g>`).join('') + GDEFS
  const off = 84 - days.length
  let cells = '', dots = '', o = ''
  const top = (cx, cy, c = '') => `<g transform="translate(${n(cx)} ${n(cy)})"><g${c}>${gee(t.red, 33)}</g></g>`
  days.forEach((d, i) => {
    const k = i + off, cx = GX + (Math.floor(k / 7) + .5) * P, cy = GY + (k % 7 + .5) * P
    if (d === best) o = top(cx, cy, ' class="o"')
    else if (d.count) cells += `<use href="#x${tier(d.count)}" transform="translate(${cx} ${cy})"/>`
    else dots += `M${cx} ${cy}h0`
  })
  let grid = ''
  for (let c = 1; c < 12; c++) grid += `M${GX + c * P} ${GY}v${7 * P}`
  for (let r = 1; r < 7; r++) grid += `M${GX} ${GY + r * P}h${12 * P}`
  // Monatsnamen: eine Spalte gehört dem Monat, in dem ihre Mitte (4. Tag) liegt. Die erste nur, wenn Platz bleibt.
  const starts = []
  for (let c = 0; c < 12; c++) { const d = days[c * 7 + 3 - off]; if (!d) continue; const m = +d.date.slice(5, 7) - 1; if (starts.at(-1)?.m !== m) starts.push({ m, c }) }
  if (starts.length > 1 && starts[1].c - starts[0].c < 2) starts.shift()
  const F = 17, FM = 16
  const months = (x, fs, dx) => starts.map((s) => mono(MONTHS[s.m], x + s.c * P + dx, GY - 14, fs, t.mut)).join('')
  const wd = days.slice(-7).map((d, r) => (r % 2 ? '' : mono(DAYS[new Date(d.date + 'T00:00:00Z').getUTCDay()], M, GY + (r + .5) * P + 5.5, FM, t.mut))).join('')
  // Zahlen rechts
  const RX = W - M, X = 548, X2 = RX - 8 * F * .6
  const fit = (s, size, max) => Math.min(size, max / ([...s].length * .6))
  const num = (v) => v.toLocaleString('en-US')
  const second = streak >= 2 ? [num(streak), 'days', 'in a row'] : [num(active), plural(active, 'day'), 'active']
  const T = num(total), B = num(best ? best.count : 0)
  const wide = monoB(T, X - 5, GY + 61, fit(T, 84, RX - X), t.fg)
    + mono(plural(total, 'contribution'), X, GY + 94, F, t.fg) + mono('in the last 12 months', X, GY + 118, F, t.mut)
    + `<path d="M${X} ${GY + 4 * P}H${RX}" stroke="${t.line}" stroke-width="1.5"/>`
    + monoB(B, X - 2, GB - 53, fit(B, 42, X2 - X - 24), t.red) + run([['best day ', t.fg], [best ? short(best.date) : '', t.mut]], X, GB - 24, F) + mono('in 12 weeks', X, GB, F, t.mut)
    + monoB(second[0], X2 - 2, GB - 53, fit(second[0], 42, RX - X2), t.fg) + mono(second[1], X2, GB - 24, F, t.fg) + mono(second[2], X2, GB, F, t.mut)
  // Schmale Fassung (Handy): dieselbe Befehlszeile und dasselbe Raster ohne Wochentage, Schrift und Zeichen größer
  const NS = 28, NX = RX - 13 * NS * .6
  const row = (a, b, y, col) => { const f = fit(a, 50, 72); return monoB(a, NX - 3, y, f, col) + mono(b, RX - 8 * NS * .6, y, NS, t.fg) }
  const cmd = [['~ $ ', t.mut], ['git log', t.key, 1], [' --since=12.weeks', t.fg]]
  const narrow = run(cmd, M, 60, 12 * P / 28 / .6) + months(M, NS - 2, 4)
    + monoB(T, NX - 7, 122, fit(T, 114, RX - NX), t.fg) + mono(plural(total, 'contribution'), NX, 163, NS, t.fg) + mono('in 12 months', NX, 199, NS, t.mut)
    + row(B, 'best day', GB - 102, t.red) + row(second[0], second[1], GB - 36, t.fg) + mono(second[2], RX - 8 * NS * .6, GB, NS, t.mut)
  // Legende: von "less" über die vier Stufen bis zum roten g, gleiche Abstände, bündig mit der Zahlenspalte
  const parts = [[4 * FM * .6, (x) => mono('less', x, 52, FM, t.mut)], [4, (x) => `<path d="M${n(x + 2)} 46.5h0" stroke="${t.dot}" stroke-width="4" stroke-linecap="round"/>`],
    ...SIZE.map((s, k) => [s, (x) => `<use href="#x${k}" transform="translate(${n(x + s / 2)} 46.5)"/>`]), [30, (x) => top(x + 15, 46.5)], [4 * FM * .6, (x) => mono('best', x, 52, FM, t.mut)]]
  const g = (RX - X - parts.reduce((a, [w]) => a + w, 0)) / (parts.length - 1)
  let lx = X; const legend = parts.map(([w, f]) => { const p = f(lx); lx += w + g; return p }).join('')
  return svg({
    w: W, h: H, title: `${num(total)} ${plural(total, 'contribution')} in the last 12 months`,
    desc: `Last 12 weeks: one ${SIGN} per active day, bigger for busier days${best ? `, the best day is a red g (${best.count} on ${short(best.date)})` : ''}.`,
    css: NARROW + `@media(max-width:520px){.g{transform:translateX(${M - GX}px)}.gl{stroke-width:2.6}.d{stroke-width:5}.o{transform:scale(${V === 'muster' ? 1 : 1.12})}${NSIZE.map((s, k) => `#x${k}{transform:scale(${k5(s)})}`).join('')}}`
      + '.o{animation:o 12s linear infinite}@keyframes o{0%,82%{opacity:1}87%,91%{opacity:.4}96%,100%{opacity:1}}',
    defs: syms,
    body: surface2(t, W, H) + `<g class="g"><path class="gl" d="${grid}" stroke="${t.soft}" stroke-width="1.5"/><path class="d" d="${dots}" stroke="${t.dot}" stroke-width="3.6" stroke-linecap="round"/>${cells}${o}</g>`
      + `<g class="w">${run(cmd, M, 52, F)}${legend}${months(GX, FM, 4)}${wd}${wide}</g><g class="n">${narrow}</g>`,
  })
}
function contribAlt() {
  const { total, best, streak, active } = stats(), num = (v) => v.toLocaleString('en-US')
  return [`${num(total)} ${plural(total, 'contribution')} in the last 12 months.`, best && `Best day of the last 12 weeks: ${num(best.count)} on ${short(best.date)}.`, streak >= 2 ? `${num(streak)} days in a row.` : `${active} active ${plural(active, 'day')} in 12 weeks.`,
    `The last 12 weeks: one ${SIGN} per active day, larger on busier days${best ? ', a red g for the best day' : ''}.`].filter(Boolean).join(' ')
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
  if (BOXES === 'auto' || BOXES === name) {
    write(out, `hero-${name}.svg`, pad(hero(t)))
    write(out, `contributions-${name}.svg`, pad(contributions(t)))
    profile.projects.forEach((p, i) => write(out, `card-${p.id}-${name}.svg`, pad(card(t, p, i))))
  }
  profile.tools.forEach((x) => write(out, `tool-${x[0]}-${name}.svg`, tool(t, x)))
  write(out, `import-${name}.svg`, code(t, 'import', IMPORT))
  write(out, `from-${name}.svg`, code(t, 'from toolbox', FROM))
}

const pic = (f, alt, w) => `<picture><source media="(prefers-color-scheme: dark)" srcset="assets/${f}-dark.svg"><img src="assets/${f}-light.svg" alt="${esc(alt)}" width="${w}"></picture>`
/** Box: Bild mit eigener Fläche */
const box = (f, alt, w) => BOXES === 'auto' ? pic(f, alt, w) : `<img src="assets/${f}-${BOXES}.svg" alt="${esc(alt)}" width="${w}">`
const cards = profile.projects.map((p) => { const c = box(`card-${p.id}`, cardAlt(p), CARD); return p.url ? `<a href="${esc(p.url)}">${c}</a>` : c }) // Link nur, wo profile.json eine url hat
write(readmeDir, 'README.md', `<!-- Generated by scripts/build.mjs. Edit data/profile.json or the template in scripts/build.mjs, not this file. -->

<p align="center">${box('hero', HERO_ALT, WIDE)}</p>

<p align="center">${profile.intro}<br>It started in ${profile.since} with a tic-tac-toe game in Java. Today you find me at <a href="https://${profile.site}">${profile.site}</a>.</p>

<p align="center">
${cards.join('\n')}
</p>

<p>
${pic('import', 'import {', codeW(IMPORT))}<br>
${profile.tools.map(([id, name]) => pic(`tool-${id}`, name, TOOL_W)).join('\n')}<br>
${pic('from', "} from '~/toolbox'", codeW(FROM))}
</p>

<p align="center">${box('contributions', contribAlt(), WIDE)}</p>
`)
