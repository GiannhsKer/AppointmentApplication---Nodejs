// Opening hours, holidays, booking window and slot generation. Every booking rule lives here
// so the public booking page and the admin reschedule modal can never disagree.
const Holidays = require('date-holidays')

const TIME_ZONE = 'Europe/Athens'
const SLOT_MINUTES = 20

// Keyed by JS weekday (0 = Sunday). Missing day = closed.
const WORKING_HOURS = {
  2: [['10:00', '14:30'], ['17:30', '21:00']],
  3: [['10:00', '14:30'], ['17:30', '21:00']],
  4: [['10:00', '14:30'], ['17:30', '21:00']],
  5: [['10:00', '14:30'], ['17:30', '21:00']],
  6: [['10:00', '18:00']]
}

const pad = (n) => String(n).padStart(2, '0')
const toKey = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`

// Greek public holidays (incl. the Orthodox-Easter-based ones) from the date-holidays library,
// cached per year as { 'YYYY-MM-DD': name }. Observances (e.g. Mother's Day) are ignored.
const greekHolidays = new Holidays('GR', { languages: ['el'], timezone: TIME_ZONE })
const holidayCache = new Map()

const holidaysOfYear = (year) => {
  if (!holidayCache.has(year)) {
    const map = {}
    for (const h of greekHolidays.getHolidays(year)) {
      if (h.type === 'public') map[h.date.slice(0, 10)] = h.name
    }
    holidayCache.set(year, map)
  }
  return holidayCache.get(year)
}

const holidayName = (dateKey) => holidaysOfYear(Number(dateKey.slice(0, 4)))[dateKey] || null

// Offset (ms) of Athens local time from UTC at a given instant.
const athensOffset = (instant) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
  }).formatToParts(instant).reduce((acc, p) => ({ ...acc, [p.type]: Number(p.value) }), {})
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000
}

// Athens wall-clock time -> real instant.
const athensToDate = (dateKey, time) => {
  const [y, m, d] = dateKey.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  const guess = Date.UTC(y, m - 1, d, hh, mm)
  const first = guess - athensOffset(new Date(guess))
  return new Date(guess - athensOffset(new Date(first)))
}

// Instant -> Athens date as 'YYYY-MM-DD'.
const athensDateKey = (instant) => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(instant)
const athensToday = () => athensDateKey(new Date())

const addDays = (dateKey, days) => {
  const [y, m, d] = dateKey.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return toKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

const weekday = (dateKey) => {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

// Customers can book the current week and the following one (weeks run Monday-Sunday).
// Returns { first: Monday of this week, last: Sunday of next week }.
const bookingWindow = () => {
  const today = athensToday()
  const monday = addDays(today, -((weekday(today) + 6) % 7))
  return { first: monday, last: addDays(monday, 13) }
}

// All slot start times ('HH:MM') of a day according to the opening hours.
const slotTimes = (dateKey) => {
  const times = []
  for (const [open, close] of WORKING_HOURS[weekday(dateKey)] || []) {
    const [oh, om] = open.split(':').map(Number)
    const [ch, cm] = close.split(':').map(Number)
    for (let t = oh * 60 + om; t + SLOT_MINUTES <= ch * 60 + cm; t += SLOT_MINUTES) {
      times.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`)
    }
  }
  return times
}

// Why a day cannot be booked, or null when it is open.
// `blocked` maps 'YYYY-MM-DD' -> reason for days the admin closed manually.
const closedReason = (dateKey, blocked = {}) => {
  if (dateKey in blocked) return blocked[dateKey] || 'Κλειστά'
  const holiday = holidayName(dateKey)
  if (holiday) return holiday
  if (!WORKING_HOURS[weekday(dateKey)]) return 'Κλειστά'
  return null
}

// Is `instant` the exact start of a slot on an open day? Returns its date key or null.
const validSlotDateKey = (instant, blocked = {}) => {
  const dateKey = athensDateKey(instant)
  if (closedReason(dateKey, blocked)) return null
  const match = slotTimes(dateKey).some((t) => athensToDate(dateKey, t).getTime() === instant.getTime())
  return match ? dateKey : null
}

const isDateKey = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`))

module.exports = {
  SLOT_MINUTES,
  athensToDate,
  athensDateKey,
  athensToday,
  addDays,
  bookingWindow,
  slotTimes,
  closedReason,
  validSlotDateKey,
  isDateKey
}
