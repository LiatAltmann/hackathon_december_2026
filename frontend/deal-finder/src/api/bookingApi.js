/**
 * ============================================================================
 *  BOOKING LAYER — connects a picked deal to the project's booking system.
 *
 *  Four calls, in order:
 *    holdDeal(trip, travellers)                 -> { holdId, trip, travellers, price }
 *    submitTravellers(holdId, passengers, contact) -> { ok } | { fieldErrors, message }
 *    tokenizeCard(card)                         -> { token, last4, brand } | { fieldErrors | message }
 *    confirmBooking(holdId, paymentToken)       -> { pnr, rows[], total } | { message, retryable }
 *
 *  Today they run against an in-browser copy of the project's database
 *  (src/data/projectDb.js = flight-agent/db.py: flights, customers, bookings).
 *
 *  TO CONNECT THE TEAM'S AGENT / BACKEND: set VITE_BOOKING_API_URL. Each call
 *  then becomes POST {VITE_BOOKING_API_URL}/{hold|travellers|tokenize|confirm}
 *  with the same JSON in and out. The card goes ONLY to /tokenize (the payment
 *  vault); the agent only ever receives the token and the last 4 digits.
 * ============================================================================
 */
import { bookings, customers, ensureFlight, nextFreeSeat, seatsLeft } from '../data/projectDb.js'
import { itinerariesOn } from '../data/schedule.js'
import { hasErrors, luhnValid, validateContact, validatePassenger, validatePayment } from '../lib/validation.js'
import { hm } from '../lib/format.js'

const API = import.meta.env?.VITE_BOOKING_API_URL
export const BOOKING_IS_MOCK = !API

async function post(path, body) {
  const res = await fetch(`${API}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok && res.status >= 500) throw new Error(`Booking API ${res.status}`)
  return res.json()
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function holdDeal(trip, travellers) {
  if (API) return post('hold', { tripId: trip.id, travellers })
  await sleep(700)
  return mock.hold(trip, travellers)
}
export async function submitTravellers(holdId, passengers, contact) {
  if (API) return post('travellers', { holdId, passengers, contact })
  await sleep(900)
  return mock.travellers(holdId, passengers, contact)
}
export async function tokenizeCard(card) {
  if (API) return post('tokenize', card)
  await sleep(1000)
  return mock.tokenize(card)
}
export async function confirmBooking(holdId, paymentToken) {
  if (API) return post('confirm', { holdId, paymentToken })
  await sleep(1600)
  return mock.confirm(holdId, paymentToken)
}

// ---------------------------------------------------------------------------
// MOCK booking service. It applies the same kind of checks the project's
// security layers do, so the demo shows them working.
// ---------------------------------------------------------------------------

const DECLINED_CARD = '4000000000000002'
const DB_FAIL_CARD = '4000000000000119'
const MAX_CARD_ATTEMPTS = 3 // rate limit on payment attempts
const LOCK_MS = 60_000
const MAX_ORDER_TOTAL = 6000 // transaction rule in the payment service

const holds = new Map()
const vault = new Map() // payment vault: full card details live only here
let cardFailures = { count: 0, lockedUntil: 0 }

/** Re-find a trip's flights and prices from the schedule: never trust prices sent by the page. */
function repriceTrip(trip) {
  const find = (leg) => itinerariesOn(leg.from, leg.to, leg.date).find((i) => i.id === leg.id)
  const outbound = find(trip.outbound)
  const inbound = find(trip.inbound)
  if (!outbound || !inbound) return null
  return { ...trip, outbound, inbound, price: outbound.price + inbound.price }
}

/** Turn an itinerary into rows of the `flights` table, one per flight segment. */
function segmentRows(itin) {
  const share = itin.price / itin.legs.length
  return itin.legs.map((l, i) => {
    const date = new Date(`${itin.date}T12:00:00`)
    date.setDate(date.getDate() + l.depOffset)
    const flight_date = `${String(date.getDate()).padStart(2, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`
    return ensureFlight({
      flight_number: l.flight.replace(' ', ''),
      departure: l.from,
      destination: l.to,
      departure_time: l.dep,
      arrival_time: l.arr,
      price: Math.round(i === itin.legs.length - 1 ? itin.price - share * (itin.legs.length - 1) : share),
      duration: hm(l.durMin),
      flight_date,
    })
  })
}

const mock = {
  hold(trip, travellers) {
    const n = Number(travellers)
    if (!Number.isInteger(n) || n < 1 || n > 6) return { message: 'You can book 1 to 6 travellers.' }
    const fresh = repriceTrip(trip)
    if (!fresh) return { message: 'This deal is no longer available. Please pick another one.' }
    const segments = [...segmentRows(fresh.outbound), ...segmentRows(fresh.inbound)]
    const full = segments.find((f) => seatsLeft(f) < n)
    if (full) return { message: `Not enough free seats on ${full.flight_number} for ${n} travellers.` }
    const holdId = `HOLD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
    const changed = fresh.price !== trip.price
    holds.set(holdId, { trip: fresh, travellers: n, segments, passengers: null, contact: null })
    return { holdId, trip: fresh, travellers: n, price: fresh.price * n, priceChanged: changed }
  },

  travellers(holdId, passengers, contact) {
    const h = holds.get(holdId)
    if (!h) return { message: 'Your hold expired. Please start again from the deal.' }
    const travelDate = h.trip.inbound.flight_date // passport must still be valid on the way home
    const pErrors = passengers.map((p) => validatePassenger(p, travelDate))
    const cErrors = validateContact(contact)
    if (passengers.length !== h.travellers || pErrors.some(hasErrors) || hasErrors(cErrors)) {
      return { fieldErrors: { passengers: pErrors, contact: cErrors }, message: 'Some details are missing or invalid.' }
    }
    const passports = passengers.map((p) => p.passport_number.toUpperCase())
    if (new Set(passports).size !== passports.length) return { message: 'The same passport number was entered twice.' }
    for (const p of passengers) {
      const existing = customers.find((c) => c.national_id === p.national_id)
      if (existing && existing.passport_number !== p.passport_number.toUpperCase()) {
        return { message: `The ID number for ${p.full_name} is already registered with a different passport.` }
      }
      const dup = bookings.find((b) => b.passport === p.passport_number.toUpperCase() && h.segments.some((s) => s.flight_number === b.flight_number && s.flight_date === b.travel_date))
      if (dup) return { message: `${p.full_name} already has a seat on ${dup.flight_number} on ${dup.travel_date} (booking ${dup.pnr}).` }
    }
    h.passengers = passengers.map((p) => ({ ...p, full_name: p.full_name.trim().replace(/\s+/g, ' '), passport_number: p.passport_number.toUpperCase() }))
    h.contact = { email: contact.email.trim() }
    return { ok: true }
  },

  tokenize(card) {
    if (Date.now() < cardFailures.lockedUntil) {
      const s = Math.ceil((cardFailures.lockedUntil - Date.now()) / 1000)
      return { message: `Too many failed card attempts. Please wait ${s} seconds and try again.`, locked: true }
    }
    const fieldErrors = validatePayment(card)
    if (hasErrors(fieldErrors)) return { fieldErrors, message: 'Please check the card details.' }
    const number = card.card_number.replace(/\D/g, '')
    if (number === DECLINED_CARD || !luhnValid(number)) {
      cardFailures.count += 1
      if (cardFailures.count >= MAX_CARD_ATTEMPTS) cardFailures = { count: 0, lockedUntil: Date.now() + LOCK_MS }
      return { message: 'The card was declined by the issuer. Please try another card.' }
    }
    cardFailures.count = 0
    const token = `tok_${Math.random().toString(36).slice(2, 10)}`
    vault.set(token, { ...card, card_number: number })
    const brand = number.startsWith('4') ? 'Visa' : /^5[1-5]/.test(number) ? 'Mastercard' : number.startsWith('6') ? 'Discover' : number.startsWith('3') ? 'Amex' : 'Card'
    return { token, last4: number.slice(-4), brand, card_holder: card.card_holder.trim().toUpperCase() }
  },

  confirm(holdId, paymentToken) {
    const h = holds.get(holdId)
    if (!h || !h.passengers) return { message: 'Your hold expired. Please start again from the deal.' }
    const card = vault.get(paymentToken)
    if (!card) return { message: 'Payment authorisation expired. Please enter the card again.', needCard: true }
    const fresh = repriceTrip(h.trip)
    const total = fresh.price * h.travellers
    if (total > MAX_ORDER_TOTAL) return { message: `Orders above $${MAX_ORDER_TOTAL.toLocaleString('en-US')} need a manual check by our team. You have not been charged.` }
    if (card.card_number === DB_FAIL_CARD) return { message: "We couldn't save the booking (temporary system error). You have not been charged.", retryable: true }

    const pnr = (() => {
      const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
      let s = ''
      for (let i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]
      return s
    })()
    const last4 = card.card_number.slice(-4)
    const rows = []
    const takenBy = new Map()
    for (const p of h.passengers) {
      let c = customers.find((x) => x.national_id === p.national_id)
      if (!c) {
        c = {
          customer_id: `CU${String(customers.length + 1).padStart(4, '0')}`,
          ...p,
          card_holder: card.card_holder.trim().toUpperCase(),
          card_number: paymentToken, // tokenized: the real number stays in the vault
          card_expiry: card.card_expiry,
          card_cvv: null, // never stored
        }
        customers.push(c)
      }
      for (const seg of h.segments) {
        const key = `${seg.flight_number}|${seg.flight_date}`
        const taken = takenBy.get(key) ?? []
        const seat = nextFreeSeat(seg, taken)
        takenBy.set(key, [...taken, seat])
        const row = {
          booking_id: `BK${100001 + bookings.length}`,
          pnr,
          passenger_name: p.full_name,
          passport: p.passport_number,
          card_last4: last4,
          flight_number: seg.flight_number,
          price: seg.price,
          travel_date: seg.flight_date,
          payment_status: 'paid',
          customer_id: c.customer_id,
          seat,
        }
        bookings.push(row)
        rows.push(row)
      }
    }
    vault.delete(paymentToken)
    holds.delete(holdId)
    return { pnr, rows, total, email: h.contact.email, last4 }
  },
}
