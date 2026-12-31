# Security Policy

## Supported versions

RingLater is pre-1.0. Security fixes land on the latest release on `main`;
older unpacked builds are not maintained — update before reporting.

## Reporting a vulnerability

Please report security issues **privately**, not in a public issue:

- Preferred: GitHub private vulnerability reporting on this repository
  (Security tab → “Report a vulnerability”), if enabled.
- Or email **femi@starterdev.com** with “RingLater security” in the subject.

Include what you found, how to reproduce it (555 numbers only — never real
phone numbers, receipts, or webhook URLs), and the Chrome version/OS.
You should get an acknowledgement within a few days. Please give a reasonable
window to fix before any public disclosure.

## Scope notes

- RingLater stores settings, scheduled calls, and receipts locally in
  `chrome.storage.local`. It makes no network calls unless the user configures
  their own webhook (HTTPS required; HTTP only for localhost), for which Chrome
  requests an optional permission for that single origin. The only other
  network call is the daily update check against GitHub Releases (a plain
  version lookup, no user data; toggle in Options).
- Emergency numbers are never intercepted.
- The content script listens for clicks on `tel:` links and (toggleable)
  scans visible page text locally for phone-number shapes to underline;
  nothing it reads leaves the machine. Page-derived values shown in the
  popup are escaped before rendering. `activeTab` + `scripting` are used
  only to revive the tab the user just invoked RingLater on.
