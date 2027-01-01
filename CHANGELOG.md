# Changelog

Release notes for each version live in [`docs/releases/`](docs/releases/);
downloadable zips are on
[GitHub Releases](https://github.com/femisowems/ringlater/releases).
The detailed history follows the index below.

| Version | Notes | Download |
| --- | --- | --- |
| v0.9.2 | [Release notes](docs/releases/RELEASE-v0.9.2.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.9.2) |
| v0.9.1 | [Release notes](docs/releases/RELEASE-v0.9.1.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.9.1) |
| v0.9.0 | [Release notes](docs/releases/RELEASE-v0.9.0.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.9.0) |
| v0.8.1 | [Release notes](docs/releases/RELEASE-v0.8.1.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.8.1) |
| v0.8.0 | [Release notes](docs/releases/RELEASE-v0.8.0.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.8.0) |
| v0.7.0 | [Release notes](docs/releases/RELEASE-v0.7.0.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.7.0) |
| v0.6.1 | [Release notes](docs/releases/RELEASE-v0.6.1.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.6.1) |
| v0.6.0 | [Release notes](docs/releases/RELEASE-v0.6.0.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.6.0) |
| v0.5.0 | [Release notes](docs/releases/RELEASE-v0.5.0.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.5.0) |
| v0.4.3 | [Release notes](docs/releases/RELEASE-v0.4.3.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.4.3) |
| v0.4.2 | [Release notes](docs/releases/RELEASE-v0.4.2.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.4.2) |
| v0.4.1 | [Release notes](docs/releases/RELEASE-v0.4.1.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.4.1) |
| v0.4.0 | [Release notes](docs/releases/RELEASE-v0.4.0.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.4.0) |
| v0.3.1 | [Release notes](docs/releases/RELEASE-v0.3.1.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.3.1) |
| v0.3.0 | [Release notes](docs/releases/RELEASE-v0.3.0.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.3.0) |
| v0.2.1 | [Release notes](docs/releases/RELEASE-v0.2.1.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.2.1) |
| v0.2.0 | [Release notes](docs/releases/RELEASE-v0.2.0.md) | [GitHub release](https://github.com/femisowems/ringlater/releases/tag/v0.2.0) |

---

## Unreleased — Apple C · Hybrid scaffold (2027-01-01)

- Safari WebExtension build (`apple/safari-extension/`) reusing the Chrome extension verbatim with a Safari manifest transform + API shim; SwiftUI native scaffold (`apple/RingLaterApple/`): macOS menu-bar queue + `tel:` handler, iOS companion queue/paste, share extension, shared App Group queue, hosted manage-link client, local reminders. Docs for Apple Developer/App Store steps and honest limits in `apple/README.md`. Not compiled or published — Xcode build, device test, and Apple Developer Program still ahead.

## 0.9.2 — 2027-01-01

- Email/SMS setup-needed indication: Options checks Resend/Twilio status on load, shows amber setup banners, and Send code/test clicks explain clearly (inline + toast) that nothing was sent when unconfigured or unreachable. Other silent no-ops (verify/preferences/test/pause, update check, import) now notify too.

## 0.9.1 — 2027-01-01

- Popup margins: consistent 20–30px padding in tap popup (desktop + mobile), receipt, toolbar, side panel, and embed; roomier chips/fields.
- Website mockup-A parity: side-panel routing demo, book presets/date picker, searchable receipts export/import, update checker, manage-link cards, WordPress settings mock.

## 0.9.0 — 2027-01-01

- **Business embed.** Hosted `embed.js` for business sites
  (`data-business` config): tel: interception fail-open, Compact Modern
  popup (Call now / 15 / 30 / 60 / Book, reason/details, unchecked SMS
  consent), hosted receipts with manage links, private queue dashboard
  `/business/<id>?t=…` with settings/hours + install snippet, homepage
  section, and a WordPress plugin (`wordpress/ringlater-embed/`).
- **Automatic SMS (Twilio, env-gated).** Receipt/reminder/reschedule/cancel
  texts server-side when `TWILIO_*` + `SMS_SEND_TOKEN` are configured;
  explicit consent enforced, STOP/START webhook + delivery status,
  Options status/test + send-automatically toggle. Honest
  setup-required until configured; "Text it" remains the fallback.
  Setup incl. A2P 10DLC (US) / Canada notes in `web/README.md`.
- **Calendar.** Google / Outlook / .ics on receipt screen, manage page,
  and emails; stable UID per ref so reschedules update the same event;
  token-checked `/api/calendar/[ref]` .ics endpoint; Options auto-add
  (download .ics or open Google link, no OAuth).


## 0.8.1 — 2027-01-01

- **Calendar button, double-checked.** Owner screenshot showed the
  pre-v0.6.1 helper text ("Tap the calendar…"), i.e. that tab was
  running an orphaned older content script whose button called
  Chrome's native `showPicker()` — the silent no-op. Current code
  verified headlessly (SVG-path click opens, second click closes,
  field click reopens, no errors) and hardened anyway: direct button
  handler (one click = one toggle, no delegated double-toggle),
  `aria-expanded`, explicit `[hidden]` CSS, panel scrolls into view,
  popup footer stamps the running version, and re-injection now
  takes over/tears down a prior script instead of returning.
  Manage page gets the same in-page calendar panel (was native-only).
- **Side panel routing.** With the side panel open (runtime Port
  presence), clicking a number routes to quick-schedule instead of a
  modal: number/host/label populate, reason chips + detail, card
  flashes, focus moves there, page shows a brief "Sent to side
  panel" toast. Panel closed → normal popup; slow/no reply → popup
  fallback, never dials. Context menu routes the same way.
- **Side panel stays current.** Detection re-runs on tab/page change
  (poll + focus + visibility; manual entry never overwritten),
  receipts/queue refresh live via storage listener, outcome/email
  buttons in receipt detail now bind after every render (they were
  bound once on the empty list), Call now saves its receipt first,
  and Book opens the full Book flow on the page.

## 0.8.0 — 2027-01-01

- **Email receipts (guided setup, Direction B).** Options walks you
  through it: enter email → 6-digit code → choose receipts / reminders /
  changes → send a test. Branded HTML + plain-text emails (receipt,
  reminder, rescheduled, cancelled, call-now proof) with Manage + Call
  buttons. **Email proof** on the receipt screen and in receipt detail;
  **also email them** only with their email + an explicit consent tick.
  Pause / change / remove any time. Sending runs server-side via Resend
  and is env-gated: until `RESEND_API_KEY` + `EMAIL_FROM` are configured
  (see `web/README.md`), setup says so plainly and nothing is sent.
- **Reminder sync.** The extension polls hosted receipt status (startup,
  every 15 minutes, and when the popup/side panel opens). Reschedule,
  cancel, or confirm on the manage page and your local receipt, alarms,
  and queue follow — server wins, your outcome note is preserved, and a
  "Synced: …" note shows what changed. Offline is a graceful no-op.
- **Outcome marking.** Answered / Missed / Voicemail / No answer + note
  on receipt detail (toolbar + side panel) and the receipt screen, a
  follow-up notification 15 minutes after due time, outcome in search
  and exports. Closes issue #5.
- **Export / import.** Options backup to JSON (receipts incl. outcomes +
  settings; secrets never exported, manage links only on explicit opt-in
  with a warning) and restore with merge/replace, validation, and
  re-armed reminders. Closes issue #4.

## 0.7.0 — 2027-01-01

- **Whole-extension revamp, Direction A · Compact Modern Evolved.**
  Toolbar popup, side panel, Options, tap popup, and receipt screen
  share one polished teal system; all behaviour preserved (desktop
  two-column / mobile sheet, Book quick picks + calendar panel, Back).
- **Side panel (new).** Chrome side panel beside the page:
  quick-schedule the number detected on the current tab (or type one)
  with Call now / In 15 / In 30 / In 1 hr, upcoming queue, receipts,
  settings shortcuts. Open it from the popup's **Side panel** button,
  or make it the toolbar click in Options (**Toolbar button opens:
  Popup / Side panel**, default Popup).
- **Receipts, compact.** Search + All/Upcoming/Past filters, one-line
  rows (number never wraps, status pill, ref chip), tap to expand
  Your proof / Note for them tabs with Open manage, Call, Copy,
  Text it to them, Copy link, Cancel call. Raw manage-token URLs are
  no longer displayed — buttons instead (copied/texted texts keep the
  full link).
- **Updates collapse** to one quiet line ("Up to date · Check") and
  only expand with Download + steps when an update (or a failed
  check) needs attention.
- **Reminder notification buttons:** Call now and Snooze 10 min
  (moves the call, its alarms, and its receipt); dismiss as usual.

## 0.6.1 — 2027-01-01

- **Book date/time picker actually opens.** In some Chrome builds the
  native `showPicker()` silently does nothing from the extension popup
  (field clicks only highlighted a segment). Clicking the field or the
  teal calendar button now opens RingLater's own calendar + time panel
  in the popup — month grid, hour/minute/AM-PM, Done — with
  "Use browser picker instead" still available inside it. Typing the
  segments manually still works; Esc closes the panel first.
- Manage page: clicking the book field opens its picker too.
- **Back button on the receipt screen** (← Back, top-left) returns to
  the popup with number/reason/detail/time preserved; scheduling again
  replaces the prior receipt and alarms instead of duplicating them.

## 0.6.0 — 2027-01-01

- **Desktop landscape popup (Layout A).** On wide windows (≥768px) the
  popup becomes a centered two-column landscape card (~840px): number,
  status, reason chips, detail, and your-details on the left; Call now,
  15/30/60 callback tiles, Book appointment, and Just dial on the right.
  Columns scroll independently so the card always fits the viewport.
  Narrow/mobile windows keep the compact vertical sheet unchanged.
- **Book 3 quick picks + custom.** Book appointment leads with quick
  picks — In 2 hours, Tomorrow 9:00 AM, Tomorrow 2:00 PM, Next weekday
  9 AM — plus a custom date/time field with the prominent teal calendar
  button, live summary, and validation.
- Receipt screen adapts to wide windows (centered 640px card).

## 0.5.0 — 2026-12-31

- **Hosted manage links.** Scheduling, booking, or calling with a note now
  creates a private hosted receipt page (`web/`, Next.js + Prisma/Neon)
  and puts a manage link in both texts — recipient link in the note for
  them, caller link in your proof. Either side can confirm, reschedule
  (15/30/60 or book), cancel, or edit detail/callback from their end, no
  account; timeline records who changed what. Two unguessable tokens
  (hashes only stored), expiry 7 days after the call. Options toggle +
  endpoint (default `https://ringlater.starterdev.com`, HTTPS-only,
  optional per-origin permission on save, minimum-fields payload).
  Offline / not-yet-deployed degrades gracefully to the local receipt
  with an honest status line; receipt screen gains Open manage page +
  Copy link. Real SMS sending still needs a provider; “Text it” carries
  the link.
- **Header label cleanup.** Anchor text like
  “403.569.3325Mon–Sat 8:30–4:30” no longer garbles the popup header —
  phone shapes and opening-hours soup are stripped, useful names kept
  (“Centre for Newcomers”), host-only fallback otherwise.

## 0.4.3 — 2026-12-31

- Book appointment: prominent teal calendar button attached to the
  date/time field (white calendar icon, "Pick date and time"), helper
  text, and a shared focus ring — the picker affordance is now obvious
  instead of relying on Chrome's tiny native indicator (hidden to avoid
  duplication). Field or button click opens the native picker; manual
  typing still works. Quick-pick chips and summary verified above the
  Book button.

## 0.4.2 — 2026-12-31

- **Repository is public.** The update checker now reads the public
  GitHub Releases API directly (daily automatic + manual check, no
  sign-in), and **Download update** opens the release zip asset itself.
  Removed the stale "while the repo is private" copy from the README,
  code comments, and the feed-failure status message (now generic:
  "Couldn't check automatically just now — Download opens the GitHub
  release."). Load-unpacked installs still cannot auto-install — only
  the Chrome Web Store can do that — so updating remains download,
  unzip into the same folder, Reload. Historical entries below keep
  their original private-repo wording as history.

## 0.4.1 — 2026-12-31

- **Book appointment date/time fixed.** Clicking the field now opens the
  native date/time picker (previously only the small calendar indicator
  did, so clicks appeared to do nothing), with a visible calendar icon.
  Quick-pick chips — In 2 hours, Tomorrow 9:00 AM, Tomorrow 2:00 PM,
  Next weekday 9 AM, each labelled with the actual day/time — fill the
  field in one tap, so manual entry is rarely needed. A live summary line
  ("Fri, Jan 1 at 9:00 AM") and inline validation (past/too-far) with a
  clear disabled Book button. Default is now a sensible slot (tomorrow
  9 AM in the evening) instead of ~1 hour from now. Manual typing still
  works via keyboard focus.

## 0.4.0 — 2026-12-31

- **Logo A · Compact Modern applied** (picked earlier, now shipped): teal
  open ring-clock with amber picked-moment dot regenerated at
  16/32/48/128px, `assets/logo.svg` + `assets/banner.svg` added, popup and
  Options headers use the Ring**Later** lockup and the tagline “Tap a
  number. Pick when it rings.”
- **Already-open tabs revive on demand.** Test popup and the right-click
  menu now re-inject into the current tab (via `activeTab` + `scripting`,
  granted by your click — no broad host access) when its content script
  was orphaned by an install/update, with a one-click **Reload this tab**
  fallback. Content script remains idempotent, so no duplicate UI or
  underlines.
- **Sweep fixes:** calls that came due while Chrome was closed surface on
  startup (notify within 24h, then marked missed) instead of vanishing;
  scheduled queue pruned/capped like receipts; stale/absurd bookings
  rejected; duplicate receipt saves deduped; NANP service codes
  (211/311/411/…) dial directly like emergency numbers; excluded-host
  matching tolerates ports/paths/`*.`; countdown no longer says “in 0 min”;
  webhook deliveries time out after 8s and report status in Options;
  update check de-duplicated with a 10s timeout; notification click opens
  the queue as a proper page; focus trap reads the shadow root correctly;
  label contrast darkened; manifest description shortened to store limits.

## 0.3.1 — 2026-12-31

- SMS receipt copy rewrite. The note for them now leads with who you are
  and your callback number (when provided) and asks plainly — “Hi, it's
  Alex, (437) 555-0100. Could we speak Thu, Dec 31 at 3:22 PM? Re: Existing
  job - Testing 123. Sent with RingLater (ref RL-QT7J).” — instead of the
  anonymous, ref-first “A caller asked to speak at … If you missed it”.
  The missed-call line now appears only on Call-now notes (“If we miss each
  other, please call me back”), never before a scheduled time. Your proof
  is a concise confirmation (number, time, reason, ref, T-5 reminder).
  Trailing punctuation in the detail is normalized (no “123....”), and the
  templates use plain ASCII punctuation with no emoji, so a typical note
  fits two GSM SMS segments. Reminder notifications use the same voice.
  Times remain device-local with no timezone abbreviation (documented in
  README). No manage/reschedule link yet — that needs the web app.

## 0.3.0 — 2026-12-31

- Plain-text phone number detection: clear phone shapes in page text
  (`(403) 555-0148`, `403-555-0148`, `403.555.0148`, `+1…`, grouped
  international, optional extension) get a dotted teal underline; click or
  Tab + Enter opens the same RingLater popup with that exact number.
  Conservative matching rejects dates, times, prices, years, 7-digit
  locals, card-like groups, order/tracking strings, bare digit strings,
  and emergency numbers. Skips code/inputs/editable areas/links/buttons/
  hidden text; per-page caps; SPA content via debounced MutationObserver.
- New Options toggle **Detect plain-text numbers** (default on, applies
  live — turning it off removes underlines).
- Receipt screen redesign: compact success header (check, “Scheduled for
  3:22 PM”, date + T-5 reminder, RL-XXXX chip), segmented
  [Your proof | Note for them] toggle showing one receipt text at a time
  (Copy copies the visible one), Done primary full-width, “Call now
  instead” quiet, one-line SMS honesty footer. Same pass for Call-now.
- Honest limit: canvas editors such as Google Docs may not expose DOM
  text, so detection may not work inside the Docs editor; the right-click
  “RingLater this number” route remains.

## 0.2.1 — 2026-12-31

- Toolbar popup layout fix: the popup no longer caps its width against
  Chrome's initially small popup viewport (`max-width:100vw` removed,
  explicit 360px width), so the tagline, toggle, and Updates card render
  at full width instead of squeezed. Shorter update-status copy; same
  squeeze audit applied to Options, the on-page popup, and `test.html`.

## 0.2.0 — 2026-12-31

- Update checker: daily automatic check against GitHub Releases (toggle in
  Options) plus a manual **Check for updates** button in the toolbar popup
  and Options. Toolbar badge + notification when a newer version exists,
  one-click **Download update**, and clear replace-files + Reload steps.
  Chrome only auto-installs Web Store updates, so load-unpacked updating is
  download + reload by design. While the repo is private the automatic
  check reports that honestly and the button opens GitHub signed-in.
- Standards audit fixes: webhook requires HTTPS (HTTP only for localhost),
  broad host permission replaced with optional per-origin access, receipt
  validation in the service worker, malformed `tel:` URI guard.
- Community files: Code of Conduct, Contributing, Security, Accessibility.

## 0.1.0 — 2026-12-31

- First release: intercept `tel:` clicks on any website with a popup —
  Call now (optional reason/detail note), in 15/30/60 minutes, or book an
  appointment — instead of the phone app opening straight away.
- Receipts for every choice (copyable, `sms:` hand-off, optional webhook),
  scheduled-call reminders, right-click "RingLater this number", excluded
  sites, emergency numbers never intercepted.
