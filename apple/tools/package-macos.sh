#!/bin/bash
# Package RingLater.app as:
#   RingLater-macOS.zip              (app only, existing download)
#   RingLater-macOS.dmg              (installer: drag to Applications)
#   RingLater-macOS-Uninstaller.zip  (standalone uninstaller)
# Usage: package-macos.sh <path-to-RingLater.app> [output-dir]
set -euo pipefail

APP_PATH="${1:?Usage: package-macos.sh <path-to-RingLater.app> [output-dir]}"
OUTPUT_DIR="${2:-.}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
UNINSTALLER="$SCRIPT_DIR/uninstall-ringlater.command"

test -d "$APP_PATH"
test -f "$UNINSTALLER"

# Icon gate: fail packaging instead of shipping the generic placeholder
# icon. actool must have compiled the asset catalog into the bundle and
# Info.plist must point Finder/LaunchServices at it.
RESOURCES="$APP_PATH/Contents/Resources"
if [ ! -f "$RESOURCES/Assets.car" ] || [ ! -s "$RESOURCES/AppIcon.icns" ]; then
  echo "error: app icon not embedded (Assets.car/AppIcon.icns missing in $RESOURCES)" >&2
  ls -la "$RESOURCES" >&2 || true
  exit 1
fi
ICON_NAME="$(plutil -extract CFBundleIconName raw -o - "$APP_PATH/Contents/Info.plist" 2>/dev/null || true)"
if [ "$ICON_NAME" != "AppIcon" ]; then
  echo "error: CFBundleIconName is '${ICON_NAME:-<missing>}', expected AppIcon" >&2
  exit 1
fi
echo "icon ok: Assets.car + AppIcon.icns embedded, CFBundleIconName=AppIcon"
mkdir -p "$OUTPUT_DIR"
OUTPUT_DIR="$(cd "$OUTPUT_DIR" && pwd)"

# App zip (kept for the existing stable download link).
ditto -c -k --keepParent "$APP_PATH" "$OUTPUT_DIR/RingLater-macOS.zip"

# Standalone uninstaller zip.
UNINSTALL_STAGE="$(mktemp -d)"
trap 'rm -rf "$UNINSTALL_STAGE" "${DMG_STAGE:-}"' EXIT
cp "$UNINSTALLER" "$UNINSTALL_STAGE/Uninstall RingLater.command"
chmod +x "$UNINSTALL_STAGE/Uninstall RingLater.command"
ditto -c -k --keepParent "$UNINSTALL_STAGE/Uninstall RingLater.command" \
  "$OUTPUT_DIR/RingLater-macOS-Uninstaller.zip"

# Installer DMG: app + Applications shortcut + uninstaller + readme.
DMG_STAGE="$(mktemp -d)"
ditto "$APP_PATH" "$DMG_STAGE/RingLater.app"
# DMG volume icon = same Teal Ring app icon (best effort).
cp "$RESOURCES/AppIcon.icns" "$DMG_STAGE/.VolumeIcon.icns" || true
SetFile -a C "$DMG_STAGE" 2>/dev/null || xcrun SetFile -a C "$DMG_STAGE" 2>/dev/null || true
ln -s /Applications "$DMG_STAGE/Applications"
cp "$UNINSTALLER" "$DMG_STAGE/Uninstall RingLater.command"
chmod +x "$DMG_STAGE/Uninstall RingLater.command"
cat > "$DMG_STAGE/README.txt" <<'README'
RingLater for macOS — StarterDev
Tap a number. Pick when it rings.

Install
1. Drag RingLater.app onto the Applications folder in this window.
2. Open Applications, right-click RingLater, and choose Open.
   This build is unsigned/unnotarized until the Apple Developer account
   exists. If macOS still blocks it, use System Settings ->
   Privacy & Security -> Open Anyway.
3. RingLater lives in the menu bar (no Dock icon).

Uninstall
Double-click "Uninstall RingLater.command" in this installer, or download
RingLater-macOS-Uninstaller.zip from the same GitHub release. It asks for
confirmation before removing the app and its local data. Hosted receipts
and manage links are not deleted.
README

rm -f "$OUTPUT_DIR/RingLater-macOS.dmg"
hdiutil create \
  -volname "RingLater" \
  -srcfolder "$DMG_STAGE" \
  -ov \
  -format UDZO \
  "$OUTPUT_DIR/RingLater-macOS.dmg" >/dev/null

ls -lh \
  "$OUTPUT_DIR/RingLater-macOS.zip" \
  "$OUTPUT_DIR/RingLater-macOS.dmg" \
  "$OUTPUT_DIR/RingLater-macOS-Uninstaller.zip"
