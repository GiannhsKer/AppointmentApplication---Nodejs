// HTTP Basic authentication for the single admin. Credentials come from ADMIN_USERNAME and
// ADMIN_PASSWORD in .env; the browser sends `Authorization: Basic base64(user:pass)` on every
// admin request, so the site must be served over HTTPS in production.
require('dotenv').config();
const crypto = require('crypto')

// Failed attempts per IP; further attempts are refused for LOCK_MS after MAX_FAILS.
const MAX_FAILS = 5
const LOCK_MS = 15 * 60 * 1000
const failures = new Map()

const adminConfigured = () => Boolean(process.env.ADMIN_USERNAME && process.env.ADMIN_PASSWORD)

// Constant-time comparison (hashing first makes the lengths equal).
const safeEqual = (a, b) => crypto.timingSafeEqual(
   crypto.createHash('sha256').update(String(a)).digest(),
   crypto.createHash('sha256').update(String(b)).digest()
)

// { username, password } from an `Authorization: Basic ...` header, or null.
const parseBasic = (req) => {
   const header = req.headers['authorization'] || ''
   if (!header.startsWith('Basic ')) return null
   const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8')
   const colon = decoded.indexOf(':')
   if (colon < 0) return null
   return { username: decoded.slice(0, colon), password: decoded.slice(colon + 1) }
}

const credentialsValid = (creds) => {
   if (!creds || !adminConfigured()) return false
   // Evaluate both so timing doesn't reveal which one was wrong.
   const userOk = safeEqual(creds.username, process.env.ADMIN_USERNAME)
   const passOk = safeEqual(creds.password, process.env.ADMIN_PASSWORD)
   return userOk && passOk
}

const isLockedOut = (ip) => {
   const entry = failures.get(ip)
   if (!entry) return false
   if (Date.now() - entry.first > LOCK_MS) {
      failures.delete(ip)
      return false
   }
   return entry.count >= MAX_FAILS
}

const recordFailure = (ip) => {
   const entry = failures.get(ip) || { count: 0, first: Date.now() }
   entry.count += 1
   failures.set(ip, entry)
}

// Middleware for admin-only routes.
const requireAdmin = (req, res, next) => {
   if (!adminConfigured()) {
      console.error('Admin login is disabled: set ADMIN_USERNAME and ADMIN_PASSWORD in backend/.env')
      return res.status(503).json({ error: 'Admin login is not configured', statusCode: 503 })
   }
   if (isLockedOut(req.ip)) {
      return res.status(429).json({ error: 'Too many failed attempts, try again later', statusCode: 429 })
   }
   const creds = parseBasic(req)
   if (credentialsValid(creds)) {
      failures.delete(req.ip)
      req.user = { username: creds.username }
      return next()
   }
   if (creds) recordFailure(req.ip)
   // No WWW-Authenticate header on purpose: the admin page shows its own login form
   // instead of the browser's built-in prompt.
   return res.status(401).json({ error: 'Invalid username or password', statusCode: 401 })
}

// For public routes that behave differently for the admin. Never rejects the request.
const isAdminRequest = (req) => credentialsValid(parseBasic(req))

module.exports = { requireAdmin, isAdminRequest }
