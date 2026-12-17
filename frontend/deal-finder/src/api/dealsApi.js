/**
 * ============================================================================
 *  DATA LAYER — the only file the UI calls for flight data.
 *
 *    findDeal(request) -> Promise<DealResult>
 *
 *  request = {
 *    text: string,                         // what the user typed
 *    preference: 'cheapest' | 'balanced' | 'convenient',
 *    refine: {
 *      nonstopOnly?: boolean,
 *      maxPrice?: number,                  // "Find cheaper"
 *      tripType?: 'weekend' | 'week',      // "Switch to a weekend" / "Make it a week"
 *      excludeDestinations?: string[],     // "Somewhere else"
 *      pinTripId?: string,                 // user clicked an alternative card
 *    }
 *  }
 *
 *  DealResult = { query, top, alternatives[], stats } or { empty: true, message, query }
 *
 *  TO PLUG IN A REAL FLIGHT API: replace the body of findDeal() with a fetch to
 *  your backend (for example POST /api/deals with `request`) and return the same
 *  shape. The UI components only read the fields documented above and in
 *  README.md, so nothing else needs to change.
 * ============================================================================
 */
import { AIRPORTS, DESTINATIONS, ORIGIN, itinerariesOn } from '../data/schedule.js'
import { addDays, dateKey, describe, parseIntent } from '../lib/intent.js'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function findDeal(request) {
  await sleep(250) // network-ish delay; the UI adds its own short "thinking" animation
  return mockFindDeal(request)
}

// ---------------------------------------------------------------------------
// MOCK IMPLEMENTATION (runs in the browser on src/data/schedule.js)
// ---------------------------------------------------------------------------

const parseDay = (k) => new Date(`${k}T12:00:00`)

function buildQuery({ text, refine = {} }) {
  const q = parseIntent(text ?? '')
  if (refine.tripType === 'weekend') {
    q.tripType = 'weekend'
    q.nights = [2, 3]
  } else if (refine.tripType === 'week') {
    q.tripType = 'fixed'
    q.nights = [6, 7, 8]
  }
  if (refine.nonstopOnly) q.nonstopOnly = true
  if (refine.excludeDestinations?.length) {
    const left = q.destinations.filter((d) => !refine.excludeDestinations.includes(d))
    q.destinations = left.length ? left : DESTINATIONS.filter((c) => !refine.excludeDestinations.includes(c))
  }
  q.summary = describe(q)
  return q
}

function candidateTrips(q) {
  const trips = []
  const end = parseDay(q.window.end)
  for (let d = parseDay(q.window.start); d <= end; d = addDays(d, 1)) {
    if (q.tripType === 'weekend' && ![4, 5].includes(d.getDay())) continue // leave Thu or Fri
    for (const nights of q.nights) {
      const back = addDays(d, nights)
      if (q.tripType === 'weekend' && back.getDay() !== 0) continue // home on Sunday
      for (const dest of q.destinations) {
        const outs = itinerariesOn(ORIGIN, dest, dateKey(d))
        const backs = itinerariesOn(dest, ORIGIN, dateKey(back))
        for (const o of outs) {
          for (const b of backs) {
            if (q.nonstopOnly && (o.stops.length || b.stops.length)) continue
            trips.push(makeTrip(o, b, nights))
          }
        }
      }
    }
  }
  return trips
}

const hour = (hhmm) => Number(hhmm.slice(0, 2))
const redEye = (hhmm) => hour(hhmm) < 6 || hour(hhmm) >= 23
const friendly = (leg) => hour(leg.dep) >= 7 && hour(leg.dep) <= 20 && hour(leg.arr) >= 7 && hour(leg.arr) <= 22

function makeTrip(outbound, inbound, nights) {
  const stops = outbound.stops.length + inbound.stops.length
  const travelMin = outbound.totalMin + inbound.totalMin
  // "hassle" in minutes: travel time + stops + unfriendly hours
  const hassle =
    travelMin +
    stops * 90 +
    [outbound, inbound].reduce((s, l) => s + (redEye(l.dep) ? 150 : 0) + (redEye(l.arr) ? 60 : 0), 0) +
    [...outbound.stops, ...inbound.stops].reduce((s, st) => s + Math.max(0, st.layoverMin - 120) * 0.5, 0)
  return {
    id: `${outbound.id}|${inbound.id}`,
    destination: outbound.to,
    city: AIRPORTS[outbound.to].city,
    country: AIRPORTS[outbound.to].country,
    nights,
    outbound,
    inbound,
    price: outbound.price + inbound.price,
    stops,
    travelMin,
    hassle: Math.round(hassle),
  }
}

function rank(trips, preference) {
  // "Balanced" judges each trip against other trips to the same city (usual fare,
  // easiest routing), so a great deal to Paris can beat a merely cheap flight to Rome.
  const by = {}
  for (const t of trips) {
    const b = (by[t.destination] ??= { sum: 0, n: 0, minHassle: Infinity })
    b.sum += t.price
    b.n += 1
    b.minHassle = Math.min(b.minHassle, t.hassle)
  }
  const score = (t) => {
    if (preference === 'cheapest') return t.price + t.hassle * 0.01
    if (preference === 'convenient') return t.hassle + t.price * 0.05
    const b = by[t.destination]
    const valueVsUsual = t.price / (b.sum / b.n) // < 1 means below the usual fare
    const extraHassleHours = (t.hassle - b.minHassle) / 60 // vs the easiest routing to that city
    const shareOfTripInTransit = t.travelMin / (t.nights * 24 * 60) // long-haul on a short trip is a bad deal
    return valueVsUsual + extraHassleHours * 0.04 + shareOfTripInTransit
  }
  return [...trips].sort((a, b) => score(a) - score(b))
}

const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`
const hm = (min) => `${Math.floor(min / 60)}h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}m` : ''}`

function reasonsFor(top, all, preference) {
  // compare like with like: nonstop trips against nonstop fares, connections against connections
  const nonstop = top.stops === 0
  const sameDest = all.filter((t) => t.destination === top.destination && (t.stops === 0) === nonstop)
  const avg = sameDest.reduce((s, t) => s + t.price, 0) / sameDest.length
  const pct = Math.round((1 - top.price / avg) * 100)
  const fareKind = nonstop ? 'nonstop fare' : 'fare with a connection'
  const averageLabel = `Usual ${fareKind} to ${top.city} in this window`
  const cheapest = Math.min(...all.map((t) => t.price))
  const out = []
  if (pct >= 8) out.push({ kind: 'price', text: `${pct}% below the usual ${fareKind} to ${top.city}` })
  if (top.price === cheapest) out.push({ kind: 'price', text: `Lowest price of ${all.length.toLocaleString('en-US')} combinations compared` })
  if (top.stops === 0) out.push({ kind: 'comfort', text: 'Nonstop both ways' })
  else {
    const longest = Math.max(...[...top.outbound.stops, ...top.inbound.stops].map((s) => s.layoverMin))
    if (longest <= 150) out.push({ kind: 'comfort', text: `Short layovers (max ${hm(longest)})` })
  }
  if (friendly(top.outbound)) out.push({ kind: 'comfort', text: `Convenient hours: leaves ${top.outbound.dep}, lands ${top.outbound.arr}` })
  const d = parseDay(top.outbound.date).getDay()
  if (top.nights <= 3 && (d === 4 || d === 5)) out.push({ kind: 'time', text: `Leaves ${d === 4 ? 'Thursday' : 'Friday'}, home Sunday: few or no days off needed` })
  if (!out.length) out.push({ kind: 'balance', text: 'Best mix of price and travel time in your window' })

  const order = preference === 'convenient' ? ['comfort', 'time', 'price', 'balance'] : ['price', 'comfort', 'time', 'balance']
  out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
  return { badge: out[0].text, reasons: (out.length > 1 ? out.slice(1, 4) : out).map((r) => r.text), averagePrice: Math.round(avg), averageLabel }
}

function alternativesFor(top, all) {
  const alts = []
  const used = new Set([top.id])
  const add = (trip, label, detail, tone) => {
    if (trip && !used.has(trip.id)) {
      used.add(trip.id)
      const stopsNote = trip.stops !== top.stops && !/stop/.test(detail) ? ` · ${trip.stops ? `${trip.stops} stop${trip.stops > 1 ? 's' : ''}` : 'nonstop'}` : ''
      alts.push({ label, detail: detail + stopsNote, tone, trip })
    }
  }

  // 1. faster
  const faster = all.filter((t) => t.destination === top.destination && t.travelMin < top.travelMin - 60).sort((a, b) => a.travelMin - b.travelMin || a.price - b.price)[0]
  if (faster) {
    const diff = faster.price - top.price
    add(faster, 'Faster option', `${hm(top.travelMin - faster.travelMin)} less travel time · ${diff > 0 ? `+${money(diff)}` : diff < 0 ? `saves ${money(-diff)}` : 'same price'}`, diff <= 0 ? 'save' : 'cost')
  }

  // 2. nearby dates that save money (same destination, similar length)
  const topDay = parseDay(top.outbound.date)
  const shifted = all
    .filter((t) => t.destination === top.destination && t.outbound.date !== top.outbound.date && t.price < top.price && t.stops <= top.stops && Math.abs(t.nights - top.nights) <= 1)
    .map((t) => ({ t, days: Math.round((parseDay(t.outbound.date) - topDay) / 86400000) }))
    .filter((x) => Math.abs(x.days) <= 5)
    .sort((a, b) => a.t.price - b.t.price)[0]
  if (shifted) {
    const n = Math.abs(shifted.days)
    add(shifted.t, `Depart ${n} day${n > 1 ? 's' : ''} ${shifted.days < 0 ? 'earlier' : 'later'}`, `saves ${money(top.price - shifted.t.price)}`, 'save')
  }

  // 3. cheapest overall
  const cheapest = [...all].sort((a, b) => a.price - b.price)[0]
  if (cheapest.price < top.price) {
    add(cheapest, cheapest.destination === top.destination ? 'Lowest price' : `${cheapest.city} instead`, `saves ${money(top.price - cheapest.price)}${cheapest.stops ? ` · ${cheapest.stops} stop${cheapest.stops > 1 ? 's' : ''}` : ''}`, 'save')
  }

  // 4. best in another city
  const other = all.filter((t) => t.destination !== top.destination).sort((a, b) => a.hassle * 0.4 + a.price - (b.hassle * 0.4 + b.price))[0]
  if (other) {
    const diff = other.price - top.price
    add(other, `Try ${other.city}`, diff < 0 ? `saves ${money(-diff)}` : diff > 0 ? `+${money(diff)}` : 'same price', diff <= 0 ? 'save' : 'cost')
  }

  return alts.slice(0, 2)
}

export function mockFindDeal(request) {
  const preference = request.preference ?? 'balanced'
  const query = buildQuery(request)
  const refine = request.refine ?? {}
  const all = candidateTrips(query)

  if (!all.length) {
    return { empty: true, query, message: query.nonstopOnly ? 'No nonstop flights match this window. Try turning off "Nonstop only" or picking other dates.' : 'No flights match this window. Try a different month or trip length.' }
  }

  let pool = all
  if (refine.maxPrice) {
    pool = all.filter((t) => t.price <= refine.maxPrice)
    if (!pool.length) return { empty: true, query, cheaperNotFound: true, message: `Nothing cheaper than ${money(refine.maxPrice + 1)} in this window. The current pick is already the lowest fare.` }
  }

  const ranked = rank(pool, preference)
  const top = (refine.pinTripId && all.find((t) => t.id === refine.pinTripId)) || ranked[0]
  const why = reasonsFor(top, all, preference)
  const dates = new Set(all.map((t) => t.outbound.date))

  return {
    query: { ...query, preference },
    top: { ...top, ...why },
    alternatives: alternativesFor(top, all),
    stats: { combinations: all.length, dates: dates.size, destinations: new Set(all.map((t) => t.destination)).size },
  }
}
