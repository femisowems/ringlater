import { Demo, ThemeToggle, CopySnippet, ReceiptsDemo, UpdateChecker, ManageCards, WordPressMock } from "../components/HomeClient";

import { VERSION, RELEASE_URL as RELEASE, WORDPRESS_RELEASE_URL, MACOS_DMG_URL, MACOS_ZIP_URL, MACOS_UNINSTALLER_URL } from "../lib/version";
const SNIPPET = `<script src="https://ringlater.starterdev.com/embed.js"
  data-business="your-id" data-name="Your Business"
  data-number="+14035550148" defer></script>`;

function Logo() {
  return (
    <svg className="logo" viewBox="0 0 48 48" role="img" aria-label="RingLater logo">
      <circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" strokeWidth="5"
        strokeDasharray="92 15" strokeLinecap="round" transform="rotate(-38 24 24)" />
      <path d="M24 15v9l7 5" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="40" cy="10" r="4.5" className="logo-dot" />
    </svg>
  );
}

const FEATURES = [
  ["Side panel", "Keep RingLater beside the page. Click a number while the panel is open and it fills quick-schedule there — no popup in your way."],
  ["Receipts you can find", "Searchable, filterable receipts — Upcoming / Past, proof and note tabs, manage / call / copy / text actions. No raw links on show."],
  ["Outcome marking", "Answered, missed, voicemail or no answer, plus a note. A follow-up nudge after the call turns receipts into a real call log."],
  ["Export & import", "Back up receipts and settings to a JSON file and restore them anywhere. Your history is yours."],
  ["Reminder sync", "Reschedule or cancel from the manage link and the extension alarm moves with it — both ends stay in step."],
  ["Calendar buttons", "Add to Google Calendar, Outlook, or download an .ics from the receipt, manage page, or email. Reschedules update the same event."],
];

export default function LandingPage() {
  return (
    <main className="home">
      <header className="home-head">
        <a className="brand-lockup" href="/" aria-label="RingLater home">
          <Logo /><span>Ring<b>Later</b></span>
        </a>
        <nav className="home-nav" aria-label="Page">
          <a href="#features">Features</a><a href="#embed">For businesses</a><a href="#wordpress">WordPress</a><a href="#how">How it works</a><a href="#faq">FAQ</a><span className="pill">{VERSION}</span><a className="btn primary nav-download" href={RELEASE}>Download</a>
          <ThemeToggle />
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Chrome extension · macOS app · Embed · WordPress · {VERSION}</p>
          <h1>Tap a number.<br />Pick when it rings.</h1>
          <p className="lede">
            RingLater replaces the instant dial with a choice — call now, in
            15 / 30 / 60 minutes, or book a time. Every choice leaves a
            receipt both sides keep, with a private link to confirm,
            reschedule, cancel, or edit from either end. Even a missed call
            leaves a note.
          </p>
          <div className="hero-cta">
            <a className="btn primary" href={RELEASE}>Download for Chrome</a>
            <a className="btn" href={MACOS_DMG_URL}>Download for macOS</a><a className="btn" href="#embed">Add it to your site</a>
          </div>
          <ul className="checks">
            <li>Popup first — your phone app only opens if you pick Call now</li>
            <li>Side panel queue, searchable receipts, outcome marking</li>
            <li>Calendar add, manage links, email &amp; text receipts once providers are set up</li>
          </ul>
          <p className="muted small">Open source · by StarterDev · no account needed for manage links · emergencies always dial directly</p>
        </div>
        <Demo />
      </section>

      <section id="how" className="section">
        <h2 className="section-title">How it works</h2>
        <div className="grid3">
          <article className="card"><p className="step">1</p><h3>Tap a number</h3>
            <p>On any website, RingLater asks first — the phone app only opens if you choose “Call now”. Plain-text numbers work too, and “Just dial” is always there.</p></article>
          <article className="card"><p className="step">2</p><h3>Pick when it rings</h3>
            <p>Call now, in 15, 30, or 60 minutes, or book a day and time with quick picks and a calendar — plus an optional reason.</p></article>
          <article className="card"><p className="step">3</p><h3>Both sides keep the receipt</h3>
            <p>A reference like <b>RL-7K2Q</b>, the time, and the reason — kept by you, texted to them, each with its own private manage link and a reminder 5 minutes before.</p></article>
        </div>

        <article className="card wide" style={{marginTop:14}}><h3>Side panel open? No double popup.</h3>
          <p>Clicking a number routes straight into the side panel’s quick-schedule, and the queue and receipts refresh live. Panel closed, you get the normal two-column popup on desktop and a stacked sheet on mobile.</p></article>
      </section>

      <section id="features" className="section">
        <p className="eyebrow">Features · new in v0.8–v0.9</p><h2 className="section-title">Everything after the tap, handled.</h2>
        <p className="lede small-lede">The popup is only the start. RingLater keeps the queue, the receipts, the reminders and the follow-up in one place — in the extension, on your website, and in WordPress.</p>
        <article className="card wide"><h3>Receipts · search · outcome · export</h3>
          <p>Search by number, place, reason or reference. Filter upcoming vs past, mark the outcome when it’s done, and export or import your whole history as JSON. Try the search:</p>
          <ReceiptsDemo /></article>
        <div className="grid3">
          {FEATURES.map(([t, d]) => (
            <article className="card" key={t}><h3>{t}</h3><p>{d}</p></article>
          ))}
        </div>
        <div className="grid3" style={{ marginTop: 14 }}>
          <article className="card"><h3>Email receipts</h3>
            <p>Options walks you through it: add your address, verify, choose receipts / reminders / changes, send a test.</p>
            <ul className="checks"><li>1 · Create a free Resend account (guided)</li><li>2 · Verify ringlater.starterdev.com DNS</li><li>3 · Add 2 env vars, send a test email</li></ul>
            <p><span className="pill rescheduled">Setup needed</span> Until Resend is wired, the UI says so plainly instead of pretending mail was sent.</p></article>
          <article className="card"><h3>Automatic SMS</h3>
            <p>Consent-gated texts both sides — unchecked consent box, STOP honoured, delivery tracked.</p>
            <div className="sms-thread"><p><b>RingLater → customer</b>Hi! North Peak Plumbing will ring you tomorrow at 9:00 AM about your quote. Manage: ringlater.starterdev.com/r/RL-2481 · Reply STOP to opt out.</p><p><b>Customer</b>Perfect, thanks!</p><p><b>RingLater → business</b>New callback booked: tomorrow 9:00 AM, Quote — kitchen tap leak.</p></div>
            <p><span className="pill rescheduled">Setup needed</span> SMS needs a Twilio account, sending number, A2P registration and env vars. Until then: no silent failures, no fake “sent”; “Text it” works today.</p></article>
          <article className="card"><h3>Manage links, both ends</h3>
            <p><code>ringlater.starterdev.com/r/RL-7K2Q</code> — no account, no app. Confirm, reschedule, cancel, or edit; a timeline shows who changed what. Links are unguessable and expire 7 days after the call.</p></article>
        </div>

        <article className="card wide" style={{marginTop:14}}><h3>Update checker — always know your version</h3>
          <p>RingLater checks GitHub for new releases and stamps the version in the popup footer, so a stale tab is obvious. Update, reload the extension, hard-refresh the tab — done.</p>
          <UpdateChecker /></article>
      </section>

      <section className="section">
        <p className="eyebrow">Who it’s for</p><h2 className="section-title">Built for the calls you keep meaning to make.</h2>
        <div className="grid3">
          <article className="card"><h3>Trades &amp; home services</h3>
            <p>On a ladder or under a sink when the phone rings? Callers pick a time instead of hitting voicemail.</p></article>
          <article className="card"><h3>Clinics &amp; local services</h3>
            <p>Appointment calls arrive with a reason attached, and rescheduling takes one tap from the text.</p></article>
          <article className="card"><h3>Solo professionals</h3>
            <p>Every promised callback is written down — reference, time, reason, outcome — so none quietly fall through.</p></article>
          <article className="card"><h3>Homeowners</h3><p>Calling trades from a search page at 10 PM? Book the callback for 9 AM instead of forgetting by morning.</p></article>
          <article className="card"><h3>Busy professionals</h3><p>Between meetings and can’t talk now? Pick in 15, 30, or 60 — the receipt and reminder keep the promise for you.</p></article>
          <article className="card"><h3>Front desks</h3><p>The side panel is a live callback queue: who, when, why — with outcome marking so nothing falls through.</p></article>
          <article className="card"><h3>Small businesses</h3><p>Every missed call is a job for someone else. The embed turns after-hours visitors into booked callbacks with reasons attached.</p></article>
        </div>
      </section>

      <section id="embed" className="section">
        <h2 className="section-title">For businesses: add it to your site</h2>
        <div className="card wide">
          <p>No extension needed for your visitors. Paste one script tag and taps on your phone-number links open RingLater — Call now, in 15 / 30 / 60, or book — with a receipt both sides keep and a private queue dashboard for you. “Just dial” and emergency numbers always dial directly, and if the script ever fails to load your links keep working as normal.</p>
          <pre className="term">{SNIPPET}</pre>
          <CopySnippet text={SNIPPET} />
          <p><b>WordPress?</b> Install the RingLater Embed plugin zip from the GitHub release, activate, then Settings → RingLater — business name, number, hours. No code editing.</p>
          <a className="btn" href={WORDPRESS_RELEASE_URL}>Download WordPress plugin</a>
        </div>

        <ManageCards />
      </section>

      <section id="wordpress" className="section">
        <p className="eyebrow">WordPress</p><h2 className="section-title">Yes, it’s just a plugin. No code.</h2>
        <p className="lede small-lede">The WordPress plugin wraps the same embed script. Install it, fill in three fields, and every number on your site gets the RingLater popup automatically.</p>
        <div className="grid3 wp-grid">
          <article className="card"><h3>Install in two minutes</h3><ol className="install-steps">
            <li>Download the WordPress zip from the v0.9.0 GitHub release.</li>
            <li>WP Admin → Plugins → Add New → Upload, choose the zip, activate.</li>
            <li>Settings → RingLater: business name, phone number, hours.</li>
            <li>Visit your site and tap your number — popup live on every page.</li></ol>
            <a className="btn" href={WORDPRESS_RELEASE_URL}>Download WordPress plugin</a></article>
          <article className="card"><h3>Settings → RingLater</h3><WordPressMock /></article>
        </div>
      </section>

      <section id="install" className="section">
        <p className="eyebrow">Download</p><h2 className="section-title">Get RingLater from GitHub</h2>
        <p className="lede small-lede">Chrome extension for every site you visit, macOS menu-bar app, and the WordPress plugin for your own site. No account, no store listing yet — direct from GitHub Releases.</p>
        <div className="card wide console">
          <ol className="install-steps">
            <li>Download <code>ringlater-extension-{VERSION}.zip</code> from the <a href={RELEASE}>GitHub release</a>.</li>
            <li>Unzip into a permanent folder — don’t rename or move it later; receipts live with that folder (export a backup anytime).</li>
            <li>Open <code>chrome://extensions</code>, turn on <b>Developer mode</b>, choose <b>Load unpacked</b>, select the folder.</li>
            <li>Tap any phone number — or open the side panel and click one.</li>
          </ol>
          <p className="muted small">Updates: RingLater checks GitHub Releases and offers the download; replace the folder contents, press Reload, hard-refresh open tabs.</p>
          <h3>What’s in {VERSION}</h3>
          <ul className="checks">
            <li>Business embed script + WordPress plugin</li>
            <li>Automatic SMS flows (consent + STOP, setup-needed until Twilio is wired)</li>
            <li>Calendar: Google, Outlook, .ics</li>
            <li>Email guided setup, reminder sync</li>
            <li>Receipts search, outcome marking, export/import</li>
            <li>Side panel routing + update checker</li>
            <li>Roomier popup margins + branded 404 page</li>
          </ul>
          <div className="row"><a className="btn primary" href={RELEASE}>Extension zip · {VERSION}</a><a className="btn" href={WORDPRESS_RELEASE_URL}>WordPress plugin zip</a></div>
        </div>
        <div className="card wide" style={{marginTop:14}}>
          <h3>RingLater for macOS</h3>
          <p>Menu-bar callback queue with the Teal Ring installer: download the DMG, drag RingLater to Applications, then right-click → Open the first time (unsigned local build — no Apple Developer account yet).</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/ringlater-dmg-installer.svg" alt="RingLater macOS installer: drag RingLater to Applications" style={{width:"100%",height:"auto",borderRadius:12}} />
          <div className="row" style={{marginTop:12}}><a className="btn primary" href={MACOS_DMG_URL}>macOS installer (.dmg)</a><a className="btn" href={MACOS_ZIP_URL}>App (.zip)</a><a className="btn" href={MACOS_UNINSTALLER_URL}>Uninstaller</a></div>
          <p className="muted small">Uninstaller removes the app, login item, preferences and local queue; hosted receipts stay untouched.</p>
        </div>
      </section>

      <section id="faq" className="section">
        <h2 className="section-title">Honest answers</h2>
        <div className="faq">
          <details><summary>Does RingLater send texts and emails itself?</summary>
            <p>Both are built in and consent-gated, and switch on when the hosted backend has providers configured. Until then, “Text it to them” opens your messaging app with the note and manage link ready — nothing is faked as sent, and Settings shows setup-needed.</p></details>
          <details><summary>What about emergencies?</summary>
            <p>911, 112, 999 and service codes like 211/311/811 are never intercepted — they dial directly, always.</p></details>
          <details><summary>Which platforms?</summary>
            <p>Chrome extension + side panel ({VERSION}), macOS menu-bar app (DMG above), website embed and WordPress plugin. iOS/Android routes are planned; the manage page already works in any phone browser.</p></details>
          <details><summary>What data is stored?</summary>
            <p>The minimum for the receipt: numbers, optional name/reason, time, outcome, and hashed link tokens. No accounts, no page URLs or titles, no public listing of numbers. Export or delete your receipts anytime.</p></details>
          <details><summary>Can it tell if the call was answered?</summary>
            <p>A plain phone link can’t report answered/missed, so RingLater logs the promise before dialling and asks you to mark the outcome after. The note exists either way.</p></details>
          <details><summary>Does RingLater dial for me?</summary><p>No — popup first. Your phone app only opens if you pick Call now or Just dial; ring-later reminds you with the number and reason.</p></details>
          <details><summary>Do my website visitors need the extension?</summary><p>No, with the embed or WordPress plugin. The extension is for having RingLater on every site you visit.</p></details>
          <details><summary>What if the side panel is already open?</summary><p>Number clicks route into quick-schedule — no modal — and queue/receipts refresh live.</p></details>
          <details><summary>Can I get my data out?</summary><p>Yes: JSON export/import, searchable receipts, outcomes Answered / No answer / Booked job / Follow up.</p></details>
          <details><summary>How do updates work?</summary><p>Update checker plus a version-stamped popup footer. Download the zip, replace the folder, Reload, hard-refresh. Current: {VERSION}.</p></details>
        </div>
      </section>

      <footer className="home-foot">
        <div className="foot-top">
          <a className="brand-lockup foot-brand" href="/" aria-label="RingLater home">
            <Logo /><span>Ring<b>Later</b></span>
          </a>
          <p className="foot-tagline">Tap a number. Pick when it rings.</p>
          <nav className="foot-nav" aria-label="Footer">
            <a href="#features">Features</a>
            <a href="#embed">For businesses</a>
            <a href="#wordpress">WordPress</a>
            <a href="#faq">FAQ</a>
          </nav>
        </div>
        {/* Self-contained CSS badges: external badge images are blocked by
            the site CSP (img-src 'self'), so no shields.io/GitHub <img>. */}
        <div className="foot-badges" aria-label="Project badges">
          <a className="badge" href="https://github.com/femisowems/ringlater/actions/workflows/ci.yml" aria-label="CI passing">
            <span className="badge-label">CI</span>
            <span className="badge-value badge-passing">passing</span>
          </a>
          <span className="badge" aria-label="Chrome Manifest V3">
            <span className="badge-label">Chrome</span>
            <span className="badge-value badge-chrome">MV3</span>
          </span>
          <a className="badge" href="https://github.com/femisowems/ringlater/blob/main/LICENSE" aria-label="License MIT">
            <span className="badge-label">License</span>
            <span className="badge-value badge-mit">MIT</span>
          </a>
          <span className="badge" aria-label="Status: free while in beta">
            <span className="badge-label">status</span>
            <span className="badge-value badge-beta">free while in beta</span>
          </span>
        </div>
        <div className="foot-bottom">
          <a className="foot-github" href={RELEASE}>GitHub · {VERSION}</a>
          <p>A <b>StarterDev</b> product · ringlater.starterdev.com</p>
        </div>
      </footer>

      <div className="sticky-cta">
        <a className="btn primary" href={RELEASE}>Download RingLater {VERSION}</a>
      </div>
    </main>
  );
}
