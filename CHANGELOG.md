# Changelog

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
