
// Calendar helpers (v0.9.0): Google/Outlook links + .ics with a stable UID
// per receipt ref, so re-downloading after a reschedule updates the same
// event in calendar apps that honour UID+SEQUENCE. No OAuth: auto-add is a
// download/link the user confirms in their calendar app.
export interface CalendarEventInput {
  ref: string; title: string; startIso: string; durationMin?: number;
  description?: string; location?: string; sequence?: number; cancelled?: boolean;
}
const pad=(n:number)=>String(n).padStart(2,"0");
export function icsDate(iso:string):string{const d=new Date(iso);return `${d.getUTCFullYear()}${pad(d.getUTCMonth()+1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;}
function esc(s:string){return s.replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");}
function fold(line:string):string{ // RFC5545 75-octet folding (ASCII-safe approximation)
  if(line.length<=73)return line; const out=[line.slice(0,73)]; let rest=line.slice(73);
  while(rest.length>72){out.push(" "+rest.slice(0,72));rest=rest.slice(72);} out.push(" "+rest); return out.join("\r\n");}
export function buildIcs(e:CalendarEventInput):string{
  const start=new Date(e.startIso); const end=new Date(start.getTime()+(e.durationMin??30)*60000);
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//RingLater//StarterDev//EN","CALSCALE:GREGORIAN",
   e.cancelled?"METHOD:CANCEL":"METHOD:PUBLISH","BEGIN:VEVENT",
   `UID:ringlater-${e.ref}@ringlater.starterdev.com`,`SEQUENCE:${e.sequence??0}`,
   `DTSTAMP:${icsDate(new Date().toISOString())}`,`DTSTART:${icsDate(start.toISOString())}`,
   `DTEND:${icsDate(end.toISOString())}`,`SUMMARY:${esc(e.title)}`,
   ...(e.description?[`DESCRIPTION:${esc(e.description)}`]:[]),
   ...(e.location?[`LOCATION:${esc(e.location)}`]:[]),
   e.cancelled?"STATUS:CANCELLED":"STATUS:CONFIRMED","BEGIN:VALARM","TRIGGER:-PT5M","ACTION:DISPLAY",
   `DESCRIPTION:${esc(e.title)}`,"END:VALARM","END:VEVENT","END:VCALENDAR"];
  return lines.map(fold).join("\r\n")+"\r\n";
}
export function googleCalendarUrl(e:CalendarEventInput):string{
  const start=new Date(e.startIso); const end=new Date(start.getTime()+(e.durationMin??30)*60000);
  const q=new URLSearchParams({action:"TEMPLATE",text:e.title,dates:`${icsDate(start.toISOString())}/${icsDate(end.toISOString())}`,
    details:e.description??"",location:e.location??""});
  return `https://calendar.google.com/calendar/render?${q}`;
}
export function outlookCalendarUrl(e:CalendarEventInput):string{
  const start=new Date(e.startIso); const end=new Date(start.getTime()+(e.durationMin??30)*60000);
  const q=new URLSearchParams({path:"/calendar/action/compose",rru:"addevent",subject:e.title,
    startdt:start.toISOString(),enddt:end.toISOString(),body:e.description??"",location:e.location??""});
  return `https://outlook.live.com/calendar/0/deeplink/compose?${q}`;
}
export function receiptCalendarEvent(r:{ref:string;recipientLabel?:string|null;recipientNumber:string;scheduledFor:string;reason?:string|null;detail?:string|null;status?:string;updatedAt?:string},manageUrl?:string):CalendarEventInput{
  const who=r.recipientLabel||r.recipientNumber;
  return {ref:r.ref,title:`Call ${who} (RingLater ${r.ref})`,startIso:r.scheduledFor,durationMin:30,
   description:[r.reason?`Reason: ${r.reason}`:"",r.detail??"",manageUrl?`Manage: ${manageUrl}`:"",`RingLater ref ${r.ref}`].filter(Boolean).join("\n"),
   location:r.recipientNumber,cancelled:r.status==="cancelled",
   sequence:r.updatedAt?Math.floor(new Date(r.updatedAt).getTime()/1000)%100000:0};
}
