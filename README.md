<p align="center">
  <img src="assets/banner.svg" alt="RingLater — tap a number, pick when it rings" width="560">
</p>

<h1 align="center">RingLater — Chrome extension</h1>

<p align="center"><strong>Tap a phone number on a website, get a popup with choices — instead of your
phone app opening straight away.</strong></p>

<!-- CI badge is static "pending" until .github/workflows/ci.yml is pushed
     (GitHub App needs Workflows write permission); then swap for the live
     actions/workflows/ci.yml/badge.svg badge. -->
<p align="center">
  <a href="https://github.com/femisowems/ringlater/actions"><img src="https://img.shields.io/badge/CI-pending-8a6d1a" alt="CI pending"></a>
  <a href="https://github.com/femisowems/ringlater/releases/tag/v0.9.1"><img src="https://img.shields.io/badge/version-v0.9.1-0f766e" alt="version v0.9.1"></a>
  <img src="https://img.shields.io/badge/Chrome-MV3-4285F4?logo=googlechrome&logoColor=white" alt="Chrome MV3">
  <img src="https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs&logoColor=white" alt="Next.js 15">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript strict">
  <img src="https://img.shields.io/badge/Prisma-PostgreSQL-2D3748?logo=prisma&logoColor=white" alt="Prisma PostgreSQL">
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue" alt="License MIT"></a>
  <img src="https://img.shields.io/badge/status-free%20while%20in%20beta-2dd4bf" alt="status free while in beta">
</p>

<p align="center">
  <a href="https://ringlater.starterdev.com">
    <img src="assets/ringlater-walkthrough-horizontal.gif" alt="Animated RingLater walkthrough: tapping a phone number opens Call now, In 15, In 30, In 60, or Book choices, then a text receipt with a manage link both sides can use to confirm, reschedule, cancel, or edit" width="800">
  </a>
</p>

<p align="center"><em>28-second walkthrough — tap a number, pick when it rings (sample demo). Click through to <a href="https://ringlater.starterdev.com">ringlater.starterdev.com</a>.</em></p>

RingLater intercepts clicks on `tel:` phone-number links in Chrome — and,
since v0.3.0, phone numbers written as plain text on the page too (dotted
teal underline; click, or Tab + Enter) — and shows a popup first — on desktop/wide windows a landscape two-column
layout (reason/details left; Call now, callback tiles, and Book right),
on narrow windows the compact vertical sheet:

- **Call now** — only then does the phone app open. Add an optional reason
  (Quote, Emergency, Existing job, Billing, Reschedule, Other) and a one-line
  detail first, so even a missed call leaves a note.
- **In 15 / 30 / 60 minutes** — schedule the call; RingLater reminds you
  5 minutes before and again at the time.
- **Book appointment** — quick picks (In 2 hours, Tomorrow 9:00 AM,
  Tomorrow 2:00 PM, Next weekday 9 AM), or tap the teal calendar button
  to pick any custom day and time.

Every choice creates a **receipt** (reference like `RL-7K2Q`, timestamp,
number, website, reason/detail) with two texts: your proof, and a note for the
other side. The note leads with who you are and your callback number (when
you've added them in Options), asks plainly — “Hi, it's Alex, (437) 555-0100.
Could we speak Thu, Dec 31 at 3:22 PM? Re: Existing job - Testing 123. Sent
with RingLater (ref RL-QT7J).” — and puts the reference last. Receipts live
in the toolbar popup, where you can copy them or open your messaging app with
the note prefilled (“Text it to them”). The receipt screen shows one text at
a time behind a [Your proof | Note for them] toggle.

**Manage links (v0.5.0).** When you schedule, book, or call with a note,
RingLater also creates a private hosted manage page and puts its link in
both texts (`Manage: https://ringlater.starterdev.com/r/RL-XXXX?t=…`).
Either side can open their own link — no account — to **confirm,
reschedule (15/30/60 or book), cancel, or edit** the detail/callback
number, and the page timeline shows who changed what. Links carry an
unguessable token (only its hash is stored server-side) and expire
7 days after the call. Toggle and endpoint live in Options
(**Hosted manage links**, default endpoint
`https://ringlater.starterdev.com`); only the minimum fields are sent
(the two numbers, optional name/label, time, reason/detail — never the
page URL or browsing data). If the hosted page is unreachable or not yet
deployed, the receipt screen says so plainly and the local receipt/texts
work exactly as before, just without a link. The web app lives in
[`web/`](web/) (Next.js + Prisma/Neon); see `web/README.md` for deploy
steps. Automatic SMS is env-gated on the hosted backend (see v0.9.0 below); until configured, “Text it to them” carries the note and link via your messaging app.

**Calendar + side-panel routing (v0.8.1).** The teal calendar button opens RingLater’s own panel reliably (direct handler, scrolls into view, version stamped in the popup footer so a stale tab is obvious); tabs holding an orphaned older script are taken over on re-injection. With the side panel open, clicking a number routes there instead of a modal — quick-schedule populates with reason/detail, flashes, and takes focus; detection follows tab/page changes and receipts refresh live.

**Email, sync, outcomes, backup (v0.8.0).** Options has a guided email
setup (verify → preferences → test) for branded receipt/reminder/change
emails via the hosted endpoint (Resend, env-gated — see `web/README.md`;
honest "not set up yet" until configured), with Email proof on receipts
and consent-gated "also email them". Manage-page reschedule/cancel/confirm
now syncs back to your local reminders (poll on startup, every 15 min,
and on popup/side-panel open). Mark outcomes (Answered / Missed /
Voicemail / No answer + note) on any receipt. Export/import a JSON backup
of receipts + settings from Options (secrets excluded; manage links only
if you opt in).

**Business embed, automatic SMS, calendar (v0.9.0).** Businesses can add
RingLater to their own site with one script tag — visitors need no
extension:

```html
<script src="https://ringlater.starterdev.com/embed.js"
  data-business="your-id" data-name="Your Business"
  data-number="+14035550148" defer></script>
```

Taps on tel: links open the popup (Call now / 15 / 30 / 60 / Book, reason,
details, unchecked SMS consent); receipts land in a private business queue
dashboard (`/business/<id>?t=…`). Fail-open: if the script fails, links dial
normally; emergency numbers and “Just dial” always dial. WordPress plugin
zip ships with the release (Settings → RingLater).

Automatic SMS (Twilio, server-side) sends receipt/reminder/reschedule/cancel
texts when configured — consent is explicit (Options tick for your number,
per-receipt tick for theirs), STOP opt-outs are honoured, delivery status is
tracked. Until the provider env is set (see `web/README.md`), Options says
so plainly and “Text it” remains the fallback — nothing is faked as sent.

Calendar: Google / Outlook / .ics buttons on the receipt screen, manage
page, and emails, all with a stable event ID per receipt so re-adding after
a reschedule updates the same event. Options → Calendar can auto-download
the .ics or open the Google link on schedule (you confirm in your calendar
app; no calendar account access).

Every SMS scenario across the call lifecycle (creation, confirmation,
reminders, reschedule/cancel, outcomes, expiry, compliance, owner alerts)
is mapped in [docs/SMS-TEMPLATES.md](docs/SMS-TEMPLATES.md), with the MVP
set for a hosted receipt page.

Emergency numbers (911, 112, 999, …) are **never** intercepted — they dial
directly. A “Just dial” path is always one click away, and you can turn
interception off or exclude specific websites in Options.

## Install (unpacked, for testing)

1. Unzip `ringlater-extension-v0.9.1.zip` (or clone this repo).
2. In Chrome, open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the folder containing `manifest.json`.
5. Pin RingLater from the puzzle-piece menu if you want it in the toolbar.

Works in Chrome on Mac/Windows/Linux and ChromeOS. Tabs opened before
install/update hold an orphaned script; since v0.4.0, **Test popup** and the
right-click menu revive the current tab on demand (via the `activeTab` grant
your click already gives), and offer a one-click **Reload this tab** if that
fails. Browser-internal pages (`chrome://…`, the Web Store) remain off-limits
to every extension. Plain-text underlines on an old tab still need that tab
reloaded once.

## Try it

Open `test.html` from this folder in Chrome (drag it into a tab), or visit any
site with a clickable phone number, and click the number. You should get the
RingLater popup instead of the phone app. Also try:

- Scheduling “In 15 minutes”, then opening the toolbar popup to see the
  countdown, receipt, and cancel button.
- Clicking a plain-text number (dotted underline) in the test page, and
  confirming the “Must NOT be underlined” card stays plain.
- Selecting any number, right-clicking, and choosing
  **“RingLater this number.”**
- The **Test popup** button in the toolbar popup.
- The **Side panel** button (or set Options → Toolbar button opens →
  Side panel): quick-schedule the number detected on the current page,
  with the queue and receipts staying open beside it.
- Receipts in the toolbar/side panel are compact rows — search, filter
  All/Upcoming/Past, tap to expand proof/note with Open manage / Call /
  Copy / Text / Cancel. Raw manage-token URLs are never displayed;
  they live behind the buttons (copied/texted texts keep the full link).
- Reminder notifications carry **Call now** and **Snooze 10 min**
  buttons.

## Updating

RingLater checks GitHub Releases for a newer version once a day (toggle in
Options) and badges the toolbar icon when one exists. The toolbar popup and
Options both show the installed version, a **Check for updates** button, and
— when an update is available — a **Download update** button.

Honest platform limit: Chrome only auto-installs extension updates from the
Chrome Web Store. A load-unpacked install like this one cannot replace
itself, so updating is: click **Download update**, unzip into the *same
permanent folder* RingLater lives in (replace the files), then open
`chrome://extensions` and tap **Reload** on RingLater. Keep the folder in
one permanent place — and don't rename it: Chrome ties an unpacked
extension's identity (settings, receipts, scheduled calls) to that folder
path, so a moved/renamed folder looks like a brand-new install with empty
receipts.

This repository is public
([github.com/femisowems/ringlater](https://github.com/femisowems/ringlater)),
so the automatic daily/manual check reads the GitHub Releases API directly
— no sign-in — and the **Download update** button opens the release zip
asset itself (falling back to the
[releases page](https://github.com/femisowems/ringlater/releases/latest)).
If a check ever fails, RingLater says so plainly and Download still opens
the GitHub release. The check sends no user data and needs no extra
permission: GitHub's API allows the cross-origin read. Bugs and ideas:
[open an issue](https://github.com/femisowems/ringlater/issues). Version history: [CHANGELOG.md](CHANGELOG.md) (per-release notes in
[`docs/releases/`](docs/releases/)).

## Privacy

- **Local first.** Settings, scheduled calls, and receipts are stored in
  `chrome.storage.local` on your machine. No account, no analytics, no
  tracking. Network calls: the daily update check above (plain version
  lookup, no user data; toggle in Options) and, when **Hosted manage
  links** is on (default), one POST per receipt to the configured
  endpoint with the minimum fields listed above. Turn hosted links off
  in Options to keep receipts entirely local.
- **Optional webhook (off by default).** If you set a webhook URL in Options,
  each receipt is POSTed as JSON to *your* endpoint (HTTPS required;
  HTTP allowed only for localhost). Chrome asks permission for that one
  origin when you save it — the extension holds no broad host access. That is the hook a
  backend could use to actually send SMS to both parties.

## Honest limits (v0.7.0)

- **The extension cannot send SMS by itself.** It creates the receipt texts
  (with manage links when hosted creation succeeds), lets you copy them or
  open your messaging app with one prefilled, and can POST them to your
  webhook. Automatic two-party SMS sending needs an SMS provider on the
  hosted backend (not yet connected).
- **Manage links need the hosted page deployed.** Until
  `ringlater.starterdev.com` is live (see `web/README.md`), link creation
  fails gracefully: the receipt screen reports “Manage link unavailable”
  and everything else works locally. Reschedule/cancel on the manage page
  updates the hosted receipt and timeline; it does not yet move the
  extension's local reminder (queue sync is future work).
- **Plain-text detection is conservative.** Clear shapes match —
  `(403) 555-0148`, `403-555-0148`, `+1…`, grouped international — while
  dates, times, prices, order/tracking strings, card-like groups, 7-digit
  locals, and bare 10/11-digit strings are left alone, so some real numbers
  (bare digits, unusual grouping) won't underline. The right-click menu
  covers those. Toggle in Options (**Detect plain-text numbers**, on by
  default, applies live). Detection skips code, inputs, editable areas,
  existing links/buttons, and hidden text, and caps work per page.
- **Canvas editors (e.g. Google Docs) can't be detected.** Docs draws text
  on canvas rather than DOM text, so plain-text detection may not see
  numbers inside the Docs editor. Use select + right-click
  **“RingLater this number”** there.
- **Receipt times are your device's local time**, with no timezone
  abbreviation (abbreviations are ambiguous across regions). If the other
  side is in a different timezone, say so in the detail line.
- **Answered vs. missed cannot be detected** from a plain `tel:` dial.
  Call-now receipts log the attempt and your note before dialling, so the
  context exists either way.
- Reminders are Chrome notifications. If Chrome is closed at the due time,
  the call surfaces as due when Chrome next runs (within 24 hours it
  notifies; older than that it is marked missed in the queue). Alarms are
  re-registered on startup.
- Chrome desktop/ChromeOS only for now — see below.

## Permissions, and why

| Permission | Why |
|---|---|
| `storage` | Settings, scheduled calls, receipts — all local. |
| `alarms` | Fire the 5-minute and due-time reminders. |
| `notifications` | Show those reminders. |
| `contextMenus` | “RingLater this number” on selected text/links. |
| `scripting` + `activeTab` | Revive the current tab on demand (Test popup / right-click) when it was opened before install/update and its script is orphaned. `activeTab` is granted by your click and covers only that tab, only then — no standing access to all tabs. |
| Content script on all sites | Must run on any website to catch phone-number clicks before the phone app opens. It listens for clicks on `tel:` links and scans visible page text locally for phone-number shapes to underline (plain-text detection, toggle in Options). Nothing it reads leaves your machine. Excluded sites and the on/off toggle are in Options. |
| Optional host access (configured origins) | Requested on Options save, only for the hosted-receipts endpoint origin (when hosted links are on) and/or your webhook origin, so receipts can be POSTed there. No broad host access. |
| Update check (no permission) | Daily/manual version lookup against GitHub Releases; the API's CORS headers allow it without host access. No user data sent. |

## Next: Mac, iOS & Android

Chrome extension first, then the same idea on other platforms. Honest routes:

- **Mac:** Chrome already covers Mac desktops. A Safari version is a Safari
  Web Extension (largely the same web code, wrapped in a small Mac app via
  Xcode). A menu-bar companion could hold the queue/reminders natively.
- **iOS:** Safari Web Extensions ship inside an iOS wrapper app and only run
  in Safari — taps in Maps/Messages/other apps cannot be intercepted. Becoming
  the default calling app (iOS 18.2+) requires being a genuine VoIP calling
  app with Apple's entitlement, which is a much bigger build.
- **Android:** Chrome for Android does not support extensions. Routes are a
  Firefox for Android add-on (same web code), a share-sheet/dialer companion,
  or requesting the default-dialer role — which means building a full phone
  app. To be scoped after the extension proves the flow.

## Development

Vanilla JS/CSS, Manifest V3, no build step.

- `manifest.json` — extension manifest
- `lib.js` — shared logic (number parsing, receipts, alarm planning, update-check parsing)
- `content.js` — Shadow-DOM popup injected into pages
- `background.js` — service worker: storage, alarms, notifications, menu, hosted links, webhook
- `popup.html` / `popup.js` — toolbar popup (queue + receipts)
- `options.html` / `options.js` — settings
- `web/` — hosted receipt pages (Next.js + Prisma/Neon): manage links,
  confirm/reschedule/cancel/edit either end; deploy notes in `web/README.md`
- `assets/` — Compact Modern logo (`logo.svg`) and README banner
- `test.html` — manual test page with sample numbers
- `tests/smoke.test.js` — Node smoke tests for the shared logic
  (`node tests/smoke.test.js`)

## Licence

MIT — see `LICENSE`. Credit: StarterDev.
