import { useRef, useState } from 'react'
import { ErrorBox, Field, PrimaryButton, focusFirstError, inputCls } from './ui.jsx'
import { hasErrors, validatePayment } from '../lib/validation.js'
import { money } from '../lib/format.js'
import Icon from '../components/Icon.jsx'

const EMPTY = { card_holder: '', card_number: '', card_expiry: '', card_cvv: '' }
const fmtCard = (v) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim()
const fmtExpiry = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 4)
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d
}
const TEST_CARDS = [
  ['4242 4242 4242 4242', 'works'],
  ['4000 0000 0000 0002', 'declined'],
  ['4000 0000 0000 0119', 'saving fails'],
]

export default function PaymentStep({ total, onSubmit, busy, serverError, serverFieldErrors }) {
  const [card, setCard] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const formRef = useRef(null)
  const shown = { ...(serverFieldErrors ?? {}), ...errors }
  const set = (k, v) => {
    setCard((c) => ({ ...c, [k]: v }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const v = validatePayment(card)
    if (hasErrors(v)) {
      setErrors(v)
      return focusFirstError(formRef.current)
    }
    const ok = await onSubmit({ ...card, card_number: card.card_number.replace(/\D/g, '') })
    if (ok) setCard(EMPTY) // don't keep the card number on screen
    else setCard((c) => ({ ...c, card_cvv: '' }))
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate autoComplete="off" className="space-y-5">
      <div className="flex items-center justify-between rounded-2xl bg-chip px-4 py-3">
        <span className="text-[14px] text-muted">Total to pay</span>
        <span className="text-[22px] font-extrabold tabular-nums text-ink">{money(total)}</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name on card" error={shown.card_holder} className="col-span-2">
          <input className={inputCls(shown.card_holder, 'uppercase placeholder:normal-case')} placeholder="As printed on the card" value={card.card_holder} onChange={(e) => set('card_holder', e.target.value)} />
        </Field>
        <Field label="Card number" error={shown.card_number} className="col-span-2">
          <input className={inputCls(shown.card_number, 'font-mono tracking-wide')} inputMode="numeric" placeholder="1234 5678 9012 3456" value={fmtCard(card.card_number)} onChange={(e) => set('card_number', e.target.value)} />
        </Field>
        <Field label="Expiry (MM/YY)" error={shown.card_expiry}>
          <input className={inputCls(shown.card_expiry, 'font-mono')} inputMode="numeric" placeholder="08/28" value={card.card_expiry} onChange={(e) => set('card_expiry', fmtExpiry(e.target.value))} />
        </Field>
        <Field label="CVV" error={shown.card_cvv}>
          <input type="password" className={inputCls(shown.card_cvv, 'font-mono')} inputMode="numeric" maxLength={4} placeholder="•••" value={card.card_cvv} onChange={(e) => set('card_cvv', e.target.value.replace(/\D/g, ''))} />
        </Field>
      </div>
      <p className="flex items-start gap-2 text-[13px] text-muted">
        <Icon name="lock" className="mt-0.5 h-4 w-4 shrink-0" />
        Your card goes straight to a separate payment vault and comes back as a token. The booking agent only sees the last 4 digits.
      </p>

      <ErrorBox>{serverError}</ErrorBox>

      <details className="rounded-2xl border border-line px-4 py-3 text-[13px] text-muted">
        <summary className="cursor-pointer font-medium text-ink">Demo test cards</summary>
        <ul className="mt-2 space-y-1">
          {TEST_CARDS.map(([n, note]) => (
            <li key={n} className="flex items-center justify-between gap-2">
              <button type="button" className="font-mono text-ink underline decoration-dotted underline-offset-2" onClick={() => setCard({ card_holder: 'MAYA KATZ', card_number: n.replace(/\s/g, ''), card_expiry: '08/28', card_cvv: '123' })}>{n}</button>
              <span>{note}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2">Three declines in a row lock payments for a minute (rate limit).</p>
      </details>

      <div className="flex justify-end">
        <PrimaryButton busy={busy}>Review booking <Icon name="arrow" /></PrimaryButton>
      </div>
    </form>
  )
}
