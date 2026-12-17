import { useRef, useState } from 'react'
import StartScreen from './components/StartScreen.jsx'
import LoadingState from './components/LoadingState.jsx'
import DealHero from './components/DealHero.jsx'
import AlternativeCard from './components/AlternativeCard.jsx'
import RefineBar from './components/RefineBar.jsx'
import PreferenceToggle, { PREFERENCES } from './components/PreferenceToggle.jsx'
import Icon from './components/Icon.jsx'
import { findDeal } from './api/dealsApi.js'
import BookingFlow from './booking/BookingFlow.jsx'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function Header({ onHome, showNew }) {
  return (
    <header className="sticky top-0 z-10 border-b border-line/70 bg-land/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-5">
        <button type="button" onClick={onHome} className="flex items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
            <rect width="32" height="32" rx="9" fill="var(--accent)" />
            <path d="M7 21c6-10 12-10 18 0" stroke="white" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            <circle cx="7" cy="21" r="2.2" fill="white" />
            <circle cx="25" cy="21" r="2.2" fill="white" />
          </svg>
          <span className="whitespace-nowrap text-[15px] font-bold text-ink">MeowAir <span className="font-medium text-muted">Deal finder</span></span>
          <span className="hidden rounded-full bg-chip px-2 py-0.5 text-[11px] font-medium text-muted sm:inline">Demo data</span>
        </button>
        {showNew && (
          <button type="button" onClick={onHome} className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[14px] font-medium text-ink hover:bg-chip focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <Icon name="pencil" /> New search
          </button>
        )}
      </div>
    </header>
  )
}

export default function App() {
  const [phase, setPhase] = useState('start') // start | loading | result | booking
  const [text, setText] = useState('')
  const [preference, setPreference] = useState('balanced')
  const [refine, setRefine] = useState({})
  const [result, setResult] = useState(null)
  const [statusLine, setStatusLine] = useState({ line: '', done: false })
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)
  const runId = useRef(0)

  /** Full search with the "finding the deal" moment (1–2 s). */
  async function search(value, pref = preference) {
    const id = ++runId.current
    setText(value)
    setRefine({})
    setNotice(null)
    setPhase('loading')
    setStatusLine({ line: 'Reading your dates…', done: false })
    try {
      const [res] = await Promise.all([findDeal({ text: value, preference: pref, refine: {} }), sleep(450)])
      if (id !== runId.current) return
      const steps = res.empty
        ? [['Scanning date windows…', 450]]
        : [
            [`Scanning ${res.stats.dates} date window${res.stats.dates > 1 ? 's' : ''}…`, 450],
            [`Comparing ${res.stats.combinations.toLocaleString('en-US')} combinations…`, 500],
          ]
      for (const [line, ms] of steps) {
        setStatusLine({ line, done: false })
        await sleep(ms)
        if (id !== runId.current) return
      }
      if (!res.empty) {
        setStatusLine({ line: 'Best deal found', done: true })
        await sleep(400)
        if (id !== runId.current) return
      }
      setResult(res)
      setPhase('result')
    } catch (e) {
      console.error(e)
      if (id !== runId.current) return
      setResult(null)
      setNotice("We couldn't load flight data. Please try again.")
      setPhase('result')
    }
  }

  /** Quick re-rank on the result screen (refine chips, preference, alternatives). */
  async function update(nextRefine, nextPref = preference, { keepOnEmpty = false } = {}) {
    const id = ++runId.current
    setBusy(true)
    setNotice(null)
    try {
      const [res] = await Promise.all([findDeal({ text, preference: nextPref, refine: nextRefine }), sleep(550)])
      if (id !== runId.current) return
      if (res.empty && keepOnEmpty) {
        setNotice(res.message)
      } else {
        setRefine(nextRefine)
        setPreference(nextPref)
        setResult(res)
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } catch (e) {
      console.error(e)
      setNotice("Something went wrong while updating. Please try again.")
    } finally {
      if (id === runId.current) setBusy(false)
    }
  }

  function onRefine(kind) {
    const base = { ...refine, pinTripId: undefined, maxPrice: undefined }
    const top = result?.top
    if (kind === 'cheaper' && top) return update({ ...base, maxPrice: top.price - 1 }, preference, { keepOnEmpty: true })
    if (kind === 'nonstop') return update({ ...base, nonstopOnly: !refine.nonstopOnly })
    if (kind === 'weekend' || kind === 'week') return update({ ...base, tripType: kind })
    if (kind === 'elsewhere' && top) return update({ ...base, excludeDestinations: [...(refine.excludeDestinations ?? []), top.destination] })
  }

  const goHome = () => {
    runId.current++
    setPhase('start')
    setBusy(false)
    setNotice(null)
  }

  const prefLabel = PREFERENCES.find((p) => p.id === preference)?.label

  return (
    <div className="min-h-dvh">
      <Header onHome={goHome} showNew={phase === 'result' || phase === 'booking'} />

      {phase === 'start' && (
        <StartScreen text={text} setText={setText} preference={preference} setPreference={setPreference} onSubmit={(v) => search(v)} />
      )}

      {phase === 'loading' && <LoadingState line={statusLine.line} done={statusLine.done} />}

      {phase === 'booking' && result?.top && (
        <main className="mx-auto w-full max-w-3xl px-5 pb-20 pt-6">
          <BookingFlow trip={result.top} onBack={() => setPhase('result')} onNewSearch={goHome} />
        </main>
      )}

      {phase === 'result' && (
        <main className="mx-auto w-full max-w-3xl px-5 pb-20 pt-6">
          {/* what we understood */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[13px] text-muted">“{text}”</span>
              {result?.query?.summary.map((s) => (
                <span key={s} className="rounded-full bg-chip px-2.5 py-1 text-[12px] font-medium text-ink">{s}</span>
              ))}
            </div>
            <PreferenceToggle size="sm" value={preference} onChange={(p) => update({ ...refine, pinTripId: undefined, maxPrice: undefined }, p)} />
          </div>

          {busy && (
            <div className="mb-3 flex items-center gap-2 text-[13px] font-medium text-muted" role="status">
              <span className="spin inline-block h-3.5 w-3.5 rounded-full border-2 border-accent border-t-transparent" /> Re-ranking your options…
            </div>
          )}

          {notice && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl border border-line bg-card px-4 py-3 text-[14px] text-ink rise" role="alert">
              <Icon name="info" className="mt-0.5 h-4 w-4 shrink-0 text-brown" />
              <span className="flex-1">{notice}</span>
              <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss" className="text-muted hover:text-ink">
                <Icon name="x" />
              </button>
            </div>
          )}

          {result && !result.empty && (
            <div className={`transition-opacity ${busy ? 'opacity-50' : ''}`}>
              <DealHero
                key={result.top.id}
                trip={result.top}
                stats={result.stats}
                preferenceLabel={`Optimised for: ${prefLabel}`}
                onContinue={() => {
                  setPhase('booking')
                  window.scrollTo({ top: 0 })
                }}
              />

              {result.alternatives.length > 0 && (
                <section className="mt-6">
                  <h3 className="mb-2 text-[13px] font-semibold text-ink">Also worth a look</h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {result.alternatives.map((a, i) => (
                      <AlternativeCard key={a.trip.id} alt={a} index={i} onPick={() => update({ ...refine, maxPrice: undefined, pinTripId: a.trip.id })} />
                    ))}
                  </div>
                </section>
              )}

              <section className="mt-8">
                <RefineBar query={result.query} refine={refine} onRefine={onRefine} onClear={() => update({})} />
              </section>
            </div>
          )}

          {result?.empty && (
            <div className="rounded-[28px] border border-line bg-card p-8 text-center rise">
              <p className="text-[17px] font-semibold text-ink">No deal in this window</p>
              <p className="mt-2 text-[15px] text-muted">{result.message}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {Object.keys(refine).length > 0 && (
                  <button type="button" onClick={() => update({})} className="min-h-[44px] rounded-full bg-accent px-5 text-[14px] font-semibold text-white">
                    Clear tweaks
                  </button>
                )}
                <button type="button" onClick={goHome} className="min-h-[44px] rounded-full border border-line px-5 text-[14px] font-semibold text-ink">
                  Change dates
                </button>
              </div>
            </div>
          )}

          {!result && notice && (
            <button type="button" onClick={() => search(text)} className="min-h-[44px] rounded-full bg-accent px-5 text-[14px] font-semibold text-white">
              Try again
            </button>
          )}

          <p className="mt-10 text-center text-[12px] text-muted">
            Demo fares built on the project's MeowAir routes from Tel Aviv. Partner airlines and prices are illustrative.
          </p>
        </main>
      )}
    </div>
  )
}
