/**
 * MOCK FLIGHT DATA
 *
 * Built on the project's own flights (flight-agent/db.py): MeowAir MM101 TLV→LHR,
 * MM202 TLV→JFK, MM303 TLV→CDG, MM404 TLV→FCO and MM505 LHR→TLV, with the same
 * times, durations and base prices. The return flights MM203/MM304/MM405 and the two
 * connecting partner airlines are invented so there is something to compare.
 *
 * Prices change by date (season, weekday and a stable "random" wobble), so a
 * flexible search has real differences to find. Everything is deterministic:
 * the same date always gives the same price.
 */

export const ORIGIN = 'TLV'

export const AIRPORTS = {
  TLV: { city: 'Tel Aviv', country: 'Israel', tz: 2 },
  LHR: { city: 'London', country: 'United Kingdom', tz: 0 },
  CDG: { city: 'Paris', country: 'France', tz: 1 },
  FCO: { city: 'Rome', country: 'Italy', tz: 1 },
  JFK: { city: 'New York', country: 'United States', tz: -5 },
  ATH: { city: 'Athens', country: 'Greece', tz: 2 },
  IST: { city: 'Istanbul', country: 'Türkiye', tz: 3 },
}

export const DESTINATIONS = ['LHR', 'CDG', 'FCO', 'JFK']

export const AIRLINES = {
  MM: { name: 'MeowAir', color: '#d6127e' },
  SL: { name: 'Skylark Air', color: '#a8551b' },
  BW: { name: 'Bosporus Wings', color: '#2b6f86' },
}

// ---------- time helpers ----------

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const toHHMM = (min) => {
  const m = ((min % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** One flight leg; local arrival time comes from the duration and the time zones. */
function leg(flight, from, to, dep, durMin) {
  const arrAbs = toMin(dep) + durMin + (AIRPORTS[to].tz - AIRPORTS[from].tz) * 60
  return { flight, from, to, dep, arr: toHHMM(arrAbs), durMin, depOffset: 0, arrOffset: Math.floor(arrAbs / 1440) }
}

/** Chain legs; each next leg starts `layover` minutes after the previous one lands. */
function connect(first, layoverMin, second) {
  const startAbs = first.arrOffset * 1440 + toMin(first.arr) + layoverMin
  const next = leg(second.flight, second.from, second.to, toHHMM(startAbs), second.durMin)
  const dayShift = Math.floor(startAbs / 1440)
  return [first, { ...next, depOffset: dayShift, arrOffset: next.arrOffset + dayShift }]
}

// ---------- the schedule ----------

const H = (h, m = 0) => h * 60 + m

// MeowAir, nonstop. Outbound legs copy db.py exactly.
const MEOWAIR = {
  'TLV-LHR': { legs: [{ flight: 'MM101', from: 'TLV', to: 'LHR', dep: '10:00', arr: '13:30', durMin: H(5, 30), depOffset: 0, arrOffset: 0 }], base: 450, days: [0, 1, 2, 3, 4, 5, 6] },
  'LHR-TLV': { legs: [{ flight: 'MM505', from: 'LHR', to: 'TLV', dep: '22:00', arr: '05:00', durMin: H(5), depOffset: 0, arrOffset: 1 }], base: 470, days: [0, 1, 2, 3, 4, 5, 6] },
  'TLV-JFK': { legs: [{ flight: 'MM202', from: 'TLV', to: 'JFK', dep: '01:15', arr: '06:15', durMin: H(11), depOffset: 0, arrOffset: 0 }], base: 890, days: [0, 1, 3, 4, 5, 6] },
  'JFK-TLV': { legs: [leg('MM203', 'JFK', 'TLV', '23:30', H(10, 15))], base: 860, days: [0, 2, 3, 4, 5, 6] },
  'TLV-CDG': { legs: [{ flight: 'MM303', from: 'TLV', to: 'CDG', dep: '07:40', arr: '11:45', durMin: H(5, 5), depOffset: 0, arrOffset: 0 }], base: 380, days: [0, 1, 3, 4, 5] },
  'CDG-TLV': { legs: [leg('MM304', 'CDG', 'TLV', '13:05', H(4, 35))], base: 390, days: [0, 1, 3, 4, 5, 6] },
  'TLV-FCO': { legs: [{ flight: 'MM404', from: 'TLV', to: 'FCO', dep: '16:20', arr: '19:05', durMin: H(3, 45), depOffset: 0, arrOffset: 0 }], base: 320, days: [0, 1, 2, 3, 4, 5, 6] },
  'FCO-TLV': { legs: [leg('MM405', 'FCO', 'TLV', '20:10', H(3, 30))], base: 330, days: [0, 1, 2, 3, 4, 5, 6] },
}

// Partner connections: cheaper, slower.
const VIA_ATH = { LHR: H(3, 55), CDG: H(3, 30), FCO: H(2, 10), JFK: H(10, 40) }
const VIA_IST = { LHR: H(4, 5), CDG: H(3, 45), FCO: H(2, 50), JFK: H(11, 10) }

function partnerOptions(from, to) {
  const out = []
  if (from === ORIGIN) {
    out.push({ legs: connect(leg('SL 411', 'TLV', 'ATH', '05:50', H(2, 5)), H(2, 15), { flight: 'SL 520', from: 'ATH', to, durMin: VIA_ATH[to] }), baseFactor: 0.8 })
    out.push({ legs: connect(leg('BW 772', 'TLV', 'IST', '21:40', H(2)), H(5, 10), { flight: 'BW 105', from: 'IST', to, durMin: VIA_IST[to] }), baseFactor: 0.64 })
  } else {
    out.push({ legs: connect(leg('SL 521', from, 'ATH', from === 'JFK' ? '17:30' : '14:20', VIA_ATH[from]), H(1, 50), { flight: 'SL 412', from: 'ATH', to: 'TLV', durMin: H(1, 55) }), baseFactor: 0.8 })
    out.push({ legs: connect(leg('BW 106', from, 'IST', from === 'JFK' ? '12:15' : '07:05', VIA_IST[from]), H(4, 40), { flight: 'BW 771', from: 'IST', to: 'TLV', durMin: H(1, 55) }), baseFactor: 0.64 })
  }
  return out
}

// ---------- prices ----------

function hash01(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 10000) / 10000
}

const MONTH_FACTOR = [0.84, 0.82, 0.93, 1.06, 1.0, 1.14, 1.3, 1.3, 1.05, 1.08, 0.9, 1.12]
const WEEKDAY_FACTOR = [1.08, 0.95, 0.9, 0.9, 1.05, 1.12, 0.97] // Sun..Sat

function fare(base, date, key) {
  const d = new Date(`${date}T12:00:00`)
  let f = MONTH_FACTOR[d.getMonth()] * WEEKDAY_FACTOR[d.getDay()]
  if (d.getMonth() === 11 && d.getDate() >= 20) f *= 1.25 // holidays
  f *= 0.84 + hash01(`${key}|${date}`) * 0.36
  return Math.round(base * f)
}

// The exact dated flights in the project's DB keep their DB price.
const DB_FARES = { 'MM101|2026-12-25': 450, 'MM202|2026-12-26': 890, 'MM303|2026-12-27': 380, 'MM404|2026-12-28': 320, 'MM505|2027-01-02': 470 }

// ---------- public ----------

/** All one-way options between two airports on a date (YYYY-MM-DD). */
export function itinerariesOn(from, to, date) {
  const weekday = new Date(`${date}T12:00:00`).getDay()
  const direct = MEOWAIR[`${from}-${to}`]
  const dbFare = direct && DB_FARES[`${direct.legs[0].flight}|${date}`]
  const meow = direct && (dbFare || direct.days.includes(weekday)) ? [{ legs: direct.legs, price: dbFare || fare(direct.base, date, `${from}${to}MM`) }] : []
  const mmBase = direct?.base ?? 500
  const partners = partnerOptions(from, to).map((p) => ({ legs: p.legs, price: fare(mmBase * p.baseFactor, date, `${from}${to}${p.legs[0].flight}`) }))

  return [...meow, ...partners].map((o) => {
    const first = o.legs[0]
    const last = o.legs[o.legs.length - 1]
    const totalMin = (last.arrOffset * 1440 + toMin(last.arr) - AIRPORTS[last.to].tz * 60) - (toMin(first.dep) - AIRPORTS[first.from].tz * 60)
    const stops = o.legs.slice(1).map((l, i) => ({
      airport: l.from,
      layoverMin: l.depOffset * 1440 + toMin(l.dep) - (o.legs[i].arrOffset * 1440 + toMin(o.legs[i].arr)),
    }))
    const airline = first.flight.slice(0, 2)
    return {
      id: `${date}:${o.legs.map((l) => l.flight.replace(' ', '')).join('+')}`,
      date,
      flight_date: date.split('-').reverse().join('-'), // DD-MM-YYYY, the project's DB format
      airline,
      airlineName: AIRLINES[airline].name,
      from,
      to,
      dep: first.dep,
      arr: last.arr,
      arrDayOffset: last.arrOffset,
      totalMin,
      stops,
      legs: o.legs,
      price: o.price,
    }
  })
}
