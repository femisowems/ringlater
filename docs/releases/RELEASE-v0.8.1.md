# RingLater v0.8.1

Calendar button fix + side-panel routing.

## Fixed
- Calendar button double-checked: the reported tab was running an
  orphaned pre-v0.6.1 script (old helper text) whose native picker
  silently no-ops. Hardened regardless — direct button handler,
  panel scrolls into view, version stamped in the popup footer,
  re-injection takes over stale scripts. Manage page calendar too.
- Side panel open + click a number → routes to quick-schedule
  (populates, flashes, focus) instead of a modal. Closed → popup.
- Side panel detection follows tab/page changes; receipts refresh
  live; outcome/email detail buttons bind after every render.

## Update
Check for updates, or unzip into the SAME permanent folder (replace,
do not rename/move), then `chrome://extensions` → Reload, and
hard-refresh any already-open tab (Ctrl/Cmd+Shift+R) so it drops
the old injected script. The popup footer should read v0.8.1 and
the helper "Tap the field or calendar…".

Built by StarterDev.
