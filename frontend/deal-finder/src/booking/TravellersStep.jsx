import { useRef, useState } from 'react'
import { ErrorBox, Field, PrimaryButton, focusFirstError, inputCls } from './ui.jsx'
import { hasErrors, validateContact, validatePassenger } from '../lib/validation.js'
import { dmyToIso, isoToDMY } from '../lib/format.js'
import Icon from '../components/Icon.jsx'

// Columns of the project's `customers` table that a booking needs.
const EMPTY = { full_name: '', national_id: '', date_of_birth: '', nationality: '', passport_number: '', passport_country: '', passport_issue_date: '', passport_expiry_date: '' }

// Fake travellers for "Fill demo data" (not in the demo DB yet).
const DEMO = [
  { full_name: 'Maya Katz', national_id: '318273645', date_of_birth: '11-02-1990', nationality: 'Israeli', passport_number: 'P55512345', passport_country: 'Israel', passport_issue_date: '01-08-2022', passport_expiry_date: '31-07-2032' },
  { full_name: 'Yoni Katz', national_id: '318273652', date_of_birth: '04-10-1988', nationality: 'Israeli', passport_number: 'P55512346', passport_country: 'Israel', passport_issue_date: '01-08-2022', passport_expiry_date: '31-07-2032' },
  { full_name: 'Ella Katz', national_id: '330918274', date_of_birth: '20-07-2015', nationality: 'Israeli', passport_number: 'P55512347', passport_country: 'Israel', passport_issue_date: '15-01-2024', passport_expiry_date: '14-01-2029' },
  { full_name: 'Oliver Brown', national_id: '448812903', date_of_birth: '17-06-1979', nationality: 'British', passport_number: 'GB7781120', passport_country: 'UK', passport_issue_date: '22-03-2021', passport_expiry_date: '22-03-2031' },
  { full_name: 'Chloe Martin', national_id: '552109377', date_of_birth: '29-12-1995', nationality: 'French', passport_number: 'FR2290431', passport_country: 'France', passport_issue_date: '14-05-2023', passport_expiry_date: '13-05-2033' },
  { full_name: 'Marco Bianchi', national_id: '660031248', date_of_birth: '03-03-1983', nationality: 'Italian', passport_number: 'IT9031177', passport_country: 'Italy', passport_issue_date: '09-09-2020', passport_expiry_date: '08-09-2030' },
]

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function DateField({ label, value, onChange, error, max, min, hint }) {
  return (
    <Field label={label} error={error} hint={hint}>
      <input type="date" className={inputCls(error)} value={dmyToIso(value)} max={max} min={min} onChange={(e) => onChange(isoToDMY(e.target.value))} />
    </Field>
  )
}

export default function TravellersStep({ initial, travelDate, onSubmit, busy, serverError, serverFieldErrors }) {
  const [count, setCount] = useState(initial.passengers.length || 1)
  const [people, setPeople] = useState(() => (initial.passengers.length ? initial.passengers : [{ ...EMPTY }]))
  const [email, setEmail] = useState(initial.contact?.email ?? '')
  const [errors, setErrors] = useState({ passengers: [], contact: {} })
  const formRef = useRef(null)

  const shown = {
    passengers: people.map((_, i) => ({ ...(serverFieldErrors?.passengers?.[i] ?? {}), ...(errors.passengers[i] ?? {}) })),
    contact: { ...(serverFieldErrors?.contact ?? {}), ...errors.contact },
  }

  const setCountTo = (n) => {
    const k = Math.min(6, Math.max(1, n))
    setCount(k)
    setPeople((ps) => Array.from({ length: k }, (_, i) => ps[i] ?? { ...EMPTY }))
    setErrors({ passengers: [], contact: {} })
  }
  const set = (i, k, v) => {
    setPeople((ps) => ps.map((p, j) => (j === i ? { ...p, [k]: v } : p)))
    setErrors((e) => ({ ...e, passengers: e.passengers.map((pe, j) => (j === i ? { ...pe, [k]: undefined } : pe)) }))
  }

  const submit = (e) => {
    e.preventDefault()
    const pe = people.map((p) => validatePassenger(p, travelDate))
    const ce = validateContact({ email })
    if (pe.some(hasErrors) || hasErrors(ce)) {
      setErrors({ passengers: pe, contact: ce })
      return focusFirstError(formRef.current)
    }
    onSubmit(people, { email })
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[13px] font-medium text-ink">Travellers</div>
          <div className="text-[12px] text-muted">Up to 6 per booking</div>
        </div>
        <div className="inline-flex items-center rounded-full border border-line bg-card">
          <button type="button" aria-label="Fewer travellers" onClick={() => setCountTo(count - 1)} disabled={count <= 1} className="h-11 w-11 text-xl text-ink disabled:opacity-30">−</button>
          <span className="w-8 text-center text-[17px] font-semibold tabular-nums" aria-live="polite">{count}</span>
          <button type="button" aria-label="More travellers" onClick={() => setCountTo(count + 1)} disabled={count >= 6} className="h-11 w-11 text-xl text-ink disabled:opacity-30">+</button>
        </div>
      </div>

      {people.map((p, i) => {
        const er = shown.passengers[i]
        return (
          <fieldset key={i} className="rounded-2xl border border-line p-4">
            <legend className="px-1 text-[14px] font-semibold text-ink">Traveller {i + 1}</legend>
            <p className="mb-3 text-[12px] text-muted">Exactly as in the passport.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Full name" error={er.full_name} className="sm:col-span-2">
                <input className={inputCls(er.full_name)} autoComplete="name" placeholder="e.g. Alice Cohen" value={p.full_name} onChange={(e) => set(i, 'full_name', e.target.value)} />
              </Field>
              <Field label="National ID number" error={er.national_id}>
                <input className={inputCls(er.national_id)} inputMode="numeric" placeholder="9 digits" value={p.national_id} onChange={(e) => set(i, 'national_id', e.target.value.replace(/\D/g, ''))} />
              </Field>
              <DateField label="Date of birth" value={p.date_of_birth} max={today()} error={er.date_of_birth} onChange={(v) => set(i, 'date_of_birth', v)} />
              <Field label="Nationality" error={er.nationality}>
                <input className={inputCls(er.nationality)} list="nationalities" placeholder="e.g. Israeli" value={p.nationality} onChange={(e) => set(i, 'nationality', e.target.value)} />
              </Field>
              <Field label="Passport number" error={er.passport_number}>
                <input className={inputCls(er.passport_number, 'font-mono uppercase placeholder:normal-case placeholder:font-sans')} placeholder="e.g. P98765432" value={p.passport_number} onChange={(e) => set(i, 'passport_number', e.target.value.toUpperCase().replace(/\s/g, ''))} />
              </Field>
              <Field label="Passport issued by" error={er.passport_country}>
                <input className={inputCls(er.passport_country)} list="countries" placeholder="e.g. Israel" value={p.passport_country} onChange={(e) => set(i, 'passport_country', e.target.value)} />
              </Field>
              <DateField label="Passport issue date" value={p.passport_issue_date} max={today()} error={er.passport_issue_date} onChange={(v) => set(i, 'passport_issue_date', v)} />
              <DateField label="Passport expiry date" value={p.passport_expiry_date} min={today()} error={er.passport_expiry_date} hint={`Must be valid until you fly home (${travelDate})`} onChange={(v) => set(i, 'passport_expiry_date', v)} />
            </div>
          </fieldset>
        )
      })}

      <Field label="Email for the confirmation" error={shown.contact.email}>
        <input type="email" autoComplete="email" className={inputCls(shown.contact.email)} placeholder="you@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, contact: {} })) }} />
      </Field>

      <datalist id="nationalities">{['Israeli', 'British', 'French', 'Italian', 'American', 'German'].map((n) => <option key={n} value={n} />)}</datalist>
      <datalist id="countries">{['Israel', 'UK', 'France', 'Italy', 'USA', 'Germany'].map((n) => <option key={n} value={n} />)}</datalist>

      <ErrorBox>{serverError}</ErrorBox>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => { setPeople(people.map((_, i) => ({ ...DEMO[i % DEMO.length] }))); setEmail('maya.katz@example.com'); setErrors({ passengers: [], contact: {} }) }}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-brown hover:bg-chip"
        >
          <Icon name="spark" className="h-4 w-4" /> Fill demo data
        </button>
        <PrimaryButton busy={busy}>Continue to payment <Icon name="arrow" /></PrimaryButton>
      </div>
    </form>
  )
}
