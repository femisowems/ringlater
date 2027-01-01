# RingLater v0.9.0

Business embed, automatic SMS (env-gated), and calendar integration.

## New

- **Business embed** — one script tag adds RingLater to a business site
  (visitors need no extension): popup on tel: taps, fail-open, emergency
  numbers dial directly, receipts + manage links, private queue dashboard,
  WordPress plugin zip attached.
- **Automatic SMS** — Twilio-backed receipt/reminder/change texts when the
  hosted backend is configured; explicit consent, STOP honoured, delivery
  status. Until then Options says setup-needed and "Text it" is the
  fallback. Setup steps (incl. A2P 10DLC) in `web/README.md`.
- **Calendar** — Google / Outlook / .ics buttons on receipts, manage page,
  and emails; stable event ID so reschedules update the same event;
  optional auto-add in Options.

## Update

Check for updates in the extension, or download the zip below, unzip into
the SAME permanent folder (replace contents, do not rename/move), then
`chrome://extensions` → Reload and hard-refresh open tabs.

Built by StarterDev.
