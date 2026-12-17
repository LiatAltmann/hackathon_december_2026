import Icon from './Icon.jsx'
import RouteArc from './RouteArc.jsx'
import { AIRLINES, AIRPORTS } from '../data/schedule.js'
import { hm, money, shortDate } from '../lib/format.js'

function LegRow({ label, leg }) {
  const airline = AIRLINES[leg.airline]
  const stopText = leg.stops.length
    ? `${leg.stops.length} stop · ${leg.stops.map((s) => `${hm(s.layoverMin)} in ${AIRPORTS[s.airport].city}`).join(', ')}`
    : 'Nonstop'
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 py-4 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-center">
      <div className="order-1 flex items-center gap-2 text-[13px] text-muted sm:block">
        <span className="font-semibold text-ink">{label}</span>
        <span className="sm:mt-0.5 sm:block">{shortDate(leg.date)}</span>
      </div>
      <div className="order-3 col-span-2 flex min-w-0 items-center gap-3 sm:order-2 sm:col-span-1">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[11px] font-bold text-white" style={{ background: airline.color }}>
          {leg.airline}
        </span>
        <div className="min-w-0">
          <div className="text-[17px] font-semibold tabular-nums text-ink">
            {leg.dep} <span className="text-muted">{leg.from}</span>
            <span className="mx-1.5 text-muted">→</span>
            {leg.arr}
            {leg.arrDayOffset > 0 && <sup className="ml-0.5 text-[11px] text-accent">+{leg.arrDayOffset}</sup>} <span className="text-muted">{leg.to}</span>
          </div>
          <div className="truncate text-[13px] text-muted">
            {airline.name} · {leg.legs.map((l) => l.flight).join(' + ')}
          </div>
        </div>
      </div>
      <div className="order-2 text-right text-[13px] sm:order-3">
        <div className="font-medium text-ink">{hm(leg.totalMin)}</div>
        <div className={leg.stops.length ? 'text-brown' : 'text-save'}>{stopText}</div>
      </div>
    </div>
  )
}

export default function DealHero({ trip, stats, preferenceLabel, onContinue }) {
  const stopCodes = trip.outbound.stops.map((s) => s.airport)

  return (
    <article className="overflow-hidden rounded-[28px] border border-line bg-card shadow-[0_24px_60px_-36px_rgba(19,36,46,.45)] rise">
      {/* top band: where + price */}
      <div className="bg-sea px-5 pb-5 pt-5 text-sea-ink sm:px-8 sm:pt-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
            <Icon name="spark" className="h-4 w-4" /> The deal picked for you
          </span>
          <span className="text-[13px] opacity-80">{preferenceLabel}</span>
        </div>
        <div className="mt-3 grid grid-cols-1 items-end gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
          <div className="min-w-0">
            <h2 className="text-[44px] font-extrabold leading-[1.02] tracking-tight sm:text-[56px]">{trip.city}</h2>
            <div className="mt-1 text-[15px] opacity-85">
              {shortDate(trip.outbound.date)} → {shortDate(trip.inbound.date)} · {trip.nights} night{trip.nights > 1 ? 's' : ''}
            </div>
          </div>
          <RouteArc from="TLV" to={trip.destination} stops={stopCodes} className="w-full max-w-[260px] sm:max-w-[300px] sm:justify-self-end" />
        </div>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-[14px] font-semibold text-white">
            <Icon name="check" className="h-4 w-4 shrink-0" />
            <span className="min-w-0">{trip.badge}</span>
          </span>
          <div className="ml-auto text-right">
            <div className="text-[40px] font-extrabold leading-none tabular-nums">{money(trip.price)}</div>
            <div className="mt-1 text-[13px] opacity-80">round trip, per traveller</div>
          </div>
        </div>
      </div>

      {/* flights */}
      <div className="divide-y divide-line px-5 sm:px-8">
        <LegRow label="Outbound" leg={trip.outbound} />
        <LegRow label="Return" leg={trip.inbound} />
      </div>

      {/* why */}
      <div className="border-t border-line px-5 py-5 sm:px-8">
        <h3 className="text-[13px] font-semibold text-ink">Why this one</h3>
        <ul className="mt-2 space-y-1.5">
          {trip.reasons.map((r) => (
            <li key={r} className="flex items-start gap-2 text-[15px] text-ink">
              <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-save" />
              {r}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] text-muted">
          Picked from {stats.combinations.toLocaleString('en-US')} flight combinations over {stats.dates} departure date{stats.dates > 1 ? 's' : ''}
          {stats.destinations > 1 ? ` and ${stats.destinations} cities` : ''}. {trip.averageLabel}: {money(trip.averagePrice)}.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4 sm:px-8">
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-ink px-6 text-[15px] font-semibold text-land transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          Continue with this deal <Icon name="arrow" />
        </button>
        <p className="text-[13px] text-muted">Next: traveller details and payment</p>
      </div>
    </article>
  )
}
