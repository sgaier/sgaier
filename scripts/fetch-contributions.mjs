// Reads the contribution calendar from GitHub and writes data/contributions.json. Uses the GITHUB_TOKEN of the action.
// Private contributions are only part of the sum of a day, and only if the profile is set to show them.
import fs from 'node:fs'

const FILE = new URL('../data/contributions.json', import.meta.url)
// The owner of the repository counts, so it goes on working after the account gets a new name
const login = process.env.GITHUB_REPOSITORY_OWNER || JSON.parse(fs.readFileSync(new URL('../data/profile.json', import.meta.url), 'utf8')).login
const token = process.env.GITHUB_TOKEN
if (!token) throw new Error('GITHUB_TOKEN is missing')

const query = 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}}}'
const res = await fetch(process.env.GITHUB_GRAPHQL_URL || 'https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-readme' },
  body: JSON.stringify({ query, variables: { login } }),
})
const json = await res.json().catch(() => null)
const calendar = json?.data?.user?.contributionsCollection?.contributionCalendar
if (!res.ok || !calendar) throw new Error(`Unexpected answer from GitHub (${res.status}): ${JSON.stringify(json?.errors ?? json).slice(0, 300)}`)

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 }
const days = calendar.weeks.flatMap((w) => w.contributionDays)
  .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 }))
  .sort((a, b) => a.date.localeCompare(b.date))
if (days.length < 300) throw new Error(`Only ${days.length} days received, the file stays as it is`)
fs.writeFileSync(FILE, JSON.stringify({ fetched: days.at(-1).date, total: calendar.totalContributions, days }) + '\n')
console.log(`${days.length} days, ${calendar.totalContributions} contributions`)
