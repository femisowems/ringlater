# Changelog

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
