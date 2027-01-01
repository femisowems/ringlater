#!/bin/bash
# RingLater macOS uninstaller — StarterDev
# Removes the menu-bar app and its local data. Hosted receipts/manage links
# are not deleted. Nothing is removed until you type UNINSTALL.

set -u

APP_NAME="RingLater"
BUNDLE_ID="com.starterdev.ringlater.mac"
APP_GROUP="group.com.starterdev.ringlater"

echo "RingLater uninstaller"
echo "====================="
echo "This will quit RingLater and remove:"
echo "  - /Applications/RingLater.app (and ~/Applications/RingLater.app)"
echo "  - RingLater preferences, caches, saved state and local queue data"
echo "  - RingLater login item, if present"
echo
echo "Hosted receipts and manage links will NOT be deleted."
echo
printf "Type UNINSTALL to continue: "
read -r CONFIRM
if [ "$CONFIRM" != "UNINSTALL" ]; then
  echo "Cancelled. Nothing was removed."
  exit 0
fi

# Quit gracefully, then stop any remaining exact app process.
/usr/bin/osascript -e 'tell application "RingLater" to quit' >/dev/null 2>&1 || true
sleep 1
/usr/bin/pkill -x "RingLater" >/dev/null 2>&1 || true

# Remove a login item if macOS has one. This is best-effort: unsigned/local
# builds may never have registered one, and Automation permission can deny it.
/usr/bin/osascript >/dev/null 2>&1 <<'APPLESCRIPT' || true
tell application "System Events"
  if exists login item "RingLater" then delete login item "RingLater"
end tell
APPLESCRIPT

remove_path() {
  if [ -e "$1" ] || [ -L "$1" ]; then
    echo "Removing $1"
    /bin/rm -rf "$1"
  fi
}

remove_path "/Applications/RingLater.app"
remove_path "$HOME/Applications/RingLater.app"

# Preferences and per-app local data.
remove_path "$HOME/Library/Preferences/$BUNDLE_ID.plist"
remove_path "$HOME/Library/Caches/$BUNDLE_ID"
remove_path "$HOME/Library/Containers/$BUNDLE_ID"
remove_path "$HOME/Library/Saved Application State/$BUNDLE_ID.savedState"
remove_path "$HOME/Library/Application Support/RingLater"
remove_path "$HOME/Library/Logs/RingLater"
remove_path "$HOME/Library/Group Containers/$APP_GROUP"

# Fallback queue location used before the App Group entitlement exists.
remove_path "$HOME/Documents/ringlater-queue.json"

# Clear cached preferences after deleting the plist.
/usr/bin/defaults delete "$BUNDLE_ID" >/dev/null 2>&1 || true

echo
echo "RingLater has been uninstalled."
echo "If RingLater was your default tel: handler, macOS will fall back to"
echo "another handler such as FaceTime; you can confirm in FaceTime Settings."
printf "Press Return to close."
read -r _
