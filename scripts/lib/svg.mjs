// Small helpers for SVG, without dependencies

/** Number with at most two decimals */
export const n = (value) => String(Math.round(value * 100) / 100)
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** { fill: 'red', rx: 6 } -> ' fill="red" rx="6"', without the empty ones */
export const attrs = (o = {}) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => ` ${k}="${esc(v)}"`).join('')

/** The outer frame. css may contain animations, they stand still for people who prefer reduced motion. */
export function svg({ w, h, title, css = '', defs = '', body }) {
  const still = '@media (prefers-reduced-motion:reduce){*{animation:none!important}}'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>`
    + (css ? `<style>${css}${still}</style>` : '') + (defs ? `<defs>${defs}</defs>` : '') + body + '</svg>\n'
}
