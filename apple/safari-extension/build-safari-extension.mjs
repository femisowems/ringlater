#!/usr/bin/env node
/* Build the Safari WebExtension resources from the shared Chrome extension.
   One codebase: lib.js/content.js/background.js/popup/options/queue/icons are
   copied verbatim; only the manifest is transformed and safari-shim.js is
   injected first. Output: apple/safari-extension/dist/ (gitignored) — point
   `xcrun safari-web-extension-packager` or App Store Connect at that folder.
   Usage: node apple/safari-extension/build-safari-extension.mjs [--check] */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const out = join(here, 'dist');
const checkOnly = process.argv.includes('--check');

const SHARED = ['lib.js', 'content.js', 'background.js', 'queue.js', 'options.js',
  'popup.html', 'options.html', 'popup.css', 'icons'];
for (const f of SHARED) {
  if (!existsSync(join(root, f))) { console.error('missing shared file: ' + f); process.exit(1); }
}

export function safariManifest(chromeManifest) {
  const m = JSON.parse(JSON.stringify(chromeManifest));
  // No Safari equivalents: side panel surface + permission.
  delete m.side_panel;
  m.permissions = (m.permissions || []).filter(p => p !== 'sidePanel' && p !== 'contextMenus');
  // Shim first in content scripts and background.
  m.content_scripts = (m.content_scripts || []).map(cs => ({
    ...cs, js: ['safari-shim.js', ...(cs.js || [])]
  }));
  m.background = { service_worker: 'safari-background.js' };
  // Safari prefers options_ui; keep the same page.
  if (m.options_page) { m.options_ui = { page: m.options_page, open_in_tab: true }; delete m.options_page; }
  m.name = 'RingLater';
  return m;
}

if (!checkOnly) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const f of SHARED) cpSync(join(root, f), join(out, f), { recursive: true });
  cpSync(join(here, 'safari-shim.js'), join(out, 'safari-shim.js'));
  cpSync(join(here, 'safari-background.js'), join(out, 'safari-background.js'));
  // Inject shim before lib.js in extension pages.
  for (const page of ['popup.html', 'options.html']) {
    const p = join(out, page);
    const html = readFileSync(p, 'utf8');
    if (!html.includes('safari-shim.js')) {
      writeFileSync(p, html.replace('<script src="lib.js">',
        '<script src="safari-shim.js"></script>\n<script src="lib.js">'));
    }
  }
  const manifest = safariManifest(JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')));
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('Safari extension resources -> ' + out);
  console.log('Next (Mac): xcrun safari-web-extension-packager --copy-resources ' + out);
} else {
  const manifest = safariManifest(JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8')));
  console.log(JSON.stringify(manifest, null, 2));
}
