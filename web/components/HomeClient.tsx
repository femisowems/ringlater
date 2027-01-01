"use client";
import { useEffect, useRef, useState } from "react";
import { VERSION } from "../lib/version";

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
  const [open, setOpen] = useState(true);
  const [panel, setPanel] = useState(false);
  const [detail, setDetail] = useState("");
  const [bookOpen, setBookOpen] = useState(false);
  const [preset, setPreset] = useState(1);
  const [custom, setCustom] = useState("");
  const [copied, setCopied] = useState(false);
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

  const presets = [2*60, null, null, null].map((m,i)=>{
    const d=new Date();
    if(i===0) return {label:"In 2 hours", when:new Date(Date.now()+2*3600000)};
    if(i===1){d.setDate(d.getDate()+1);d.setHours(9,0,0,0);return{label:"Tomorrow 9:00 AM",when:d};}
    if(i===2){d.setDate(d.getDate()+1);d.setHours(14,0,0,0);return{label:"Tomorrow 2:00 PM",when:d};}
    do{d.setDate(d.getDate()+1);}while([0,6].includes(d.getDay()));d.setHours(9,0,0,0);
    return{label:"Next weekday 9 AM",when:d};
  });
  const book = () => {
    const when = custom ? new Date(custom) : presets[preset].when;
    if (isNaN(when.getTime())) return;
    setPicked({label:"Booked",when}); setStatus("Scheduled");
    setLog([`Booked for ${fmtDay(when)} — sample receipt RL-DEMO created.`]); setOpen(false);
  };
  const pick = (c: Choice) => {
    if (c.mins === null) { setBookOpen((o)=>!o); return; }
    const when = new Date(Date.now() + c.mins * 60000);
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
        <div className="panel-toggle">
          <div><b>Side panel open?</b><span>Number clicks route into the panel — no modal on top.</span></div>
          <button type="button" role="switch" aria-checked={panel} className={panel?"switch on":"switch"} onClick={()=>setPanel(!panel)} aria-label="Toggle side panel demo"><span/></button>
        </div>
        <p className="demo-biz">NorthPeak Plumbing &amp; Heating <span className="sample-tag">Sample</span></p>
        <p className="muted small">{panel ? "Side panel open — the number routed into the panel, no modal." : "Tap the number — instead of dialling straight away, RingLater asks first."}</p>
        <button type="button" className="demo-number" onClick={() => setOpen((o) => !o)}
          aria-expanded={open}>
          (403) 555-0148
        </button>

        {panel && (
          <div className="sidepanel-demo" aria-label="RingLater side panel demo">
            <p className="demo-popup-head"><b>RingLater side panel</b><span>{VERSION}</span></p>
            <p className="small muted">The number landed here — quick-schedule without a modal popup.</p>
            <label>Quick schedule<input readOnly value="(403) 555-0148" /></label>
            <div className="demo-choices">
              {CHOICES.slice(0,3).map(c=>(<button key={c.label} type="button" onClick={()=>pick(c)}><b>{c.label}</b><span>{c.mins===0?"right away":"by "+fmt(new Date(now.getTime()+(c.mins||0)*60000))}</span></button>))}
            </div>
            <p className="small"><b>Upcoming calls</b><br/>{picked?`NorthPeak Plumbing (403) 555-0148 — ${fmtDay(picked.when)} · ${reason} · Ref RL-DEMO`:"No scheduled calls yet — book one above and it appears here instantly."}</p>
          </div>
        )}
        {open && !panel && (
          <div className="demo-popup" role="dialog" aria-label="RingLater choices">
            <p className="demo-popup-head"><b>RingLater</b><span>When should this ring?</span></p>
            <div className="demo-reasons" role="group" aria-label="Reason">
              {["Quote / estimate","Emergency","Existing job","Billing","Reschedule","Other"].map(r=>(
                <button key={r} type="button" aria-pressed={reason===r} className={reason===r?"chip on":"chip"} onClick={()=>setReason(r)}>{r}</button>))}
            </div>
            <input aria-label="Briefly, what is it about?" placeholder="Briefly, what is it about?" value={detail} onChange={e=>setDetail(e.target.value)} />
            <p className="muted small">Text receipt goes to your mobile once SMS is set up. By booking you agree to receive RingLater texts about this call. Reply STOP to opt out.</p>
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
            {bookOpen && (<div className="book-demo">
              <div className="demo-reasons">{presets.map((pr,i)=>(<button key={pr.label} type="button" aria-pressed={preset===i&&!custom} className={preset===i&&!custom?"chip on":"chip"} onClick={()=>{setPreset(i);setCustom("");}}>{pr.label} · {fmtDay(pr.when)}</button>))}</div>
              <label>Or pick any date and time<input type="datetime-local" value={custom} onChange={e=>setCustom(e.target.value)} /></label>
              <button type="button" className="primary" onClick={book}>Book this call</button>
            </div>)}
            <div className="row"><span className="small muted">Either way, you get a receipt.</span><button type="button" onClick={()=>pick({label:"Just dial",mins:0})}>Just dial →</button></div>
            <p className="muted small">Emergency numbers (911 etc.) always dial directly.</p>
          </div>
        )}

        {picked && (
          <div className="demo-receipt" aria-live="polite">
            <p><span className={`pill ${status.toLowerCase()}`}>{status}</span>{" "}
              <b>RL-DEMO</b> · sample receipt</p>
            <p className="when">{fmtDay(picked.when)}</p>
            <p className="small muted">Call to (403) 555-0148 · Re: {reason}{detail?` — ${detail}`:""}.
              Both sides keep this note, each with their own private manage link.</p>
            <div className="sms-preview"><b>Text receipt preview · sends once SMS is set up</b><p>Hi! NorthPeak Plumbing will ring you {fmtDay(picked.when)} about: {reason}. Manage or reschedule: ringlater.starterdev.com/r/RL-DEMO · Reply STOP to opt out.</p></div>
            <div className="row">
              <button type="button" onClick={() => act("Confirm")} disabled={status === "Cancelled"}>Confirm</button>
              <button type="button" onClick={() => act("+15 min")} disabled={status === "Cancelled"}>+15 min</button>
              <button type="button" className="danger" onClick={() => act("Cancel")} disabled={status === "Cancelled"}>Cancel</button>
            </div>
            <div className="demo-cal">
              <a className="btn" target="_blank" rel="noreferrer" href={`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent("Call (403) 555-0148 — RingLater RL-DEMO")}&dates=${picked.when.toISOString().replace(/[-:]/g,"").split(".")[0]}Z/${new Date(picked.when.getTime()+900000).toISOString().replace(/[-:]/g,"").split(".")[0]}Z`}>Google Calendar</a>
              <a className="btn" target="_blank" rel="noreferrer" href={`https://outlook.live.com/calendar/0/deeplink/compose?subject=${encodeURIComponent("Call (403) 555-0148 — RingLater RL-DEMO")}&startdt=${picked.when.toISOString()}&enddt=${new Date(picked.when.getTime()+1800000).toISOString()}`}>Outlook</a>
              <button type="button" onClick={()=>{
                const ics=["BEGIN:VCALENDAR","VERSION:2.0","BEGIN:VEVENT","UID:ringlater-RL-DEMO@ringlater.starterdev.com",`DTSTART:${picked.when.toISOString().replace(/[-:]/g,"").split(".")[0]}Z`,"SUMMARY:Call (403) 555-0148 — RingLater RL-DEMO","END:VEVENT","END:VCALENDAR"].join("\r\n");
                const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([ics],{type:"text/calendar"}));a.download="ringlater-RL-DEMO.ics";a.click();URL.revokeObjectURL(a.href);
              }}>.ics</button>
            </div>
            <div className="demo-reasons" role="group" aria-label="Outcome">
              {["Answered","No answer","Booked job","Follow up"].map(o=>(
                <button key={o} type="button" aria-pressed={outcome===o} className={outcome===o?"chip on":"chip"} onClick={()=>setOutcome(o)}>{o}</button>))}
            </div>
            <div className="row"><code>ringlater.starterdev.com/r/RL-DEMO</code><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText("https://ringlater.starterdev.com/r/RL-DEMO");setCopied(true);setTimeout(()=>setCopied(false),1600);}catch{}}}>{copied?"Copied ✓":"Copy manage link"}</button></div>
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

const SAMPLE_RECEIPTS=[
 {biz:"North Peak Plumbing",num:"(403) 555-0148",what:"Quote — kitchen tap leak",ref:"RL-2481",when:"Tomorrow 9:00 AM",past:false,outcome:"pending"},
 {biz:"Prairie Snow Co.",num:"(587) 555-0119",what:"Existing job — driveway clearing",ref:"RL-2477",when:"In 30 min",past:false,outcome:"pending"},
 {biz:"North Peak Plumbing",num:"(403) 555-0148",what:"Billing — invoice question",ref:"RL-2402",when:"Yesterday 2:15 PM",past:true,outcome:"Answered"},
 {biz:"Harbour Dental",num:"(416) 555-0173",what:"Reschedule — cleaning",ref:"RL-2390",when:"Mon 10:30 AM",past:true,outcome:"Booked job"},
];
export function ReceiptsDemo(){
 const [q,setQ]=useState("");const [f,setF]=useState("All");const [note,setNote]=useState("Your history, portable — no lock-in.");
 const fileRef=useRef<HTMLInputElement>(null);
 const rows=SAMPLE_RECEIPTS.filter(r=>(f==="All"||(f==="Past")===r.past)&&JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
 return <div className="receipts-demo">
  <input aria-label="Search receipts" placeholder="Search number, place, reason, ref…" value={q} onChange={e=>setQ(e.target.value)}/>
  <div className="demo-reasons">{["All","Upcoming","Past"].map(x=>(<button key={x} type="button" aria-pressed={f===x} className={f===x?"chip on":"chip"} onClick={()=>setF(x)}>{x}</button>))}</div>
  {rows.length?rows.map(r=>(<article className="receipt-row" key={r.ref}><b>{r.biz} · {r.num}</b><span>{r.what} · Ref {r.ref} · Outcome: {r.outcome}</span><em>{r.when}</em></article>)):<p className="muted">No receipts match that search.</p>}
  <div className="row">
   <button type="button" onClick={()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(SAMPLE_RECEIPTS,null,2)],{type:"application/json"}));a.download="ringlater-receipts.json";a.click();URL.revokeObjectURL(a.href);setNote(`Exported ${SAMPLE_RECEIPTS.length} receipts as JSON.`);}}>Export JSON</button>
   <button type="button" onClick={()=>fileRef.current?.click()}>Import JSON</button>
   <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="Import receipts JSON" onChange={async e=>{const file=e.target.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());setNote(Array.isArray(data)?`Imported ${data.length} receipt(s) from ${file.name}.`:"That file isn't valid RingLater JSON.");}catch{setNote("That file isn't valid RingLater JSON.");}}}/>
  </div><p className="small muted" aria-live="polite">{note}</p>
 </div>;
}
export function UpdateChecker(){
 const [msg,setMsg]=useState("Last checked — not yet this visit.");const [busy,setBusy]=useState(false);
 return <div className="update-demo"><p><b>RingLater {VERSION}</b><br/><span className="muted small" aria-live="polite">{msg}</span></p>
 <button type="button" disabled={busy} onClick={()=>{setBusy(true);setMsg("Checking…");setTimeout(()=>{setBusy(false);setMsg("Up to date. Last checked just now · " + VERSION + " is the latest GitHub release.");},700);}}>Check for updates</button></div>;
}
export function ManageCards(){
 const [cust,setCust]=useState("");const [biz,setBiz]=useState("Confirm");const [copied,setCopied]=useState("");
 const copy=async(t:string)=>{try{await navigator.clipboard.writeText(t);setCopied(t);setTimeout(()=>setCopied(""),1600);}catch{}};
 const card=(title:string,sub:string,copyText:string,actions:string[],val:string,set:(v:string)=>void)=>(
  <article className="card"><h3>{title}</h3><p>{sub}</p><p><code>{copyText.replace("https://","")}</code></p>
  <button type="button" className="copy-snippet" onClick={()=>copy(copyText)}>{copied===copyText?"Copied ✓":"Copy link"}</button>
  <div className="demo-reasons">{actions.map(a=>(<button key={a} type="button" aria-pressed={val===a} className={val===a?"chip on":"chip"} onClick={()=>set(a)}>{a}</button>))}</div>
  {val&&<p className="small muted" aria-live="polite">Demo: “{val}” selected — in the real manage page this updates both sides instantly.</p>}</article>);
 return <div className="grid3 manage-cards">
  {card("Customer manage link — their side","“Ring me tomorrow 9 AM” — and if plans change, one tap to move it, add it to Google/Outlook/.ics, or cancel. The business sees the change instantly.","https://ringlater.starterdev.com/r/RL-2481",["Reschedule","Add to calendar","Cancel"],cust,setCust)}
  {card("Business manage link — your side","See the reason and details before you dial, confirm the slot, propose a new time, then mark the outcome — Answered, Booked job, Follow up.","https://ringlater.starterdev.com/business/north-peak",["Confirm","Propose new time","Mark outcome"],biz,setBiz)}
 </div>;
}
export function WordPressMock(){
 const [name,setName]=useState("North Peak Plumbing");const [num,setNum]=useState("(403) 555-0148");const [hours,setHours]=useState("Mon–Sat · 7:00 AM–7:00 PM");
 return <div className="wp-mock">
  <label>Business name<input value={name} onChange={e=>setName(e.target.value)}/></label>
  <label>Phone number<input value={num} onChange={e=>setNum(e.target.value)}/></label>
  <label>Hours<input value={hours} onChange={e=>setHours(e.target.value)}/></label>
  <p className="small muted">That’s the whole setup. The plugin adds the embed script to every page for you — same popup, same receipts, same manage links.</p>
  <pre className="term">{`<script src="https://ringlater.starterdev.com/embed.js"\n  data-business="${name.toLowerCase().replace(/[^a-z0-9]+/g,"-")}" data-name="${name}"\n  data-number="${num}" data-hours="${hours}" defer></script>`}</pre>
 </div>;
}
