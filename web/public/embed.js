/* RingLater embed v0.9.0 — business sites: tap a number, pick when it rings.
   Usage: <script src="https://ringlater.starterdev.com/embed.js"
     data-business="your-id" data-name="Your Business" data-number="+14035550148" defer></script>
   Fail-open: any error leaves tel: links dialling normally. Emergency and
   service numbers are never intercepted. Built by StarterDev. */
(function () {
  'use strict';
  try {
    var script = document.currentScript;
    if (!script || window.__ringlaterEmbed) return;
    window.__ringlaterEmbed = true;
    var cfg = {
      business: script.getAttribute('data-business') || '',
      name: script.getAttribute('data-name') || document.title || 'this business',
      number: script.getAttribute('data-number') || '',
      hours: script.getAttribute('data-hours') || '',
      endpoint: (script.getAttribute('data-endpoint') || new URL(script.src).origin).replace(/\/$/, '')
    };
    if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(cfg.business)) return;
    var EMERGENCY = ['911','112','999','000','211','311','411','511','611','711','811'];
    function digits(s){return String(s||'').replace(/\D/g,'');}
    function isEmergency(n){var d=digits(n);return EMERGENCY.indexOf(d)!==-1;}
    function makeRef(){var a='ABCDEFGHJKMNPQRSTUVWXYZ23456789',r='RL-';for(var i=0;i<4;i++)r+=a[Math.floor(Math.random()*a.length)];return r;}
    function fmt(d){return d.toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});}
    function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}

    var host = document.createElement('div');
    host.setAttribute('data-ringlater-embed','');
    var shadow = host.attachShadow ? host.attachShadow({mode:'open'}) : null;
    if (!shadow) return;
    document.documentElement.appendChild(host);

    var CSS = ':host{all:initial}*{box-sizing:border-box;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}'
      +'.backdrop{position:fixed;inset:0;background:rgba(10,25,22,.55);z-index:2147483000;display:flex;align-items:flex-end;justify-content:center}'
      +'@media(min-width:640px){.backdrop{align-items:center}}'
      +'.sheet{background:#fff;color:#14201d;width:min(480px,100%);max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:24px 22px}'
      +'@media(min-width:640px){.sheet{border-radius:20px}}'
      +'h2{font-size:20px;margin:0 0 2px}.sub{color:#5b6f6a;font-size:13.5px;margin:0 0 14px}'
      +'.chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}'
      +'.chip{border:1px solid #cfddd8;background:#fff;border-radius:999px;padding:9px 14px;font-size:14px;cursor:pointer;min-height:44px}'
      +'.chip[aria-pressed="true"]{background:#0f766e;color:#fff;border-color:#0f766e}'
      +'input{width:100%;min-height:44px;border:1px solid #cfddd8;border-radius:11px;padding:11px 13px;font-size:15px;margin:8px 0}'
      +'.grid{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:10px 0}'
      +'.tile{border:1px solid #cfddd8;background:#f8fbfa;border-radius:14px;padding:12px 6px;cursor:pointer;min-height:56px;font-size:15px}'
      +'.tile small{display:block;color:#0f766e;font-weight:700}'
      +'.primary{width:100%;background:#0f766e;color:#fff;border:0;border-radius:14px;padding:15px;font-size:16px;font-weight:800;cursor:pointer;min-height:52px}'
      +'.row{display:flex;justify-content:space-between;align-items:center;margin-top:12px}'
      +'.link{background:none;border:0;color:#0f766e;font-weight:700;cursor:pointer;font-size:14.5px;min-height:44px}'
      +'.consent{display:flex;gap:9px;align-items:flex-start;font-size:13.5px;color:#33463f;margin:10px 0;text-transform:none;letter-spacing:normal;font-weight:400}'
      +'.consent input{width:auto;min-height:auto;margin-top:3px}'
      +'.status{font-size:14px;margin:10px 0}.ok{background:#eef6f3;border-radius:12px;padding:12px}'
      +'label{font-size:12px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#5b6f6a}';

    function close(){ shadow.innerHTML=''; document.removeEventListener('keydown',onKey,true); }
    function onKey(e){ if(e.key==='Escape') close(); }

    function open(number, label) {
      var reason = '';
      var now = Date.now();
      var tiles = [[15,'15 min'],[30,'30 min'],[60,'1 hour']].map(function(t){
        return '<button type="button" class="tile" data-mins="'+t[0]+'"><b>'+t[1]+'</b><small>'+esc(fmt(new Date(now+t[0]*60000)))+'</small></button>';
      }).join('');
      shadow.innerHTML = '<style>'+CSS+'</style><div class="backdrop" data-backdrop><div class="sheet" role="dialog" aria-modal="true" aria-label="RingLater">'
        +'<h2>'+esc(cfg.name)+'</h2><p class="sub">'+esc(number)+(cfg.hours?' · '+esc(cfg.hours):'')+' — popup first, your phone app only opens if you pick Call now.</p>'
        +'<label>Reason (optional)</label><div class="chips">'
        +['Quote','Emergency','Existing job','Billing','Reschedule','Other'].map(function(r){
            return '<button type="button" class="chip" data-reason="'+r+'" aria-pressed="false">'+r+'</button>';}).join('')
        +'</div><input data-f="detail" placeholder="Briefly, what is it about?" maxlength="500">'
        +'<input data-f="name" placeholder="Your name" autocomplete="name" maxlength="80">'
        +'<input data-f="mobile" placeholder="Your mobile (for the receipt)" autocomplete="tel" maxlength="32">'
        +'<label class="consent"><input type="checkbox" data-f="consent"><span>Text me the receipt and reminder for this call. Reply STOP to opt out.</span></label>'
        +'<button type="button" class="primary" data-act="now">Call now</button>'
        +'<div class="grid">'+tiles+'</div>'
        +'<label>Or book a day and time</label><input type="datetime-local" data-f="book">'
        +'<button type="button" class="tile" style="width:100%" data-act="book">Book this call</button>'
        +'<div class="status" data-status role="status"></div>'
        +'<div class="row"><button type="button" class="link" data-act="close">Close</button>'
        +'<a class="link" href="tel:'+esc(digits(number))+'">Just dial →</a></div>'
        +'<p class="sub">Either way, you get a receipt both sides keep. RingLater by StarterDev.</p>'
        +'</div></div>';
      document.addEventListener('keydown', onKey, true);
      var q = function(s){return shadow.querySelector(s);};
      q('[data-backdrop]').addEventListener('click', function(e){ if(e.target===e.currentTarget) close(); });
      shadow.querySelectorAll('[data-reason]').forEach(function(b){
        b.addEventListener('click', function(){
          reason = reason===b.getAttribute('data-reason') ? '' : b.getAttribute('data-reason');
          shadow.querySelectorAll('[data-reason]').forEach(function(x){
            x.setAttribute('aria-pressed', x.getAttribute('data-reason')===reason ? 'true':'false');});
        });
      });
      function submit(kind, when) {
        var status = q('[data-status]');
        var payload = { business: cfg.business, ref: makeRef(), kind: kind,
          callerName: q('[data-f="name"]').value.trim() || undefined,
          callerMobile: q('[data-f="mobile"]').value.trim() || undefined,
          recipientNumber: number, recipientLabel: label || cfg.name,
          scheduledFor: when.toISOString(), reason: reason || undefined,
          detail: q('[data-f="detail"]').value.trim() || undefined,
          smsConsent: q('[data-f="consent"]').checked === true };
        status.textContent = 'Creating your receipt…';
        fetch(cfg.endpoint + '/api/embed/receipts', { method:'POST',
          headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) })
          .then(function(r){ return r.json().catch(function(){return{};}).then(function(j){
            if(!r.ok) throw new Error(j.message||('HTTP '+r.status)); return j; }); })
          .then(function(j){
            if (kind === 'call-now') { window.location.href = 'tel:' + digits(number); }
            shadow.querySelector('.sheet').innerHTML =
              '<h2>'+(kind==='call-now'?'Calling now':'Booked for '+esc(fmt(when)))+'</h2>'
              +'<p class="sub">Ref '+esc(j.ref)+' · '+esc(cfg.name)+' '+esc(number)+'</p>'
              +'<div class="ok">Your receipt is ready. Either side can confirm, reschedule, or cancel from the manage link.'
              +(j.sms==='sent'?' We texted it to you.':j.sms==='setup-required'?' Automatic texting is not set up yet — keep the link below.':'')
              +'</div><p><a class="link" href="'+esc(j.callerManageUrl)+'" target="_blank" rel="noopener">Open your manage page</a></p>'
              +'<button type="button" class="primary" data-act="close">Done</button>';
            shadow.querySelector('[data-act="close"]').addEventListener('click', close);
          })
          .catch(function(e){
            status.textContent = 'Could not create the receipt ('+e.message+'). You can still just dial.';
          });
      }
      q('[data-act="close"]').addEventListener('click', close);
      q('[data-act="now"]').addEventListener('click', function(){ submit('call-now', new Date()); });
      shadow.querySelectorAll('[data-mins]').forEach(function(b){
        b.addEventListener('click', function(){
          submit('scheduled', new Date(Date.now() + Number(b.getAttribute('data-mins'))*60000)); });
      });
      q('[data-act="book"]').addEventListener('click', function(){
        var v = q('[data-f="book"]').value;
        if (!v) { q('[data-status]').textContent = 'Pick a day and time first.'; return; }
        var when = new Date(v);
        if (isNaN(when) || when <= new Date()) { q('[data-status]').textContent = 'Pick a future day and time.'; return; }
        submit('scheduled', when);
      });
    }

    document.addEventListener('click', function (e) {
      try {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var a = e.target && e.target.closest ? e.target.closest('a[href^="tel:"]') : null;
        if (!a) return;
        var number = decodeURIComponent(a.getAttribute('href').slice(4)).split(';')[0].trim();
        if (!number || isEmergency(number)) return;
        e.preventDefault();
        open(cfg.number || number, (a.textContent || '').trim().slice(0, 80));
      } catch (err) { /* fail-open: normal dial */ }
    }, true);
  } catch (err) { /* fail-open */ }
})();
