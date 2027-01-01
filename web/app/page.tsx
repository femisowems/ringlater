import { Demo, ThemeToggle, CopySnippet } from "../components/HomeClient";

const RELEASE = "https://github.com/femisowems/ringlater/releases/tag/v0.9.0";
const REPO = "https://github.com/femisowems/ringlater";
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
          <a href="#how">How</a><a href="#features">Features</a>
          <a href="#embed">Businesses</a><a href="#faq">FAQ</a>
          <ThemeToggle />
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Chrome extension · Side panel · Website embed · v0.9.0</p>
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
            <a className="btn" href="#embed">Add it to your site</a>
          </div>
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
      </section>

      <section id="features" className="section">
        <h2 className="section-title">Everything in v0.9</h2>
        <div className="grid3">
          {FEATURES.map(([t, d]) => (
            <article className="card" key={t}><h3>{t}</h3><p>{d}</p></article>
          ))}
        </div>
        <div className="grid3" style={{ marginTop: 14 }}>
          <article className="card"><h3>Email receipts</h3>
            <p>Guided setup in Options: verify your email, choose receipts / reminders / changes, send a test. <b>Setup-needed:</b> sending switches on once the hosted backend has an email provider configured — until then the UI says so plainly.</p></article>
          <article className="card"><h3>Automatic SMS</h3>
            <p>Consent-gated texts both sides — unchecked consent box, STOP honoured, delivery tracked. <b>Setup-needed:</b> switches on when an SMS provider is configured on the backend; “Text it” from your messaging app works today.</p></article>
          <article className="card"><h3>Manage links, both ends</h3>
            <p><code>ringlater.starterdev.com/r/RL-7K2Q</code> — no account, no app. Confirm, reschedule, cancel, or edit; a timeline shows who changed what. Links are unguessable and expire 7 days after the call.</p></article>
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">Who it’s for</h2>
        <div className="grid3">
          <article className="card"><h3>Trades &amp; home services</h3>
            <p>On a ladder or under a sink when the phone rings? Callers pick a time instead of hitting voicemail.</p></article>
          <article className="card"><h3>Clinics &amp; local services</h3>
            <p>Appointment calls arrive with a reason attached, and rescheduling takes one tap from the text.</p></article>
          <article className="card"><h3>Solo professionals</h3>
            <p>Every promised callback is written down — reference, time, reason, outcome — so none quietly fall through.</p></article>
        </div>
      </section>

      <section id="embed" className="section">
        <h2 className="section-title">For businesses: add it to your site</h2>
        <div className="card wide">
          <p>No extension needed for your visitors. Paste one script tag and taps on your phone-number links open RingLater — Call now, in 15 / 30 / 60, or book — with a receipt both sides keep and a private queue dashboard for you. “Just dial” and emergency numbers always dial directly, and if the script ever fails to load your links keep working as normal.</p>
          <pre className="term">{SNIPPET}</pre>
          <CopySnippet text={SNIPPET} />
          <p><b>WordPress?</b> Install the RingLater Embed plugin zip from the GitHub release, activate, then Settings → RingLater — business name, number, hours. No code editing.</p>
          <a className="btn" href={RELEASE}>Download WordPress plugin</a>
        </div>
      </section>

      <section id="install" className="section">
        <h2 className="section-title">Install the extension</h2>
        <div className="card wide console">
          <ol className="install-steps">
            <li>Download <code>ringlater-extension-v0.9.0.zip</code> from the <a href={RELEASE}>GitHub release</a>.</li>
            <li>Unzip into a permanent folder — don’t rename or move it later; receipts live with that folder (export a backup anytime).</li>
            <li>Open <code>chrome://extensions</code>, turn on <b>Developer mode</b>, choose <b>Load unpacked</b>, select the folder.</li>
            <li>Tap any phone number — or open the side panel and click one.</li>
          </ol>
          <p className="muted small">Updates: RingLater checks GitHub Releases and offers the download; replace the folder contents, press Reload, hard-refresh open tabs.</p>
          <a className="btn primary" href={RELEASE}>Download v0.9.0</a>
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
            <p>Chrome first (extension + side panel, v0.9.0), plus the website embed and WordPress plugin for businesses. Mac, iOS, and Android routes are planned; the manage page already works in any phone browser.</p></details>
          <details><summary>What data is stored?</summary>
            <p>The minimum for the receipt: numbers, optional name/reason, time, outcome, and hashed link tokens. No accounts, no page URLs or titles, no public listing of numbers. Export or delete your receipts anytime.</p></details>
          <details><summary>Can it tell if the call was answered?</summary>
            <p>A plain phone link can’t report answered/missed, so RingLater logs the promise before dialling and asks you to mark the outcome after. The note exists either way.</p></details>
        </div>
      </section>

      <footer className="footer home-foot">
        <p>RingLater by <b>StarterDev</b> · Tap a number. Pick when it rings.</p>
        <p><a href={REPO}>github.com/femisowems/ringlater</a> · <a href={RELEASE}>Latest release v0.9.0</a></p>
      </footer>

      <div className="sticky-cta">
        <a className="btn primary" href={RELEASE}>Download RingLater v0.9.0</a>
      </div>
    </main>
  );
}
