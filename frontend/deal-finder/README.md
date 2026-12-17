# Flight deal finder (UI only, mock data)

A calm, recommendation-style flight UI: the user says roughly when they want
to fly, picks **Cheapest / Balanced / Most convenient**, and gets **one curated
deal** with a short "why this one", two alternatives and quick refine chips.
No classic search form, no long result table.

Built with React + Tailwind (Vite). Runs fully on mock data.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static files in dist/
```

## Where to plug in a real flight API

**`src/api/dealsApi.js` → `findDeal(request)`** is the only function the UI
calls for flight data. Replace its body with a call to your backend and return
the same shape:

```js
export async function findDeal(request) {
  const res = await fetch('/api/deals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) })
  return res.json()
}
```

Request:

```js
{
  text: 'Weekend next month',               // the user's own words
  preference: 'cheapest' | 'balanced' | 'convenient',
  refine: { nonstopOnly, maxPrice, tripType: 'weekend' | 'week', excludeDestinations: ['FCO'], pinTripId }
}
```

Response: `{ query, top, alternatives, stats }` or `{ empty: true, message, query }`.

* `query.summary`: short labels of what was understood ("Weekend trip", "January 2027", ...)
* `top`: one trip: `city, destination, nights, price, outbound, inbound, badge, reasons[], averagePrice, averageLabel`
* `outbound` / `inbound`: `date, dep, arr, arrDayOffset, totalMin, airline, stops[{airport, layoverMin}], legs[{flight, from, to, dep, arr}]`
* `alternatives`: up to 2 of `{ label, detail, tone: 'save' | 'cost', trip }`
* `stats`: `{ combinations, dates, destinations }` (shown in the loading lines and under "Why this one")

## Booking flow (connected to the project)

"Continue with this deal" opens a short booking flow: **Travellers → Payment →
Review → Confirmation**. It uses the project's database model
(`flight-agent/db.py`):

* Traveller fields = columns of `customers` (full name, national ID, date of
  birth, nationality, passport number / country / issue / expiry), dates in
  `DD-MM-YYYY`, plus an email for the confirmation (db.py has no email column yet).
* Confirming writes one `bookings` row per traveller per flight segment, with a
  shared `pnr`, `booking_id` like `BK100008`, a `seat` (sold once per flight per
  date), `card_last4` and `payment_status: paid`. New travellers become
  `customers` rows; the card is stored only as a token, CVV never.
* The exact dated flights from db.py keep their DB prices
  (e.g. MM101 on 25-12-2026 = $450). Other dates get a flights row added on booking.

All of it goes through **`src/api/bookingApi.js`**:

| call | real endpoint when `VITE_BOOKING_API_URL` is set |
|---|---|
| `holdDeal(trip, travellers)` | `POST /hold` `{ tripId, travellers }` |
| `submitTravellers(holdId, passengers, contact)` | `POST /travellers` |
| `tokenizeCard(card)` | `POST /tokenize` (payment vault only) |
| `confirmBooking(holdId, paymentToken)` | `POST /confirm` |

Checks the mock booking service applies, mirroring the project's security layers:

* **Card tokenization**: the full card goes only to the vault; the agent and
  the bookings table get a token and the last 4 digits.
* **Rate limit**: 3 declined cards in a row lock payments for 60 seconds.
* **Transaction rules**: the price is recomputed on the server side (never
  trusted from the page) and orders above $6,000 are held for a manual check.
* **Identity check**: a national ID already on file must match the same passport.
* **No double booking**: the same passport can't hold two seats on one flight.
* Passport numbers are masked on the review screen.

Demo cards: `4242 4242 4242 4242` works, `4000 0000 0000 0002` is declined,
`4000 0000 0000 0119` makes saving fail (retry).

## Mock data

`src/data/schedule.js` builds on the project's own flights from
`flight-agent/db.py`: MeowAir MM101 (TLV→LHR), MM202 (TLV→JFK), MM303 (TLV→CDG),
MM404 (TLV→FCO) and MM505 (LHR→TLV), with the same times, durations and base
prices. Return flights MM203 / MM304 / MM405 and two partner airlines with one
stop (Skylark Air via Athens, Bosporus Wings via Istanbul) are invented so
there is something to compare. Prices vary by season, weekday and a stable
per-date wobble, so the same date always shows the same fare.

`src/lib/intent.js` turns the free text into a date window and trip length
(weekend, long weekend, N days/nights, a week, month names, next month,
seasons, holidays, "soon", city names, "nonstop", "cheapest"). A real backend or
an LLM can take this over.

## How the pick is made (mock)

* **Cheapest**: lowest total fare.
* **Most convenient**: least "hassle" (travel time, stops, long layovers, red-eye hours).
* **Balanced**: fare compared with the usual fare to the same city, plus extra
  hassle, plus how much of a short trip is spent travelling.

The badge and reasons are computed from the data (for example "13% below the
usual nonstop fare to Rome", "Short layovers", "Leaves Friday, home Sunday").

## Structure

```
src/
  api/dealsApi.js           findDeal(): the data layer (mock today)
  data/schedule.js          mock flights, based on the project's MeowAir routes
  lib/intent.js             loose text -> date window, trip length, cities
  lib/format.js             money, dates, durations
  components/
    StartScreen.jsx         intent input, example chips, preference toggle, map strip
    LoadingState.jsx        "Scanning date windows..." moment
    DealHero.jsx            the deal picked for you
    AlternativeCard.jsx     the two smaller alternatives
    RefineBar.jsx           Find cheaper / Nonstop only / Weekend or week / Somewhere else
    PreferenceToggle.jsx, RouteArc.jsx, Icon.jsx
  App.jsx                   screen flow and state
```
