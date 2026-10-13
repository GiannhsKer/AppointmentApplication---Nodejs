require('dotenv').config();
const express = require('express')
const router = express.Router()
const Appointment = require('./models/Appointment')
const BlockedDay = require('./models/BlockedDay')
const { requireAdmin, isAdminRequest } = require('./authentication')

const {
  SLOT_MINUTES, athensToDate, athensDateKey, athensToday, addDays, bookingWindow,
  slotTimes, closedReason, validSlotDateKey, isDateKey
} = require('./schedule')
const {
  trialEnabled, clientOrigin, paymentReturnUrl, paymentsConfigured, createOrder, retrieveOrder, isPaid, isDead, verifyWebhookSignature
} = require('./payments')

const getAllAppointments = async (req, res, next) => {
  try {
    // Unpaid (pending) bookings are not shown to the admin.
    const appointments = await Appointment.find({ status: { $ne: 'pending' } })
    res.status(200).json(appointments)
  } catch (error) {
    next(error)
  }
}

const postAppointment = async (req, res, next) => {
  try {
    const { name, phone, date } = req.body

    const appointment = new Appointment({ name, phone, date })
    const savedAppointment = await appointment.save()
    res.status(201).json(savedAppointment)
  } catch (error) {
    next(error)
  }
}

const getAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.status(200).json(appointment);
  } catch (error) {
    next(error)
  }
}

const deleteAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findByIdAndDelete(req.params.id)

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.status(204).send()
  } catch (error) {
    next(error)
  }
}

const updateAppointment = async (req, res, next) => {
  try {
    const { date } = req.body

    if (date == undefined) {
      return res.status(400).json({ message: 'No fields provided to update' })
    }

    await releaseExpiredHold(date)
    const appointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      { date },
      { returnDocument: 'after', runValidators: true }
    )

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' })
    }

    res.status(200).json({ message: 'Appointment updated successfully', appointment, statusCode: 200 })

  } catch (error) {
    next(error)
  }
}

// { 'YYYY-MM-DD': reason } for admin-blocked days in [from, to].
const blockedDaysBetween = async (from, to) => {
  const days = await BlockedDay.find({ date: { $gte: from, $lte: to } })
  return Object.fromEntries(days.map((d) => [d.date, d.reason || '']))
}

// Admin: upcoming blocked days.
const getBlockedDays = async (req, res, next) => {
  try {
    const days = await BlockedDay.find({ date: { $gte: athensToday() } }).sort('date')
    res.status(200).json(days)
  } catch (error) {
    next(error)
  }
}

// Admin: close a day. Existing appointments on it are kept; their count is returned so the UI can warn.
const blockDay = async (req, res, next) => {
  try {
    const { date } = req.body
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : ''

    if (!isDateKey(date) || date < athensToday()) {
      return res.status(400).json({ error: 'Provide a valid future date (YYYY-MM-DD)', statusCode: 400 })
    }

    const blockedDay = await BlockedDay.findOneAndUpdate(
      { date },
      { date, reason },
      { upsert: true, returnDocument: 'after', runValidators: true }
    )
    const appointmentsOnDay = await Appointment.countDocuments({
      date: { $gte: athensToDate(date, '00:00'), $lt: athensToDate(addDays(date, 1), '00:00') },
      status: { $ne: 'pending' }
    })
    res.status(201).json({ blockedDay, appointmentsOnDay, statusCode: 201 })
  } catch (error) {
    next(error)
  }
}

// Admin: reopen a blocked day.
const unblockDay = async (req, res, next) => {
  try {
    const result = await BlockedDay.findOneAndDelete({ date: req.params.date })
    if (!result) {
      return res.status(404).json({ error: 'Blocked day not found', statusCode: 404 })
    }
    res.status(204).send()
  } catch (error) {
    next(error)
  }
}

// Public: free/taken slots per day for the booking calendar. No customer data is exposed.
const getAvailability = async (req, res, next) => {
  try {
    const { from, to } = req.query

    if (!isDateKey(from) || !isDateKey(to) || from > to) {
      return res.status(400).json({ error: 'Provide valid from/to dates (YYYY-MM-DD)', statusCode: 400 })
    }
    if (to > addDays(from, 62)) {
      return res.status(400).json({ error: 'Range too large (max 62 days)', statusCode: 400 })
    }

    // Customers are limited to the booking window; a logged-in admin (rescheduling) is not.
    const window = bookingWindow()
    const isAdmin = isAdminRequest(req)
    const now = Date.now()

    const [taken, blocked] = await Promise.all([
      Appointment.find({
        date: { $gte: athensToDate(from, '00:00'), $lt: athensToDate(addDays(to, 1), '00:00') },
        ...occupyingSlot()
      }).select('date'),
      blockedDaysBetween(from, to)
    ])
    const takenTimes = new Set(taken.map((a) => a.date.getTime()))

    const days = []
    for (let day = from; day <= to; day = addDays(day, 1)) {
      const closed = closedReason(day, blocked)
      const outOfRange = !isAdmin && (day < window.first || day > window.last)
      const slots = closed ? [] : slotTimes(day).map((time) => {
        const start = athensToDate(day, time)
        return {
          time,
          start: start.toISOString(),
          available: !outOfRange && start.getTime() > now && !takenTimes.has(start.getTime())
        }
      })
      days.push({ date: day, closed: Boolean(closed), reason: closed, slots })
    }

    // `trial` tells the frontend there is no payment step (TRIAL without sandbox keys).
    res.status(200).json({ slotMinutes: SLOT_MINUTES, window, trial: trialEnabled() && !paymentsConfigured(), days })
  } catch (error) {
    next(error)
  }
}

// How long a pending (unpaid) booking holds its slot. Longer than the Revolut order expiry
// (payments.js ORDER_EXPIRY = 15 min) so a last-second payment still finds its slot.
const HOLD_MINUTES = 20

// Bookings that occupy their slot: confirmed ones, plus pending ones whose hold hasn't expired.
const occupyingSlot = () => ({
  $or: [{ status: { $ne: 'pending' } }, { holdExpiresAt: { $gt: new Date() } }]
})

// Pending bookings whose hold expired never got paid; drop them so their slot can be reused.
const releaseExpiredHold = (date) =>
  Appointment.deleteMany({ date, status: 'pending', holdExpiresAt: { $lte: new Date() } })

// Brings a pending booking in line with its Revolut order. Returns 'confirmed', 'failed' or 'pending'.
const syncWithRevolut = async (appointment) => {
  if (appointment.status === 'confirmed') return 'confirmed'
  if (!appointment.revolutOrderId) return 'pending'

  const order = await retrieveOrder(appointment.revolutOrderId)
  if (isPaid(order)) {
    await Appointment.updateOne(
      { _id: appointment._id },
      { $set: { status: 'confirmed' }, $unset: { holdExpiresAt: '' } }
    )
    return 'confirmed'
  }
  if (isDead(order)) {
    await Appointment.deleteOne({ _id: appointment._id, status: 'pending' })
    return 'failed'
  }
  return 'pending'
}

// Each booking attempt holds a slot for HOLD_MINUTES, so cap attempts per IP to stop anyone
// from blocking the calendar with fake bookings.
const BOOKING_MAX_PER_HOUR = 6
const bookingAttempts = new Map()

const bookingLimiter = (req, res, next) => {
  const now = Date.now()
  const recent = (bookingAttempts.get(req.ip) || []).filter((t) => now - t < 60 * 60 * 1000)
  if (recent.length >= BOOKING_MAX_PER_HOUR) {
    return res.status(429).json({
      error: 'Πάρα πολλές προσπάθειες κράτησης. Δοκίμασε αργότερα ή κάλεσέ μας στο 2461 050151.',
      statusCode: 429
    })
  }
  recent.push(now)
  bookingAttempts.set(req.ip, recent)
  next()
}

// Public: a customer requests a slot. The slot is held and a Revolut order is created;
// the response carries the Revolut checkout URL to redirect the customer to.
// Trial mode (the default) uses the Revolut sandbox; without sandbox keys the booking is confirmed
// immediately and the response has `confirmed: true`.
const createBooking = async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : ''
    const start = new Date(req.body.start)

    if (!name || name.length > 80) {
      return res.status(400).json({ error: 'Συμπλήρωσε το ονοματεπώνυμό σου', field: 'name', statusCode: 400 })
    }
    if (!/^\+?[0-9 ]{10,15}$/.test(phone)) {
      return res.status(400).json({ error: 'Μη έγκυρος αριθμός τηλεφώνου', field: 'phone', statusCode: 400 })
    }

    const validStart = !Number.isNaN(start.getTime())
    const blocked = validStart ? await blockedDaysBetween(athensDateKey(start), athensDateKey(start)) : {}
    const dateKey = validStart ? validSlotDateKey(start, blocked) : null
    if (!dateKey || start.getTime() <= Date.now() || dateKey > bookingWindow().last) {
      return res.status(400).json({ error: 'Η ώρα αυτή δεν είναι διαθέσιμη για κράτηση', statusCode: 400 })
    }

    // Trial without sandbox keys: no payment, the booking is confirmed straight away.
    if (trialEnabled() && !paymentsConfigured()) {
      await releaseExpiredHold(start)
      const appointment = await new Appointment({ name, phone, date: start, status: 'confirmed' }).save()
      return res.status(201).json({ bookingId: appointment._id, confirmed: true, date: appointment.date, statusCode: 201 })
    }

    if (!paymentsConfigured()) {
      console.error('Bookings are disabled: TRIAL=disabled needs REVOLUT_SECRET_KEY and BOOKING_PRICE_EUR in backend/.env')
      return res.status(503).json({
        error: 'Οι online κρατήσεις δεν είναι διαθέσιμες αυτή τη στιγμή. Κάλεσέ μας στο 2461 050151.',
        statusCode: 503
      })
    }

    // Hold the slot first: the unique index on `date` makes this the double-booking guard.
    await releaseExpiredHold(start)
    const appointment = await new Appointment({
      name,
      phone,
      date: start,
      status: 'pending',
      holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60 * 1000)
    }).save()

    let order
    try {
      const when = new Intl.DateTimeFormat('el-GR', {
        timeZone: 'Europe/Athens', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
      }).format(start)
      order = await createOrder({
        reference: appointment._id.toString(),
        description: `RawChisel Barbershop · ραντεβού ${when}`,
        redirectUrl: paymentReturnUrl(appointment._id)
      })
    } catch (error) {
      await Appointment.deleteOne({ _id: appointment._id })
      console.error(error)
      return res.status(502).json({
        error: 'Δεν ήταν δυνατή η σύνδεση με την πληρωμή. Δοκίμασε ξανά σε λίγο.',
        statusCode: 502
      })
    }

    await Appointment.updateOne({ _id: appointment._id }, { revolutOrderId: order.id })
    res.status(201).json({ bookingId: appointment._id, checkoutUrl: order.checkout_url, statusCode: 201 })
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Η ώρα αυτή μόλις κλείστηκε. Διάλεξε άλλη ώρα.', statusCode: 409 })
    }
    next(error)
  }
}

// Public: where Revolut's redirect lands. Checks the order with Revolut (never trusts the redirect alone).
// Only the status and time are returned, no customer data.
const getBookingStatus = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
    if (!appointment) {
      return res.status(404).json({ status: 'not_found', statusCode: 404 })
    }
    const status = await syncWithRevolut(appointment)
    res.status(200).json({ status, date: appointment.date, statusCode: 200 })
  } catch (error) {
    next(error)
  }
}

// Public: local-development return hop (see paymentReturnUrl in payments.js). Revolut can't redirect
// to localhost, so it lands here on localtest.me and the customer is sent on to the booking page.
const bookingReturn = (req, res) => {
  const id = /^[0-9a-f]{24}$/i.test(req.params.id) ? req.params.id : ''
  res.redirect(302, `${clientOrigin()}/?booking=${id}`)
}

// Public (signed): Revolut order events. Confirms paid bookings even if the customer never returns
// to the site, and frees the slot of cancelled/failed orders.
const revolutWebhook = async (req, res, next) => {
  try {
    const valid = verifyWebhookSignature(
      req.rawBody,
      req.headers['revolut-request-timestamp'],
      req.headers['revolut-signature']
    )
    if (!valid) {
      return res.status(401).json({ error: 'Invalid signature', statusCode: 401 })
    }

    const orderId = req.body && req.body.order_id
    const appointment = orderId ? await Appointment.findOne({ revolutOrderId: orderId }) : null
    if (appointment) {
      await syncWithRevolut(appointment)
    } else if (orderId && req.body.event === 'ORDER_COMPLETED') {
      console.error(`Revolut order ${orderId} completed but no booking matches it; check it in Revolut Business.`)
    }
    res.status(204).send()
  } catch (error) {
    next(error)
  }
}

// Admin: used by the login form to check the Basic auth credentials (requireAdmin does the work).
const getAdminSession = (req, res) => {
  res.status(200).json({ username: req.user.username, statusCode: 200 })
}

// Public routes. There are no user accounts: the single admin's credentials live in .env
// (ADMIN_USERNAME / ADMIN_PASSWORD) and every admin request carries them via HTTP Basic auth.
router.route('/availability').get(getAvailability)
router.route('/bookings').post(bookingLimiter, createBooking)
router.route('/bookings/:id').get(getBookingStatus)
router.route('/bookings/:id/return').get(bookingReturn)
router.route('/webhooks/revolut').post(revolutWebhook)

router.use(requireAdmin);

router.route('/admin/session').get(getAdminSession)
router.route('/appointments').get(getAllAppointments).post(postAppointment)
router.route('/appointments/:id').get(getAppointment).delete(deleteAppointment).patch(updateAppointment)
router.route('/blocked-days').get(getBlockedDays).post(blockDay)
router.route('/blocked-days/:date').delete(unblockDay)

module.exports = router