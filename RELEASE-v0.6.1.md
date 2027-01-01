## RingLater v0.6.1

Book date/time picker actually opens.

### Fixed
- In some Chrome builds the native date/time picker silently never
  opened from the popup — clicking the field only highlighted a segment.
  Clicking the field or the teal calendar button now opens RingLater's
  own calendar + time panel in the popup (month grid, hour/minute/AM-PM,
  Done), with "Use browser picker instead" still available inside it.
  Typing the date/time segments manually still works; Esc closes the
  panel first, then the popup.
- Manage page: clicking the book field opens its picker too.
- Back button (← Back) on the receipt screen returns to the popup with
  your selections preserved; scheduling again replaces the prior
  receipt/alarms rather than duplicating them.

### Update
Use Check for updates in the extension, or download
ringlater-extension-v0.6.1.zip below, unzip into the SAME permanent
folder (replace contents; do not rename/move), then
chrome://extensions -> Reload.

Built by StarterDev.
