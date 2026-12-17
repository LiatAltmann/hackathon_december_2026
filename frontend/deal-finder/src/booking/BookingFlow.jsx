import { useState } from 'react'
import Icon from '../components/Icon.jsx'
import TravellersStep from './TravellersStep.jsx'
import PaymentStep from './PaymentStep.jsx'
import { ErrorBox, PrimaryButton } from './ui.jsx'
import { confirmBooking, holdDeal, submitTravellers, tokenizeCard } from '../api/bookingApi.js'
import { AIRLINES } from '../data/schedule.js'
import { hm, maskPassport, money, shortDate } from '../lib/format.js'

const STEPS = [
  ['travellers', 'Travellers'],
  ['payment', 'Payment'],
  ['review', 'Review'],
]

function Stepper({ step }) {
  const idx = STEPS.findIndex(([id]) => id === step)
  return (
    <ol className="flex items-center gap-2 text-[13px]">
      {STEPS.map(([id, label], i) => (
        <li key={id} className="flex items-center gap-2">
          <span className={`grid h-6 w-6 place-items-center rounded-full text-[12px] font-bold ${i < idx ? 'bg-save text-white' : i === idx ? 'bg-accent text-white' : 'bg-chip text-muted'}`}>
            {i < idx ? <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.6} /> : i + 1}
          </span>
          <span className={i === idx ? 'font-semibold text-ink' : 'text-muted'}>{label}</span>
          {i < STEPS.length - 1 && <span className="mx-1 h-px w-5 bg-line sm:w-8" />}
        </li>
      ))}
    </ol>
  )
}

function LegLine({ label, leg }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[14px]">
      <div className="min-w-0">
        <span className="font-semibold text-ink">{label}</span> <span className="text-muted">{shortDate(leg.date)}</span>
        <div className="truncate text-[12px] text-muted">
          {AIRLINES[leg.airline].name} {leg.legs.map((l) => l.flight).join(' + ')} · {leg.stops.length ? `${leg.stops.length} stop` : 'Nonstop'} · {hm(leg.totalMin)}
        </div>
      </div>
      <div className="shrink-0 font-semibold tabular-nums text-ink">
        {leg.dep} → {leg.arr}
        {leg.arrDayOffset > 0 && <sup className="text-[10px] text-accent">+{leg.arrDayOffset}</sup>}
      </div>
    </div>
  )
}

function TripSummary({ trip, travellers }) {
  return (
    <div className="rounded-3xl bg-sea p-5 text-sea-ink">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className="text-[28px] font-extrabold leading-tight">{trip.city}</div>
          <div className="text-[13px] opacity-85">
            {shortDate(trip.outbound.date)} → {shortDate(trip.inbound.date)} · {trip.nights} night{trip.nights > 1 ? 's' : ''}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[22px] font-extrabold tabular-nums">{money(trip.price * travellers)}</div>
          <div className="text-[12px] opacity-80">
            {travellers} × {money(trip.price)}
          </div>
        </div>
      </div>
      <div className="mt-4 space-y-2 rounded-2xl bg-card/70 p-3 text-ink">
        <LegLine label="Out" leg={trip.outbound} />
        <LegLine label="Back" leg={trip.inbound} />
      </div>
    </div>
  )
}

export default function BookingFlow({ trip: initialTrip, onBack, onNewSearch }) {
  const [step, setStep] = useState('travellers')
  const [trip, setTrip] = useState(initialTrip)
  const [hold, setHold] = useState(null)
  const [passengers, setPassengers] = useState([])
  const [contact, setContact] = useState(null)
  const [payment, setPayment] = useState(null)
  const [done, setDone] = useState(null)
  const [busy, setBusy] = useState(null) // status text while waiting
  const [error, setError] = useState(null)
  const [fieldErrors, setFieldErrors] = useState(null)
  const [notice, setNotice] = useState(null)

  const travellers = hold?.travellers ?? Math.max(1, passengers.length)

  async function guard(label, fn) {
    setBusy(label)
    setError(null)
    setFieldErrors(null)
    try {
      return await fn()
    } catch (e) {
      console.error(e)
      setError("We couldn't reach the booking system. Nothing was saved or charged. Please try again.")
      return null
    } finally {
      setBusy(null)
    }
  }

  async function onTravellers(people, c) {
    await guard('Holding your seats…', async () => {
      let h = hold
      if (!h || h.travellers !== people.length) {
        h = await holdDeal(trip, people.length)
        if (h.message) return setError(h.message)
        setHold(h)
        if (h.priceChanged) {
          setTrip(h.trip)
          setNotice(`The fare was updated to ${money(h.trip.price)} per traveller.`)
        }
      }
      setBusy('Checking traveller details…')
      const r = await submitTravellers(h.holdId, people, c)
      setPassengers(people)
      setContact(c)
      if (r.fieldErrors) setFieldErrors(r.fieldErrors)
      if (!r.ok) return setError(r.message)
      setStep('payment')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    })
  }

  async function onPayment(card) {
    const r = await guard('Securing your card in the payment vault…', () => tokenizeCard(card))
    if (!r) return false
    if (!r.token) {
      if (r.fieldErrors) setFieldErrors(r.fieldErrors)
      setError(r.message)
      return false
    }
    setPayment(r)
    setStep('review')
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return true
  }

  async function onConfirm() {
    const r = await guard('Saving booking to system…', () => confirmBooking(hold.holdId, payment.token))
    if (!r) return
    if (!r.pnr) {
      setError(r.message)
      if (r.needCard) {
        setPayment(null)
        setStep('payment')
      }
      return
    }
    setDone(r)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (done) {
    return (
      <section className="space-y-5 rise">
        <div className="overflow-hidden rounded-[28px] border border-line bg-card">
          <div className="flex items-center gap-3 bg-sea px-5 py-5 text-sea-ink sm:px-8">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-save text-white">
              <Icon name="check" className="h-6 w-6" strokeWidth={2.6} />
            </span>
            <div>
              <div className="text-[22px] font-extrabold">You're going to {trip.city}</div>
              <div className="text-[13px] opacity-85">Booking saved · payment status: paid</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 px-5 py-5 sm:px-8">
            <div>
              <div className="text-[12px] text-muted">Booking reference (PNR)</div>
              <div className="font-mono text-[30px] font-bold tracking-[0.2em] text-ink">{done.pnr}</div>
            </div>
            <div className="text-right">
              <div className="text-[12px] text-muted">Total paid</div>
              <div className="text-[22px] font-extrabold tabular-nums text-ink">{money(done.total)}</div>
              <div className="text-[12px] text-muted">Card •••• {done.last4}</div>
            </div>
          </div>
          <div className="overflow-x-auto border-t border-line px-5 py-4 sm:px-8">
            <table className="w-full text-left text-[14px]">
              <thead>
                <tr className="text-[12px] text-muted">
                  <th className="pb-2 font-medium">Traveller</th>
                  <th className="pb-2 font-medium">Flight</th>
                  <th className="pb-2 font-medium">Date</th>
                  <th className="pb-2 text-right font-medium">Seat</th>
                </tr>
              </thead>
              <tbody>
                {done.rows.map((r) => (
                  <tr key={r.booking_id} className="border-t border-line">
                    <td className="py-2 pr-2 text-ink">{r.passenger_name}</td>
                    <td className="py-2 pr-2 font-mono text-[13px] text-ink">{r.flight_number}</td>
                    <td className="py-2 pr-2 text-muted">{r.travel_date}</td>
                    <td className="py-2 text-right font-mono font-semibold text-ink">{r.seat}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[12px] text-muted">
              {done.rows.length} rows added to the bookings table ({done.rows[0].booking_id}–{done.rows[done.rows.length - 1].booking_id}). Confirmation sent (in demo) to {done.email}.
            </p>
          </div>
        </div>
        <button type="button" onClick={onNewSearch} className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-ink px-6 text-[15px] font-semibold text-land">
          Find another deal <Icon name="arrow" />
        </button>
      </section>
    )
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={step === 'travellers' ? onBack : () => { setError(null); setFieldErrors(null); setStep(step === 'review' ? 'payment' : 'travellers') }} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full pr-3 text-[14px] font-medium text-muted hover:text-ink">
          <Icon name="back" /> {step === 'travellers' ? 'Back to the deal' : 'Back'}
        </button>
        <Stepper step={step} />
      </div>

      <TripSummary trip={trip} travellers={travellers} />

      {notice && <p className="rounded-2xl bg-chip px-4 py-2 text-[13px] text-ink">{notice}</p>}
      {busy && (
        <p className="flex items-center gap-2 text-[13px] font-medium text-muted" role="status">
          <span className="spin inline-block h-3.5 w-3.5 rounded-full border-2 border-accent border-t-transparent" /> {busy}
        </p>
      )}

      <div className="rounded-[28px] border border-line bg-card p-5 sm:p-7 rise" key={step}>
        {step === 'travellers' && (
          <>
            <h2 className="mb-4 text-[22px] font-extrabold text-ink">Who's flying?</h2>
            <TravellersStep initial={{ passengers, contact }} travelDate={trip.inbound.flight_date} onSubmit={onTravellers} busy={!!busy} serverError={error} serverFieldErrors={fieldErrors} />
          </>
        )}
        {step === 'payment' && (
          <>
            <h2 className="mb-4 text-[22px] font-extrabold text-ink">Payment</h2>
            <PaymentStep total={trip.price * travellers} onSubmit={onPayment} busy={!!busy} serverError={error} serverFieldErrors={fieldErrors} />
          </>
        )}
        {step === 'review' && (
          <div className="space-y-5">
            <h2 className="text-[22px] font-extrabold text-ink">Check and confirm</h2>
            <div>
              <h3 className="mb-2 text-[13px] font-semibold text-ink">Travellers</h3>
              <ul className="divide-y divide-line rounded-2xl border border-line">
                {passengers.map((p) => (
                  <li key={p.passport_number} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[14px]">
                    <span className="flex items-center gap-2 text-ink">
                      <Icon name="user" className="h-4 w-4 text-muted" /> {p.full_name}
                    </span>
                    <span className="font-mono text-[12px] text-muted">Passport {maskPassport(p.passport_number.toUpperCase())}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[13px] text-muted">Confirmation to {contact?.email}</p>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-line px-4 py-3 text-[14px]">
              <span className="flex items-center gap-2 text-ink">
                <Icon name="lock" className="h-4 w-4 text-muted" /> {payment.brand} •••• {payment.last4}
              </span>
              <span className="text-muted">{payment.card_holder}</span>
            </div>
            <div className="flex items-baseline justify-between border-t border-line pt-4">
              <span className="text-[14px] text-muted">
                {travellers} × {money(trip.price)} round trip
              </span>
              <span className="text-[28px] font-extrabold tabular-nums text-ink">{money(trip.price * travellers)}</span>
            </div>
            <ErrorBox>{error}</ErrorBox>
            <PrimaryButton type="button" busy={!!busy} onClick={onConfirm} className="w-full">
              <Icon name="check" /> {error ? 'Try again' : `Confirm & book · ${money(trip.price * travellers)}`}
            </PrimaryButton>
          </div>
        )}
      </div>
    </section>
  )
}
