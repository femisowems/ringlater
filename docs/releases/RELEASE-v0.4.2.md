## RingLater v0.4.2

Repository is public — update checker copy cleaned up.

### Changed
- This repo is now public, so the automatic daily/manual update check reads the GitHub Releases API directly (no sign-in) and **Download update** opens the release zip asset itself.
- Removed stale "while the repo is private" wording from the README, code comments, and the feed-failure message (now: "Couldn't check automatically just now — Download opens the GitHub release.").
- Honest limit unchanged: load-unpacked installs cannot auto-install updates (only the Chrome Web Store can), so updating is download, unzip into the same folder, Reload.

### Update
Download ringlater-extension-v0.4.2.zip below, unzip into the SAME permanent folder (replace contents; do not rename or move it, receipts/settings are tied to the path), then chrome://extensions -> Reload.

Built by StarterDev.
