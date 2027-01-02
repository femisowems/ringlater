=== RingLater Embed ===
Contributors: starterdev
Tags: click to call, callback, scheduling, phone, appointments
Requires at least: 6.0
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 0.9.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Tap a number, pick when it rings — Call now, in 15/30/60, or book a time, with a receipt both sides keep.

== Description ==

**Your phone number is already on your website. RingLater makes it work harder.**

Most click-to-call links do exactly one thing: they dial, immediately, whether or not now is a good time to talk. A visitor browsing at 10 PM, sitting in a meeting, or standing on a ladder gets one choice — call this second, or forget about it.

RingLater Embed replaces that instant dial with a choice. When a visitor taps your phone number, a friendly popup asks when the call should ring:

* **Call now** — the phone app opens, exactly like a normal tap.
* **In 15, 30, or 60 minutes** — with the actual clock time shown, so there is no mental maths.
* **Book a time** — pick a day and time that suits them, and suits you.
* **Just dial** — always there for anyone who simply wants the number.

Visitors can add a reason (Quote, Emergency, Existing job, Billing, Reschedule, Other), a short note about what it is about, and their name and mobile for the receipt. Every choice creates a **receipt** — a reference like `RL-7K2Q`, the time, and the reason — with a private manage link both sides keep. Either end can confirm, reschedule, cancel, or edit from that link, with no account and no app to install. Even a missed call leaves a note.

> Tap a number. Pick when it rings.

= Why businesses add RingLater =

* **After-hours visitors become booked callbacks** instead of forgotten intentions. Someone researching plumbers at night can book tomorrow at 9 AM in two taps.
* **Calls arrive with context.** The reason and note travel with the receipt, so you know whether it is a quote, a billing question, or an existing job before the phone rings.
* **Nothing quietly falls through.** Every promised callback is written down — reference, time, reason — and both sides hold the same receipt.
* **Rescheduling takes one tap**, from the manage link, instead of a phone tag exchange.
* **Urgent callers are never trapped.** "Just dial" is always visible, and emergency numbers (911/112/999) and service codes (211/311/411/511/611/711/811) always dial directly — RingLater never intercepts them.

= How it works =

1. **Install and activate** the plugin, then open **Settings > RingLater**.
2. **Enter four things**: your business ID (a short slug), business name, phone number, and opening hours.
3. **That is the whole setup.** The popup is added sitewide automatically — no code to paste, no theme edits, no shortcodes to sprinkle through your pages.
4. **A visitor taps your number** and picks when it should ring, with an optional reason.
5. **Both sides keep the receipt**, with private manage links to confirm, reschedule, cancel, or edit, plus calendar buttons (Google Calendar, Outlook, or an .ics download) so the call lands in a calendar with a reminder.

If anything ever fails to load, your phone links keep working exactly as they did before — RingLater fails open, never closed.

= Features =

* **Popup-first click-to-call** on every phone-number link on your site, added automatically on activation.
* **Call now / 15 / 30 / 60 / Book** choices with real clock times, plus an always-available "Just dial".
* **Reason chips and a detail note**, so callbacks arrive with context attached.
* **Receipts both sides keep** — reference, time, reason, and a timeline of who changed what.
* **Private manage links** for customer and business: confirm, reschedule, cancel, or edit from either end, no account needed. Links are unguessable and expire 7 days after the call.
* **Calendar buttons** — Google Calendar, Outlook, and .ics, with a stable event ID so a reschedule updates the same event instead of creating a duplicate.
* **A private queue dashboard** for your business, so upcoming callbacks are in one place: who, when, and why.
* **Consent-first texting.** The SMS consent box is never pre-ticked, and STOP opt-outs are honoured. Automatic SMS and email receipts switch on once the hosted service providers are configured — until then the interface says so plainly instead of pretending a message was sent, and the receipt link still works.
* **Emergency and service numbers always dial directly.** RingLater is a scheduling layer, never a barrier.
* **Fail-open by design.** The popup script is bundled with the plugin; if it cannot run, your links behave as normal phone links.
* **Lightweight and self-contained.** No page builder, no shortcodes, no theme changes, no visitor account.

= Who it is for =

* **Trades and home services** — plumbers, electricians, HVAC, cleaners, landscapers. On a ladder or under a sink when the phone rings? Callers pick a time instead of hitting voicemail, and after-hours visitors book the morning callback.
* **Clinics and local services** — dentists, physios, vets, salons. Appointment calls arrive with a reason attached, and rescheduling takes one tap from the receipt.
* **Small businesses and front desks** — every missed call is a job for someone else. The queue turns scattered voicemail into a written list with times and reasons.
* **Solo professionals** — consultants, realtors, coaches, freelancers. Every promised callback is recorded, so none quietly fall through.

= Privacy, in plain language =

RingLater only sends information when a visitor chooses to book. If they simply dial, nothing is sent. When they book, the details they entered — chosen time, reason, and optionally their name and mobile — go to the RingLater service to create the receipt and manage links. The full disclosure is in the External services section below, and the plugin registers suggested text for your site's privacy policy page automatically.

= Built by StarterDev =

RingLater is built by [StarterDev](https://starterdev.com/). Learn more, try the live demo, and read the honest answers at [ringlater.starterdev.com](https://ringlater.starterdev.com/). RingLater is free while in beta.

== External services ==

This plugin connects to the RingLater service at **ringlater.starterdev.com** (operated by StarterDev). The popup script itself is bundled locally with the plugin and is not loaded remotely.

When a visitor books a callback through the popup, the details they enter — chosen time, reason, and optionally their name and mobile number (only with their consent tick for texts) — are sent to ringlater.starterdev.com to create the receipt and private manage links. The business name, number, and hours you enter in Settings are included so the receipt identifies your business. Nothing is sent if the visitor simply dials, and emergency or service numbers are never intercepted.

* Terms of use: https://ringlater.starterdev.com/terms
* Privacy policy: https://ringlater.starterdev.com/privacy

== Installation ==

1. In your WordPress admin, go to **Plugins > Add New**, search for **RingLater Embed**, and click **Install Now** — or upload the plugin zip via **Plugins > Add New > Upload Plugin**.
2. Click **Activate**.
3. Go to **Settings > RingLater**.
4. Enter your **business ID** (a short slug, for example `northpeak-plumbing`), **business name**, **phone number**, and **hours**.
5. Save, visit your site, and tap your phone number — the RingLater popup appears on every page.

No code editing, no shortcodes, and no theme changes are needed. To remove RingLater, deactivate the plugin and your phone links return to normal immediately.

== Frequently Asked Questions ==

= Do my visitors need an account or an app? =
No. They tap your number, pick a time, and keep the receipt link. The manage link works in any browser with no sign-up.

= What happens when someone taps my number? =
Instead of dialling straight away, the RingLater popup asks when the call should ring: Call now, in 15/30/60 minutes, or a booked time, with an optional reason. "Just dial" is always there.

= What about emergencies? =
Emergency numbers (911/112/999) and service codes (211/311/411/511/611/711/811) always dial directly and are never intercepted. Urgent callers can also choose "Just dial" or "Call now" in one tap.

= Does RingLater send texts and emails itself? =
Receipts and manage links work today. Automatic SMS and email sending switch on once the hosted service providers are configured; until then the interface says so plainly instead of pretending a message was sent. Text consent is always explicit — the box is never pre-ticked — and STOP opt-outs are honoured.

= Can customers reschedule or cancel? =
Yes. Both the customer and your business get a private manage link. Either end can confirm, reschedule, cancel, or edit, and the receipt timeline shows who changed what. Links expire 7 days after the call.

= Can the call be added to a calendar? =
Yes. Receipts and manage pages include Google Calendar, Outlook, and .ics buttons with a stable event ID, so re-adding after a reschedule updates the same event.

= Do I need to edit my theme or add shortcodes? =
No. Activate the plugin, fill in Settings > RingLater, and the popup is added sitewide automatically.

= What if the popup fails to load? =
Your phone links keep working as normal. RingLater fails open: a script problem can never break click-to-call on your site.

= What data is sent, and when? =
Only when a visitor books: the time, reason, and optionally their name and mobile, plus your business details from Settings, are sent to ringlater.starterdev.com to create the receipt. Dialling sends nothing. See the External services section for the full disclosure and links to the terms and privacy policy.

= Can RingLater tell if the call was answered? =
A plain phone link cannot detect whether a call was answered, so RingLater never pretends to. The receipt records the promise, the time, and the reason — the part that usually gets lost.

= Which WordPress and PHP versions are supported? =
WordPress 6.0 or higher and PHP 7.4 or higher.

= Who built RingLater? =
StarterDev. Visit https://ringlater.starterdev.com/ for the live demo and more detail.

== Screenshots ==

1. Tap a number, pick when it rings — the RingLater popup on a business website, with Call now, 15/30/60, Book, and Just dial.
2. Every choice leaves a receipt — reference, time, reason, calendar buttons, and a private manage link both sides keep.
3. Set up in two minutes — Settings > RingLater: business ID, name, number, and hours. No code, no shortcodes.
4. A queue, not a voicemail box — upcoming callbacks with who, when, and why, in one private dashboard.
5. RingLater on the web — try the live demo and see how the popup, receipts, and manage links work together.

== Changelog ==

= 0.9.4 =
* Plugin Check pass: internationalized settings screen, uninstall cleanup, and a fix so bookings from the bundled script reach the RingLater service.

= 0.9.3 =
* Richer plugin listing: full description, features, who-it-is-for, expanded FAQ, and five captioned screenshots.
* Polished Settings screen with setup steps, live status, and plain-language external-service disclosure.

= 0.9.2 =
* Bundled popup script locally for WordPress.org compliance; external-service disclosure; privacy policy helper text.

= 0.9.0 =
* First release: settings page and sitewide popup.

== Upgrade Notice ==

= 0.9.4 =
Recommended update: fixes booking delivery from the bundled popup script.
