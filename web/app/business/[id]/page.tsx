import { readBusinessToken, embedSnippet, businessConfigured } from "@/lib/business";
import { getStore } from "@/lib/store";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
// Business queue dashboard (v0.9.0): token in ?t= is the capability.
export default async function BusinessPage(ctx: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await ctx.params; const { t = "" } = await ctx.searchParams;
  const profile = businessConfigured() ? readBusinessToken(t, id) : null;
  if (!profile) return (<main className="home"><section className="section"><div className="card wide">
    <h1>Business dashboard</h1><p>{businessConfigured()
      ? "This dashboard link is invalid or expired. Ask RingLater for a fresh link."
      : "Business dashboard is not set up yet: set BUSINESS_TOKEN_SECRET on the server, then mint a dashboard link. Embed receipts still work."}</p>
    <div className="state-links"><a className="btn primary" href="/">Go to RingLater home</a><a className="btn" href="/#embed">For businesses</a><a className="btn" href="/#faq">FAQ</a></div>
    </div></section></main>);
  let rows: Awaited<ReturnType<ReturnType<typeof getStore>["listByHost"]>> = [];
  let storeError = "";
  try { rows = await getStore().listByHost(`business:${id}`); }
  catch { storeError = "Receipt store is not set up yet (DATABASE_URL)."; }
  const origin = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") || "https://ringlater.starterdev.com";
  const fmt = (iso: string) => new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (<main className="home">
    <header className="home-head"><span className="brand-lockup">Ring<b>Later</b></span><span>{profile.name}</span></header>
    <section className="section"><h2 className="section-title">Call queue — {profile.name}</h2>
      <p className="muted">{profile.number}{profile.hours ? ` · ${profile.hours}` : ""}{profile.timezone ? ` · ${profile.timezone}` : ""}</p>
      {storeError ? <p>{storeError}</p> : rows.length === 0
        ? <div className="card wide"><p>No calls yet. When a visitor taps your number and picks a time, it lands here with a receipt both sides keep.</p></div>
        : <div className="grid3">{rows.map((r) => (
          <article className="card" key={r.ref}><p className="step">{r.ref}</p>
            <h3>{fmt(r.scheduledFor)}</h3>
            <p>{r.callerName || "Caller"}{r.callerMobile ? ` · ${r.callerMobile}` : ""}</p>
            <p>{[r.reason, r.detail].filter(Boolean).join(" — ") || "No reason given"}</p>
            <p className="muted small">Status: {r.status}</p></article>))}</div>}
    </section>
    <section className="section"><h2 className="section-title">Install on your site</h2>
      <div className="card wide"><p>Paste before <code>&lt;/body&gt;</code>. Taps on your phone-number links open RingLater instead of dialling straight away; “Just dial” and emergency numbers always dial directly. If the script fails to load, links keep working as normal tel: links.</p>
      <pre className="term">{embedSnippet(origin, profile)}</pre>
      <p className="muted small">WordPress: install the RingLater Embed plugin zip from the GitHub release and fill in business id, name, and number under Settings → RingLater. Settings/hours above come from your dashboard link profile — ask RingLater to re-mint the link to change them.</p></div>
    </section>
    <footer className="footer home-foot"><p>RingLater by <b>StarterDev</b></p></footer>
  </main>);
}
