# RingLater v0.2.0

Tap a phone number on a website, get a popup with choices — call now, in
15/30/60 minutes, or book — instead of the phone app opening straight away.
Every choice leaves a receipt.

## What's new

- **Update checker + one-click download.** RingLater now checks GitHub
  Releases daily (toggle in Options) and badges the toolbar icon when a
  newer version exists. The popup and Options show the installed version, a
  **Check for updates** button, and a **Download update** button.
- **Standards audit fixes:** webhook requires HTTPS, optional per-origin
  host access instead of broad access, receipt validation, malformed
  `tel:` URI guard.
- Community files: Code of Conduct, Contributing, Security, Accessibility.

## Install / update

Download `ringlater-extension-v0.2.0.zip` below.

- **First install:** unzip into a permanent folder, open
  `chrome://extensions`, enable Developer mode, **Load unpacked**, choose
  the folder.
- **Updating:** unzip into the *same* folder (replace the files), then
  `chrome://extensions` → **Reload** on RingLater. Settings and receipts
  carry over.

## Honest limits

Chrome only auto-installs extension updates from the Chrome Web Store; a
load-unpacked install cannot replace itself, so updating is download +
reload. While this repo is private, the automatic update check cannot read
the release feed without sign-in and says so in the popup — the download
button still opens this page in your signed-in tab. The extension cannot
send SMS by itself (receipts are copyable / `sms:` hand-off / optional
webhook), and only `tel:` links are intercepted.

Credit: StarterDev. MIT licence.
