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

# Installer DMG — Direction A \u00b7 Teal Ring: designed background art +
# locked Finder icon positions (the drag itself is plain Finder).
DMG_STAGE="$(mktemp -d)"
ditto "$APP_PATH" "$DMG_STAGE/RingLater.app"
# DMG volume icon = same Teal Ring app icon (best effort).
cp "$RESOURCES/AppIcon.icns" "$DMG_STAGE/.VolumeIcon.icns" || true
SetFile -a C "$DMG_STAGE" 2>/dev/null || xcrun SetFile -a C "$DMG_STAGE" 2>/dev/null || true
ln -s /Applications "$DMG_STAGE/Applications"
cp "$UNINSTALLER" "$DMG_STAGE/Uninstall.command"
chmod +x "$DMG_STAGE/Uninstall.command"
mkdir -p "$DMG_STAGE/.background"
python3 "$SCRIPT_DIR/generate-dmg-background.py" "$DMG_STAGE/.background"

# Build read-write, style the Finder window, then convert to compressed.
RW_DMG="$(mktemp -d)/RingLater-rw.dmg"
hdiutil create -volname "RingLater" -srcfolder "$DMG_STAGE" -ov \
  -format UDRW -size 80m "$RW_DMG" >/dev/null
MOUNT_DIR="$(hdiutil attach -readwrite -noverify -noautoopen "$RW_DMG" \
  | awk -F'\t' '/\/Volumes\// {print $NF; exit}')"
test -d "$MOUNT_DIR"
# Positions must match generate-dmg-background.py (660x420 window).
osascript <<APPLESCRIPT
tell application "Finder"
  tell disk "RingLater"
    open
    set current view of container window to icon view
    set toolbar visible of container window to false
    set statusbar visible of container window to false
    set bounds of container window to {200, 160, 860, 580}
    set viewOptions to the icon view options of container window
    set arrangement of viewOptions to not arranged
    set icon size of viewOptions to 96
    set text size of viewOptions to 13
    set background picture of viewOptions to file ".background:background.png"
    set position of item "RingLater.app" to {170, 195}
    set position of item "Applications" to {490, 195}
    set position of item "Uninstall.command" to {578, 330}
    update without registering applications
    delay 1
    close
  end tell
end tell
APPLESCRIPT
sync
hdiutil detach "$MOUNT_DIR" >/dev/null
rm -f "$OUTPUT_DIR/RingLater-macOS.dmg"
hdiutil convert "$RW_DMG" -format UDZO -imagekey zlib-level=9 \
  -o "$OUTPUT_DIR/RingLater-macOS.dmg" >/dev/null
rm -f "$RW_DMG"

ls -lh \
  "$OUTPUT_DIR/RingLater-macOS.zip" \
  "$OUTPUT_DIR/RingLater-macOS.dmg" \
  "$OUTPUT_DIR/RingLater-macOS-Uninstaller.zip"
