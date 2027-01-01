# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Appointment booking app for the "Raw Chisel" barbershop. Two independent npm packages with no root `package.json`:

- `backend/`: Node.js + Express REST API (CommonJS) using **MongoDB via Mongoose**, with HTTP Basic auth for a single admin (credentials in `.env`).
- `frontend/`: React 19 + TypeScript + Vite SPA that uses react-big-calendar (moment localizer) for the admin view and a Google Maps iframe embed.
## Commands

Backend (run from `backend/`):
```bash
npm install
npm start            # nodemon app.js; listens on PORT (default 5000)
```

Frontend (run from `frontend/`):
```bash
npm install
npm run dev          # Vite dev server on http://localhost:5173
npm run build        # tsc -b && vite build (type-check + bundle)
npm run lint         # eslint .
npm run preview
```

Neither package has a test suite or test runner configured.

## Environment (backend `.env`, gitignored)

- `ADMIN_USERNAME` / `ADMIN_PASSWORD`: the single admin account (required for `/admin`; admin routes return 503 without them). There are no user accounts in the database.
- `MONGO_URI` (required): the only source of the database address; `dbConnector.js` throws without it.
- `PORT` (default 5000), `CLIENT_ORIGIN` (CORS allowed origin and Revolut's post-payment redirect target, default `http://localhost:5173`). Revolut rejects `localhost`/IP redirect hosts, so when `CLIENT_ORIGIN` is local, `paymentReturnUrl()` in `payments.js` points Revolut at the backend's `GET /bookings/:id/return` on `localtest.me` (public DNS → 127.0.0.1; the backend listens on IPv4, Vite only on ::1), which 302-redirects to `CLIENT_ORIGIN/?booking=<id>`.
- Payments (documented in the comments of `backend/.env` and in `README.md`): `BOOKING_PRICE_EUR`; live: `REVOLUT_SECRET_KEY`, `REVOLUT_API_URL` (default live), `REVOLUT_WEBHOOK_SECRET`; sandbox: `REVOLUT_SANDBOX_SECRET_KEY`, `REVOLUT_SANDBOX_WEBHOOK_SECRET`. Trial mode is the default (`trialEnabled()` in `payments.js` is true unless `TRIAL=disabled`) and uses the sandbox URL and the sandbox key/secret; trial without a sandbox key confirms bookings with no payment. With `TRIAL=disabled`, without a live key and price, `POST /bookings` returns 503 and online booking is off.
- Frontend: `VITE_API_BASE_URL` (default `http://localhost:5000/api/v1`; for the GitHub Pages build it comes from the repository's Actions variable of the same name). `VITE_DEMO=true` (set by the workflow when that variable is missing) makes `api.ts` answer from `services/demoApi.ts`, in memory, instead of the backend; its schedule rules are a copy of `backend/schedule.js`, so change both.

## Architecture

### Backend
- `app.js` sets up CORS (allows only GET/POST/PATCH/DELETE and the `Content-Type`/`Authorization` headers), JSON parsing, and mounts the router at `/api/v1`. It then adds the `notFound` and `errorHandler` middlewares, connects to Mongo, starts `cleanup.js` (deletes appointments dated more than 2 months ago, at startup and every 24h) and calls `listen`.
- `endpoints.js` holds all route handlers in one file. Route order matters: the public routes `GET /availability`, `POST /bookings`, `GET /bookings/:id`, `GET /bookings/:id/return` and `POST /webhooks/revolut` are registered first, then `router.use(requireAdmin)` protects every route after it (`/admin/session`, `/appointments`, `/appointments/:id`, `/blocked-days`, `/blocked-days/:date`). New public routes must go above that line. There is deliberately **no registration route**.
- `schedule.js` is the single source of booking rules: opening hours per weekday, 20-minute slots, Greek public holidays (from the `date-holidays` library, `type === 'public'` only), the customer booking window (`bookingWindow()`: Monday of this week → Sunday of next week), and Europe/Athens wall-clock ↔ UTC conversion. `/availability?from&to` (max 62 days) and `/bookings` both use it; the frontend never computes slots itself. `/availability` skips the booking window when the request carries valid admin credentials (`isAdminRequest`), so the admin can reschedule further out.
- Paid booking flow (`payments.js` = Revolut Merchant API client, API version pinned in `API_VERSION`): `POST /bookings` validates, deletes any expired hold on that slot, inserts an Appointment with `status: 'pending'` + `holdExpiresAt` (20 min; the unique `date` index is the double-booking guard), creates a Revolut order (15 min expiry, `redirect_url` = `paymentReturnUrl(id)`) and returns `checkoutUrl`. The frontend redirects there; on return `GET /bookings/:id` re-checks the order with Revolut (`syncWithRevolut`) and confirms or deletes the booking. `POST /webhooks/revolut` (HMAC-verified over `req.rawBody`, kept by the `express.json` `verify` hook in `app.js`) does the same server-side. Availability and the admin list ignore pending bookings whose hold expired / are unpaid (`occupyingSlot()`, `status: { $ne: 'pending' }`). `POST /bookings` is rate-limited per IP.
- Admin-blocked days (`models/BlockedDay`, `date` as an Athens `'YYYY-MM-DD'` string) are passed to `closedReason`/`validSlotDateKey` as a `{ date: reason }` map. Blocking a day keeps existing appointments and returns `appointmentsOnDay` so the UI can warn.
- Handlers wrap their logic in `try/catch` and call `next(error)`. `errorHandler.js` then maps malformed JSON, Mongoose `ValidationError`/`CastError`, duplicate key `11000`, and Mongo connection errors to JSON responses. Error bodies use the shape `{ error, statusCode }`; some handler responses use `{ message, statusCode }` instead. Public booking errors are user-facing Greek strings.
- `authentication.js`: `requireAdmin` checks `Authorization: Basic base64(user:pass)` against `ADMIN_USERNAME`/`ADMIN_PASSWORD` (constant-time compare), locks an IP out for 15 min after 5 failures, and sets `req.user`. It deliberately sends no `WWW-Authenticate` header so browsers don't show their native prompt. `isAdminRequest(req)` is the non-rejecting check for public routes. Basic auth sends the password on every request, so production must use HTTPS.
- Models (`models/`): `Appointment { name, phone, date (unique), status ('pending'|'confirmed'), holdExpiresAt, revolutOrderId }` and `BlockedDay { date, reason }`, both with timestamps. The unique `date` index is what prevents double booking (`/bookings` maps the 11000 to a 409). PATCH can only update `date`.

### Frontend
- `src/services/api.ts` is the single API layer: an `ApiService` singleton; `API_BASE_URL` comes from `VITE_API_BASE_URL`. Admin credentials are kept as the ready-made `Basic …` header in `sessionStorage` (`adminAuth`) and sent with every request.
- `apiService.login()` verifies the credentials with `GET /admin/session` before storing them. `createBooking()` returns either `{ checkoutUrl }` (redirect to Revolut) or `{ confirmed: true, date }` (trial mode).
- The UI is in Greek. The top-left brand is plain text, not a link. `App.tsx` routes on `window.location.pathname` (no router library): `/admin` renders `AdminPage`, everything else renders `PublicPage`. Nothing on the public page links to `/admin`; production hosting needs an SPA fallback so `/admin` serves `index.html` (the Pages workflow copies it to `404.html`). Builds use the base path `/rawchisel-booking/` (`vite.config.ts`; the dev server uses `/`), so build paths to `public/` files and routes from `import.meta.env.BASE_URL`.
- `PublicPage` (no auth): sticky top bar (small logo + "RawChisel", nothing else), then the large emblem (`assets/rawchisel-emblem.jpg`, tightly cropped so it lines up with the calendar's left edge) with "Barbershop / Κοζάνη" beside it, then `BookingCalendar` (dark card; month grid with prev/next limited to the current and next month → day → `BookingModal` pop-up (time dropdown + name + phone with inline red errors; "Κράτηση και πληρωμή" → Revolut checkout, or immediate confirmation in trial mode), all driven by `/availability`; days outside the server's `window` render as `day-later` and can't be picked; on load a `?booking=<id>` query param means "returning from Revolut" and shows the payment result), the `Gallery` slideshow, and `Footer` (contact info + hours on the left, `Map` bottom right). `Map` is a keyless Google Maps embed (`maps.google.com/maps?q=…&output=embed`) searching `SHOP.mapQuery`. Shop address/phone/map query/display hours live in `src/shopInfo.ts`.
- `AdminPage`: `Login` when no credentials are stored, otherwise `Calendar` (react-big-calendar, Greek locale, week view only; the shown week is controlled state `date`/`onNavigate` because the library's uncontrolled navigation did not update; today's column highlighted; closed days striped with the reason in the header; visible hours 10:00–21:00 in 120px hour blocks with no 20-minute lines, so each appointment is a third of an hour and shows the time on line 1 and the name on line 2, cut with an ellipsis; the phone is in the tooltip; `dayLayoutAlgorithm="no-overlap"` keeps back-to-back appointments full width). `Calendar` loads appointments and blocked days itself. Clicking a day header (`onDrillDown`) opens `CloseDaysModal` for that day; clicking a column once and double-clicking another (`onSelectSlot` actions `click`/`doubleClick`, previous clicks kept in a ref) highlights the range and opens `CloseDaysModal` for it. `CloseDaysModal` closes each day via `POST /blocked-days` (warns about existing appointments) or reopens already-closed ones. Clicking an event opens `TimeSlotModal`, which starts on the appointment's own date and loads that date's free slots from `/availability`, and can reschedule (`updateAppointment`) or cancel (`deleteAppointment`). A 401 logs the admin out.
- `Calendar.tsx` imports `moment/dist/moment` + `moment/dist/locale/el` (ESM build) on purpose: with plain `moment` + `moment/locale/el`, Vite ends up with two moment instances and the Greek locale is silently lost.
- Styling: the whole public page is black (the booking card's dark palette is local to `BookingCalendar.css`). In the admin area, containers with the `.light` class (admin cards, modal, login) flip the contextual tokens (`--fg`, `--btn-bg`, ...) defined in `src/index.css`. The logo files have a `#f7f7f7` background, so they use `.logo-on-dark` (`brightness(1.04) invert(1)` + `screen`) to drop it on black. Favicons are in `public/`.
- `App.debug.tsx` is a throwaway debug component that is not wired in. `TROUBLESHOOTING.md` covers blank-screen debugging.
