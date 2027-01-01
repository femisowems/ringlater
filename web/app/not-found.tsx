import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page not found — RingLater",
  description: "That page doesn't exist. Head home, download RingLater, or add it to your business site.",
  robots: { index: false, follow: false },
};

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

export default function NotFound() {
  return (
    <main className="home notfound">
      <header className="home-head">
        <a className="brand-lockup" href="/" aria-label="RingLater home">
          <Logo /><span>Ring<b>Later</b></span>
        </a>
        <nav className="home-nav" aria-label="Page">
          <a href="/">Home</a>
          <a href="/#install">Download</a>
          <a href="/#embed">For businesses</a>
          <a href="/#faq">FAQ</a>
        </nav>
      </header>

      <section className="notfound-card card wide" aria-labelledby="notfound-title">
        <p className="eyebrow">404 · Page not found</p>
        <div className="notfound-ring" aria-hidden="true">
          <Logo />
        </div>
        <h1 id="notfound-title">This number isn&rsquo;t in service.</h1>
        <p className="lede">
          The page you&rsquo;re looking for doesn&rsquo;t exist — it may have moved,
          or the link was copied incompletely. If you followed a manage link,
          ask the other side to send the full link again.
        </p>
        <div className="hero-cta notfound-cta">
          <a className="btn primary" href="/">Go home</a>
          <a className="btn" href="/#install">Download RingLater</a>
        </div>
        <nav className="notfound-links" aria-label="Helpful links">
          <a href="/#embed">For businesses</a>
          <a href="/#wordpress">WordPress plugin</a>
          <a href="/#how">How it works</a>
          <a href="/#faq">FAQ</a>
        </nav>
        <p className="muted small">
          Tap a number. Pick when it rings. · RingLater by StarterDev ·
          emergencies always dial directly.
        </p>
      </section>
    </main>
  );
}
