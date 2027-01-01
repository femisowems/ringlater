## RingLater v0.5.0

Hosted manage links + header label cleanup.

### New
- Scheduling, booking, or calling with a note creates a private hosted
  manage page and puts its link in both texts. Either side can confirm,
  reschedule (15/30/60 or book), cancel, or edit from their end — no
  account. Receipt screen: Open manage page + Copy link.
- Options: **Hosted manage links** toggle + endpoint (default
  `https://ringlater.starterdev.com`). Minimum fields only; links expire
  7 days after the call. If the hosted page is unreachable, the local
  receipt still works and says so plainly.
- Web app source in `web/` (Next.js + Prisma/Neon). Deploy steps in
  `web/README.md` — links go live once `ringlater.starterdev.com` is
  deployed; until then the extension degrades gracefully.

### Fixed
- Popup header label no longer garbles anchor text like
  "403.569.3325Mon-Sat 8:30-4:30" — clean name or host only.

### Update
Use Check for updates in the extension, or download
ringlater-extension-v0.5.0.zip below, unzip into the SAME permanent
folder (replace contents; do not rename/move), then
chrome://extensions -> Reload.

Built by StarterDev.
