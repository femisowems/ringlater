<p align="center">
  <img src="assets/banner.svg" alt="RingLater — tap a number, pick when it rings" width="560">
</p>

<h1 align="center">RingLater</h1>

<p align="center"><strong>Tap a number. Pick when it rings.</strong><br>
Clicking a phone number shows a popup first — Call now, in 15 / 30 / 60 minutes,
or book a time — instead of your phone app opening straight away.
Every choice leaves a receipt both sides keep. Even a missed call leaves a note.</p>

<p align="center">
  <a href="https://github.com/femisowems/ringlater/actions/workflows/ci.yml"><img src="https://github.com/femisowems/ringlater/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/femisowems/ringlater/releases/tag/v0.9.2"><img src="https://img.shields.io/badge/version-v0.9.2-0f766e" alt="version v0.9.2"></a>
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

<p align="center"><em>28-second walkthrough (sample demo). Live site:
<a href="https://ringlater.starterdev.com">ringlater.starterdev.com</a> ·
Latest release: <a href="https://github.com/femisowems/ringlater/releases/latest">v0.9.2</a></em></p>

RingLater is three pieces that share one idea:

1. **Chrome extension** — intercepts phone-number clicks on any website
   (`tel:` links and plain-text numbers) and asks first.
2. **Business embed + WordPress plugin** — a business adds one script tag
   (or the plugin) to its own site; visitors get the same popup with no
   extension installed.
3. **Hosted receipts** — private manage links both sides can confirm,
   reschedule, cancel, or edit from, with no account and no app.

Emergency numbers (911, 112, 999, …) and service codes (211/311/411/511/
611/711/811) are **never** intercepted. “Just dial” is always one click away.

## What it does

### Tap popup

- **Call now** — only then does the phone app open. Add an optional reason
  (Quote, Emergency, Existing job, Billing, Reschedule, Other) and a
  one-line detail first, so the note exists even if nobody answers.
- **In 15 / 30 / 60 minutes** — tiles show the actual clock time;
  reminders fire 5 minutes before and at the time, with **Call now** and
  **Snooze 10 min** buttons on the notification.
- **Book a time** — quick picks (In 2 hours, Tomorrow 9:00 AM,
  Tomorrow 2:00 PM, Next weekday 9 AM) plus RingLater's own calendar +
  time panel for any custom day/time (Chrome's native picker silently
  no-ops in some builds, so RingLater doesn't rely on it).
- Desktop/wide windows get a landscape two-column popup; narrow windows
  get the compact sheet. The popup footer stamps the version, so a stale
  tab running an older script is obvious.
- Plain-text numbers on the page get a dotted teal underline (click, or
  Tab + Enter). Detection is conservative — dates, prices, order numbers,
  and card-like groups are left alone — and skips code, inputs, editable
  areas, and hidden text. Select any number and right-click
  **“RingLater this number”** for anything detection missed.

### Side panel

Keep RingLater beside the page: upcoming queue, searchable receipts, and
quick-schedule. **With the panel open, clicking a number routes straight
into it** — number, host, and label autopopulate, the card flashes and
takes focus, and no modal covers the page. Panel closed, you get the
normal popup. Choose which the toolbar button opens in
Options → Toolbar button opens. Receipts refresh live in both surfaces.

### Receipts

Every choice creates a receipt (reference like `RL-7K2Q`, time, number,
site, reason/detail) with two texts: **your proof** and a **note for
them** that leads with who you are and your callback number. Receipts are
compact, searchable rows with All / Upcoming / Past filters; expand one
for proof/note tabs and Open manage / Call / Copy / Text / Cancel actions.
Raw manage-token URLs are never displayed — they live behind the buttons
(copied/texted texts keep the full link).

- **Outcome marking** — Answered / Missed / Voicemail / No answer, plus a
  note, with a follow-up nudge after the call. Receipts become a call log.
- **Export / import** — back up receipts + settings to a JSON file and
  restore anywhere (merge or replace). Secrets are never exported;
  manage links only if you opt in.
- **Reminder sync** — reschedule or cancel from a manage link and the
  extension alarm moves with it (poll on startup, every 15 minutes, and
  on popup/side-panel open; server state wins).

### Manage links (both ends)

Scheduling also creates a private hosted page, linked in both texts
(`ringlater.starterdev.com/r/RL-XXXX?t=…`). Each side gets its own link —
no account — to **confirm, reschedule, cancel, or edit**, with a timeline
showing who changed what. Tokens are unguessable (only hashes are stored),
links expire 7 days after the call, and invalid/expired links get their
own clear states. Only the minimum fields are sent (the two numbers,
optional name/label, time, reason/detail — never the page URL or browsing
data); turn hosted links off in Options to keep receipts entirely local.
If the hosted page is unreachable, the receipt says so plainly and
everything local keeps working.

### Calendar

Google Calendar / Outlook / `.ics` buttons on the receipt screen, manage
page, and emails, with a stable event ID per receipt so re-adding after a
reschedule updates the same event (cancellations send `METHOD:CANCEL`).
Options → Calendar can auto-download the .ics or open the Google link on
schedule. No calendar account access, no OAuth — you confirm in your own
calendar app.

### Email receipts — setup needed

Options has a guided setup (add email → 6-digit code → choose receipts /
reminders / changes → send a test) for branded receipt, reminder, and
change emails, with an Email proof tab and consent-gated “also email
them”. Sending runs through the hosted backend (Resend) and is
**env-gated**: until the backend has a Resend account, verified domain
(SPF/DKIM/DMARC), and `RESEND_API_KEY` / `EMAIL_FROM` set, the UI says
“not set up yet” instead of pretending mail was sent. Steps are in
[`web/README.md`](web/README.md).

### Automatic SMS — setup needed

Server-side texts (Twilio) for receipts, reminders, reschedules, and
cancellations, with explicit consent (Options tick for your number,
per-receipt tick for theirs — never pre-ticked), STOP/START honoured via
webhook, and delivery status tracked. Like email, this is **env-gated**:
until a Twilio account, sending number, A2P 10DLC registration (US), and
`TWILIO_*` / `SMS_SEND_TOKEN` env are configured, Options says so plainly
and **“Text it”** (your messaging app, note prefilled) remains the
fallback. Nothing is faked as sent. Every SMS scenario across the call
lifecycle is mapped in [docs/SMS-TEMPLATES.md](docs/SMS-TEMPLATES.md).

### For businesses: embed + WordPress

Add RingLater to your own site — visitors need no extension:

```html
<script src="https://ringlater.starterdev.com/embed.js"
  data-business="your-id" data-name="Your Business"
  data-number="+14035550148" defer></script>
```

Taps on your `tel:` links open the popup (Call now / 15 / 30 / 60 / Book,
reason, details, unchecked SMS consent); receipts land in a private queue
dashboard (`/business/<id>?t=…`) with settings, hours, and your install
snippet. **Fail-open:** if the script fails to load, links dial normally;
emergency numbers and “Just dial” always dial.

**WordPress?** Install the plugin zip from the
[v0.9.0 release](https://github.com/femisowems/ringlater/releases/tag/v0.9.0)
(Plugins → Add New → Upload), activate, then Settings → RingLater —
business name, number, hours. No code editing; the embed is added
sitewide automatically. Source in
[`wordpress/ringlater-embed/`](wordpress/ringlater-embed/).

### Website

[ringlater.starterdev.com](https://ringlater.starterdev.com) — mobile-first
Compact Modern homepage with an interactive demo, feature tour, embed and
WordPress sections, install steps, and honest FAQ. Unknown routes get a
branded 404 (“This number isn't in service”); unknown `/api/*` routes
return JSON 404s.

## Install the extension

1. Download `ringlater-extension-v0.9.2.zip` from the
   [latest release](https://github.com/femisowems/ringlater/releases/latest)
   and unzip it into a **permanent folder** (don't rename or move it
   later — Chrome ties receipts/settings to that path).
2. Open `chrome://extensions`, turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder containing `manifest.json`.
4. Pin RingLater to the toolbar, hard-refresh any open tabs, and tap a
   phone number. The popup footer should read v0.9.2.

Works in Chrome on Mac/Windows/Linux and ChromeOS. Try it on `test.html`
in this repo, or any site with a clickable number. Tabs opened before
install/update hold an orphaned script: **Test popup** and the right-click
menu revive the current tab on demand, with a one-click **Reload this
tab** fallback. Browser-internal pages (`chrome://…`, the Web Store) are
off-limits to every extension.

## Install on macOS

The Mac menu-bar app (queue + system `tel:` handler) installs from a
designed **A · Teal Ring** DMG — no Xcode, no Apple Developer account:

<p align="center">
  <img src="assets/ringlater-dmg-installer.svg" alt="RingLater macOS installer (A · Teal Ring): mint Finder window with the teal ring-clock RingLater icon, a dotted Drag to install arrow pointing at the Applications folder, and a quiet Uninstall pill bottom-right" width="660">
</p>

1. Download **[RingLater-macOS.dmg](https://github.com/femisowems/ringlater/releases/download/macos-app/RingLater-macOS.dmg)**
   (rolling build from GitHub Actions, refreshed on every `apple/**` push).
2. Open the DMG and **drag RingLater onto Applications**.
3. First launch: **right-click RingLater in Applications → Open**
   (unsigned/unnotarized until the Apple Developer account exists; if
   macOS still blocks it: System Settings → Privacy & Security →
   Open Anyway). It lives in the menu bar — no Dock icon.

Prefer a zip? **[RingLater-macOS.zip](https://github.com/femisowems/ringlater/releases/download/macos-app/RingLater-macOS.zip)**
contains just the app. All macOS assets live on the
[macos-app prerelease](https://github.com/femisowems/ringlater/releases/tag/macos-app).

### Uninstall (macOS)

Use the **Uninstall** pill in the DMG, or download
**[RingLater-macOS-Uninstaller.zip](https://github.com/femisowems/ringlater/releases/download/macos-app/RingLater-macOS-Uninstaller.zip)**.
It asks you to type `UNINSTALL`, then quits RingLater and removes the
app, login item, preferences, caches, saved state, and local queue data.
Hosted receipts/manage links are not deleted. Details:
[`apple/README.md`](apple/README.md).

## Updating

RingLater checks GitHub Releases once a day (toggle in Options) and badges
the toolbar icon when a newer version exists; the popup and Options show
the installed version with **Check for updates** / **Download update**
buttons. Honest platform limit: Chrome only auto-installs updates from
the Chrome Web Store, so a load-unpacked install updates by hand —
download the zip, unzip into the *same permanent folder* (replace the
files), then `chrome://extensions` → **Reload**, and hard-refresh open
tabs. The check sends no user data. Version history:
[CHANGELOG.md](CHANGELOG.md), per-release notes in
[`docs/releases/`](docs/releases/).

## Privacy

- **Local first.** Settings, scheduled calls, and receipts live in
  `chrome.storage.local`. No account, no analytics, no tracking.
- **Network calls, all disclosed:** the daily update check (version lookup
  only); one POST per receipt to the hosted endpoint when manage links
  are on (minimum fields, above); email/SMS sends only when you've set
  them up and consented; and an optional webhook (off by default) that
  POSTs each receipt as JSON to *your* HTTPS endpoint, with Chrome asking
  permission for that one origin when you save it.

## Honest limits

- **Email and automatic SMS need provider setup** (Resend / Twilio) on the
  hosted backend — see above. Until then the UI says “setup needed” and
  “Text it” / copy carry the receipt.
- **Answered vs. missed can't be detected** from a plain `tel:` dial —
  outcome marking is manual, by design.
- **Plain-text detection is conservative** and can't see numbers inside
  canvas editors (e.g. Google Docs) or cross-origin iframes; the
  right-click menu covers those.
- **Reminders need Chrome running.** If Chrome is closed at the due time,
  the call surfaces when Chrome next runs (notifies within 24 hours;
  older is marked missed). Alarms re-register on startup.
- **Receipt times are your device's local time**, no timezone
  abbreviation. In another timezone, say so in the detail line.
- **Chrome desktop/ChromeOS for the extension; macOS menu-bar app via
  DMG** (unsigned local build, above). iOS companion + Safari extension
  are scaffolded, not yet published — see Roadmap.

## Permissions, and why

| Permission | Why |
|---|---|
| `storage` | Settings, scheduled calls, receipts — all local. |
| `alarms` | Fire the 5-minute and due-time reminders. |
| `notifications` | Show those reminders (Call now / Snooze buttons). |
| `contextMenus` | “RingLater this number” on selected text/links. |
| `sidePanel` | The side-panel queue/quick-schedule surface. |
| `scripting` + `activeTab` | Revive the current tab on demand when its script is orphaned. `activeTab` is granted by your click, covers only that tab, only then. |
| Content script on all sites | Must run on any website to catch number clicks before the phone app opens, and to underline plain-text numbers locally. Nothing it reads leaves your machine. Excluded sites and the on/off toggle are in Options. |
| Optional host access | Requested on Options save, only for the hosted-receipts and/or webhook origin you configured. No broad host access. |
| Update check (no permission) | Version lookup against GitHub Releases via CORS. No user data sent. |

## Development

Extension: vanilla JS/CSS, Manifest V3, no build step. Hosted app:
Next.js 15 + React 19 + TypeScript (strict), Prisma + PostgreSQL (Neon),
deployed on Vercel.

- `manifest.json`, `lib.js` (shared logic), `content.js` (Shadow-DOM tap
  popup), `background.js` (service worker: storage, alarms,
  notifications, menu, hosted links, sync), `popup.html/js` +
  `sidepanel.html` + `queue.js` (toolbar/side-panel queue + receipts),
  `options.html/js` (settings, email/SMS setup, export/import)
- `web/` — homepage, manage pages, business dashboard, `embed.js`, APIs
  (receipts, email, SMS, calendar, business); deploy + provider setup in
  [`web/README.md`](web/README.md)
- `wordpress/ringlater-embed/` — WordPress plugin wrapping the embed
- `docs/` — [SMS templates](docs/SMS-TEMPLATES.md),
  [release notes](docs/releases/)
- `tests/smoke.test.js` — extension smoke tests (`node tests/smoke.test.js`)
- `test.html` — manual test page with sample numbers

**CI** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on
every push to `main` and every pull request: extension smoke tests, web
tests, and TypeScript typecheck. Run them locally the same way:

```bash
node tests/smoke.test.js
cd web && npm ci && npx prisma generate && npm test && npm run typecheck
```

## Roadmap / what's left

- [ ] Resend setup — email sending live (account, domain DNS, env vars)
- [ ] Twilio setup — SMS sending live (account, number, A2P 10DLC, webhook)
- [ ] Chrome Web Store listing (unlisted first) for one-click install + auto-updates
- [ ] Real-business validation of the embed / WordPress plugin
- [ ] Smart defaults per business, analytics, team/shared queue
- [ ] Firefox / Edge ports
- [x] Apple C · Hybrid (`apple/`): Safari WebExtension for macOS + iOS
  reusing this extension, SwiftUI menu-bar `tel:` handler, iOS companion
  + share extension. The **macOS app compiles in GitHub Actions and
  ships as the Teal Ring DMG + uninstaller** (above); App Store
  publishing still needs the Apple Developer Program + device test
  (see [`apple/README.md`](apple/README.md))
- [ ] Android companion / dialer route
- [ ] Voicemail-to-note

Bugs and ideas: [open an issue](https://github.com/femisowems/ringlater/issues).

## Licence

MIT — see [LICENSE](LICENSE). Built by **StarterDev**.
