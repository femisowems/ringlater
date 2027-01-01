## RingLater v0.4.0

Logo applied + full sweep fixes.

### New
- **Compact Modern logo** (direction A, picked Dec 31): teal open ring-clock with amber dot, regenerated at 16/32/48/128, lockup in popup/Options, banner in README.
- **Already-open tabs revive on demand:** Test popup and right-click re-inject into the current tab when it was opened before install/update, with a one-click Reload-this-tab fallback. Uses activeTab + scripting (your click grants it, that tab only) — no broad host access.

### Fixed
- Calls due while Chrome was closed surface on startup (notify within 24h, then marked missed) instead of vanishing.
- Queue pruning/caps, stale/absurd booking rejection, duplicate-save dedupe.
- Service codes (211/311/411/...) dial directly like emergency numbers.
- Excluded-host matching tolerates ports/paths; countdown, webhook timeout + delivery status in Options, update-check timeout/dedupe, notification queue page, focus trap, label contrast, manifest description length.

### Update
Download ringlater-extension-v0.4.0.zip below, unzip into the same permanent folder (replace contents, do not rename/move it — receipts and settings are tied to that path), then chrome://extensions -> Reload.

Built by StarterDev.
