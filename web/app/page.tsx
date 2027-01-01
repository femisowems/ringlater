import { Demo, ThemeToggle } from "../components/HomeClient";

const RELEASE = "https://github.com/femisowems/ringlater/releases/tag/v0.9.0";
const REPO = "https://github.com/femisowems/ringlater";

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

export default function LandingPage() {
  return (
    <main className="home">
      <header className="home-head">
        <a className="brand-lockup" href="/" aria-label="RingLater home">
          <Logo />
          <span>Ring<b>Later</b></span>
        </a>
        <nav className="home-nav" aria-label="Page">
          <a href="#how">How it works</a>
          <a href="#install">Install</a>
          <a href="#embed">For businesses</a>
          <a href="#faq">FAQ</a>
          <ThemeToggle />
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Chrome extension · v0.9.0</p>
          <h1>Tap a number.<br />Pick when it rings.</h1>
          <p className="lede">
            RingLater replaces the instant dial with a choice — call now, in
            15 / 30 / 60 minutes, or book a time. Every choice leaves a text
            receipt both sides keep, with a private link to confirm,
            reschedule, cancel, or edit from either end. Even a missed call
            leaves a note.
          </p>
          <div className="hero-cta">
            <a className="btn primary" href={RELEASE}>Download for Chrome</a>
            <a className="btn" href={REPO}>View on GitHub</a>
          </div>
          <p className="muted small">Open source · by StarterDev · no account needed for manage links</p>
        </div>
        <Demo />
      </section>

      <section id="how" className="section">
        <h2 className="section-title">How it works</h2>
        <div className="grid3">
          <article className="card"><p className="step">1</p><h3>Tap a number</h3>
            <p>On any website, RingLater intercepts the tap and asks first — the phone app only opens if you choose “Call now”. “Just dial” is always there.</p></article>
          <article className="card"><p className="step">2</p><h3>Pick when it rings</h3>
            <p>Call now, in 15, 30, or 60 minutes, or book a day and time — with an optional reason so they know what it’s about.</p></article>
          <article className="card"><p className="step">3</p><h3>Both sides keep the receipt</h3>
            <p>A reference like <b>RL-7K2Q</b>, the time, and the reason — texted to them, kept by you, each with its own private manage link.</p></article>
        </div>
      </section>

      <section className="section">
        <h2 className="section-title">Change it from their end</h2>
        <div className="card wide">
          <p>
            The manage link in the text opens a page like{" "}
            <code>ringlater.starterdev.com/r/RL-7K2Q</code> — no account, no app.
            Whoever holds it can <b>confirm</b>, <b>reschedule</b> (15 / 30 / 60
            or a booked time), <b>cancel</b> with a reason, or <b>edit</b> the
            note. You get your own link too, and a timeline shows who changed
            what. Links are unguessable and expire 7 days after the call time.
          </p>
          <pre className="term">GET ringlater.starterdev.com/r/RL-DEMO{"\n"}token hashed · expires scheduled+7d · no account</pre>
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
            <p>Every promised callback is written down — reference, time, reason — so none quietly fall through.</p></article>
        </div>
      </section>

      <section id="install" className="section">
        <h2 className="section-title">Install</h2>
        <div className="card wide console">
          <ol className="install-steps">
            <li>Download <code>ringlater-extension-v0.9.0.zip</code> from the{" "}
              <a href={RELEASE}>GitHub release</a>.</li>
            <li>Unzip it into a permanent folder (don’t rename or move it later — receipts live with that folder).</li>
            <li>Open <code>chrome://extensions</code>, turn on <b>Developer mode</b>, choose <b>Load unpacked</b>, select the folder.</li>
            <li>Tap any phone number on a website — or use “Test popup” from the toolbar icon.</li>
          </ol>
          <p className="muted small">Updates: the extension checks GitHub Releases daily and offers the download; replace the folder contents and press Reload.</p>
          <a className="btn primary" href={RELEASE}>Download v0.9.0</a>
        </div>
      </section>


      <section id="embed" className="section">
        <h2 className="section-title">For businesses: add it to your site</h2>
        <div className="card wide">
          <p>No extension needed for your visitors. Paste one script tag and taps on your phone-number links open RingLater — Call now, in 15 / 30 / 60, or book — with a receipt both sides keep and a private queue dashboard for you. “Just dial” and emergency numbers always dial directly, and if the script ever fails to load your links keep working as normal.</p>
          <pre className="term">{`<script src="https://ringlater.starterdev.com/embed.js"\n  data-business="your-id" data-name="Your Business"\n  data-number="+14035550148" defer></script>`}</pre>
          <p className="muted small">WordPress: install the RingLater Embed plugin zip from the GitHub release, then Settings → RingLater. Calendar buttons (Google / Outlook / .ics) ride along on every receipt and manage page.</p>
        </div>
      </section>

      <section id="faq" className="section">
        <h2 className="section-title">Honest answers</h2>
        <div className="faq">
          <details><summary>Does RingLater send the text itself?</summary>
            <p>Automatic SMS is built in and consent-gated (unchecked box, STOP honoured), and switches on when the hosted backend has an SMS provider configured. Until then, “Text it to them” opens your messaging app with the note and manage link ready to send — nothing is faked as sent.</p></details>
          <details><summary>What about emergencies?</summary>
            <p>911, 112, 999 and service codes like 211/311/811 are never intercepted — they dial directly, always.</p></details>
          <details><summary>Which platforms?</summary>
            <p>Chrome first (extension v0.9.0). Mac, iOS, and Android routes are planned next; the manage page already works in any phone browser.</p></details>
          <details><summary>What data is stored?</summary>
            <p>The minimum for the receipt: numbers, optional name/reason, time, and hashed link tokens. No accounts, no page URLs or titles, no public listing of numbers.</p></details>
          <details><summary>Can it tell if the call was answered?</summary>
            <p>A plain phone link can’t report answered/missed, so RingLater logs the promise before dialling. That’s the point: the note exists either way.</p></details>
        </div>
      </section>

      <footer className="footer home-foot">
        <p>RingLater by <b>StarterDev</b> · Tap a number. Pick when it rings.</p>
        <p><a href={REPO}>github.com/femisowems/ringlater</a> · <a href={RELEASE}>Latest release</a></p>
      </footer>
    </main>
  );
}
