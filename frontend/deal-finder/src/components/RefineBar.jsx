import Icon from './Icon.jsx'

function Chip({ active, onClick, children, icon }) {
  return (
    <button
      type="button"
      aria-pressed={active ?? undefined}
      onClick={onClick}
      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-4 text-[14px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        active ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-card text-ink hover:border-accent hover:text-accent'
      }`}
    >
      {icon && <Icon name={icon} className="h-4 w-4" />}
      {children}
    </button>
  )
}

/** Small chips that tweak the search and swap the recommendation. */
export default function RefineBar({ query, refine, onRefine, onClear }) {
  const isWeekend = query.tripType === 'weekend'
  const active = Object.keys(refine).some((k) => k !== 'pinTripId' && refine[k] && (!Array.isArray(refine[k]) || refine[k].length))
  return (
    <div>
      <div className="mb-2 text-[13px] font-semibold text-ink">Not quite right?</div>
      <div className="flex flex-wrap gap-2">
        <Chip icon="down" onClick={() => onRefine('cheaper')}>Find cheaper</Chip>
        <Chip icon="bolt" active={!!refine.nonstopOnly} onClick={() => onRefine('nonstop')}>Nonstop only</Chip>
        <Chip icon="calendar" onClick={() => onRefine(isWeekend ? 'week' : 'weekend')}>{isWeekend ? 'Make it a week' : 'Switch to a weekend'}</Chip>
        <Chip icon="swap" onClick={() => onRefine('elsewhere')}>Somewhere else</Chip>
        {active && (
          <Chip icon="x" onClick={onClear}>
            Clear tweaks
          </Chip>
        )}
      </div>
    </div>
  )
}
