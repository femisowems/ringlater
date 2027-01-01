export default function LandingPage() {
  return (
    <main className="wrap landing">
      <div className="brand">
        <div className="mark" aria-hidden="true">◷</div>
        <div>
          <b>RingLater</b>
          <span>Tap a number, pick when it rings</span>
        </div>
      </div>

      <section className="card">
        <h1>Calls at a time that suits both sides</h1>
        <p>
          RingLater intercepts a tapped phone number in Chrome and asks first:
          call now, in 15 / 30 / 60 minutes, or book a time. Every choice
          creates a receipt — a reference like <b>RL-7K2Q</b>, the number, the
          time, and a short reason — so even a missed call leaves a note.
        </p>
        <p>
          This site hosts the receipt page behind each manage link. Whoever
          receives the note can open their private link to:
        </p>
        <ul>
          <li><b>Confirm</b> the call time</li>
          <li><b>Reschedule</b> — 15 / 30 / 60 minutes from now, or pick a day and time</li>
          <li><b>Cancel</b>, with an optional reason</li>
          <li><b>Edit</b> the note, or (for the caller) the callback number</li>
        </ul>
        <p className="muted small">
          Manage links are private and unguessable, and they expire 7 days
          after the scheduled time. There are no accounts here, and no pricing
          — RingLater is a free, open-source StarterDev project.
        </p>
        <div className="stack">
          <a className="btn primary" href="https://github.com/femisowems/ringlater">
            Get the Chrome extension on GitHub
          </a>
        </div>
      </section>

      <p className="footer">
        RingLater by StarterDev ·{" "}
        <a href="https://github.com/femisowems/ringlater">github.com/femisowems/ringlater</a>
      </p>
    </main>
  );
}
