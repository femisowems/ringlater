# Apple Developer + App Store steps (RingLater Hybrid)

Nothing here is done yet, and nothing publishes without Femi's account
and explicit go-ahead.

## 1. Apple Developer Program

- Enrol at developer.apple.com/programs — **99 USD per membership year**
  (local currency where available). Individual enrolment is enough;
  organisation enrolment needs a D-U-N-S number and legal-entity checks.
- This is required to: sign for real devices, use TestFlight, register
  App IDs/App Groups, and distribute on the App Store (Safari extensions
  ship inside an app through the App Store; macOS also allows Developer
  ID + notarization outside the store).
- Simulator + unsigned local runs do not need membership.

## 2. Register identifiers

In Certificates, Identifiers & Profiles:

- App IDs: `com.starterdev.ringlater` (iOS),
  `com.starterdev.ringlater.mac` (macOS),
  `com.starterdev.ringlater.share` (share extension),
  Safari extension target ID from the packager project
  (typically `com.starterdev.ringlater.SafariExtension` — keep whatever
  Xcode generates, just register it).
- App Group: `group.com.starterdev.ringlater`, enabled on all of the
  above. This is what lets app + share extension share the queue file.

## 3. Build + sign

1. `node apple/safari-extension/build-safari-extension.mjs`
2. `xcrun safari-web-extension-packager --copy-resources apple/safari-extension/dist`
3. Merge native scaffold (see `apple/README.md`), set Team + signing
   (Automatically manage signing is fine), bump version/build together
   across app + extensions.
4. Archive (Product → Archive) for iOS and macOS separately, or use
   Xcode Cloud. App Store Connect's web packager (ZIP of `dist/`) is an
   alternative for the extension-only build.

## 4. App Store Connect record

- One app record per platform (iOS app covers iPhone/iPad; macOS
  separate), name **RingLater**, subtitle “Tap a number. Pick when it
  rings.”, category Utilities (Safari extensions also surface under
  Extensions), support URL ringlater.starterdev.com, privacy policy
  https://ringlater.starterdev.com/privacy.
- Privacy labels: match reality — receipts sent to the hosted endpoint
  only when scheduling (numbers, optional name/label/reason/detail);
  no tracking, no ads. Declare data types accordingly and keep the
  in-app/extension disclosure identical.
- Screenshots: schedule popup, queue, receipt/manage link, menu bar
  (Mac), share sheet (iOS). Fictional 555 numbers only.
- Review notes: explain the extension intercepts `tel:` clicks in
  Safari only, emergency numbers are never intercepted, “Just dial”
  always available, and how to enable the extension (Settings steps) —
  reviewers reject extensions they cannot switch on (Guideline 4.4.2:
  must run on current Safari, not interfere with system/Safari UI).
- No pricing/IAP in the MVP: free while in beta, consistent with the
  rest of RingLater. Adding paid unlocks later means Apple IAP rules
  (Guideline 3.1) — a separate decision for Femi.

## 5. TestFlight → review → release

- Internal TestFlight first (Femi's devices): Safari tap flow, share,
  paste, menu-bar handler, reminders, emergency bypass.
- External TestFlight optional for a small beta.
- Submit for App Review; expect questions about `tel:` handling and
  data sent to ringlater.starterdev.com — answer from the privacy page.
- Updates ship as new app builds through the App Store (no
  `update_url` in Safari). Keep extension version = app version.

## Costs / gates summary

| Item | Cost / gate |
|---|---|
| Apple Developer Program | 99 USD/year — **Femi's call, not yet bought** |
| Mac + Xcode | Needed for native hybrid build (Femi has a MacBook Air) |
| App Review | Human review; extension enablement steps must be foolproof |
| VoIP default-calling entitlement | Not requested; would need a real calling service |
