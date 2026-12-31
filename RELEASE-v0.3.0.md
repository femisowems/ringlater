## RingLater v0.3.0

Tap a number. Pick when it rings. Now including numbers that aren't links.

### What's new

- **Plain-text number detection.** Phone numbers written as plain text on a
  page — `(403) 555-0148`, `403-555-0148`, `403.555.0148`, `+1…`, grouped
  international, optional extension — get a subtle dotted teal underline.
  Click one (or Tab to it and press Enter) and the RingLater popup opens
  with that exact number: Call now, in 15/30/60, or book, with a receipt.
- **Conservative matching.** Dates, times, prices, years, 7-digit locals,
  card-like groups, order/tracking strings, and bare digit strings are left
  alone. Emergency numbers are never wrapped or intercepted.
- **Receipt screen, compacted.** Success header with the scheduled time and
  receipt chip, a [Your proof | Note for them] toggle instead of two stacked
  near-duplicate cards, Done as the primary action.
- **New Options toggle: Detect plain-text numbers** (on by default, applies
  live — turning it off removes the underlines). Excluded sites and the
  master on/off switch are respected.

### Honest limits

- Some editors — Google Docs especially — draw text on canvas instead of
  DOM text, so detection may not see numbers inside the Docs editor. Select
  the number and use right-click **“RingLater this number”** there.
- Bare 10/11-digit strings and unusual groupings are deliberately not
  underlined (too order-number-like); the right-click menu covers them.
- Load-unpacked extensions cannot auto-install updates; use the in-extension
  **Download update** button, unzip into the same permanent folder, then
  `chrome://extensions` → Reload. While the repo is private, the automatic
  check cannot read the release feed without GitHub sign-in; the button
  opens this release page in your signed-in tab.
- The extension cannot send SMS itself; receipts are copy / `sms:` link /
  optional webhook.

### Install / update

Download `ringlater-extension-v0.3.0.zip` below, unzip into a permanent
folder (same folder for updates), then `chrome://extensions` → Developer
mode → Load unpacked (or Reload after replacing files).

Built by StarterDev.
