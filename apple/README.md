# RingLater on Apple — C · Hybrid

Picked Jan 1, 2027. One product, three Apple surfaces, one shared codebase:

| Surface | What it catches | Source |
|---|---|---|
| **Safari WebExtension** (macOS + iOS) | Tapping/clicking numbers in Safari — the main tap path | `safari-extension/` reuses the Chrome extension verbatim |
| **macOS menu-bar app** | System `tel:` links outside Safari (Mail, Notes, other browsers) once RingLater is the default handler + queue | `RingLaterApple/macOS/` |
| **iOS companion + Share Extension** | Queue, reminders, paste/share a number from any app | `RingLaterApple/iOS/` + `ShareExtension/` |

Tagline everywhere: **Tap a number. Pick when it rings.** Style: Compact
Modern (teal `#0f766e` light / `#2dd4bf` dark, amber picked-moment dot).
App icon (all iPhone/iPad/Mac sizes + 1024 marketing) and adaptive
light/dark colorsets live in `RingLaterApple/Assets.xcassets/`; in-app
Appearance picker (System/Light/Dark) in menu bar + iOS companion. Credit: StarterDev. No pricing in the product.

## Download the macOS app (no Xcode, no Developer account)

GitHub Actions builds the unsigned menu-bar app on every `apple/**` push
(`.github/workflows/macos-app.yml`) and publishes a rolling prerelease:

<p align="center">
  <img src="../assets/ringlater-dmg-installer.svg" alt="RingLater macOS installer (A · Teal Ring): mint Finder window with the teal ring-clock RingLater icon, a dotted Drag to install arrow pointing at the Applications folder, and a quiet Uninstall pill bottom-right" width="660">
</p>

**Installer (recommended):**
https://github.com/femisowems/ringlater/releases/download/macos-app/RingLater-macOS.dmg

Open the DMG, drag `RingLater.app` onto Applications, then
**right-click → Open** the first time (unsigned/unnotarized until the
Apple Developer account exists; if macOS still blocks it: System
Settings → Privacy & Security → Open Anyway). The DMG (Teal Ring
designed installer window) also contains `Uninstall.command` in the
bottom-right pill.

**App zip:** https://github.com/femisowems/ringlater/releases/download/macos-app/RingLater-macOS.zip

**Uninstaller:** https://github.com/femisowems/ringlater/releases/download/macos-app/RingLater-macOS-Uninstaller.zip

The uninstaller asks you to type `UNINSTALL`, then quits RingLater and
removes the app, login item, preferences, caches, saved state and local
queue data. Hosted receipts/manage links are not deleted. Packaging is
`apple/tools/package-macos.sh`; app-icon PNGs are generated in CI by
`apple/tools/generate-icons.py` because repo pushes are text-only.

## Build the Safari extension resources

```sh
node apple/safari-extension/build-safari-extension.mjs
# -> apple/safari-extension/dist/  (manifest.json + shared files + shim)
```

The build copies `lib.js`, `content.js`, `background.js`, `queue.js`,
`options.js`, popup/options pages, CSS and icons **verbatim** from the
Chrome extension, transforms only the manifest (drops `side_panel` /
`sidePanel` / `contextMenus` — no Safari equivalents), and injects
`safari-shim.js` first so missing Chrome namespaces (`contextMenus`,
`notifications`, `alarms`) degrade to honest no-ops instead of crashing.
Receipts, hosted manage links, calendar, email/SMS setup states all carry
over because it is literally the same code.

## Package with Xcode (Mac required for this route)

```sh
xcrun safari-web-extension-packager --copy-resources \
  apple/safari-extension/dist
```

That generates an Xcode project with a containing app + Safari extension
target for macOS (add iOS with `--rebuild-project` / target settings).
Merge in the native scaffold: add `RingLaterApple/Shared` to both apps,
`macOS/` to the Mac app, `iOS/` + `ShareExtension/` to the iOS app — or
generate the native targets first with XcodeGen (`project.yml` in
`RingLaterApple/`) and add the packager's extension target to it.
Bundle IDs (register before signing): `com.starterdev.ringlater`
(iOS), `com.starterdev.ringlater.mac`, `com.starterdev.ringlater.share`,
App Group `group.com.starterdev.ringlater`.

No-Mac route: App Store Connect's Safari Web Extension Packager accepts a
ZIP of `dist/` and builds the containing app in Xcode Cloud — but that
gives you the extension only; the menu-bar/companion native code needs
the Xcode route. Either route needs the Apple Developer Program to
publish (see `docs/APPLE-DEVELOPER-APP-STORE.md`). **Nothing is published
until Femi has/approves that account.**

## Enable + test

- macOS: run the Mac app once → Safari → Settings → Extensions → enable
  RingLater → allow on websites (per-site or All Websites). Menu bar:
  “Make RingLater the default for tel: links”, then click a `tel:` link
  in Mail/Notes — schedule sheet should appear; 911/service codes must
  hand straight to FaceTime.
- iOS: run the app → Settings → Apps → Safari → Extensions → enable
  RingLater. Test tap-to-schedule in Safari, Share → RingLater from
  Messages/Notes, paste flow, reminder notifications (T-5 + due).
- Fictional numbers only in testing: (403) 555-0148.

## Honest limits

- **Safari only for web taps.** Chrome/Firefox on iOS cannot run
  extensions; other apps' `tel:` taps go to the Phone app. The companion
  covers those via Share/paste — it does not intercept them.
- **iOS default calling app is not claimed.** That requires a real VoIP
  service with the `com.apple.developer.calling-app` entitlement +
  CallKit/LiveCommunicationKit. Out of scope for the hybrid MVP.
- **macOS handler is opt-in and contested.** FaceTime/Zoom/Teams also
  register `tel:`; the user chooses the default, RingLater never steals
  it silently, and “Call now” hands off to FaceTime explicitly.
- **No context menu / side panel in Safari.** Right-click “RingLater
  this number” and side-panel routing are Chrome-only; popup is the
  Safari surface.
- **Storage does not sync** between Safari extension, native queue and
  Chrome today; hosted manage links are the shared truth per receipt.
  App Group sharing between native app + share extension is wired;
  extension↔app native messaging is a follow-up.
- **Reminders** in Safari depend on the extension's alarms/notifications
  support in that Safari build; native local notifications are the
  reliable path once a call is in the native queue.
- **macOS app compiles in CI** (GitHub Actions, unsigned DMG above);
  iOS companion/share extension and the Safari extension still need an
  Xcode build + device test, and App Store publishing needs the Apple
  Developer Program.
