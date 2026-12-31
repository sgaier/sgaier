// Holt den Beitragskalender von GitHub und schreibt data/contributions.json.
// Nutzt das automatische GITHUB_TOKEN der Action. Private Beiträge sind nur als Summe pro Tag enthalten,
// und nur, wenn sie im Profil eingeblendet sind.
import fs from 'node:fs'
// Der Besitzer des Repos zählt; so läuft es auch nach einem Umbenennen des Accounts weiter
const login = process.env.GITHUB_REPOSITORY_OWNER || JSON.parse(fs.readFileSync('data/profile.json', 'utf8')).login
const token = process.env.GITHUB_TOKEN
if (!token) throw new Error('GITHUB_TOKEN fehlt')
const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}}}`
const res = await fetch(process.env.GITHUB_GRAPHQL_URL || 'https://api.github.com/graphql', {
  method: 'POST',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-readme' },
  body: JSON.stringify({ query, variables: { login } }),
})
const json = await res.json().catch(() => null)
const cal = json?.data?.user?.contributionsCollection?.contributionCalendar
if (!res.ok || !cal) throw new Error(`GitHub antwortet nicht wie erwartet (${res.status}): ${JSON.stringify(json?.errors ?? json).slice(0, 300)}`)
const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 }
const days = cal.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 })).sort((a, b) => a.date.localeCompare(b.date))
if (days.length < 300) throw new Error(`Nur ${days.length} Tage erhalten, Datei bleibt unverändert`)
fs.writeFileSync('data/contributions.json', JSON.stringify({ fetched: days.at(-1).date, total: cal.totalContributions, days }) + '\n')
console.log(`${days.length} Tage, ${cal.totalContributions} Beiträge`)
