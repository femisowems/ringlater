=== RingLater Embed ===
Contributors: starterdev
Tags: click to call, callback, scheduling, phone, appointments
Requires at least: 6.0
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 0.9.2
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Tap a number, pick when it rings — Call now, in 15/30/60, or book a time, with a receipt both sides keep.

== Description ==

RingLater Embed adds the RingLater popup to phone-number links on your site. Instead of dialling straight away, visitors choose **Call now**, **in 15 / 30 / 60 minutes**, or **book a time**, with an optional reason. Every choice creates a receipt with a private manage link both sides can use to confirm, reschedule, cancel, or edit.

* "Just dial" is always there, and emergency numbers (911/112/999) and service codes always dial directly — never intercepted.
* No account needed for your visitors.
* The popup script is bundled with the plugin; if anything fails, your phone links keep working as normal.
* Free while in beta. Built by StarterDev.

== External services ==

This plugin connects to the RingLater service at **ringlater.starterdev.com** (operated by StarterDev). The popup script itself is bundled locally with the plugin and is not loaded remotely.

When a visitor books a callback through the popup, the details they enter — chosen time, reason, and optionally their name and mobile number (only with their consent tick for texts) — are sent to ringlater.starterdev.com to create the receipt and private manage links. Nothing is sent if the visitor simply dials.

* Terms of use: https://ringlater.starterdev.com/terms
* Privacy policy: https://ringlater.starterdev.com/privacy

== Installation ==

1. Install from Plugins > Add New, or upload the plugin zip.
2. Activate, then go to Settings > RingLater.
3. Enter your business ID (slug), business name, phone number, and hours.
4. Visit your site and tap a phone number — the popup appears on every page.

== Frequently Asked Questions ==

= Do my visitors need an account or app? =
No. They tap, pick a time, and keep the receipt link.

= What about emergencies? =
Emergency numbers and service codes always dial directly. "Just dial" is always available.

= Does it send texts or emails itself? =
Receipts and manage links work today. Automatic SMS/email sending switches on once the hosted service providers are configured; until then the interface says so plainly.

== Screenshots ==

1. The RingLater popup on a phone-number link.
2. The RingLater website.

== Changelog ==

= 0.9.2 =
* Bundled popup script locally for WordPress.org compliance; external-service disclosure; privacy policy helper text.

= 0.9.0 =
* First release: settings page and sitewide popup.
