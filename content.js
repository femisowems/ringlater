/* RingLater content script.
   Intercepts clicks on tel: links BEFORE the browser hands them to the
   phone app, and shows a popup with choices instead. The phone app only
   opens if the user picks "Call now" (or "Just dial") inside the popup. */
(function () {
  'use strict';
  if (window.__ringLaterInjected) return;
  window.__ringLaterInjected = true;

  var Lib = window.RingLaterLib;
  var settings = { name: '', mobile: '', enabled: true, excludedHosts: [], webhookUrl: '' };
  var hostEl = null;
  var lastFocus = null;

  function loadSettings() {
    try {
      chrome.storage.local.get(['settings'], function (res) {
        if (res && res.settings) settings = Object.assign(settings, res.settings);
      });
    } catch (e) { /* extension context gone; fail open */ }
  }
  loadSettings();
  try {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area === 'local' && changes.settings) {
        settings = Object.assign(settings, changes.settings.newValue || {});
      }
    });
  } catch (e) { /* ignore */ }

  function shouldIntercept(parsed) {
    if (!parsed || parsed.emergency) return false; // never block emergency numbers
    if (!settings.enabled) return false;
    if (Lib.isExcluded(location.hostname, settings.excludedHosts)) return false;
    return true;
  }

  document.addEventListener('click', function (event) {
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var anchor = event.target && event.target.closest ? event.target.closest('a[href^="tel:" i]') : null;
    if (!anchor) return;
    var parsed = Lib.parseTel(anchor.getAttribute('href'));
    if (!shouldIntercept(parsed)) return; // fail open: dial normally
    event.preventDefault();
    event.stopPropagation();
    openPopup(parsed, anchor.textContent.trim());
  }, true);

  chrome.runtime.onMessage.addListener(function (msg) {
    if (!msg) return;
    if (msg.type === 'RL_OPEN') {
      var parsed = Lib.parseTel(msg.number);
      if (parsed && !parsed.emergency) openPopup(parsed, msg.label || '');
    }
    if (msg.type === 'RL_TEST') {
      openPopup(Lib.parseTel('+1 (403) 555-0148'), 'Test number');
    }
  });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function closePopup() {
    if (hostEl) { hostEl.remove(); hostEl = null; }
    document.removeEventListener('keydown', onKeydown, true);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onKeydown(event) {
    if (event.key === 'Escape') { event.preventDefault(); closePopup(); }
    if (event.key === 'Tab' && hostEl) {
      var focusables = hostEl.shadowRoot.querySelectorAll('button, input, [href], summary');
      var list = Array.prototype.filter.call(focusables, function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }

  var CSS = [
    ':host{all:initial}',
    '.backdrop{position:fixed;inset:0;background:rgba(10,25,22,.45);z-index:2147483646;display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}',
    '@media(min-width:640px){.backdrop{align-items:center}}',
    '.sheet{background:#fff;color:#14201d;width:min(430px,100vw);max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:18px 18px 14px;box-shadow:0 18px 50px rgba(0,0,0,.3);box-sizing:border-box}',
    '@media(min-width:640px){.sheet{border-radius:20px}}',
    '.grab{width:40px;height:4px;border-radius:2px;background:#d7e2de;margin:0 auto 12px}',
    '.head{display:flex;align-items:flex-start;gap:10px}',
    '.title{flex:1;min-width:0}',
    '.num{font-size:21px;font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}',
    '.sub{font-size:13px;color:#5b6f6a;margin-top:2px;overflow-wrap:anywhere}',
    '.close{flex:none;width:44px;height:44px;border:1px solid #d7e2de;background:#f4f8f7;border-radius:50%;font-size:16px;cursor:pointer;color:#33473f}',
    '.status{display:flex;align-items:center;gap:8px;background:#eef6f3;border-radius:999px;padding:7px 12px;font-size:13px;color:#1d5c4d;margin:12px 0 4px;width:fit-content;max-width:100%}',
    '.dot{width:8px;height:8px;border-radius:50%;background:#1d9e75;flex:none}',
    '.label{font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#7a8d87;margin:14px 0 8px}',
    '.chips{display:flex;flex-wrap:wrap;gap:7px}',
    '.chip{min-height:44px;padding:8px 13px;border:1px solid #cfddd8;border-radius:999px;background:#fff;font-size:14px;cursor:pointer;color:#243832}',
    '.chip[aria-pressed="true"]{background:#0f766e;border-color:#0f766e;color:#fff;font-weight:600}',
    'input[type="text"],input[type="tel"],input[type="datetime-local"]{width:100%;box-sizing:border-box;min-height:44px;border:1px solid #cfddd8;border-radius:12px;padding:10px 12px;font-size:15px;margin-top:8px;color:#14201d;background:#fff}',
    '.row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.callnow{width:100%;min-height:54px;margin-top:14px;border:0;border-radius:14px;background:#0f766e;color:#fff;font-size:17px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:9px}',
    '.callnow:hover{background:#0b5f58}',
    '.caption{font-size:12.5px;color:#5b6f6a;text-align:center;margin-top:7px}',
    '.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
    '.tile{min-height:64px;border:1px solid #cfddd8;border-radius:14px;background:#f8fbfa;cursor:pointer;padding:9px 4px;color:#14201d}',
    '.tile:hover{border-color:#0f766e}',
    '.tile b{display:block;font-size:16px}',
    '.tile span{display:block;font-size:12.5px;color:#0f766e;font-weight:600;margin-top:2px}',
    '.bookrow{width:100%;min-height:52px;margin-top:8px;border:1px solid #cfddd8;border-radius:14px;background:#fff;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:10px 14px;font-size:15.5px;font-weight:600;color:#14201d;box-sizing:border-box}',
    '.bookrow small{display:block;font-weight:400;color:#5b6f6a;font-size:12.5px;margin-top:1px;text-align:left}',
    '.confirm{width:100%;min-height:50px;margin-top:10px;border:0;border-radius:14px;background:#14201d;color:#fff;font-size:15.5px;font-weight:700;cursor:pointer}',
    '.foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;border-top:1px solid #e6eeeb;padding-top:11px}',
    '.receipt-note{font-size:12.5px;color:#5b6f6a}',
    '.justdial{background:none;border:0;color:#0f766e;font-size:14px;font-weight:600;cursor:pointer;min-height:44px;padding:6px 2px;white-space:nowrap}',
    'details{margin-top:10px}summary{cursor:pointer;font-size:13.5px;color:#33473f;min-height:32px}',
    '.sms{background:#eef6f3;border-radius:14px;padding:11px 13px;font-size:14px;line-height:1.45;margin-top:8px;overflow-wrap:anywhere}',
    '.sms b{display:block;font-size:11.5px;letter-spacing:.05em;text-transform:uppercase;color:#1d5c4d;margin-bottom:4px}',
    '.actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}',
    '.btn{min-height:48px;border-radius:12px;border:1px solid #cfddd8;background:#fff;font-size:14.5px;font-weight:600;cursor:pointer;color:#14201d;display:flex;align-items:center;justify-content:center;text-decoration:none;box-sizing:border-box}',
    '.btn.primary{background:#0f766e;border-color:#0f766e;color:#fff}',
    '.honest{font-size:12.5px;color:#5b6f6a;line-height:1.45;margin-top:11px}',
    '.err{color:#b42318;font-size:13px;margin-top:8px;display:none}',
    'button:focus-visible,input:focus-visible,summary:focus-visible,a:focus-visible{outline:3px solid #2dd4bf;outline-offset:2px}',
    '@media(max-width:380px){.sheet{padding:16px 14px 12px}.tiles{gap:6px}.tile b{font-size:15px}.row2{grid-template-columns:1fr}.foot{flex-wrap:wrap}}'
  ].join('\n');

  function openPopup(parsed, label) {
    closePopup();
    lastFocus = document.activeElement;
    var now = Date.now();
    var state = { reason: '', parsed: parsed };

    hostEl = document.createElement('div');
    hostEl.id = 'ringlater-host';
    var shadow = hostEl.attachShadow({ mode: 'open' });
    var style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);

    var backdrop = document.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true" aria-label="RingLater call choices">' +
      '<div class="grab" aria-hidden="true"></div>' +
      '<div class="head"><div class="title">' +
      '<div class="num">' + esc(parsed.display) + '</div>' +
      '<div class="sub">' + esc(label && label !== parsed.display ? label + ' · ' : '') + esc(location.hostname) + '</div>' +
      '</div><button class="close" data-act="close" aria-label="Close">✕</button></div>' +
      '<div class="status"><span class="dot"></span><span>Popup first — your phone app only opens if you pick Call now.</span></div>' +
      '<div data-view="main">' +
      '<div class="label">Reason (optional, goes on the receipt)</div>' +
      '<div class="chips" role="group" aria-label="Reason for the call">' +
      Lib.REASONS.map(function (r) {
        return '<button class="chip" data-reason="' + esc(r) + '" aria-pressed="false">' + esc(r) + '</button>';
      }).join('') + '</div>' +
      '<input type="text" data-field="detail" maxlength="140" placeholder="Briefly, what is it about?" aria-label="Call detail">' +
      '<details><summary>Your details for the receipt</summary><div class="row2">' +
      '<input type="text" data-field="name" placeholder="Your name" autocomplete="name" aria-label="Your name" value="' + esc(settings.name) + '">' +
      '<input type="tel" data-field="mobile" placeholder="Your mobile" autocomplete="tel" aria-label="Your mobile" value="' + esc(settings.mobile) + '">' +
      '</div></details>' +
      '<button class="callnow" data-act="now">📞 Call now</button>' +
      '<div class="caption">Add a reason first if you want it on the receipt — or just call.</div>' +
      '<div class="label">Or ring later — no holding, no voicemail</div>' +
      '<div class="tiles">' +
      [15, 30, 60].map(function (mins) {
        var t = now + mins * 60000;
        return '<button class="tile" data-act="delay" data-mins="' + mins + '"><b>' + (mins === 60 ? '1 hr' : mins + ' min') + '</b><span>by ' + esc(Lib.fmtTime(t)) + '</span></button>';
      }).join('') + '</div>' +
      '<button class="bookrow" data-act="book-toggle" aria-expanded="false"><span>Book appointment<small>Pick a day and time that suits you.</small></span><span aria-hidden="true">›</span></button>' +
      '<div data-book hidden><input type="datetime-local" data-field="when" aria-label="Appointment date and time">' +
      '<button class="confirm" data-act="book-confirm">Book this call</button></div>' +
      '<div class="err" data-err role="alert"></div>' +
      '<div class="foot"><span class="receipt-note">Either way, you get a text receipt.</span>' +
      '<button class="justdial" data-act="just-dial">Just dial →</button></div>' +
      '</div>' +
      '<div data-view="receipt" hidden></div>' +
      '</div>';
    shadow.appendChild(backdrop);
    document.documentElement.appendChild(hostEl);
    document.addEventListener('keydown', onKeydown, true);

    var sheet = shadow.querySelector('.sheet');
    var errEl = shadow.querySelector('[data-err]');
    function field(name) { return shadow.querySelector('[data-field="' + name + '"]'); }
    function showError(msg) { errEl.textContent = msg; errEl.style.display = msg ? 'block' : 'none'; }

    backdrop.addEventListener('mousedown', function (e) { if (e.target === backdrop) closePopup(); });

    sheet.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-reason]');
      if (chip) {
        var was = chip.getAttribute('aria-pressed') === 'true';
        shadow.querySelectorAll('[data-reason]').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        chip.setAttribute('aria-pressed', was ? 'false' : 'true');
        state.reason = was ? '' : chip.getAttribute('data-reason');
        return;
      }
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      if (act === 'close') closePopup();
      else if (act === 'just-dial') { closePopup(); dial(parsed); }
      else if (act === 'book-toggle') {
        var box = shadow.querySelector('[data-book]');
        box.hidden = !box.hidden;
        btn.setAttribute('aria-expanded', String(!box.hidden));
        if (!box.hidden) {
          var d = new Date(Date.now() + 60 * 60000);
          d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
          field('when').value = d.toISOString().slice(0, 16);
          field('when').focus();
        }
      }
      else if (act === 'now') submit('now', Date.now());
      else if (act === 'delay') {
        var mins = Number(btn.getAttribute('data-mins'));
        submit(String(mins), Date.now() + mins * 60000);
      }
      else if (act === 'book-confirm') {
        var val = field('when').value;
        var when = val ? new Date(val).getTime() : NaN;
        if (!when || when <= Date.now()) { showError('Pick a time in the future.'); return; }
        submit('book', when);
      }
      else if (act === 'copy') copyReceipt(btn);
    });

    function dial(p) { window.location.href = 'tel:' + p.number; }

    function submit(choice, scheduledFor) {
      showError('');
      var receipt = {
        id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        ref: Lib.makeRef(),
        createdAt: Date.now(),
        choice: choice,
        scheduledFor: choice === 'now' ? null : scheduledFor,
        number: parsed.number,
        display: parsed.display,
        host: location.hostname,
        pageTitle: document.title || '',
        pageUrl: location.href,
        reason: state.reason,
        detail: field('detail').value.trim(),
        name: field('name').value.trim(),
        mobile: field('mobile').value.trim(),
        status: choice === 'now' ? 'called' : 'scheduled'
      };
      try {
        chrome.runtime.sendMessage({ type: 'RL_SAVE', receipt: receipt }, function () {
          void chrome.runtime.lastError; // receipt still shows locally if SW is asleep
        });
      } catch (e) { /* show receipt anyway */ }
      showReceipt(receipt);
      if (choice === 'now') setTimeout(function () { dial(parsed); }, 350);
    }

    function showReceipt(receipt) {
      var texts = Lib.receiptTexts(receipt);
      shadow.querySelector('[data-view="main"]').hidden = true;
      var view = shadow.querySelector('[data-view="receipt"]');
      view.hidden = false;
      var smsHref = 'sms:' + encodeURIComponent(parsed.number) + '?&body=' + encodeURIComponent(texts.recipient);
      view.innerHTML =
        '<div class="label">' + (receipt.choice === 'now' ? 'Call logged — receipt ' : 'Scheduled — receipt ') + esc(receipt.ref) + '</div>' +
        (receipt.choice === 'now'
          ? '<div class="honest">Your phone app is opening now. This receipt is proof of the attempt and the note you left.</div>'
          : '<div class="honest">RingLater will remind you ' + esc(Lib.fmtWhen(receipt.scheduledFor)) + ' (and 5 minutes before).</div>') +
        '<div class="sms"><b>Your proof</b>' + esc(texts.caller) + '</div>' +
        '<div class="sms"><b>Note for them</b>' + esc(texts.recipient) + '</div>' +
        '<div class="actions">' +
        '<button class="btn" data-act="copy">Copy receipt</button>' +
        '<a class="btn" href="' + smsHref + '">Text it to them</a>' +
        '<button class="btn primary" data-act="close">Done</button>' +
        (receipt.choice === 'now' ? '' : '<button class="btn" data-act="just-dial">Call now instead</button>') +
        '</div>' +
        '<div class="honest">RingLater cannot send SMS by itself — “Text it to them” opens your messaging app with the note ready, or set a webhook in Options to have receipts posted to your own endpoint.</div>';
      view.dataset.copyText = texts.caller + '\n' + texts.recipient;
      var done = view.querySelector('[data-act="close"]');
      if (done) done.focus();
    }

    function copyReceipt(btn) {
      var text = shadow.querySelector('[data-view="receipt"]').dataset.copyText || '';
      function done() { btn.textContent = 'Copied ✓'; setTimeout(function () { btn.textContent = 'Copy receipt'; }, 1600); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallback(); });
      } else fallback();
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = text; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e) { /* ignore */ }
        ta.remove(); done();
      }
    }

    var first = shadow.querySelector('[data-act="now"]');
    if (first) first.focus();
  }
})();
