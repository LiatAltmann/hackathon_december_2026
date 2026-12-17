/**
 * Demo copy of the project's database (flight-agent/db.py).
 * Same tables, same column names, same formats (dates are DD-MM-YYYY).
 * All people, IDs, passports and cards are FAKE demo data.
 *
 * In the browser demo this lives in memory only (it resets on reload). When the
 * real booking agent is connected, this file is no longer used.
 */

export const AIRLINE = { name: 'MeowAir', code: 'MM' }

// table: flights
export const flights = [
  { flight_number: 'MM101', departure: 'TLV', destination: 'LHR', departure_time: '10:00', arrival_time: '13:30', price: 450.0, duration: '5h 30m', notes: 'Direct morning flight. Purr-mium snacks included.', flight_date: '25-12-2026', total_seats: 180 },
  { flight_number: 'MM202', departure: 'TLV', destination: 'JFK', departure_time: '01:15', arrival_time: '06:15', price: 890.0, duration: '11h 00m', notes: 'Direct overnight flight to New York.', flight_date: '26-12-2026', total_seats: 246 },
  { flight_number: 'MM303', departure: 'TLV', destination: 'CDG', departure_time: '07:40', arrival_time: '11:45', price: 380.0, duration: '5h 05m', notes: 'Direct flight to Paris.', flight_date: '27-12-2026', total_seats: 168 },
  { flight_number: 'MM404', departure: 'TLV', destination: 'FCO', departure_time: '16:20', arrival_time: '19:05', price: 320.0, duration: '3h 45m', notes: 'Direct flight to Rome.', flight_date: '28-12-2026', total_seats: 150 },
  { flight_number: 'MM505', departure: 'LHR', destination: 'TLV', departure_time: '22:00', arrival_time: '05:00', price: 470.0, duration: '5h 00m', notes: 'Overnight return flight.', flight_date: '02-01-2027', total_seats: 210 },
]

// table: customers (card fields kept here only to mirror the schema)
export const customers = [
  { customer_id: 'CU0001', full_name: 'Alice Cohen', national_id: '034567818', date_of_birth: '14-03-1988', nationality: 'Israeli', passport_number: 'P98765432', passport_country: 'Israel', passport_issue_date: '10-06-2020', passport_expiry_date: '09-06-2030', card_holder: 'ALICE COHEN', card_number: '4242424242424242', card_expiry: '08/28', card_cvv: '123' },
  { customer_id: 'CU0002', full_name: 'Daniel Levi', national_id: '207185935', date_of_birth: '02-11-1975', nationality: 'Israeli', passport_number: 'P31415926', passport_country: 'Israel', passport_issue_date: '21-01-2019', passport_expiry_date: '20-01-2029', card_holder: 'DANIEL LEVI', card_number: '4111111111111111', card_expiry: '11/27', card_cvv: '456' },
  { customer_id: 'CU0003', full_name: 'Emma Smith', national_id: '312456700', date_of_birth: '30-07-1992', nationality: 'British', passport_number: 'GB5521873', passport_country: 'UK', passport_issue_date: '05-09-2022', passport_expiry_date: '05-09-2032', card_holder: 'EMMA SMITH', card_number: '5555555555554444', card_expiry: '03/29', card_cvv: '789' },
  { customer_id: 'CU0004', full_name: 'Lucas Dubois', national_id: '058932146', date_of_birth: '19-01-1985', nationality: 'French', passport_number: 'FR8834102', passport_country: 'France', passport_issue_date: '17-04-2021', passport_expiry_date: '16-04-2031', card_holder: 'LUCAS DUBOIS', card_number: '4000056655665556', card_expiry: '06/28', card_cvv: '321' },
  { customer_id: 'CU0005', full_name: 'Sofia Rossi', national_id: '129045688', date_of_birth: '08-05-1999', nationality: 'Italian', passport_number: 'IT4410987', passport_country: 'Italy', passport_issue_date: '12-12-2023', passport_expiry_date: '11-12-2033', card_holder: 'SOFIA ROSSI', card_number: '5105105105105100', card_expiry: '01/30', card_cvv: '654' },
  { customer_id: 'CU0006', full_name: 'Noa Mizrahi', national_id: '275610392', date_of_birth: '23-09-2001', nationality: 'Israeli', passport_number: 'P27182818', passport_country: 'Israel', passport_issue_date: '03-03-2024', passport_expiry_date: '02-03-2034', card_holder: 'NOA MIZRAHI', card_number: '6011111111111117', card_expiry: '09/29', card_cvv: '987' },
]

// table: bookings (links customers to flights; one row per passenger)
export const bookings = [
  { booking_id: 'BK100001', pnr: 'MEOW99', passenger_name: 'Alice Cohen', passport: 'P98765432', card_last4: '4242', flight_number: 'MM101', price: 450.0, travel_date: '25-12-2026', payment_status: 'paid', customer_id: 'CU0001', seat: '12A' },
  { booking_id: 'BK100002', pnr: 'PURR01', passenger_name: 'Alice Cohen', passport: 'P98765432', card_last4: '4242', flight_number: 'MM505', price: 470.0, travel_date: '02-01-2027', payment_status: 'paid', customer_id: 'CU0001', seat: '14C' },
  { booking_id: 'BK100003', pnr: 'PURR02', passenger_name: 'Daniel Levi', passport: 'P31415926', card_last4: '1111', flight_number: 'MM202', price: 890.0, travel_date: '26-12-2026', payment_status: 'paid', customer_id: 'CU0002', seat: '33F' },
  { booking_id: 'BK100004', pnr: 'PURR03', passenger_name: 'Emma Smith', passport: 'GB5521873', card_last4: '4444', flight_number: 'MM101', price: 450.0, travel_date: '25-12-2026', payment_status: 'paid', customer_id: 'CU0003', seat: '12B' },
  { booking_id: 'BK100005', pnr: 'PURR04', passenger_name: 'Lucas Dubois', passport: 'FR8834102', card_last4: '5556', flight_number: 'MM303', price: 380.0, travel_date: '27-12-2026', payment_status: 'pending', customer_id: 'CU0004', seat: '7D' },
  { booking_id: 'BK100006', pnr: 'PURR05', passenger_name: 'Sofia Rossi', passport: 'IT4410987', card_last4: '5100', flight_number: 'MM404', price: 320.0, travel_date: '28-12-2026', payment_status: 'paid', customer_id: 'CU0005', seat: '21E' },
  { booking_id: 'BK100007', pnr: 'PURR06', passenger_name: 'Noa Mizrahi', passport: 'P27182818', card_last4: '1117', flight_number: 'MM202', price: 890.0, travel_date: '26-12-2026', payment_status: 'paid', customer_id: 'CU0006', seat: '33E' },
]

export function seatsTaken(flightNumber, travelDate) {
  return bookings.filter((b) => b.flight_number === flightNumber && b.travel_date === travelDate).map((b) => b.seat)
}

export function seatsLeft(flight) {
  return flight.total_seats - seatsTaken(flight.flight_number, flight.flight_date).length
}

/** Add a flight row for a dated flight the deal finder offers, if the table doesn't have it. */
export function ensureFlight({ flight_number, departure, destination, departure_time, arrival_time, price, duration, flight_date }) {
  let f = flights.find((x) => x.flight_number === flight_number && x.flight_date === flight_date)
  if (!f) {
    f = { flight_number, departure, destination, departure_time, arrival_time, price, duration, notes: '', flight_date, total_seats: 180 }
    flights.push(f)
  }
  return f
}

/** Next free seat (rows of 6: A–F), same rule as the unique index on bookings. */
export function nextFreeSeat(flight, alsoTaken = []) {
  const taken = new Set([...seatsTaken(flight.flight_number, flight.flight_date), ...alsoTaken])
  const rows = Math.ceil(flight.total_seats / 6)
  for (let row = 5; row <= rows; row++) {
    for (const letter of 'ABCDEF') {
      const seat = `${row}${letter}`
      if (!taken.has(seat)) return seat
    }
  }
  return null
}
