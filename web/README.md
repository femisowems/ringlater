# RingLater web — hosted receipt pages

The hosted half of [RingLater](../README.md): when the Chrome extension
schedules a call (or places a call-now), it can create a **hosted receipt**
here and get back two private manage links — one for the recipient, one for
the caller. Either side can open their link (phone-first, no account) to
**confirm, reschedule (15/30/60 tiles or book a time), cancel, or edit** the
call, and see the timeline of what changed.

Stack matches RefReady conventions: Next.js 15 + React 19 + TypeScript,
Prisma on Neon Postgres, zod validation, vitest.

## Architecture

```
web/
  app/
    page.tsx                    landing (what RingLater is; no pricing)
    r/[ref]/page.tsx            receipt page (noindex), renders ReceiptClient
    api/receipts/route.ts       POST create receipt -> two manage links
    api/receipts/[ref]/route.ts GET receipt + actor + timeline (?t=token)
    api/receipts/[ref]/actions/ POST confirm|reschedule|cancel|edit
  components/ReceiptClient.tsx  phone-first Compact Modern teal UI, live clock
  lib/
    tokens.ts      32-byte base64url tokens; SHA-256 hash-only storage;
                   timing-safe verify; expiry = scheduled + 7d (call-now + 7d)
    validation.ts  zod schemas (ref RL-XXXX, phone shapes, time windows)
    transitions.ts pure state machine + actor permission rules
    sms.ts         notification previews (see "SMS hook" below)
    store.ts       storage abstraction (Prisma / in-memory dev / fail-closed)
    auth.ts        token -> receipt + actor (404 generic, 410 expired)
    http.ts        CORS, in-memory rate limit, error shape
  prisma/schema.prisma  Receipt + TimelineEvent
  tests/                tokens/expiry, validation, transitions, API round trip
```

### Security model

- Each receipt has **two unguessable tokens** (32 random bytes, base64url):
  recipient and caller. Only their **SHA-256 hashes** are stored; raw tokens
  are returned once at creation and never logged or re-exposed.
- A token identifies its actor. Invalid token and unknown ref are an
  indistinguishable `404` with no PII; a valid token past expiry gets `410`
  with no receipt data. Cancelled/expired receipts cannot mutate (`409`).
- The callback number is **caller-only** to edit (`403` for the recipient);
  either side may edit the detail/reason.
- Notification previews never contain the other side's token — they carry
  the literal placeholder `Manage: <their link>`.
- Headers (next.config): CSP with `frame-ancestors 'none'`, `nosniff`,
  `Referrer-Policy: no-referrer` (token must not leak via Referer),
  `X-Robots-Tag: noindex` on `/r/*` and `/api/*`, plus page-level noindex meta.
- CORS: `chrome-extension://*` and `moz-extension://*` always allowed (the
  extension creates receipts), plus `ALLOWED_ORIGINS` if configured. OPTIONS
  preflight handled on every API route.
- Rate limiting: basic in-memory per-IP fixed windows (create 30/10 min,
  actions 120/10 min, reads 240/10 min). **Serverless caveat:** on Vercel
  each instance counts separately and counters reset on cold start — this
  blunts casual abuse only. Move to Upstash Redis / Vercel KV for real limits.

### Storage

`lib/store.ts` picks the backend:

| Situation | Backend |
|---|---|
| `DATABASE_URL` set | Prisma → Neon Postgres (production) |
| No `DATABASE_URL`, `NODE_ENV != production` | In-memory dev store, labelled `devStore` in create responses; data vanishes on restart |
| No `DATABASE_URL`, production | **Fails closed**: API returns `503 setup-required` — receipts are never silently kept in memory |

## API

### `POST /api/receipts`

```jsonc
// request
{
  "ref": "RL-7K2Q",                 // RL-XXXX from the extension
  "kind": "scheduled",              // or "call-now"
  "callerName": "Alex",             // optional
  "callerMobile": "(437) 555-0100", // optional callback number
  "recipientNumber": "(403) 555-0148",
  "recipientLabel": "Sam",          // optional
  "scheduledFor": "2027-01-02T20:00:00.000Z",
  "reason": "Existing job",         // optional
  "detail": "Testing 123",          // optional
  "host": "example.com"             // optional, where the number was tapped
}
// 201 response — raw tokens appear only here, inside the links
{
  "ref": "RL-7K2Q",
  "status": "scheduled",
  "manageUrl": "https://ringlater.starterdev.com/r/RL-7K2Q?t=…",       // recipient
  "callerManageUrl": "https://ringlater.starterdev.com/r/RL-7K2Q?t=…", // caller
  "expiresAt": "2027-01-09T20:00:00.000Z"
}
```

Duplicate `ref` → `409 ref_exists` (extension should regenerate and retry).

### `GET /api/receipts/[ref]?t=token`

`{ receipt, actor: "recipient"|"caller", timeline }` — receipt excludes token
hashes. `404` invalid, `410` expired, `503` setup-required.

### `POST /api/receipts/[ref]/actions`

```jsonc
{ "t": "…", "action": "confirm" }
{ "t": "…", "action": "reschedule", "scheduledFor": "2027-01-03T20:00:00.000Z" }
{ "t": "…", "action": "cancel", "reason": "Something came up" }   // reason optional
{ "t": "…", "action": "edit", "detail": "Gate code 1234" }        // either actor
{ "t": "…", "action": "edit", "callerMobile": "(437) 555-0199" }  // caller only
// 200 -> { receipt, actor, timeline, notificationPreview }
```

Rules: confirm only from `scheduled`/`rescheduled`; reschedule → status
`rescheduled` (needs a fresh confirm), new time must be future and < 2 years,
expiry extends to new time + 7d; cancel from any live status; cancelled or
expired → `409`. Every action appends a timeline event with its actor.

## SMS hook (not implemented)

No SMS is sent by this app. `lib/sms.ts` builds the exact copy the other side
*would* receive (`notificationPreview` in action responses, shown on the
receipt page as "Note for the other side" with a copy button). To send for
real later:

1. Pick a provider (e.g. Twilio) and add its credentials as env vars.
2. In the actions route, after `store.update`, replace `<their link>` in the
   preview with the other side's own manage URL — note the raw token is not
   stored, so the sender must either mint links it can reconstruct (it
   cannot from hashes) or store an encrypted copy of each token for sending.
   Decide this deliberately; do not weaken hash-only storage by accident.
3. Ship the compliance floor from `../docs/SMS-TEMPLATES.md` first: consent
   confirmation (#31) and STOP handling (#32), with legal/carrier review.

Until then the extension's existing flow (copy / "Text it to them") plus the
manage link in the note covers the recipient-manage use case.

## Privacy / minimal PII

Only what the receipt needs: two phone numbers, optional names/label, reason,
one-line detail, optional host, times, status, timeline notes. No accounts,
no analytics, no tracking. Links expire 7 days after the scheduled time;
expired rows should be purged on a schedule once deployed (a cron deleting
`expiresAt < now() - 30d` is enough). Numbers are shown only to a holder of
one of the two manage tokens.

## Local development

```bash
cd web
npm install
npm run dev          # http://localhost:3000 — in-memory dev store, no DB needed
npm test             # vitest
npm run typecheck
npm run build        # prisma generate && next build
```

Seed a fictional receipt against a running dev server:

```bash
curl -s -X POST localhost:3000/api/receipts -H 'Content-Type: application/json' -d '{
  "ref":"RL-7K2Q","kind":"scheduled","callerName":"Alex",
  "callerMobile":"(437) 555-0100","recipientNumber":"(403) 555-0148",
  "recipientLabel":"Sam","scheduledFor":"2027-01-02T20:00:00.000Z",
  "reason":"Existing job","detail":"Testing 123"}'
# open the returned manageUrl
```

For a real database locally, copy `.env.example` to `.env.local`, set
`DATABASE_URL`, then `npm run db:push`.

## Deploy (Vercel + Neon) — steps for the owner

Nothing here is deployed yet. When ready:

1. **Neon**: create a project/database (e.g. `ringlater`), copy the pooled
   connection string.
2. **Vercel**: import the `femisowems/ringlater` repo, set **Root Directory**
   to `web/`. Framework preset: Next.js. Build command is the package
   `build` script (`prisma generate && next build`).
3. **Env vars** (Production + Preview):
   - `DATABASE_URL` — Neon pooled connection string (`?sslmode=require`).
   - `NEXT_PUBLIC_BASE_URL` — `https://ringlater.starterdev.com`.
   - `ALLOWED_ORIGINS` — optional; extension origins are always allowed.
4. **Schema**: run once against Neon: `DATABASE_URL=… npm run db:push`
   (or `db:migrate` + `db:deploy` if migration history is wanted).
5. **Domain**: add `ringlater.starterdev.com` in Vercel → Domains, then the
   DNS record it asks for (CNAME to Vercel) at the starterdev.com DNS host.
6. **Verify**: create a fictional receipt (555 numbers) via the API, open
   both manage links, confirm/reschedule/cancel, and check the timeline.
   Confirm a production request *without* `DATABASE_URL` would 503 rather
   than store in memory (fail-closed by design).
7. **Extension wiring**: done in extension v0.5.0 — it POSTs each receipt
   to `<endpoint>/api/receipts` (Options toggle + endpoint, default
   `https://ringlater.starterdev.com`), puts the recipient `manageUrl` in
   the note-for-them text and the `callerManageUrl` in the caller's proof,
   and degrades to the local receipt when this app is unreachable.

## Email receipts (v0.8.0) — setup

Email is **env-gated and fail-closed**: without both variables below,
`/api/email/*` answers `503 setup-required` and the extension says so.
No email is ever faked as sent.

1. Create a free [Resend](https://resend.com) account (no card needed for
   the free tier).
2. Add and verify a sending domain/subdomain, e.g. `ringlater.starterdev.com`
   or `mail.starterdev.com` — Resend shows the DNS records (SPF/DKIM, and
   DMARC recommended); add them in Cloudflare DNS, DNS-only.
3. Create a Resend API key (sending access).
4. In Vercel project `ringlater` → Settings → Environment Variables
   (Production + Preview), set:
   - `RESEND_API_KEY` = the key
   - `EMAIL_FROM` = `RingLater <receipts@ringlater.starterdev.com>`
     (address on the verified domain)
   - Optional `EMAIL_TOKEN_SECRET` = any long random string (signs
     verification/preferences tokens; defaults to the Resend key).
5. Redeploy, then check `GET /api/email/status` returns
   `{"configured":true}` and run the guided setup in extension Options.

Design notes: stateless signed tokens (no new DB tables/migration),
6-digit codes hashed + 15-minute expiry + rate limits, preferences token
is the send capability, also-email-them requires explicit consent in the
request, templates are HTML + plain text with Manage/Call buttons.
