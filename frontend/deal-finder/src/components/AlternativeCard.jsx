import Icon from './Icon.jsx'
import { dateRange, money } from '../lib/format.js'

export default function AlternativeCard({ alt, onPick, index }) {
  const { trip } = alt
  return (
    <button
      type="button"
      onClick={onPick}
      style={{ animationDelay: `${120 + index * 80}ms` }}
      className="group flex w-full flex-col rounded-2xl border border-line bg-card p-4 text-left transition hover:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rise"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-brown">{alt.label}</span>
        <Icon name="swap" className="h-4 w-4 text-muted transition group-hover:text-accent" />
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-[17px] font-bold text-ink">{trip.city}</div>
          <div className="text-[13px] text-muted">
            {dateRange(trip.outbound.date, trip.inbound.date)} · {trip.nights} night{trip.nights > 1 ? 's' : ''}
          </div>
        </div>
        <div className="text-[22px] font-extrabold tabular-nums text-ink">{money(trip.price)}</div>
      </div>
      <div className={`mt-2 text-[13px] font-medium ${alt.tone === 'save' ? 'text-save' : 'text-muted'}`}>{alt.detail}</div>
    </button>
  )
}
