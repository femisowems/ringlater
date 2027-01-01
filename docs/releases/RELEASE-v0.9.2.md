# RingLater v0.9.2

No more silent no-ops.

## Fixed
- Options checks email (Resend) and SMS (Twilio) setup on load and shows a clear amber **setup needed — nothing will be sent** banner when the hosted server is not configured (green when ready, warning when unreachable).
- Clicking **Send code**, Verify, Send test email, or Send test text while unconfigured now shows an inline notice plus a toast explaining exactly what to configure — instead of appearing to do nothing.
- Audit of other silent paths: email preferences/test/pause without verification, update check with no response, invalid save/import now all notify plainly.

## Update
Check for updates or download the zip, unzip into the SAME permanent folder (replace contents), `chrome://extensions` → Reload, hard-refresh open tabs.

Built by StarterDev.
