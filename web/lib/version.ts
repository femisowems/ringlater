// Single source of truth for website version references.
// Bump here on each extension release; footer/nav/download/install/FAQ follow.
export const VERSION = "v0.9.2";
export const RELEASE_URL = `https://github.com/femisowems/ringlater/releases/tag/${VERSION}`;
// WordPress plugin zip shipped with v0.9.0 (not re-attached to later releases).
export const WORDPRESS_RELEASE_URL =
  "https://github.com/femisowems/ringlater/releases/tag/v0.9.0";
// macOS menu-bar app: rolling prerelease rebuilt by GitHub Actions on apple/** pushes.
export const MACOS_RELEASE_URL =
  "https://github.com/femisowems/ringlater/releases/tag/macos-app";
export const MACOS_DMG_URL =
  "https://github.com/femisowems/ringlater/releases/download/macos-app/RingLater-macOS.dmg";
export const MACOS_ZIP_URL =
  "https://github.com/femisowems/ringlater/releases/download/macos-app/RingLater-macOS.zip";
export const MACOS_UNINSTALLER_URL =
  "https://github.com/femisowems/ringlater/releases/download/macos-app/RingLater-macOS-Uninstaller.zip";
