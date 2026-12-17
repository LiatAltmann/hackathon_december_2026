/**
 * Turns a loose request like "a week in June, flexible dates" into a search window.
 * Demo-grade keyword parsing. A real backend (or an LLM) can replace this.
 */
import { AIRPORTS, DESTINATIONS } from '../data/schedule.js'

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, a: 1 }
const CITY_WORDS = {
  LHR: ['london', 'uk', 'england'],
  CDG: ['paris', 'france'],
  FCO: ['rome', 'italy'],
  JFK: ['new york', 'nyc', 'usa', 'america', 'manhattan'],
}

export const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (d, n) => {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}
const noon = (y, m, d) => new Date(y, m, d, 12)

export function parseIntent(raw, now = new Date()) {
  const t = ` ${raw.toLowerCase().replace(/[,.!?]/g, ' ')} `
  const today = noon(now.getFullYear(), now.getMonth(), now.getDate())
  const tomorrow = addDays(today, 1)
  const out = { tripType: 'any', nights: [3, 4, 5, 6, 7], destinations: [...DESTINATIONS], nonstopOnly: false, flexible: /flexib|any time|whenever|open/.test(t) }

  // ----- how long -----
  const n = t.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|a)[\s-]*(day|night|week)s?\b/)
  if (/long weekend/.test(t)) {
    out.tripType = 'weekend'
    out.nights = [3]
  } else if (/weekend/.test(t)) {
    out.tripType = 'weekend'
    out.nights = [2, 3]
  } else if (n) {
    const k = NUM[n[1]] ?? Number(n[1])
    const nights = n[2] === 'week' ? k * 7 : n[2] === 'day' ? Math.max(1, k - 1) : k
    out.nights = out.flexible || n[2] === 'week' ? [nights - 1, nights, nights + 1].filter((x) => x > 0) : [nights]
    out.tripType = 'fixed'
  } else if (/\bweek\b/.test(t)) {
    out.nights = [6, 7, 8]
    out.tripType = 'fixed'
  }

  // ----- when -----
  let start = tomorrow
  let end = addDays(tomorrow, 56)
  let whenLabel = 'the next 8 weeks'
  const monthIdx = MONTHS.findIndex((m) => new RegExp(`\\b${m.slice(0, 3)}(${m.slice(3)})?\\b`).test(t))
  const season = (t.match(/\b(spring|summer|autumn|fall|winter)\b/) ?? [])[1]
  if (/next month/.test(t)) {
    start = noon(today.getFullYear(), today.getMonth() + 1, 1)
    end = noon(today.getFullYear(), today.getMonth() + 2, 0)
  } else if (/this month/.test(t)) {
    end = noon(today.getFullYear(), today.getMonth() + 1, 0)
  } else if (/next week/.test(t)) {
    start = addDays(today, 7 - today.getDay() + 1)
    end = addDays(start, 6)
    whenLabel = 'next week'
  } else if (/this weekend/.test(t)) {
    end = addDays(today, 7)
    whenLabel = 'this weekend'
  } else if (monthIdx >= 0) {
    const y = monthIdx < today.getMonth() ? today.getFullYear() + 1 : today.getFullYear()
    start = noon(y, monthIdx, 1)
    end = noon(y, monthIdx + 1, 0)
  } else if (season) {
    const first = { spring: 2, summer: 5, autumn: 8, fall: 8, winter: 11 }[season]
    const y = first + 2 < today.getMonth() ? today.getFullYear() + 1 : today.getFullYear()
    start = noon(y, first, 1)
    end = noon(y, first + 3, 0)
    whenLabel = `${season} ${y}`
  } else if (/\b(christmas|new year)/.test(t)) {
    start = noon(today.getFullYear(), 11, 20)
    end = noon(today.getFullYear() + 1, 0, 3)
    whenLabel = 'the holidays'
  } else if (/\b(soon|asap|now|spontaneous)\b/.test(t)) {
    end = addDays(tomorrow, 14)
    whenLabel = 'the next 2 weeks'
  }
  if (start < tomorrow) start = tomorrow
  if (end <= start) end = addDays(start, 30)
  if (whenLabel === 'the next 8 weeks' && (monthIdx >= 0 || /next month|this month/.test(t))) {
    whenLabel = start.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }
  out.window = { start: dateKey(start), end: dateKey(end), label: whenLabel }

  // ----- where / how -----
  const cities = Object.entries(CITY_WORDS).filter(([, words]) => words.some((w) => new RegExp(`\\b${w}\\b`).test(t))).map(([c]) => c)
  if (cities.length) out.destinations = cities
  if (/\b(nonstop|non-stop|direct)\b/.test(t)) out.nonstopOnly = true
  if (/\b(cheap|cheapest|budget|lowest)\b/.test(t)) out.preferenceHint = 'cheapest'
  else if (/\b(comfortable|convenient|easy|fastest|quick)\b/.test(t)) out.preferenceHint = 'convenient'

  out.summary = describe(out)
  return out
}

export function describe(q) {
  const len =
    q.tripType === 'weekend'
      ? q.nights.length === 1 && q.nights[0] === 3
        ? 'Long weekend'
        : 'Weekend trip'
      : q.nights.length === 1
        ? `${q.nights[0]} night${q.nights[0] > 1 ? 's' : ''}`
        : `${q.nights[0]}–${q.nights[q.nights.length - 1]} nights`
  const where = q.destinations.length === DESTINATIONS.length ? 'Any destination' : q.destinations.map((d) => AIRPORTS[d].city).join(' or ')
  return [len, q.window.label, where, ...(q.nonstopOnly ? ['Nonstop only'] : [])]
}
