/**
 * Field validation (same rules as the chat UI), used by the booking forms for
 * instant feedback and again by the mock booking service, like a real server would.
 * Each validator returns { fieldName: 'error message' }; empty = valid.
 */
import { parseDMY } from './format.js'

const today = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

const isBlank = (v) => v === undefined || v === null || String(v).trim() === ''

export function luhnValid(num) {
  const digits = String(num).replace(/\D/g, '')
  if (digits.length < 13 || digits.length > 19) return false
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i])
    if (i % 2 === 1) {
      d *= 2
      if (d > 9) d -= 9
    }
    sum += d
  }
  return sum % 10 === 0
}

export function validateSearch({ destination, date, passengers }) {
  const e = {}
  if (isBlank(destination)) e.destination = 'Please choose a destination'
  if (isBlank(date)) e.date = 'Please choose a date'
  else if (!parseDMY(date)) e.date = 'Invalid date'
  else if (parseDMY(date) < today()) e.date = 'This date has already passed'
  const n = Number(passengers)
  if (!Number.isInteger(n) || n < 1 || n > 6) e.passengers = 'You can book 1 to 6 passengers'
  return e
}

export function validatePassenger(p, travelDate) {
  const e = {}
  if (isBlank(p.full_name)) e.full_name = 'Required'
  else if (!/^[A-Za-z][A-Za-z' -]+[A-Za-z]$/.test(p.full_name.trim()) || p.full_name.trim().split(/\s+/).length < 2)
    e.full_name = 'First and last name in Latin letters, as in the passport'

  if (isBlank(p.national_id)) e.national_id = 'Required'
  else if (!/^\d{5,12}$/.test(p.national_id)) e.national_id = 'Digits only (5–12)'

  const dob = parseDMY(p.date_of_birth)
  if (isBlank(p.date_of_birth)) e.date_of_birth = 'Required'
  else if (!dob || dob >= today()) e.date_of_birth = 'Invalid date of birth'

  if (isBlank(p.nationality)) e.nationality = 'Required'

  if (isBlank(p.passport_number)) e.passport_number = 'Required'
  else if (!/^[A-Za-z0-9]{6,9}$/.test(p.passport_number)) e.passport_number = '6–9 letters or digits'

  if (isBlank(p.passport_country)) e.passport_country = 'Required'

  const issue = parseDMY(p.passport_issue_date)
  const expiry = parseDMY(p.passport_expiry_date)
  const travel = parseDMY(travelDate)
  if (isBlank(p.passport_issue_date)) e.passport_issue_date = 'Required'
  else if (!issue || issue > today()) e.passport_issue_date = 'Invalid issue date'
  if (isBlank(p.passport_expiry_date)) e.passport_expiry_date = 'Required'
  else if (!expiry) e.passport_expiry_date = 'Invalid date'
  else if (issue && expiry <= issue) e.passport_expiry_date = 'Must be after the issue date'
  else if (travel && expiry <= travel) e.passport_expiry_date = 'Passport will not be valid on the travel date'
  return e
}

export function validateContact({ email }) {
  const e = {}
  if (isBlank(email)) e.email = 'Required'
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) e.email = 'Invalid email address'
  return e
}

export function validatePayment(c) {
  const e = {}
  if (isBlank(c.card_holder)) e.card_holder = 'Required'
  else if (!/^[A-Za-z][A-Za-z' -]+$/.test(c.card_holder.trim())) e.card_holder = 'As printed on the card (Latin letters)'

  if (isBlank(c.card_number)) e.card_number = 'Required'
  else if (!luhnValid(c.card_number)) e.card_number = 'Invalid card number'

  const m = /^(\d{2})\/(\d{2})$/.exec(c.card_expiry ?? '')
  if (isBlank(c.card_expiry)) e.card_expiry = 'Required'
  else if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) e.card_expiry = 'Use MM/YY'
  else {
    const endOfMonth = new Date(2000 + Number(m[2]), Number(m[1]), 0)
    if (endOfMonth < today()) e.card_expiry = 'This card has expired'
  }

  if (isBlank(c.card_cvv)) e.card_cvv = 'Required'
  else if (!/^\d{3,4}$/.test(c.card_cvv)) e.card_cvv = '3 or 4 digits'
  return e
}

export const hasErrors = (e) => Object.keys(e).length > 0
