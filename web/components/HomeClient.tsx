"use client";
import { useEffect, useState } from "react";

const fmt = (d: Date) =>
  d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const fmtDay = (d: Date) =>
  d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }) +
  " at " + fmt(d);

type Choice = { label: string; mins: number | null };
const CHOICES: Choice[] = [
  { label: "Call now", mins: 0 },
  { label: "In 15 min", mins: 15 },
  { label: "In 30 min", mins: 30 },
  { label: "In 1 hour", mins: 60 },
  { label: "Book a time", mins: null },
];

export function ThemeToggle() {
  const [theme, setTheme] = useState<string>("light");
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || "light");
  }, []);
  const flip = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("ringlater-theme", next); } catch {}
    setTheme(next);
  };
  return (
    <button type="button" className="theme-toggle" onClick={flip}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={theme === "dark"}>
      <span aria-hidden="true">{theme === "dark" ? "☀" : "☾"}</span>
      {theme === "dark" ? "Light" : "Dark"}
    </button>
  );
}

export function Demo() {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<{ label: string; when: Date } | null>(null);
  const [status, setStatus] = useState("Scheduled");
  const [reason, setReason] = useState("Quote / estimate");
  const [outcome, setOutcome] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const pick = (c: Choice) => {
    const when = c.mins === null
      ? (() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d; })()
      : new Date(Date.now() + c.mins * 60000);
    setPicked({ label: c.label, when });
    setStatus(c.mins === 0 ? "Calling now" : "Scheduled");
    setLog([`You chose “${c.label}” — sample receipt RL-DEMO created.`]);
    setOpen(false);
  };
  const act = (a: string) => {
    if (!picked) return;
    if (a === "Confirm") setStatus("Confirmed");
    if (a === "Cancel") setStatus("Cancelled");
    if (a === "+15 min") {
      const when = new Date(picked.when.getTime() + 15 * 60000);
      setPicked({ ...picked, when });
      setStatus("Rescheduled");
    }
    setLog((l) => [...l, `They tapped “${a}” from their manage link.`]);
  };

  return (
    <div className="demo" aria-label="Interactive RingLater demo">
      <div className="demo-bar"><span className="dot" /><span className="dot" /><span className="dot" />
        <span className="demo-url">northpeak.example</span></div>
      <div className="demo-body">
        <p className="demo-biz">NorthPeak Plumbing &amp; Heating <span className="sample-tag">Sample</span></p>
        <p className="muted small">Tap the number — instead of dialling straight away, RingLater asks first.</p>
        <button type="button" className="demo-number" onClick={() => setOpen((o) => !o)}
          aria-expanded={open}>
          (403) 555-0148
        </button>

        {open && (
          <div className="demo-popup" role="dialog" aria-label="RingLater choices">
            <p className="demo-popup-head"><b>RingLater</b><span>When should this ring?</span></p>
            <div className="demo-reasons" role="group" aria-label="Reason">
              {["Quote / estimate","Emergency","Existing job","Billing","Reschedule","Other"].map(r=>(
                <button key={r} type="button" aria-pressed={reason===r} className={reason===r?"chip on":"chip"} onClick={()=>setReason(r)}>{r}</button>))}
            </div>
            <div className="demo-choices">
              {CHOICES.map((c) => (
                <button key={c.label} type="button" onClick={() => pick(c)}>
                  <b>{c.label}</b>
                  <span>{c.mins === null ? "Tomorrow 9:00 AM"
                    : c.mins === 0 ? fmt(now)
                    : fmt(new Date(now.getTime() + c.mins * 60000))}</span>
                </button>
              ))}
            </div>
            <p className="muted small">Emergency numbers (911 etc.) always dial directly.</p>
          </div>
        )}

        {picked && (
          <div className="demo-receipt" aria-live="polite">
            <p><span className={`pill ${status.toLowerCase()}`}>{status}</span>{" "}
              <b>RL-DEMO</b> · sample receipt</p>
            <p className="when">{fmtDay(picked.when)}</p>
            <p className="small muted">Call to (403) 555-0148 · Re: {reason}.
              Both sides keep this note, each with their own private manage link.</p>
            <div className="row">
              <button type="button" onClick={() => act("Confirm")} disabled={status === "Cancelled"}>Confirm</button>
              <button type="button" onClick={() => act("+15 min")} disabled={status === "Cancelled"}>+15 min</button>
              <button type="button" className="danger" onClick={() => act("Cancel")} disabled={status === "Cancelled"}>Cancel</button>
            </div>
            <div className="demo-cal">
              <a className="btn" target="_blank" rel="noreferrer" href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("Call (403) 555-0148 — RingLater RL-DEMO")}&dates=${picked.when.toISOString().replace(/[-:]/g,"").split(".")[0]}Z/${new Date(picked.when.getTime()+900000).toISOString().replace(/[-:]/g,"").split(".")[0]}Z`}>Google Calendar</a>
              <button type="button" onClick={()=>{
                const ics=["BEGIN:VCALENDAR","VERSION:2.0","BEGIN:VEVENT","UID:ringlater-RL-DEMO@ringlater.starterdev.com",`DTSTART:${picked.when.toISOString().replace(/[-:]/g,"").split(".")[0]}Z`,"SUMMARY:Call (403) 555-0148 — RingLater RL-DEMO","END:VEVENT","END:VCALENDAR"].join("\r\n");
                const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([ics],{type:"text/calendar"}));a.download="ringlater-RL-DEMO.ics";a.click();URL.revokeObjectURL(a.href);
              }}>.ics</button>
            </div>
            <div className="demo-reasons" role="group" aria-label="Outcome">
              {["Answered","Missed","Voicemail"].map(o=>(
                <button key={o} type="button" aria-pressed={outcome===o} className={outcome===o?"chip on":"chip"} onClick={()=>setOutcome(o)}>{o}</button>))}
            </div>
            <ul className="timeline">
              {log.map((l, i) => <li key={i}>{l}</li>)}
            </ul>
            <p className="muted small">Simulated — nothing is dialled or texted in this demo.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export function CopySnippet({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="copy-snippet" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2000); } catch {}
    }}>{done ? "Copied ✓" : "Copy install snippet"}</button>
  );
}
