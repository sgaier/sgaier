// Kleine SVG-Helfer ohne Abhängigkeiten. Text wird als Pfad gesetzt, damit er überall gleich aussieht.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const here = path.dirname(fileURLToPath(import.meta.url))
const FONTS = JSON.parse(fs.readFileSync(path.join(here, 'glyphs.json'), 'utf8'))
export const ICONS = JSON.parse(fs.readFileSync(path.join(here, 'icons.json'), 'utf8'))
export const n = (v) => String(Math.round(v * 100) / 100)
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const attrs = (o = {}) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')

/** Fonts: sans300 sans500 sans600 sans700 sans800 (Plus Jakarta Sans), mono400 mono700 (JetBrains Mono) */
export function measure(str, { font = 'sans600', size = 16, track = 0 } = {}) {
  const f = FONTS[font], k = size / 1000, c = [...str]
  let w = 0
  c.forEach((ch, i) => { const g = f.g[ch] || f.g['?']; w += g[0] * k + (i < c.length - 1 ? track + (f.k[ch + c[i + 1]] || 0) * k : 0) })
  return w
}
/** Text als <path>. y = Grundlinie, anchor: start | middle | end. Weitere Attribute (fill, class, opacity) in a. */
export function text(str, x, y, { font = 'sans600', size = 16, track = 0, anchor = 'start', ...a } = {}) {
  const f = FONTS[font], k = size / 1000, c = [...str]
  const w = measure(str, { font, size, track })
  let cx = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x, d = ''
  c.forEach((ch, i) => {
    const g = f.g[ch] || f.g['?']
    if (g[1]) d += transform(g[1], k, cx, y)
    cx += g[0] * k + track + (f.k[ch + c[i + 1]] || 0) * k
  })
  return `<path d="${d}"${attrs(a)}/>`
}
/** Umbruch auf maximale Breite, gibt Zeilen zurück */
export function wrap(str, max, opt) {
  const out = []; let line = ''
  for (const w of str.split(' ')) { const t = line ? line + ' ' + w : w; if (measure(t, opt) > max && line) { out.push(line); line = w } else line = t }
  if (line) out.push(line)
  return out
}
export const capHeight = (font, size) => FONTS[font].cap * size / 1000
export const xHeight = (font, size) => FONTS[font].x * size / 1000
function transform(d, k, dx, dy) {
  return d.replace(/([MLHVQCTSZ])([^MLHVQCTSZ]*)/g, (_, cmd, rest) => {
    const v = (rest.match(/-?\d*\.?\d+/g) || []).map(Number)
    if (cmd === 'Z') return 'Z'
    if (cmd === 'H') return 'H' + v.map((t) => n(t * k + dx)).join(' ')
    if (cmd === 'V') return 'V' + v.map((t) => n(t * k + dy)).join(' ')
    return cmd + v.map((t, i) => n(t * k + (i % 2 ? dy : dx))).join(' ')
  })
}
/** Marken-Icon (24er-Raster) in Größe s an x,y */
export const icon = (name, x, y, s, a = {}) => `<path d="${ICONS[name].path}" transform="translate(${n(x)} ${n(y)}) scale(${n(s / 24 * 1000) / 1000})"${attrs(a)}/>`
/** Zufall mit festem Startwert, damit jeder Lauf dieselbe Grafik ergibt */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
/** Weiche Kurve durch Punkte (Catmull-Rom) */
export function smooth(p) {
  let d = `M${n(p[0][0])} ${n(p[0][1])}`
  for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], e = p[Math.min(i + 2, p.length - 1)]; d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}` }
  return d
}
/** Rahmen. css darf Animationen enthalten; bei reduzierter Bewegung stehen sie still. */
export function svg({ w, h, title, desc = '', css = '', defs = '', body }) {
  const still = css ? '@media (prefers-reduced-motion:reduce){*{animation:none!important}}' : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${desc ? `<desc>${esc(desc)}</desc>` : ''}${css ? `<style>${css}${still}</style>` : ''}${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>\n`
}
export const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
export function write(dir, name, s) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, name), s) }
