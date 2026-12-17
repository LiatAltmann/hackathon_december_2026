export const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`

export const hm = (min) => `${Math.floor(min / 60)}h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}m` : ''}`

const parse = (k) => new Date(`${k}T12:00:00`)
export const shortDate = (k) => parse(k).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
export const dayMonth = (k) => parse(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

export function dateRange(a, b) {
  const da = parse(a)
  const db = parse(b)
  const sameMonth = da.getMonth() === db.getMonth()
  return sameMonth ? `${dayMonth(a)}–${db.getDate()}` : `${dayMonth(a)} – ${dayMonth(b)}`
}

/** "25-12-2026" (the project's DB format) -> Date, or null if invalid. */
export function parseDMY(s) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s ?? '')
  if (!m) return null
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
  return d.getDate() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 ? d : null
}

/** <input type="date"> gives YYYY-MM-DD; the project's DB uses DD-MM-YYYY. */
export const isoToDMY = (iso) => (iso ? iso.split('-').reverse().join('-') : '')
export const dmyToIso = (dmy) => (dmy ? dmy.split('-').reverse().join('-') : '')
export const maskPassport = (p) => (p ? `${p.slice(0, 2)}•••${p.slice(-2)}` : '')
