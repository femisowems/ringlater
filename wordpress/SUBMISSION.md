# RingLater — WordPress.org submission checklist

Prepared Jan 1, 2027. **Not submitted** — needs owner's WordPress.org account.

## Audit findings (fixed)
- Remote-loaded `embed.js` (Guideline 8 risk) → script now **bundled locally** in `ringlater-embed/assets/embed.js`; only receipt API calls go to ringlater.starterdev.com.
- External service disclosure added to readme.txt + settings page (Guidelines 6/7): what is sent, when, terms/privacy links.
- Privacy/terms pages created: ringlater.starterdev.com/privacy and /terms (deploy with next web push).
- Licence: plugin set to **GPLv2 or later** (MIT is GPL-compatible, but GPL avoids review friction; rest of repo stays MIT).
- Headers completed: Plugin/Author URI, Requires at least 6.0, Requires PHP 7.4, Text Domain. Privacy-policy helper text registered.
- readme.txt: full format — description, external services, installation, FAQ, screenshots, changelog. Short description ≤150 chars, 5 tags.
- Assets in `wordpress/assets/`: icon-128/256, banner-772x250 + 1544x500, screenshot-1/2 (go in SVN `/assets`, not the zip).

## Slug check
`ringlater` and `ringlater-embed`: no plugin found via WordPress.org API/search Jan 1, 2027 — likely available, not guaranteed until submission. Requested slug: **ringlater-embed** (matches folder); ask for `ringlater` in the submission form if preferred.

## Owner steps (exact)
1. Create free account at wordpress.org (username becomes the Contributors name — update readme.txt `Contributors:` to match exactly; currently `starterdev`).
2. Test plugin on a current WordPress install (Plugin Check plugin, no errors) and bump `Tested up to:` to that version.
3. Go to wordpress.org/plugins/developers/add/ — upload `ringlater-embed-wordpress-v0.9.2.zip`, name "RingLater Embed".
4. Reply to reviewer email if they ask about the external service (disclosure already in readme).
5. On approval: SVN checkout, copy plugin to `/trunk`, assets to `/assets`, tag `0.9.2`; stable tag in readme drives releases.

## Zip structure
`ringlater-embed/ringlater-embed.php`, `readme.txt`, `assets/embed.js` — single top folder, no dev files.
