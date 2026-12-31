// Reads the three files in data/, checks them and works out the numbers for the pictures.
// A mistake in a file ends the job here with a message, before anything is written.
import fs from 'node:fs'
import COLORS from './lib/language-colors.json' with { type: 'json' }
import { stop, warn } from './lib/log.mjs'

function read(name) {
  try { return JSON.parse(fs.readFileSync(new URL(`../data/${name}`, import.meta.url), 'utf8')) } catch (e) { return stop(`data/${name} cannot be read: ${e.message}`) }
}
const isText = (v) => typeof v === 'string' && v.trim() !== ''
const isCount = (v) => Number.isInteger(v) && v >= 0

// ---------------------------------------------------------------- data/profile.json, edited by hand
export const profile = read('profile.json')
const need = (ok, what) => ok || stop(`data/profile.json: ${what}`)
for (const key of ['login', 'site', 'headline']) need(isText(profile[key]), `"${key}" has to be a text.`)
need(Number.isInteger(profile.since), '"since" has to be a year, like 2013.')
for (const key of ['languages', 'tools', 'topics']) need(Array.isArray(profile[key]) && profile[key].every(isText), `"${key}" has to be a list of texts.`)
need(profile.languages.length && profile.tools.length, '"languages" and "tools" need at least one entry.')
need(Array.isArray(profile.projects), '"projects" has to be a list.')
const taken = new Set(['calendar', 'numbers', 'languages', 'topics', 'merge']) // names of the other pictures
profile.projects.forEach((p, i) => {
  need(/^[a-z0-9-]+$/.test(p.id ?? ''), `the "id" of project ${i + 1} may only have small letters, digits and hyphens.`)
  need(!taken.has(p.id), `the "id" "${p.id}" is already in use, please take another one.`)
  taken.add(p.id)
  need(isText(p.name) && isText(p.text), `project "${p.id}" needs a "name" and a "text".`)
  need(p.url === undefined || /^https:\/\/[^\s"]+$/.test(p.url), `the "url" of project "${p.id}" has to start with https://.`)
})

// ---------------------------------------------------------------- data/repos.json, written by fetch-repos.mjs
const github = read('repos.json')
const isRepo = (r) => isText(r?.name) && Object.values(r.languages ?? {}).every(isCount)
if (!isText(github.owner) || !isCount(github.public) || !Array.isArray(github.repos) || !github.repos.every(isRepo)) stop('data/repos.json is not complete. "node scripts/fetch-repos.mjs" writes a new one.')
/** Number of public repositories */
export const repoCount = github.public

const same = (a, b) => a.toLowerCase() === b.toLowerCase()
/** The public repository behind a link: undefined if the link leads somewhere else, null if the account has no public repository of that name */
function repoOf(url = '') {
  const [, owner, name] = /^https:\/\/github\.com\/([^/]+)\/([^/?#]+)\/?$/i.exec(url) ?? []
  if (!name || ![github.owner, profile.login].some((login) => same(login, owner))) return undefined
  return github.repos.find((r) => same(r.name, name)) ?? null
}
/** The pinned projects: { id, name, text, url } from profile.json, and repo = { name, languages, commits, tag, licence, topics, year } if GitHub has it */
export const projects = profile.projects.map((p) => ({ ...p, repo: repoOf(p.url) })).filter((p) => {
  if (p.repo === null) warn(`Project "${p.id}" is left out: ${p.url} is not among the public repositories in data/repos.json. Private repositories and forks are never shown.`)
  return p.repo !== null
})

/** Share of each language in all public repositories: { name, bytes, share, color }. More than six: the small ones become "Other", as on GitHub. */
export const colorOf = (language) => COLORS[language] ?? '#8b949e'
export const languages = (() => {
  const sum = {}
  for (const repo of github.repos) for (const [name, bytes] of Object.entries(repo.languages)) sum[name] = (sum[name] || 0) + bytes
  const total = Object.values(sum).reduce((a, b) => a + b, 0)
  if (!total) stop('data/repos.json has no languages.')
  let rows = Object.entries(sum).filter(([, bytes]) => bytes / total >= .0005).sort((a, b) => b[1] - a[1])
  if (rows.length > 6) rows = [...rows.slice(0, 5), ['Other', rows.slice(5).reduce((a, [, bytes]) => a + bytes, 0)]]
  return { total, rows: rows.map(([name, bytes]) => ({ name, bytes, share: (bytes / total * 100).toFixed(1) + '%', color: colorOf(name) })) }
})()

// ---------------------------------------------------------------- data/contributions.json, written by fetch-contributions.mjs
/** The last year, oldest first: { date, count, level } */
export const days = read('contributions.json').days
const isDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d?.date) && isCount(d.count) && isCount(d.level) && d.level <= 4
if (!Array.isArray(days) || days.length < 300 || !days.every(isDay)) stop('data/contributions.json is not complete. "node scripts/fetch-contributions.mjs" writes a new one.')

/** total, streak = days in a row, active = days with contributions in the last 12 weeks, best = best day of these 12 weeks, bestOfYear. No contributions: best is null. */
export const contributions = (() => {
  const recent = days.slice(-84)
  const best = recent.reduce((a, d) => (d.count > 0 && d.count >= (a?.count ?? 0) ? d : a), null)
  let i = days.length - 1, streak = 0
  if (!days[i].count) i-- // nothing yet today: the streak of yesterday still counts
  while (i >= 0 && days[i].count) { streak++; i-- }
  return {
    total: days.reduce((a, d) => a + d.count, 0),
    streak,
    active: recent.filter((d) => d.count).length,
    best,
    bestOfYear: days.reduce((a, d) => (d.count > (a?.count ?? 0) ? d : a), best),
  }
})()
