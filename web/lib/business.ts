
import { createHmac, timingSafeEqual } from "node:crypto";
import { DomainError } from "./types";
// Business embed (v0.9.0). Stateless dashboard capability: an HMAC-signed
// token carries the business profile (id/name/number/hours). Signing secret
// is BUSINESS_TOKEN_SECRET (fallbacks: EMAIL_TOKEN_SECRET). Without a secret
// the dashboard honestly reports setup-required; the embed itself still
// creates receipts tagged host="business:<id>".
export interface BusinessProfile { id:string; name:string; number:string; hours?:string; timezone?:string }
export const BUSINESS_ID_PATTERN=/^[a-z0-9][a-z0-9-]{1,48}$/;
function secret():string{const s=process.env.BUSINESS_TOKEN_SECRET||process.env.EMAIL_TOKEN_SECRET;
 if(!s)throw new DomainError(503,"setup-required","Business dashboard is not set up yet: set BUSINESS_TOKEN_SECRET on the server. Embed receipts still work.");
 return s;}
export function businessConfigured():boolean{return Boolean(process.env.BUSINESS_TOKEN_SECRET||process.env.EMAIL_TOKEN_SECRET);}
const b64=(o:unknown)=>Buffer.from(JSON.stringify(o)).toString("base64url");
export function makeBusinessToken(p:BusinessProfile):string{
 const body=b64({k:"business",...p,exp:Date.now()+365*24*3600*1000});
 return `${body}.${createHmac("sha256",secret()).update(body).digest("base64url")}`;}
export function readBusinessToken(token:string,id:string):BusinessProfile|null{
 try{const [body,sig]=String(token||"").split("."); if(!body||!sig)return null;
  const exp=createHmac("sha256",secret()).update(body).digest("base64url");
  const a=Buffer.from(sig),b=Buffer.from(exp); if(a.length!==b.length||!timingSafeEqual(a,b))return null;
  const p=JSON.parse(Buffer.from(body,"base64url").toString());
  if(p.k!=="business"||p.id!==id||p.exp<Date.now())return null;
  return {id:p.id,name:p.name,number:p.number,hours:p.hours,timezone:p.timezone};
 }catch{return null;}}
export function embedSnippet(origin:string,p:{id:string;name:string;number?:string}):string{
 const num=p.number?` data-number="${p.number}"`:"";
 return `<script src="${origin}/embed.js" data-business="${p.id}" data-name="${p.name.replace(/"/g,"&quot;")}"${num} defer></script>`;}
