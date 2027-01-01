# rawchisel-booking

Appointment booking website for the Raw Chisel barbershop in Kozani. Customers pick a day and a 20-minute time slot and pay online through Revolut; the shop's admin manages appointments and closed days from a private page. Built with Node.js, Express and MongoDB, and a React + TypeScript frontend. The site is in Greek.

---

## Features

- Public booking page, no account needed: month calendar, free slots per day, booking pop-up with time, name and phone
- Online payment through the Revolut Merchant API (hosted checkout); the booking is confirmed once the payment completes
- Trial mode (the default): payments go to the Revolut sandbox, or are skipped when no sandbox key is set; `TRIAL=disabled` takes real payments
- Opening hours, 20-minute slots and Greek public holidays (via `date-holidays`) enforced by the server
- Bookings open for the current and the following week only
- Appointments older than 2 months are deleted automatically (checked at startup and once a day)
- No double bookings: a slot is held while the customer pays and is freed if the payment is not completed
- Admin page at `/admin` (not linked from the site): weekly calendar to view, reschedule and cancel appointments; click a day's header to close it, or click one column and double-click another to close every day in between
- Single admin account with HTTP Basic authentication; no sign-up
- Gallery slideshow and a Google Maps location map

---

## Technology Stack

- **Backend:** Node.js, Express
- **Database:** MongoDB (Mongoose)
- **Payments:** Revolut Merchant API (sandbox or live)
- **Authentication:** HTTP Basic auth for a single admin
- **Frontend:** React 19, TypeScript, Vite, react-big-calendar

---

## Project Structure

```
backend/    Express API (app.js entry point, routes in endpoints.js, booking rules in schedule.js,
            Revolut client in payments.js, admin auth in authentication.js, Mongoose models in models/)
frontend/   React + Vite single-page app (public booking page and admin page at /admin)
```

---

## Getting Started

### Prerequisites

- Node.js 20.19 or newer
- A running MongoDB instance (local or remote)

### Backend

Create `backend/.env`:

```
# Required: the admin account for /admin
ADMIN_USERNAME=admin
ADMIN_PASSWORD=choose-a-strong-password

# Trial is the default: payments go to the Revolut sandbox (or no payment at all without a sandbox key).
# TRIAL=disabled takes real payments.
TRIAL=enabled

# Required: MongoDB connection string (including the database name)
MONGO_URI=mongodb://localhost:27017/appointments

# Optional
PORT=5000
CLIENT_ORIGIN=http://localhost:5173

BOOKING_PRICE_EUR=15

# Revolut sandbox (used in trial mode)
REVOLUT_SANDBOX_SECRET_KEY=
REVOLUT_SANDBOX_WEBHOOK_SECRET=

# Revolut live (used with TRIAL=disabled)
REVOLUT_SECRET_KEY=
REVOLUT_WEBHOOK_SECRET=
# REVOLUT_API_URL=https://merchant.revolut.com
```

The server only connects to the database given in `MONGO_URI` and refuses to start without it.

To browse the data with **MongoDB Compass**, connect to the same server (by default `mongodb://localhost:27017`) and open the `appointments` database: bookings are in the `appointments` collection and closed days in `blockeddays`. For a remote database (e.g. Atlas), use its connection string both in Compass and as `MONGO_URI`.

`CLIENT_ORIGIN` is both the allowed CORS origin and the address Revolut sends customers back to after paying. Revolut does not accept `localhost` as that address, so during local development Revolut sends customers to the backend on `localtest.me` (a public domain that points to your own computer), which forwards them to `CLIENT_ORIGIN`.

```bash
cd backend
npm install
npm start
```

The API runs at `http://localhost:5000/api/v1`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The app runs at `http://localhost:5173`, and the admin page at `http://localhost:5173/admin`.

If the API is not at `http://localhost:5000/api/v1`, set `VITE_API_BASE_URL` (for example in `frontend/.env.production`).

---

## Payments (Revolut)

Trial mode is the default and uses the Revolut **sandbox**; `TRIAL=disabled` switches to the live API.

1. **Sandbox (trial).** Create a sandbox account at [sandbox-business.revolut.com](https://sandbox-business.revolut.com), generate a Merchant API secret key, and set `REVOLUT_SANDBOX_SECRET_KEY` (the **secret** key, `sk_…`, not the public `pk_…` one) and `BOOKING_PRICE_EUR`. Bookings now go through the real checkout flow on Revolut's sandbox, paid with Revolut's [test cards](https://developer.revolut.com/docs/guides/merchant/get-started/test-implementation/test-cards) (no real money moves). The startup log says `TRIAL mode: payments go to the Revolut sandbox.` If `REVOLUT_SANDBOX_SECRET_KEY` is empty, trial bookings are confirmed without any payment.
2. **Live.** Generate the live Merchant API key in Revolut Business, set `REVOLUT_SECRET_KEY`, and set `TRIAL=disabled`.
3. **Webhook.** When the API is publicly reachable, create a webhook pointing to `https://<api-host>/api/v1/webhooks/revolut` for the events `ORDER_COMPLETED`, `ORDER_AUTHORISED`, `ORDER_CANCELLED` and `ORDER_FAILED`, and put its signing secret in `REVOLUT_WEBHOOK_SECRET` (or `REVOLUT_SANDBOX_WEBHOOK_SECRET` for a sandbox webhook). This confirms paid bookings even if the customer closes the page before returning to the site. Locally, the webhook is not needed: the server checks the order with Revolut when the customer returns.

How it works: submitting the booking pop-up holds the slot for 20 minutes and creates a Revolut order (which expires after 15 minutes). The customer pays on Revolut's checkout page and is redirected back; the server checks the order with Revolut before confirming the booking.

---

## Deployment notes

- Serve both the site and the API over **HTTPS**: Basic authentication sends the admin password with every admin request.
- **Frontend:** every push to `main` publishes it to GitHub Pages through `.github/workflows/deploy.yml`, at `https://giannisker.github.io/rawchisel-booking/` (admin page at `/rawchisel-booking/admin`).
- **Backend:** GitHub Pages only serves static files, so the API and MongoDB must be hosted elsewhere.

One-time setup:

1. The GitHub repository must be named `rawchisel-booking`. If it is renamed or gets its own domain, update `base` in `frontend/vite.config.ts`.
2. In the repository's Settings > Pages, set Source to **GitHub Actions**.
3. In Settings > Secrets and variables > Actions > Variables, add `VITE_API_BASE_URL` with the public API address, such as `https://<api-host>/api/v1`. Without it, the site is published as a demo (see below). The value is visible in the published site, so never put a secret in it.
4. On the API server, set the variables from `backend/.env`, with `CLIENT_ORIGIN=https://giannisker.github.io/rawchisel-booking` (including the path: Revolut sends customers back there).

### Demo without a backend

While `VITE_API_BASE_URL` is not set, the workflow publishes a demo: bookings and the admin page work entirely in the browser, with made-up appointments and no payment. Nothing is sent or saved, and everything resets when the page reloads. `/admin` accepts any username and password. A yellow strip tells visitors that it is a demo.

To go live, add `VITE_API_BASE_URL` and run the workflow again. To try the demo locally, run `npm run dev` in `frontend/` with `VITE_DEMO=true` in `frontend/.env.local`.

The demo's opening hours are in `frontend/src/services/demoApi.ts`, a copy of the rules in `backend/schedule.js`.

The workflow copies `index.html` to `404.html`, so that `/admin` works. On another web server, serve `index.html` for unknown paths.

---

## API Endpoints

All routes are prefixed with `/api/v1`. Admin routes require an `Authorization: Basic <base64(username:password)>` header with the credentials from `.env`.

| Method | Route                  | Auth  | Description                                              |
|--------|------------------------|-------|----------------------------------------------------------|
| GET    | `/availability`        | No    | Free and taken slots per day: `?from=YYYY-MM-DD&to=YYYY-MM-DD` (max 62 days) |
| POST   | `/bookings`            | No    | Book `{ name, phone, start }`; returns a Revolut `checkoutUrl` (or `confirmed: true` in trial mode) |
| GET    | `/bookings/:id`        | No    | Booking status after returning from Revolut              |
| GET    | `/bookings/:id/return` | No    | Local development only: Revolut's return address, redirects to the site |
| POST   | `/webhooks/revolut`    | Signed | Revolut order events (signature-verified)              |
| GET    | `/admin/session`       | Admin | Check the admin credentials                              |
| GET    | `/appointments`        | Admin | List confirmed appointments                              |
| POST   | `/appointments`        | Admin | Create with `{ name, phone, date }`                      |
| GET    | `/appointments/:id`    | Admin | Get one appointment                                      |
| PATCH  | `/appointments/:id`    | Admin | Update `{ date }`                                        |
| DELETE | `/appointments/:id`    | Admin | Delete an appointment                                    |
| GET    | `/blocked-days`        | Admin | Upcoming days closed by the admin                        |
| POST   | `/blocked-days`        | Admin | Close a day `{ date, reason }`                           |
| DELETE | `/blocked-days/:date`  | Admin | Reopen a closed day                                      |
