// Revolut Merchant API: hosted-checkout orders and webhook signature checks.
// Docs: https://developer.revolut.com/docs/guides/merchant/accept-payments/online-payments/hosted-checkout-page/api
const crypto = require('crypto')

const API_VERSION = '2025-10-16'
// Revolut fails unpaid orders after this; slot holds last a bit longer (see HOLD_MINUTES in endpoints.js)
// so a payment made at the last moment still finds its slot.
const ORDER_EXPIRY = 'PT15M'
const WEBHOOK_TOLERANCE_MS = 5 * 60 * 1000

const SANDBOX_URL = 'https://sandbox-merchant.revolut.com'
const LIVE_URL = 'https://merchant.revolut.com'

// Trial mode is the default; only TRIAL=disabled takes real payments. In trial, payments go to the
// Revolut sandbox (test cards, no real money) with REVOLUT_SANDBOX_SECRET_KEY; without that key,
// trial bookings are confirmed without any payment.
const trialEnabled = () => String(process.env.TRIAL || '').trim().toLowerCase() !== 'disabled'

const secretKey = () => trialEnabled() ? process.env.REVOLUT_SANDBOX_SECRET_KEY : process.env.REVOLUT_SECRET_KEY
const baseUrl = () => trialEnabled() ? SANDBOX_URL : (process.env.REVOLUT_API_URL || LIVE_URL).replace(/\/+$/, '')

// Public site address, including any path (CORS origin and where Revolut sends customers back).
const clientOrigin = () => (process.env.CLIENT_ORIGIN || 'http://localhost:5173').replace(/\/+$/, '')

// Where Revolut sends the customer after paying: the booking page with `?booking=<id>`.
// Revolut rejects redirect URLs on localhost or an IP address, so for local development the customer
// goes through the backend's GET /bookings/:id/return on localtest.me (a public domain whose DNS
// points to 127.0.0.1; the backend listens on IPv4, the Vite dev server only on ::1), which
// redirects on to CLIENT_ORIGIN.
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']
const paymentReturnUrl = (bookingId) => {
  if (!LOCAL_HOSTS.includes(new URL(clientOrigin()).hostname)) return `${clientOrigin()}/?booking=${bookingId}`
  return `http://localtest.me:${process.env.PORT || 5000}/api/v1/bookings/${bookingId}/return`
}

// Booking price in cents from BOOKING_PRICE_EUR (e.g. "15" or "15.50"), or null when unset/invalid.
const bookingPriceCents = () => {
  const price = Number(process.env.BOOKING_PRICE_EUR)
  return Number.isFinite(price) && price > 0 ? Math.round(price * 100) : null
}

const paymentsConfigured = () => Boolean(secretKey() && bookingPriceCents())

const revolutRequest = async (method, path, body) => {
  const response = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      'Revolut-Api-Version': API_VERSION,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  })
  const text = await response.text()
  if (!response.ok) {
    const error = new Error(`Revolut ${method} ${path} failed with ${response.status}: ${text.slice(0, 300)}`)
    error.name = 'RevolutError'
    throw error
  }
  return text ? JSON.parse(text) : null
}

// Creates an order for one booking. Returns { id, state, checkout_url, ... }.
const createOrder = ({ reference, description, redirectUrl }) =>
  revolutRequest('POST', '/api/orders', {
    amount: bookingPriceCents(),
    currency: 'EUR',
    description,
    capture_mode: 'automatic',
    expire_pending_after: ORDER_EXPIRY,
    merchant_order_data: { reference },
    redirect_url: redirectUrl
  })

const retrieveOrder = (orderId) => revolutRequest('GET', `/api/orders/${encodeURIComponent(orderId)}`)

// Final successful states; `authorised` only happens with manual capture, accepted for safety.
const isPaid = (order) => order.state === 'completed' || order.state === 'authorised'
const isDead = (order) => order.state === 'cancelled' || order.state === 'failed'

// Revolut signs `v1.<timestamp>.<raw body>` with HMAC-SHA256 (hex). The header may hold several
// comma-separated `v1=<hex>` signatures while a secret is being rotated.
const verifyWebhookSignature = (rawBody, timestamp, signatureHeader) => {
  const secret = trialEnabled() ? process.env.REVOLUT_SANDBOX_WEBHOOK_SECRET : process.env.REVOLUT_WEBHOOK_SECRET
  if (!secret || !rawBody || !timestamp || !signatureHeader) return false
  if (Math.abs(Date.now() - Number(timestamp)) > WEBHOOK_TOLERANCE_MS) return false

  const expected = 'v1=' + crypto.createHmac('sha256', secret)
    .update(`v1.${timestamp}.${rawBody.toString('utf8')}`)
    .digest('hex')
  return signatureHeader.split(',').map((s) => s.trim()).some((candidate) =>
    candidate.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(expected))
  )
}

module.exports = {
  trialEnabled,
  clientOrigin,
  paymentReturnUrl,
  paymentsConfigured,
  createOrder,
  retrieveOrder,
  isPaid,
  isDead,
  verifyWebhookSignature
}
