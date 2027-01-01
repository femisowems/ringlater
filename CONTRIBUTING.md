# Contributing to RingLater

Thanks for helping make phone-number clicks calmer. RingLater is a vanilla
JS/CSS Manifest V3 Chrome extension — no build step, no dependencies.

## Ground rules

- **Never intercept emergency numbers** (911, 112, 999, …). They always dial
  directly. Any change near number parsing must keep the emergency checks and
  their tests intact.
- **Fail open.** If anything goes wrong, the number should dial as usual —
  never trap a caller behind a broken popup. “Just dial” stays one click away.
- **Local first.** No accounts, analytics, or tracking. Network calls are
  only the daily update check (version lookup, no user data, toggleable)
  and the user's own opt-in webhook (HTTPS; HTTP only for localhost),
  requested as an optional permission for that one origin.
- **Minimum permissions.** New permissions need a clear justification in the
  README permissions table.
- **No remote code.** Everything ships in the package; no `eval`, no remotely
  hosted scripts. Page-derived data rendered in the popup must stay escaped.
- **Accessible by default.** Dialog semantics, visible focus, labels on every
  control, and at least 44px tap targets.

## Development

1. Clone the repo and load it unpacked via `chrome://extensions`
   (Developer mode → **Load unpacked**).
2. Use `test.html` in the repo root, or any site with `tel:` links.
   Test popup / right-click revive already-open tabs; plain-text
   underlines on an old tab need one reload.
3. Run the smoke tests before opening a PR:

   ```sh
   node tests/smoke.test.js
   for f in background.js content.js lib.js options.js popup.js; do node --check "$f"; done
   ```

## Branch and PR workflow

- `main` is the release branch. Feature work goes on a short-lived branch
  (`feature/<slug>`, `fix/<slug>`, or `docs/<slug>`) with a pull request into
  `main`; head branches are deleted after merge.
- Keep PRs small and focused; describe what changed, how you tested it
  (including loading it in Chrome), and any permission or privacy impact.
- AI-assisted commits include the co-author trailer:
  `Co-authored-by: Copilot <copilot@github.com>`

## Releases

- Per-release notes go in `docs/releases/RELEASE-vX.Y.Z.md` (never the
  repo root), linked from the index at the top of `CHANGELOG.md`, with
  the zip attached to the matching GitHub Release.

## Reporting bugs

Open an issue with your Chrome version, OS, the site (or a minimal page) where
it happened, what you clicked, and what you expected. Never include real phone
numbers, receipts, or webhook URLs in an issue — use 555 numbers.

Security issues go through the private route in [SECURITY.md](SECURITY.md),
not public issues.

Credit: StarterDev. Licensed MIT — see [LICENSE](LICENSE).
