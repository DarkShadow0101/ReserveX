# ReserveX — Software Engineering Study Notes

> [!NOTE]
> These notes are written directly from the ReserveX codebase (`server/` and `client/`). Every model, middleware, flow, and engineering concept below maps to real code in your project so you can read the notes and immediately understand *what* the code does and *why* it was built that way.

---

## 1. What Is ReserveX? (The Big Picture)

ReserveX is a **multi-tenant event ticketing platform** (similar to BookMyShow / Eventbrite):

1. **Customers** can browse published events, filter by search/location/date/category **or sort nearby events by distance (`Use My Location` GPS + quick city hubs)**, reserve tickets for 10 minutes, pay via Razorpay (or local sandbox mode in dev), and get **cryptographically signed QR passes** in **My Tickets**.
2. **Organizers** can create **Organizations** (e.g., "Apex Music & Events"), invite team members as `owner` or `staff`, create events (`draft` → `published` → `completed` / `cancelled`) with optional GPS coordinate pinning, define ticket tiers (`VIP`, `General`), view bookings/revenue analytics, and scan attendee QR tickets at the venue gate.

---

## 2. Tech Stack & Why Each Piece Exists

| Layer | Technology | Why It's Used |
| :--- | :--- | :--- |
| **Backend Framework** | **Express 5** (`server/src/app.js`) | Handles HTTP routing, middleware chains, JSON parsing, and central error handling. |
| **Database** | **MongoDB + Mongoose** | Stores documents (`User`, `Event`, `Booking`, etc.) and supports **ACID transactions** (on a replica set) for money & inventory safety. |
| **Validation** | **Zod** (`server/src/validators/`) | Validates and cleans incoming `req.body` / `req.query` before controllers run. |
| **Auth & Security** | **JWT**, **bcrypt**, **Helmet**, **CORS**, **express-rate-limit** | Hashes passwords (`bcrypt`), issues signed login tokens (`JWT`), adds security HTTP headers (`Helmet`), restricts browser origins (`CORS`), and blocks brute-force requests. |
| **Payments** | **Razorpay SDK + HMAC-SHA256** | Creates payment orders, verifies payment signatures, processes refunds, and handles server-to-server webhooks. |
| **Frontend** | **React 19 + Vite + React Router 7 + Tailwind CSS** | Single-Page Application (SPA) with lazy-loaded routes, dark/light theme, geolocation discovery, and responsive UI. |
| **Geolocation** | **GeoJSON `2dsphere` + Haversine** (`server/src/utils/geo.js`, `LocationContext.jsx`) | Stores optional `[lng, lat]` event coordinates, auto-infers known Indian city/venue coordinates, and ranks events by distance (`distanceKm`). |
| **AI Concierge** | **`@google/genai` Interactions API** (`chat.service.js`, `ChatWidget.jsx`) | Gemini `gemini-4-hydrogen` tool-calling assistant (`search_events`, `get_my_status`) with `qrToken` scrubbing and live DB fallback. |
| **QR & Charts** | **qrcode.react**, **html5-qrcode**, **Recharts** | Renders QR codes for customers, scans QR codes via webcam for gate staff, and draws revenue charts on the Organizer Dashboard. |

---

## 3. Project Architecture (How Requests Flow)

### Backend Request Pipeline (`server/src/`)

ReserveX follows a clean **layered architecture** so each file has one job:

```text
HTTP Request
   │
   ▼
app.js (Helmet → CORS → express.json + rawBody → cookieParser → apiLimiter)
   │
   ▼
routes/*.routes.js        ── Maps URL + HTTP method (e.g. POST /api/bookings)
   │
   ▼
middleware/               ── authMiddleware (JWT check), requireOrgRole (RBAC), validate (Zod)
   │
   ▼
controllers/*.controller.js ── Thin layer: extracts req.body/params/user, calls service, sends JSON
   │
   ▼
services/*.service.js     ── Business logic, MongoDB transactions, Razorpay calls, QR signing
   │
   ▼
models/*.model.js         ── Mongoose schemas, indexes, validation rules
   │
   ▼
middleware/error.middleware.js ── Catches any next(err) and returns clean { success: false, message }
```

> [!TIP]
> **Why separate Controllers and Services?**
> A **controller** only knows about HTTP (`req`, `res`, status codes). A **service** only knows about business rules and the database. This means services can be reused by background jobs (like `expireHolds.job.js` calling `bookingService.cleanupExpiredHolds`) without needing fake HTTP `req`/`res` objects!

---

## 4. Database Models & Relationships

ReserveX has **9 Mongoose models** in `server/src/models/`:

```mermaid
erDiagram
    USER ||--o{ MEMBERSHIP : "belongs to"
    ORGANIZATION ||--o{ MEMBERSHIP : "has"
    ORGANIZATION ||--o{ EVENT : "hosts"
    EVENT ||--o{ TICKETTYPE : "offers"
    USER ||--o{ BOOKING : "places"
    EVENT ||--o{ BOOKING : "for"
    BOOKING ||--o{ PAYMENT : "paid via"
    BOOKING ||--o{ TICKET : "issues"
    TICKETTYPE ||--o{ TICKET : "tier"
```

1. **`User`** (`user.model.js`): Stores `fullName`, `email` (unique), `password` (bcrypt hash with `select: false` so queries don't leak it), and global `role`.
2. **`Organization`** (`organization.model.js`): A tenant (event company) with `name`, unique `slug`, `isActive` flag, and `ownerCount` (prevents deleting the last owner).
3. **`Membership`** (`membership.model.js`): Links a `User` to an `Organization` with `role: 'owner' | 'staff'`. Has a unique compound index `{ user: 1, organization: 1 }`.
4. **`Event`** (`event.model.js`): Belongs to an `Organization`. Has `title`, `description`, `venue`, optional `location` GeoJSON Point (`{ type: 'Point', coordinates: [lng, lat] }` with sparse `2dsphere` index), `startsAt`, `endsAt`, and `status: 'draft' | 'published' | 'cancelled' | 'completed'`.
5. **`TicketType`** (`ticketType.model.js`): A ticket tier for an event (e.g. VIP). Tracks:
   - `price` (in **integer paise**, e.g. ₹499 = `49900`)
   - `totalCapacity`
   - `reservedCount` (tickets currently held in active 10-minute checkouts)
   - `soldCount` (tickets permanently paid and confirmed)
   - Virtual `availableCapacity` = `totalCapacity - (reservedCount + soldCount)`
6. **`Booking`** (`booking.model.js`): A customer's order for 1 or more tiers. Tracks `bookingReference` (`BK-...`), `items` (snapshot of tier name, quantity, pricePerUnit, subtotal), `totalAmount`, `status` (`PENDING_PAYMENT`, `CONFIRMED`, `EXPIRED`, `CANCELLED`, `REFUND_PENDING`, `REFUNDED`), and `holdExpiresAt`.
7. **`Payment`** (`payment.model.js`): Tracks a Razorpay order (`razorpayOrderId`), payment (`razorpayPaymentId`), signature, `amount`, `status` (`CREATED`, `CAPTURED`, `FAILED`, `EXPIRED`, `CANCELLED`, `REFUND_PENDING`, `REFUNDED`), and refund metadata.
8. **`Ticket`** (`ticket.model.js`): Individual attendee pass generated after payment confirmation. Has `ticketNumber` (`TKT-BK-...-01`), signed `qrToken`, `status` (`VALID`, `USED`, `CANCELLED`), `usedAt`, `checkedInBy`, and `duplicateScanAttempts`.
9. **`WebhookEvent`** (`webhookEvent.model.js`): Records processed Razorpay webhook `eventId`s so duplicate webhook deliveries are ignored safely (idempotency).

---

## 5. Core Engineering Concepts Used in ReserveX

### Concept A: Multi-Tenancy & RBAC (Role-Based Access Control)
- **What is Multi-Tenancy?** One database and one backend serve many separate event companies (**Organizations**). Org A must **never** see or edit Org B's events, bookings, or tickets.
- **How ReserveX enforces it**:
  - A user isn't globally "an organizer of everything" — their permission lives in `Membership(user, organization, role)`.
  - `requireOrgRole('owner', 'staff')` (`org.middleware.js`) checks:
    1. Is the organization active (`isActive: true`)?
    2. Does `req.user` have a `Membership` row for that `organization`?
    3. Is their `role` allowed (e.g., only `owner` can invite/remove team members or change org settings; `staff` can manage events and scan tickets)?
  - On the frontend, `OrgContext.jsx` tracks `activeOrgId`, and organizer pages clear/reload data whenever `activeOrgId` changes so Org A's data never leaks into Org B's view.

### Concept B: Money in Integer Paise (No Floating-Point Bugs)
- In JavaScript, `0.1 + 0.2 === 0.30000000000000004`. Using decimals for money causes rounding bugs!
- ReserveX stores all prices and amounts in **integer paise** (`₹1 = 100 paise`).
- The backend validates `Number.isInteger` on `price`, Razorpay expects amounts in paise, and the frontend formats paise to `₹` only for display (`formatPaiseToINR`).

### Concept C: Concurrency, Atomic Updates & 10-Minute Holds
Imagine **100 users** click "Book" on the **last 2 tickets** at the exact same millisecond. If you do `read available -> check >= 2 -> save +2`, two users could read `2` at the same time and oversell (`reservedCount = 4` for `totalCapacity = 2`)!

ReserveX prevents this using **Atomic Conditional Updates** in `booking.service.js`:
```js
await TicketType.findOneAndUpdate(
  {
    _id: item.ticketTypeId,
    event: eventId,
    isActive: true,
    $expr: {
      $gte: [
        { $subtract: ['$totalCapacity', { $add: ['$reservedCount', '$soldCount'] }] },
        item.quantity
      ]
    }
  },
  { $inc: { reservedCount: item.quantity } },
  { session, returnDocument: 'after' }
);
```
- MongoDB checks the capacity condition **and** increments `reservedCount` in a **single indivisible operation**. Only 1 user can win the last 2 tickets!
- **Deadlock prevention**: If a user books multiple tiers (`VIP` + `General`), `booking.service.js` sorts `items` by `ticketTypeId` before locking them so two concurrent bookings never lock Tier A → Tier B in opposite orders.
- **10-minute hold**: The booking starts as `PENDING_PAYMENT` with `holdExpiresAt = now + 10 min`. If the user doesn't pay in time, the inventory is released back to `availableCapacity`.

### Concept D: MongoDB Transactions (`session.withTransaction`)
When confirming a booking, multiple documents must change together:
1. `Booking`: `PENDING_PAYMENT` → `CONFIRMED`
2. `TicketType`: `reservedCount - qty` and `soldCount + qty`
3. `Ticket`: create `N` digital QR tickets

If step 3 fails halfway, steps 1 and 2 **must roll back** so you don't end up with a confirmed booking and 0 tickets. Wrapping them in `session.withTransaction(...)` guarantees **all-or-nothing** execution.

### Concept E: Payments, Webhooks, Idempotency & Crash Recovery
Payments happen across two networks (your server + Razorpay's servers), so anything can fail mid-flight (user closes browser after paying, server restarts, or Razorpay sends the same webhook twice).

1. **Order Creation (`POST /api/payments/create-order`)**: Creates a `Payment` doc (`status: 'CREATED'`) linked to a Razorpay order. Partial unique indexes on `Payment` ensure at most 1 `CREATED` and 1 `CAPTURED` payment per booking.
2. **Signature Verification (`POST /api/payments/verify`)**: Razorpay returns `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`. The server computes `HMAC-SHA256(orderId + "|" + paymentId, RAZORPAY_KEY_SECRET)` and compares with `crypto.timingSafeEqual` (prevents timing attacks).
3. **Webhooks (`POST /api/payments/webhook`)**:
   - Verified using the **raw request buffer** (`req.rawBody` captured in `app.js`) + `x-razorpay-signature`.
   - **Idempotency**: Inserts the `x-razorpay-event-id` into `WebhookEvent` (which has a unique index). If Razorpay retries the same webhook, MongoDB throws `11000` duplicate key and the server safely skips re-processing!
4. **Late Capture / Auto-Refund**: If a user pays right after their 10-minute hold expired (or after the event was cancelled), the booking is flagged `REFUND_PENDING` and `attemptPaymentRefund` atomically claims the `CAPTURED` payment (`status -> REFUND_PENDING`) before calling `razorpay.payments.refund()`, preventing double refunds!
5. **Background Maintenance Job (`server/src/jobs/expireHolds.job.js`)**:
   - Runs every **60 seconds** (and once right at startup via `setImmediate`).
   - **Step 1 (`reconcilePendingPayments`)**: Checks Razorpay for stale `CREATED` orders (in case the server crashed before `/verify` or webhook arrived) and retries any `REFUND_PENDING` refunds.
   - **Step 2 (`cleanupExpiredHolds`)**: Finds overdue `PENDING_PAYMENT` bookings, marks them `EXPIRED`, closes their `CREATED` payments, and releases `reservedCount`.
   - *Why Step 1 runs before Step 2*: So we never expire a booking if the customer actually paid during server downtime!

### Concept F: Cryptographic QR Tickets & Single-Use Gate Check-In
- **Signing (`generateSignedQrToken`)**: Each ticket gets a token:
  `base64url(JSON.stringify({ payload: { ticketNumber, eventId, bookingId, issuedAt }, sig: HMAC_SHA256(payload, QR_SIGNING_SECRET) }))`.
  Even if someone decodes the base64, they cannot fake a ticket without `QR_SIGNING_SECRET`.
- **Single-Use Gate Enforcement (`checkInTicket`)**:
  Two gate scanners might scan the same screenshot at the exact same time. `ticket.service.js` uses an atomic update:
  ```js
  await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: 'VALID' },
    { $set: { status: 'USED', usedAt: new Date(), checkedInBy: scannerUserId } },
    { returnDocument: 'after' }
  );
  ```
  Exactly **one** request gets the updated ticket (`200 OK`). The second gets `null`, increments `duplicateScanAttempts`, and returns `409 Conflict` ("Ticket has ALREADY been used").
- **Frontend Scanner Debounce (`CheckInScanner.jsx`)**: Camera scanners run at ~10 FPS. Using `isProcessingRef` + a 3-second `lastScannedRef` cooldown prevents the browser from firing 10 duplicate API requests per scan.

### Concept G: Authentication & Express 5 Details
- **Dual-Mode Auth**: On login/register, the server sets an `httpOnly` cookie (`token`) **and** returns `token` in JSON (stored in `localStorage` by `client/src/api/client.js` and sent as `Authorization: Bearer <token>`). `authMiddleware` accepts either, pins `algorithms: ['HS256']`, and fetches the user from MongoDB.
- **Express 5 `req.query` Quirk**: Express 5 defines `req.query` as a read-only getter on the request object, so `req.query = ...` throws a `TypeError`. `validate.middleware.js` uses `Object.defineProperty(req, 'query', { value: parsedQuery, ... })` to safely attach validated query params.
- **Graceful Shutdown (`server.js`)**: On `SIGTERM`/`SIGINT`, stops the background cleanup interval, closes the HTTP server (`server.close`), and closes MongoDB cleanly before exiting.

### Concept H: User Location, GeoJSON Coordinates & Nearby Discovery (`geo.js` & `LocationContext.jsx`)
- **GeoJSON Coordinate Order (`[longitude, latitude]`)**: MongoDB `2dsphere` GeoJSON Points strictly store `[lng, lat]` (longitude first), whereas browser `navigator.geolocation` and HTTP query params (`?lat=&lng=`) use `(lat, lng)`. `geo.js` keeps conversion helpers (`toGeoJsonPoint`, `fromGeoJsonPoint`) so those orders never get swapped accidentally.
- **Why `geoPointSchema` Uses `default: undefined`**: If Mongoose sets `location: {}` or `{ type: 'Point' }` without `coordinates` on an event without GPS coords, MongoDB's `2dsphere` index rejects the write. Defining `location` with a subschema and `default: undefined` (paired with `{ sparse: true }`) ensures events without coordinates stay cleanly omitted in MongoDB.
- **Automatic City/Venue Inference + Haversine Ranking**: If an organizer doesn't type coordinates or click **Pin My Location**, `inferVenueCoordinates(venue)` checks known hubs/landmarks first (e.g., BKC vs Lower Parel vs Andheri inside Mumbai) and falls back to Indian city centers. When `GET /api/events?lat=&lng=&radiusKm=&sort=nearest` runs, `event.service.js` computes great-circle **Haversine** distances (`distanceKm`), filters within `radiusKm` before pagination, and returns `meta.userLocation.nearestCity`.

### Concept I: Read-Only AI Concierge & Privacy Guardrails (`chat.service.js`)
- **Never Call External LLM APIs From React:** API keys (`GEMINI_API_KEY`) stay strictly on the Express backend (`POST /api/chat`), guarded by `chatLimiter` and Zod length validation (`1..500` chars).
- **Grounded Database Tool Calling (`Interactions API`):** Instead of guessing concert lineups or prices, `chat.service.js` runs `@google/genai` (`gemini-4-hydrogen`, `store: false`) in a bounded function-calling loop (`MAX_TOOL_ROUNDS = 3`) calling `search_events` (backed by `eventService.getPublicEvents`) and `get_my_status` (using verified `req.user._id` via `optionalAuthMiddleware`).
- **Secret Scrubbing & Resilient Fallback:** `get_my_status` explicitly omits `qrToken` signatures so gate credentials never leave your backend. If `GEMINI_API_KEY` is unset or rate-limited, `generateFallbackReply` queries live MongoDB directly so the bottom-right `ChatWidget` always answers truthfully with clickable `/events/:id` cards.

---

## 6. Frontend Architecture (`client/src/`)

- **Provider Tree (`App.jsx`)**:
  1. `BrowserRouter` — URL routing
  2. `ThemeProvider` — Dark / Light mode (persisted in `localStorage`)
  3. `ToastProvider` — Popup notifications
  4. `LocationProvider` — Browser geolocation / selected city hub & `radiusKm` state (`client/src/context/LocationContext.jsx`)
  5. `AuthProvider` — User session (`getMe()`, `login`, `register`, `logout`)
  6. `OrgProvider` — Active organization (`activeOrgId`, `switchOrganization`, `userRole`)
- **Route Protection (`AppRoutes.jsx`)**:
  - Public routes: `/`, `/events`, `/events/:id`, `/login`, `/register`
  - Auth-protected customer routes (`RequireAuth`): `/checkout/:bookingId`, `/my-tickets`, `/my-bookings`
  - Organizer Studio (`/organizer/*`): Wrapped in `OrganizerLayout`, which enforces login, loads organizations (or prompts to create one), and renders the Sidebar + Topbar.
  - Wrapped in an `ErrorBoundary` so unexpected render errors show a recovery screen instead of a blank page.

---

## 7. Key API Endpoints Cheat Sheet

| Domain | Method & Path | Who Can Call | Purpose |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register`, `/login`, `/logout` | Public | Create account, log in, clear cookie |
| **Auth** | `GET /api/auth/me` | Authenticated | Verify session & get current user |
| **Orgs** | `POST /api/organizations`, `GET /me` | Authenticated | Create org / list my orgs |
| **Team** | `POST / PATCH / DELETE /api/organizations/:id/members` | Org Owner | Invite staff/owner, change roles, remove members |
| **Events** | `GET /api/events`, `GET /api/events/:id` | Public | Discover published events (filters + `?lat=&lng=&radiusKm=&sort=nearest` proximity) |
| **Events** | `POST /api/organizations/:orgId/events`, `PATCH /api/events/:id/publish`, `/cancel` | Org Owner/Staff | Create, edit, publish, or cancel events (with mass refunds) |
| **Tiers** | `POST /api/events/:id/ticket-types`, `PATCH /api/ticket-types/:id` | Org Owner/Staff | Create/update ticket tiers & capacity |
| **Bookings** | `POST /api/bookings`, `POST /api/bookings/:id/cancel`, `GET /my` | Authenticated | Reserve 10-min hold, cancel hold, view bookings |
| **Payments** | `POST /api/payments/create-order`, `/verify`, `/webhook` | Customer / Razorpay | Create order, verify HMAC signature, handle webhooks |
| **Tickets** | `GET /api/tickets/my`, `POST /api/tickets/checkin` | Customer / Gate Staff | View QR passes / scan & mark ticket `USED` |
| **AI Chat** | `POST /api/chat` | Public / Optional JWT | Gemini Interactions AI Concierge (`search_events` & sanitized `get_my_status`) |
