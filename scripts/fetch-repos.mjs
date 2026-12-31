// Reads the public repositories of the owner from GitHub and writes data/repos.json. Works with and without GITHUB_TOKEN.
// If GitHub does not answer as expected, the job shows a warning and goes on with what the last run found. Only repositories
// in the list of today are written, so one that is private by now is gone, even if the facts about another cannot be read.
import fs from 'node:fs'
import { warn } from './lib/log.mjs'

const FILE = new URL('../data/repos.json', import.meta.url)
const API = process.env.GITHUB_API_URL || 'https://api.github.com'
// The owner of the repository counts, so it goes on working after the account gets a new name
const owner = process.env.GITHUB_REPOSITORY_OWNER || JSON.parse(fs.readFileSync(new URL('../data/profile.json', import.meta.url), 'utf8')).login
const headers = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'profile-readme' }
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`

/** One request. A status in "none" is a normal answer that means there is nothing, the result is null then. */
async function get(path, none = []) {
  const res = await fetch(API + path, { headers, signal: AbortSignal.timeout(20_000) })
  if (none.includes(res.status)) return null
  if (!res.ok) throw new Error(`status ${res.status} for ${path}`)
  return { body: await res.json(), link: res.headers.get('link') ?? '' }
}
const expect = (ok, what) => { if (!ok) throw new Error(what) }

async function listRepos() {
  const all = []
  for (let page = 1; ; page++) {
    const { body } = await get(`/users/${owner}/repos?type=owner&per_page=100&page=${page}`)
    expect(Array.isArray(body), 'the list of repositories is not a list')
    all.push(...body)
    if (body.length < 100) break
  }
  // The list only has public repositories. A token that sees more must not change that, so both marks are checked.
  const open = all.filter((r) => r.private === false && r.visibility === 'public')
  expect(open.length, 'no public repositories in the list')
  return open.sort((a, b) => (a.name < b.name ? -1 : 1))
}

/** The version of the latest release, or else the highest tag */
async function versionOf(path) {
  const release = await get(`${path}/releases/latest`, [404])
  if (release) return release.body.tag_name
  const tags = (await get(`${path}/tags?per_page=100`)).body.map((t) => t.name)
  return tags.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1) ?? null
}

async function describe(repo) {
  const path = `/repos/${owner}/${repo.name}`
  const languages = (await get(`${path}/languages`)).body
  expect(Object.values(languages).every(Number.isInteger), `no languages for ${repo.name}`)
  // With one commit per page, the number of the last page is the number of commits. 409 = the repository is empty.
  const commits = await get(`${path}/commits?per_page=1`, [409])
  const last = commits && (/[?&]page=(\d+)>; rel="last"/.exec(commits.link)?.[1] ?? commits.body.length)
  const year = commits && +commits.body[0]?.commit?.committer?.date?.slice(0, 4)
  expect(!commits || (last > 0 && year > 2000), `no commits for ${repo.name}`)
  // This job commits to the profile repository itself. Its number of commits would change with every run, so it is left out.
  const own = repo.name.toLowerCase() === owner.toLowerCase()
  const licence = repo.license?.spdx_id
  return {
    name: repo.name,
    languages: Object.fromEntries(Object.entries(languages).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))),
    commits: own ? null : +(last ?? 0),
    tag: await versionOf(path),
    licence: licence && licence !== 'NOASSERTION' ? licence : null,
    topics: [...(repo.topics ?? [])].sort(),
    year: year || null,
  }
}

const reason = (e) => [e.message, e.cause?.message].filter(Boolean).join(', ')
/** The repositories of the last run */
function lastRun() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')).repos ?? [] } catch { return [] }
}

try {
  const open = await listRepos(), before = lastRun(), repos = []
  for (const repo of open.filter((r) => r.fork === false)) {
    const facts = await describe(repo).catch((e) => {
      warn(`No new facts about ${repo.name}: ${reason(e)}`)
      return before.find((r) => r.name === repo.name)
    })
    if (facts) repos.push(facts)
  }
  expect(repos.some((r) => Object.keys(r.languages).length), 'no languages at all')
  fs.writeFileSync(FILE, JSON.stringify({ owner, public: open.length, repos }, null, 2) + '\n')
  console.log(`${open.length} public repositories, ${repos.length} without forks`)
} catch (e) {
  warn(`data/repos.json stays as it is: ${reason(e)}`)
}
