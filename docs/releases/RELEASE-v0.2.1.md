# RingLater v0.2.1

Tap a number. Pick when it rings.

## What's fixed

- Toolbar popup layout: the popup was capping its width against Chrome's
  initially small popup viewport, squeezing the tagline to one word per
  line and stretching the toggle. It now renders at a fixed 360px with a
  normal-sized toggle and a shorter Updates card. The same squeeze check
  was applied to Options, the on-page call popup, and the test page.

## Install / update

Download `ringlater-extension-v0.2.1.zip` below, unzip it into the same
permanent folder RingLater lives in (replace the files), then open
`chrome://extensions` and tap **Reload** on RingLater. First install:
unzip anywhere permanent, enable Developer mode at `chrome://extensions`,
choose **Load unpacked**, and select the folder.

## Honest limits

- Chrome only auto-installs extension updates from the Chrome Web Store,
  so a load-unpacked install updates by download + reload — the in-popup
  **Check for updates** / **Download update** buttons start that flow.
- While this repository is private, the automatic check cannot read the
  release feed without GitHub sign-in; RingLater says so and the download
  button opens this page in your signed-in tab.
- The extension cannot send SMS by itself; receipts are copy, an `sms:`
  hand-off, or an optional webhook to your own backend.

Built by StarterDev.
