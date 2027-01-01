/* RingLater content script.
   Intercepts clicks on tel: links BEFORE the browser hands them to the
   phone app, and shows a popup with choices instead. The phone app only
   opens if the user picks "Call now" (or "Just dial") inside the popup. */
(function () {
  'use strict';
  var VERSION = '0.9.1';
  var prior = window.__ringLaterInjected;
  if (prior && prior.version === VERSION) return;
  /* v0.8.1: a tab opened before an update can still hold an orphaned
     pre-v0.6.1 script whose calendar button calls Chrome's native
     showPicker() — which silently no-ops in the owner's build (his
     Jan 1 screenshot still shows the old "Tap the calendar" helper).
     Take over instead of returning: tear the prior script down when it
     exposes teardown, and openPopup removes any stale host it left. */
  if (prior && typeof prior.teardown === 'function') {
    try { prior.teardown(); } catch (e) { /* legacy script; proceed */ }
  }

  var Lib = window.RingLaterLib;
  var settings = { name: '', mobile: '', enabled: true, excludedHosts: [], webhookUrl: '', detectPlainText: true, hostedLinks: true, hostedEndpoint: Lib.HOSTED_DEFAULT_ENDPOINT };
  var hostEl = null;
  var lastFocus = null;

  function loadSettings() {
    try {
      chrome.storage.local.get(['settings'], function (res) {
        if (res && res.settings) settings = Object.assign(settings, res.settings);
        applyDetection();
      });
    } catch (e) { /* extension context gone; fail open */ }
  }
  /* loadSettings() is invoked after the detection block below, so a
     synchronous storage callback can never run before its state exists. */

  function shouldIntercept(parsed) {
    if (!parsed || parsed.emergency) return false; // never block emergency numbers
    if (!settings.enabled) return false;
    if (Lib.isExcluded(location.hostname, settings.excludedHosts)) return false;
    return true;
  }

  /* --- Plain-text number detection ---
     Wraps clear phone shapes in page text with a subtle dotted underline;
     click / Enter / Space opens the same popup as a tel: link. Conservative
     patterns live in lib.js (findPhoneNumbers). Caps keep big pages cheap;
     a debounced MutationObserver covers SPA content. Turning the toggle
     (or the master switch, or excluding the site) off unwraps live. */
  var MAX_NODES_PER_PASS = 5000;
  var MAX_MATCHES_PER_PAGE = 200;
  var SKIP_TAGS = {
    SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1,
    OPTION: 1, BUTTON: 1, SUMMARY: 1, NOSCRIPT: 1, TEMPLATE: 1, SVG: 1,
    MATH: 1, IFRAME: 1, TITLE: 1, HEAD: 1
  };
  var detectionOn = false;
  var observer = null;
  var scanTimer = null;
  var processedNodes = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
  var matchCount = 0;

  function detectionEnabled() {
    return settings.enabled !== false && settings.detectPlainText !== false &&
      !Lib.isExcluded(location.hostname, settings.excludedHosts);
  }

  function ensureDetectionStyle() {
    if (document.getElementById('ringlater-number-style')) return;
    var style = document.createElement('style');
    style.id = 'ringlater-number-style';
    style.textContent =
      '.ringlater-number{cursor:pointer;text-decoration:underline dotted #0f766e 1.5px;' +
      'text-underline-offset:3px;border-radius:3px}' +
      '.ringlater-number:hover{background:rgba(15,118,110,.12)}' +
      '.ringlater-number:focus-visible{outline:3px solid #2dd4bf;outline-offset:2px}';
    (document.head || document.documentElement).appendChild(style);
  }

  var skipCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function skippableParent(el) {
    if (!el || el.nodeType !== 1) return true;
    if (skipCache && skipCache.has(el)) return skipCache.get(el);
    var result = computeSkippable(el);
    if (skipCache) skipCache.set(el, result);
    return result;
  }
  function computeSkippable(el) {
    if (SKIP_TAGS[el.tagName]) return true;
    if (el.closest('a, button, [role="button"], [contenteditable=""], [contenteditable="true"],' +
      ' .ringlater-number, #ringlater-host, [hidden], [aria-hidden="true"]')) return true;
    if (el.isContentEditable) return true;
    try {
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return true;
    } catch (e) { /* keep scanning */ }
    return false;
  }

  function wrapTextNode(node) {
    var text = node.nodeValue;
    var found = Lib.findPhoneNumbers(text);
    if (!found.length) return;
    var frag = document.createDocumentFragment();
    var pos = 0;
    found.forEach(function (hit) {
      if (matchCount >= MAX_MATCHES_PER_PAGE) return;
      if (hit.start > pos) frag.appendChild(document.createTextNode(text.slice(pos, hit.start)));
      var span = document.createElement('span');
      span.className = 'ringlater-number';
      span.textContent = hit.text;
      span.setAttribute('role', 'button');
      span.setAttribute('tabindex', '0');
      span.setAttribute('aria-label', 'RingLater ' + hit.parsed.display);
      span.title = 'RingLater — pick when it rings';
      span.dataset.ringlaterNumber = hit.parsed.number;
      frag.appendChild(span);
      pos = hit.end;
      matchCount++;
    });
    if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
    if (node.parentNode) node.parentNode.replaceChild(frag, node);
  }

  function scanRoot(root) {
    if (!detectionOn || !root || matchCount >= MAX_MATCHES_PER_PAGE) return;
    var scope = root.nodeType === 1 ? root : document.body;
    if (!scope) return;
    if (root.nodeType === 3) {
      if (!processedNodes || !processedNodes.has(root)) {
        if (processedNodes) processedNodes.add(root);
        if (!skippableParent(root.parentElement) && /\d/.test(root.nodeValue)) wrapTextNode(root);
      }
      return;
    }
    skipCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
    var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (processedNodes && processedNodes.has(node)) return NodeFilter.FILTER_REJECT;
        if (!/\d/.test(node.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (skippableParent(node.parentElement)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    var node;
    while ((node = walker.nextNode()) && nodes.length < MAX_NODES_PER_PASS) nodes.push(node);
    var capped = nodes.length >= MAX_NODES_PER_PASS;
    if (observer) observer.disconnect();
    try {
      nodes.forEach(function (n) {
        if (processedNodes) processedNodes.add(n);
        if (n.parentNode) wrapTextNode(n);
      });
    } finally {
      if (observer && detectionOn && document.body) {
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      }
    }
    if (capped && detectionOn) scheduleScan(document.body); // next batch
  }

  function scheduleScan(root) {
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(function () {
      scanTimer = null;
      scanRoot(root || document.body);
    }, 700);
  }

  function startDetection() {
    if (detectionOn) { scheduleScan(document.body); return; }
    detectionOn = true;
    ensureDetectionStyle();
    matchCount = document.querySelectorAll('.ringlater-number').length;
    if (typeof MutationObserver !== 'undefined' && document.body) {
      observer = new MutationObserver(function (mutations) {
        var relevant = false;
        mutations.forEach(function (mu) {
          if (mu.target && mu.target.closest && mu.target.closest('#ringlater-host, .ringlater-number')) return;
          if (mu.type === 'characterData' && processedNodes) processedNodes.delete(mu.target);
          relevant = true;
        });
        if (relevant) scheduleScan(document.body);
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    scanRoot(document.body);
  }

  function stopDetection() {
    detectionOn = false;
    if (scanTimer) { clearTimeout(scanTimer); scanTimer = null; }
    if (observer) { observer.disconnect(); observer = null; }
    document.querySelectorAll('.ringlater-number').forEach(function (span) {
      var parent = span.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(span.textContent), span);
      parent.normalize();
    });
    matchCount = 0;
    processedNodes = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
  }

  function applyDetection() {
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', applyDetection, { once: true });
      return;
    }
    if (detectionEnabled()) startDetection();
    else if (detectionOn) stopDetection();
  }

  function openFromSpan(span) {
    var parsed = Lib.parseTel(span.dataset.ringlaterNumber);
    if (parsed && shouldIntercept(parsed)) routeOrPopup(parsed, span.textContent.trim());
  }
  /* v0.8.1: if the side panel is open, a number click goes there
     (quick-schedule populates + flashes) instead of a modal over the
     page. Background knows via the panel's runtime Port. Any failure
     or slow reply falls back to the normal popup — never dials. */
  function routeOrPopup(parsed, label) {
    var settled = false;
    function fallback() { if (!settled) { settled = true; openPopup(parsed, label); } }
    var timer = setTimeout(fallback, 900);
    try {
      chrome.runtime.sendMessage({
        type: 'RL_ROUTE_CLICK',
        number: parsed.number, display: parsed.display,
        label: Lib.cleanLabel(label, parsed.display),
        host: location.hostname, pageTitle: document.title || '', pageUrl: location.href
      }, function (res) {
        clearTimeout(timer);
        if (settled) return;
        if (chrome.runtime.lastError || !res || res.routed !== 'sidepanel') { fallback(); return; }
        settled = true;
        showRoutedToast();
      });
    } catch (e) { clearTimeout(timer); fallback(); }
  }
  function showRoutedToast() {
    document.querySelectorAll('#ringlater-host').forEach(function (stale) { stale.remove(); });
    hostEl = document.createElement('div');
    hostEl.id = 'ringlater-host';
    hostEl.setAttribute('data-ringlater-version', VERSION);
    var shadow = hostEl.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<style>:host{all:initial}.toast{position:fixed;right:18px;bottom:18px;z-index:2147483646;background:#0f766e;color:#fff;font:600 14px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;padding:12px 16px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.28)}</style>' +
      '<div class="toast" role="status">Sent to RingLater side panel →</div>';
    document.documentElement.appendChild(hostEl);
    setTimeout(function () { if (hostEl) { hostEl.remove(); hostEl = null; } }, 2200);
  }

  loadSettings();
  function onSettingsChanged(changes, area) {
    if (area === 'local' && changes.settings) {
      settings = Object.assign(settings, changes.settings.newValue || {});
      applyDetection();
    }
  }
  try { chrome.storage.onChanged.addListener(onSettingsChanged); } catch (e) { /* ignore */ }

  function onSpanKeydown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    var span = event.target && event.target.closest ? event.target.closest('.ringlater-number') : null;
    if (!span) return;
    event.preventDefault();
    event.stopPropagation();
    openFromSpan(span);
  }
  document.addEventListener('keydown', onSpanKeydown, true);

  function onDocumentClick(event) {
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var span = event.target && event.target.closest ? event.target.closest('.ringlater-number') : null;
    if (span) {
      event.preventDefault();
      event.stopPropagation();
      openFromSpan(span);
      return;
    }
    var anchor = event.target && event.target.closest ? event.target.closest('a[href^="tel:" i]') : null;
    if (!anchor) return;
    var parsed = Lib.parseTel(anchor.getAttribute('href'));
    if (!shouldIntercept(parsed)) return; // fail open: dial normally
    event.preventDefault();
    event.stopPropagation();
    routeOrPopup(parsed, anchor.textContent.trim());
  }
  document.addEventListener('click', onDocumentClick, true);

  function onRuntimeMessage(msg, sender, sendResponse) {
    if (!msg) return;
    if (msg.type === 'RL_FIRST_NUMBER') {
      /* Side panel quick-schedule: first tel: link, else first plain-text
         number on the page. Emergency/service numbers are skipped. */
      var found = null, label = '';
      var anchors = document.querySelectorAll('a[href^="tel:" i]');
      for (var i = 0; i < anchors.length && !found; i++) {
        var p = Lib.parseTel(anchors[i].getAttribute('href'));
        if (p && !p.emergency) { found = p; label = anchors[i].textContent.trim(); }
      }
      if (!found && document.body) {
        var hits = Lib.findPhoneNumbers(document.body.innerText || '');
        if (hits.length) found = Lib.parseTel(hits[0].raw);
      }
      sendResponse(found ? {
        number: found.number, display: found.display,
        label: Lib.cleanLabel(label, found.display), host: location.hostname
      } : null);
      return;
    }
    if (msg.type === 'RL_OPEN') {
      var parsed = Lib.parseTel(msg.number);
      if (parsed && !parsed.emergency) openPopup(parsed, msg.label || '');
    }
    if (msg.type === 'RL_TEST') {
      openPopup(Lib.parseTel('+1 (403) 555-0148'), 'Test number');
    }
  }
  chrome.runtime.onMessage.addListener(onRuntimeMessage);

  window.__ringLaterInjected = {
    version: VERSION,
    teardown: function () {
      document.removeEventListener('keydown', onSpanKeydown, true);
      document.removeEventListener('click', onDocumentClick, true);
      try { chrome.storage.onChanged.removeListener(onSettingsChanged); } catch (e) {}
      try { chrome.runtime.onMessage.removeListener(onRuntimeMessage); } catch (e) {}
      if (detectionOn) stopDetection();
      closePopup();
    }
  };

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
    if (event.key === 'Escape') {
      event.preventDefault();
      var panel = hostEl && hostEl.shadowRoot.querySelector('[data-calpanel]');
      if (panel && !panel.hidden) { panel.hidden = true; var cb = hostEl.shadowRoot.querySelector('.calbtn'); if (cb) cb.setAttribute('aria-expanded', 'false'); return; }
      closePopup();
    }
    if (event.key === 'Tab' && hostEl) {
      var focusables = hostEl.shadowRoot.querySelectorAll('button, input, [href], summary');
      var list = Array.prototype.filter.call(focusables, function (el) {
        return !el.disabled && el.getClientRects().length > 0;
      });
      if (!list.length) return;
      var first = list[0], last = list[list.length - 1];
      var active = hostEl.shadowRoot.activeElement;
      if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
    }
  }

  var CSS = [
    ':host{all:initial}',
    '.backdrop{position:fixed;inset:0;background:rgba(10,25,22,.45);z-index:2147483646;display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}',
    '@media(min-width:640px){.backdrop{align-items:center}}',
    '.sheet{background:#fff;color:#14201d;width:min(430px,100vw);max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:22px 20px 18px;box-shadow:0 18px 50px rgba(0,0,0,.3);box-sizing:border-box}',
    '@media(min-width:640px){.sheet{border-radius:20px}}',
    '.grab{width:40px;height:4px;border-radius:2px;background:#d7e2de;margin:0 auto 12px}',
    '.head{display:flex;align-items:flex-start;gap:10px}',
    '.title{flex:1;min-width:0}',
    '.num{font-size:21px;font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}',
    '.sub{font-size:13px;color:#5b6f6a;margin-top:2px;overflow-wrap:anywhere}',
    '.close{flex:none;width:44px;height:44px;border:1px solid #d7e2de;background:#f4f8f7;border-radius:50%;font-size:16px;cursor:pointer;color:#33473f}',
    '.status{display:flex;align-items:center;gap:8px;background:#eef6f3;border-radius:999px;padding:9px 14px;font-size:13px;color:#1d5c4d;margin:14px 0 6px;width:fit-content;max-width:100%}',
    '.dot{width:8px;height:8px;border-radius:50%;background:#1d9e75;flex:none}',
    '.label{font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#5b6f6a;margin:18px 0 9px}',
    '.chips{display:flex;flex-wrap:wrap;gap:8px}',
    '.chip{min-height:44px;padding:9px 14px;border:1px solid #cfddd8;border-radius:999px;background:#fff;font-size:14px;cursor:pointer;color:#243832}',
    '.chip[aria-pressed="true"]{background:#0f766e;border-color:#0f766e;color:#fff;font-weight:600}',
    'input[type="text"],input[type="tel"],input[type="datetime-local"]{width:100%;box-sizing:border-box;min-height:44px;border:1px solid #cfddd8;border-radius:12px;padding:12px 14px;font-size:15px;margin-top:10px;color:#14201d;background:#fff}',
    '.row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
    '.callnow{width:100%;min-height:54px;margin-top:14px;border:0;border-radius:14px;background:#0f766e;color:#fff;font-size:17px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:9px}',
    '.callnow:hover{background:#0b5f58}',
    '.caption{font-size:12.5px;color:#5b6f6a;text-align:center;margin-top:7px}',
    '.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}',
    '.tile{min-height:64px;border:1px solid #cfddd8;border-radius:14px;background:#f8fbfa;cursor:pointer;padding:9px 4px;color:#14201d}',
    '.tile:hover{border-color:#0f766e}',
    '.tile b{display:block;font-size:16px}',
    '.tile span{display:block;font-size:12.5px;color:#0f766e;font-weight:600;margin-top:2px}',
    '.bookrow{width:100%;min-height:52px;margin-top:8px;border:1px solid #cfddd8;border-radius:14px;background:#fff;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:10px 14px;font-size:15.5px;font-weight:600;color:#14201d;box-sizing:border-box}',
    '.bookrow small{display:block;font-weight:400;color:#5b6f6a;font-size:12.5px;margin-top:1px;text-align:left}',
    '.confirm{width:100%;min-height:50px;margin-top:10px;border:0;border-radius:14px;background:#14201d;color:#fff;font-size:15.5px;font-weight:700;cursor:pointer}',
    '.confirm:disabled{opacity:.45;cursor:not-allowed}',
    '.booklabel{display:block;font-size:13px;font-weight:600;color:#33473f;margin-top:12px}',
    '.whenhelp{font-size:12.5px;color:#5b6f6a;margin-top:2px}',
    '.whenwrap{display:flex;align-items:stretch;margin-top:8px;border:1px solid #cfddd8;border-radius:12px;background:#fff;overflow:hidden}',
    '.whenwrap:focus-within{outline:3px solid #2dd4bf;outline-offset:2px;border-color:#0f766e}',
    '.whenwrap input[type="datetime-local"]{flex:1;min-width:0;width:auto;margin-top:0;border:0;border-radius:0;cursor:pointer}',
    '.whenwrap input[type="datetime-local"]:focus-visible{outline:none}',
    'input[type="datetime-local"]::-webkit-calendar-picker-indicator{display:none}',
    '.calbtn{flex:none;width:52px;min-height:48px;border:0;background:#0f766e;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}',
    '.calbtn:hover{background:#0b5f58}',
    '.calbtn svg{width:24px;height:24px;fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}',
    '.pickchips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}',
    '.pickchip{min-height:44px;padding:8px 12px;border:1px solid #cfddd8;border-radius:999px;background:#f8fbfa;font-size:13.5px;cursor:pointer;color:#243832;text-align:left}',
    '.pickchip small{display:block;font-size:11.5px;color:#0f766e;font-weight:600}',
    '.pickchip[aria-pressed="true"]{background:#0f766e;border-color:#0f766e;color:#fff;font-weight:600}',
    '.pickchip[aria-pressed="true"] small{color:#d7f0e9}',
    '.whensummary{font-size:14px;font-weight:600;color:#1d5c4d;margin-top:9px}',
    '[hidden]{display:none!important}',
    '.calpanel{margin-top:10px;border:1px solid #cfddd8;border-radius:14px;background:#f8fbfa;padding:14px}',
    '.calhead{display:flex;align-items:center;justify-content:space-between;gap:8px}',
    '.calhead b{font-size:15px}',
    '.calnav{width:40px;height:40px;border:1px solid #cfddd8;border-radius:10px;background:#fff;cursor:pointer;font-size:17px;color:#0f766e}',
    '.calnav:disabled{opacity:.35;cursor:not-allowed}',
    '.calgrid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:9px}',
    '.caldow{text-align:center;font-size:11px;font-weight:700;color:#5b6f6a;padding:2px 0}',
    '.calday{min-height:38px;border:1px solid transparent;border-radius:10px;background:#fff;cursor:pointer;font-size:14px;color:#14201d;padding:0}',
    '.calday:hover{border-color:#0f766e}',
    '.calday[aria-pressed="true"]{background:#0f766e;color:#fff;font-weight:700}',
    '.calday:disabled{opacity:.3;cursor:not-allowed;background:transparent}',
    '.calblank{min-height:40px}',
    '.caltime{display:flex;align-items:center;gap:7px;margin-top:11px;flex-wrap:wrap}',
    '.caltime label{font-size:13px;font-weight:600;color:#33473f}',
    '.caltime select{min-height:44px;border:1px solid #cfddd8;border-radius:10px;background:#fff;font-size:15px;padding:6px 8px;color:#14201d}',
    '.caldone{flex:1;min-height:44px;border:0;border-radius:10px;background:#0f766e;color:#fff;font-weight:700;font-size:14.5px;cursor:pointer;padding:0 16px}',
    '.calnative{background:none;border:0;color:#0f766e;font-size:12.5px;font-weight:600;cursor:pointer;padding:8px 2px 0;text-decoration:underline}',
    '.whenerr{color:#b42318;font-size:13px;margin-top:6px;display:none}',
    '.foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;border-top:1px solid #e6eeeb;padding-top:11px}',
    '.receipt-note{font-size:12.5px;color:#5b6f6a}',
    '.justdial{background:none;border:0;color:#0f766e;font-size:14px;font-weight:600;cursor:pointer;min-height:44px;padding:6px 2px;white-space:nowrap}',
    'details{margin-top:10px}summary{cursor:pointer;font-size:13.5px;color:#33473f;min-height:32px}',
    '.sms{background:#eef6f3;border-radius:14px;padding:13px 15px;font-size:14px;line-height:1.45;margin-top:8px;overflow-wrap:anywhere}',
    '.sms b{display:block;font-size:11.5px;letter-spacing:.05em;text-transform:uppercase;color:#1d5c4d;margin-bottom:4px}',
    '.actions{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:12px}',
    '.btn{min-height:48px;border-radius:12px;border:1px solid #cfddd8;background:#fff;font-size:14.5px;font-weight:600;cursor:pointer;color:#14201d;display:flex;align-items:center;justify-content:center;text-decoration:none;box-sizing:border-box}',
    '.btn.primary{background:#0f766e;border-color:#0f766e;color:#fff}',
    '.honest{font-size:12.5px;color:#5b6f6a;line-height:1.45;margin-top:11px}',
    '.hosted-status{font-size:13px;line-height:1.45;margin-top:11px;border-radius:12px;padding:9px 12px;background:#eef6f3;color:#1d5c4d}',
    '.hosted-status.warn{background:#fdf3e7;color:#7a4a12}',
    '.manage-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}',
    '.outcomechips{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}',
    '.outcomechips button{min-height:40px;padding:5px 13px;border:1px solid #cfddd8;border-radius:999px;background:#fff;font-size:13.5px;font-weight:600;cursor:pointer;color:#243832}',
    '.outcomechips button[aria-pressed="true"]{background:#0f766e;border-color:#0f766e;color:#fff}',
    '.emailbox{margin-top:12px;border:1px solid #d7e2de;border-radius:14px;padding:14px;background:#f8fbfa}',
    '.emailbox input[type="email"]{width:100%;min-height:44px;border:1px solid #cfddd8;border-radius:11px;padding:8px 11px;font-size:14.5px;box-sizing:border-box;margin-top:8px}',
    '.consent{display:flex;gap:8px;align-items:flex-start;font-size:13px;color:#33473f;margin-top:9px;line-height:1.4;cursor:pointer}',
    '.consent input{flex:none;width:20px;height:20px;accent-color:#0f766e}',
    '.receipt-mode .status{display:none}',
    '.receipt-mode .num{font-size:16px;color:#33473f}',
    '.success{display:flex;align-items:center;gap:11px;margin-top:12px}',
    '.check{flex:none;width:38px;height:38px;border-radius:50%;background:#0f766e;color:#fff;display:flex;align-items:center;justify-content:center;font-size:19px;font-weight:700}',
    '.success-text{flex:1;min-width:0}',
    '.success-title{font-size:19px;font-weight:700;letter-spacing:-.01em}',
    '.success-sub{font-size:13px;color:#5b6f6a;margin-top:1px}',
    '.refchip{flex:none;font-size:12px;font-weight:700;letter-spacing:.03em;color:#1d5c4d;background:#eef6f3;border:1px solid #cfddd8;border-radius:999px;padding:5px 9px}',
    '.backbtn{flex:none;min-height:44px;border:1px solid #cfddd8;border-radius:999px;background:#f4f8f7;color:#0f766e;font-size:14.5px;font-weight:700;cursor:pointer;padding:0 14px}',
    '.segmented{display:grid;grid-template-columns:1fr 1fr;gap:3px;background:#eef3f1;border-radius:12px;padding:3px;margin-top:14px}',
    '.segmented button{min-height:44px;border:0;border-radius:9px;background:transparent;font-size:14.5px;font-weight:600;color:#5b6f6a;cursor:pointer}',
    '.segmented button[aria-selected="true"]{background:#fff;color:#14201d;box-shadow:0 1px 4px rgba(20,32,29,.14)}',
    '.done{width:100%;min-height:52px;margin-top:10px;border:0;border-radius:14px;background:#0f766e;color:#fff;font-size:16px;font-weight:700;cursor:pointer}',
    '.done:hover{background:#0b5f58}',
    '.quiet{display:block;margin:4px auto 0;background:none;border:0;color:#0f766e;font-size:14px;font-weight:600;cursor:pointer;min-height:44px;padding:6px 10px}',
    '.err{color:#b42318;font-size:13px;margin-top:8px;display:none}',
    'button:focus-visible,input:focus-visible,summary:focus-visible,a:focus-visible{outline:3px solid #2dd4bf;outline-offset:2px}',
    '.layout{display:block}',
    '.col{min-width:0}',
    '@media(min-width:768px){.backdrop{align-items:center;padding:20px;box-sizing:border-box}.sheet{width:min(840px,calc(100vw - 40px));max-height:calc(100vh - 40px);border-radius:22px;padding:28px 30px 22px;overflow:hidden}.grab{display:none}.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);gap:30px;align-items:start}.col{max-height:calc(100vh - 92px);overflow:auto;scrollbar-width:thin;scrollbar-gutter:stable;padding:2px 6px 8px 2px;box-sizing:border-box}.col-right{border-left:1px solid #e6eeeb;padding-left:30px}.col-right .callnow{margin-top:2px}.num{font-size:25px}.status{border-radius:14px}.pickchips{display:grid;grid-template-columns:1fr 1fr}.pickchip{width:100%}.receipt-mode{width:min(640px,calc(100vw - 40px));overflow:auto}.receipt-mode .layout{display:none}}',
    '@media(max-width:380px){.sheet{padding:20px 18px 16px}.tiles{gap:6px}.tile b{font-size:15px}.row2{grid-template-columns:1fr}.foot{flex-wrap:wrap}}'
  ].join('\n');

  function openPopup(parsed, label) {
    closePopup();
    lastFocus = document.activeElement;
    var now = Date.now();
    var state = { reason: '', parsed: parsed, lastReceipt: null };
    var cleanLbl = Lib.cleanLabel(label, parsed.display);

    document.querySelectorAll('#ringlater-host').forEach(function (stale) { stale.remove(); });
    hostEl = document.createElement('div');
    hostEl.id = 'ringlater-host';
    hostEl.setAttribute('data-ringlater-version', VERSION);
    var shadow = hostEl.attachShadow({ mode: 'open' });
    var style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);

    var backdrop = document.createElement('div');
    backdrop.className = 'backdrop';
    backdrop.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="rl-num">' +
      '<div class="grab" aria-hidden="true"></div>' +
      '<div data-view="main" class="layout"><div class="col col-left">' +
      '<div class="head"><div class="title">' +
      '<div class="num" id="rl-num">' + esc(parsed.display) + '</div>' +
      '<div class="sub">' + esc(cleanLbl ? cleanLbl + ' · ' : '') + esc(location.hostname) + '</div>' +
      '</div><button class="close" data-act="close" aria-label="Close">✕</button></div>' +
      '<div class="status"><span class="dot"></span><span>Popup first — your phone app only opens if you pick Call now.</span></div>' +
      '<div class="label">Reason (optional, goes on the receipt)</div>' +
      '<div class="chips" role="group" aria-label="Reason for the call">' +
      Lib.REASONS.map(function (r) {
        return '<button class="chip" data-reason="' + esc(r) + '" aria-pressed="false">' + esc(r) + '</button>';
      }).join('') + '</div>' +
      '<input type="text" data-field="detail" maxlength="140" placeholder="Briefly, what is it about?" aria-label="Call detail">' +
      '<details><summary>Your details for the receipt</summary><div class="row2">' +
      '<input type="text" data-field="name" placeholder="Your name" autocomplete="name" aria-label="Your name" value="' + esc(settings.name) + '">' +
      '<input type="tel" data-field="mobile" placeholder="Your mobile" autocomplete="tel" aria-label="Your mobile" value="' + esc(settings.mobile) + '">' +
      '</div><label class="consent"><input type="checkbox" data-field="sms-consent"><span>They agreed to receive this receipt by text (automatic SMS, if set up). Reply STOP to opt out.</span></label></details></div><div class="col col-right">' +
      '<button class="callnow" data-act="now">📞 Call now</button>' +
      '<div class="caption">Add a reason first if you want it on the receipt — or just call.</div>' +
      '<div class="label">Or ring later — no holding, no voicemail</div>' +
      '<div class="tiles">' +
      [15, 30, 60].map(function (mins) {
        var t = now + mins * 60000;
        return '<button class="tile" data-act="delay" data-mins="' + mins + '"><b>' + (mins === 60 ? '1 hr' : mins + ' min') + '</b><span>by ' + esc(Lib.fmtTime(t)) + '</span></button>';
      }).join('') + '</div>' +
      '<button class="bookrow" data-act="book-toggle" aria-expanded="false"><span>Book appointment<small>Pick a day and time that suits you.</small></span><span aria-hidden="true">›</span></button>' +
      '<div data-book hidden>' +
      '<div class="pickchips" data-picks role="group" aria-label="Quick pick a time"></div>' +
      '<label class="booklabel" for="rl-when">Or pick any date and time</label>' +
      '<div class="whenhelp">Tap the field or calendar to pick a day and time — or type it.</div>' +
      '<div class="whenwrap"><input type="datetime-local" id="rl-when" data-field="when" aria-describedby="rl-when-summary rl-when-error">' +
      '<button type="button" class="calbtn" data-act="pick-when" aria-label="Pick date and time" aria-expanded="false" aria-controls="rl-calpanel" title="Pick date and time">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>' +
      '</button></div>' +
      '<div class="calpanel" id="rl-calpanel" data-calpanel hidden></div>' +
      '<div class="whensummary" id="rl-when-summary" data-when-summary aria-live="polite"></div>' +
      '<div class="whenerr" id="rl-when-error" data-when-error role="alert"></div>' +
      '<button class="confirm" data-act="book-confirm">Book this call</button></div>' +
      '<div class="err" data-err role="alert"></div>' +
      '<div class="foot"><span class="receipt-note">Either way, you get a text receipt. · v' + VERSION + '</span>' +
      '<button class="justdial" data-act="just-dial">Just dial →</button></div>' +
      '</div></div>' +
      '<div data-view="receipt" hidden></div>' +
      '</div>';
    shadow.appendChild(backdrop);
    document.documentElement.appendChild(hostEl);
    document.addEventListener('keydown', onKeydown, true);

    var sheet = shadow.querySelector('.sheet');
    var errEl = shadow.querySelector('[data-err]');
    function field(name) { return shadow.querySelector('[data-field="' + name + '"]'); }
    function showError(msg) { errEl.textContent = msg; errEl.style.display = msg ? 'block' : 'none'; }

    /* ---- Book appointment date/time (v0.4.1) ---- */
    var whenInput = field('when');
    var whenSummary = shadow.querySelector('[data-when-summary]');
    var whenError = shadow.querySelector('[data-when-error]');
    var bookConfirmBtn = shadow.querySelector('[data-act="book-confirm"]');
    function whenTs() { return whenInput.value ? new Date(whenInput.value).getTime() : NaN; }
    function refreshWhen() {
      var ts = whenTs();
      var err = Lib.validateBooking(ts, Date.now());
      whenSummary.textContent = (!err && ts) ? '📅 ' + Lib.fmtWhenAt(ts) : '';
      whenError.textContent = err;
      whenError.style.display = err ? 'block' : 'none';
      bookConfirmBtn.disabled = !!err;
      shadow.querySelectorAll('[data-pick]').forEach(function (chip) {
        chip.setAttribute('aria-pressed', String(Number(chip.getAttribute('data-pick')) === ts));
      });
    }
    function renderPicks() {
      var picks = Lib.quickPicks(Date.now());
      shadow.querySelector('[data-picks]').innerHTML = picks.map(function (p) {
        return '<button type="button" class="pickchip" data-pick="' + p.ts + '" aria-pressed="false">' +
          esc(p.label) + '<small>' + esc(p.when) + '</small></button>';
      }).join('');
    }
    whenInput.value = Lib.toLocalInputValue(Lib.defaultBooking(Date.now()));
    whenInput.min = Lib.toLocalInputValue(Date.now());
    whenInput.max = Lib.toLocalInputValue(Date.now() + 2 * 365 * 24 * 3600000);
    renderPicks();
    refreshWhen();
    /* v0.6.1: native showPicker() silently no-ops in some Chrome builds
       (owner video Jan 1: field clicks only highlighted segments, no
       picker, no error to catch). So the field/calendar button open our
       own calendar+time panel — guaranteed to appear — with the native
       picker still offered inside it. Keyboard focus + typing segments
       still edits manually. */
    var calPanel = shadow.querySelector('[data-calpanel]');
    var calCursor = null; // Date at first of displayed month
    function calBase() {
      var ts = whenTs();
      return new Date(isNaN(ts) ? Date.now() : ts);
    }
    function setWhen(d) {
      whenInput.value = Lib.toLocalInputValue(d.getTime());
      refreshWhen();
    }
    function renderCal() {
      var sel = calBase();
      if (!calCursor) calCursor = new Date(sel.getFullYear(), sel.getMonth(), 1);
      var year = calCursor.getFullYear(), month = calCursor.getMonth();
      var firstDow = new Date(year, month, 1).getDay();
      var days = new Date(year, month + 1, 0).getDate();
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      var monthName = calCursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      var html = '<div class="calhead"><button type="button" class="calnav" data-cal="prev" aria-label="Previous month"' +
        (calCursor <= thisMonth ? ' disabled' : '') + '>‹</button><b>' + esc(monthName) + '</b>' +
        '<button type="button" class="calnav" data-cal="next" aria-label="Next month">›</button></div>' +
        '<div class="calgrid" role="group" aria-label="Pick a day">' +
        ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(function (d) {
          return '<span class="caldow">' + d + '</span>';
        }).join('');
      for (var i = 0; i < firstDow; i++) html += '<span class="calblank"></span>';
      for (var day = 1; day <= days; day++) {
        var d = new Date(year, month, day);
        var isSel = d.getFullYear() === sel.getFullYear() && d.getMonth() === sel.getMonth() && d.getDate() === sel.getDate();
        html += '<button type="button" class="calday" data-calday="' + day + '" aria-pressed="' + String(isSel) + '"' +
          ' aria-label="' + esc(d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })) + '"' +
          (d < today ? ' disabled' : '') + '>' + day + '</button>';
      }
      var h24 = sel.getHours(), minute = sel.getMinutes();
      var h12 = h24 % 12 === 0 ? 12 : h24 % 12;
      function opts(values, current, fmt) {
        return values.map(function (v) {
          return '<option value="' + v + '"' + (v === current ? ' selected' : '') + '>' + fmt(v) + '</option>';
        }).join('');
      }
      var hours = [], mins = [];
      for (var h = 1; h <= 12; h++) hours.push(h);
      for (var m = 0; m < 60; m += 5) mins.push(m);
      if (mins.indexOf(minute) === -1) { mins.push(minute); mins.sort(function (a, b) { return a - b; }); }
      html += '</div><div class="caltime"><label for="rl-cal-hour">Time</label>' +
        '<select id="rl-cal-hour" data-caltime="hour" aria-label="Hour">' + opts(hours, h12, function (v) { return v; }) + '</select>' +
        '<select data-caltime="minute" aria-label="Minute">' + opts(mins, minute, function (v) { return (v < 10 ? '0' : '') + v; }) + '</select>' +
        '<select data-caltime="ampm" aria-label="AM or PM">' + opts(['AM', 'PM'], h24 >= 12 ? 'PM' : 'AM', function (v) { return v; }) + '</select>' +
        '<button type="button" class="caldone" data-cal="done">Done</button></div>' +
        '<button type="button" class="calnative" data-cal="native">Use browser picker instead</button>';
      calPanel.innerHTML = html;
    }
    var calBtn = shadow.querySelector('.calbtn');
    function setCalOpen(open) {
      calPanel.hidden = !open;
      calBtn.setAttribute('aria-expanded', String(open));
    }
    function openWhenPicker() {
      calCursor = null;
      renderCal();
      setCalOpen(true);
      /* Panel sits low in a scrolling sheet/column; bring it into view
         so a successful open never looks like "nothing happened". */
      try { calPanel.scrollIntoView({ block: 'nearest' }); } catch (e) {}
      var selDay = calPanel.querySelector('.calday[aria-pressed="true"]');
      if (selDay) { try { selDay.focus({ preventScroll: true }); } catch (e) { selDay.focus(); } }
    }
    function toggleWhenPicker() {
      if (calPanel.hidden) openWhenPicker();
      else { setCalOpen(false); whenInput.focus(); }
    }
    function openNativePicker() {
      try {
        if (typeof whenInput.showPicker === 'function') whenInput.showPicker();
        else whenInput.focus();
      } catch (e) { whenInput.focus(); }
    }
    whenInput.addEventListener('click', function () { if (calPanel.hidden) openWhenPicker(); });
    /* Direct handler on the button itself (not only sheet delegation):
       one click = one toggle, and stopPropagation keeps the delegated
       sheet handler from toggling it straight back closed. */
    calBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggleWhenPicker();
    });
    calPanel.addEventListener('click', function (e) {
      var dayBtn = e.target.closest('[data-calday]');
      if (dayBtn && !dayBtn.disabled) {
        var d = calBase();
        d.setFullYear(calCursor.getFullYear(), calCursor.getMonth(), Number(dayBtn.getAttribute('data-calday')));
        setWhen(d);
        renderCal();
        return;
      }
      var btn = e.target.closest('[data-cal]');
      if (!btn || btn.disabled) return;
      var act = btn.getAttribute('data-cal');
      if (act === 'prev' || act === 'next') {
        calCursor = new Date(calCursor.getFullYear(), calCursor.getMonth() + (act === 'next' ? 1 : -1), 1);
        renderCal();
      } else if (act === 'done') { setCalOpen(false); whenInput.focus(); }
      else if (act === 'native') { setCalOpen(false); openNativePicker(); }
    });
    calPanel.addEventListener('change', function (e) {
      var selEl = e.target.closest('[data-caltime]');
      if (!selEl) return;
      var d = calBase();
      var hour = Number(calPanel.querySelector('[data-caltime="hour"]').value);
      var minute = Number(calPanel.querySelector('[data-caltime="minute"]').value);
      var ampm = calPanel.querySelector('[data-caltime="ampm"]').value;
      d.setHours((hour % 12) + (ampm === 'PM' ? 12 : 0), minute, 0, 0);
      setWhen(d);
    });
    whenInput.addEventListener('input', refreshWhen);
    whenInput.addEventListener('change', refreshWhen);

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
      var seg = e.target.closest('[data-seg]');
      if (seg && receiptTextsCache) {
        var which = seg.getAttribute('data-seg');
        receiptSeg = which;
        shadow.querySelectorAll('[data-seg]').forEach(function (b) {
          b.setAttribute('aria-selected', String(b === seg));
        });
        var rview = shadow.querySelector('[data-view="receipt"]');
        rview.querySelector('[data-receipt-text]').textContent = receiptTextsCache[which];
        rview.dataset.copyText = receiptTextsCache[which];
        var copyBtn = rview.querySelector('[data-act="copy"]');
        if (copyBtn) copyBtn.textContent = which === 'caller' ? 'Copy proof' : 'Copy note';
        return;
      }
      var pick = e.target.closest('[data-pick]');
      if (pick) {
        whenInput.value = Lib.toLocalInputValue(Number(pick.getAttribute('data-pick')));
        refreshWhen();
        return;
      }
      var oc = e.target.closest('[data-outcome]');
      if (oc && state.lastReceipt) {
        shadow.querySelectorAll('[data-outcome]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === oc)); });
        try { chrome.runtime.sendMessage({ type: 'RL_OUTCOME', id: state.lastReceipt.id, outcome: oc.getAttribute('data-outcome'), note: '' }, function () { void chrome.runtime.lastError; }); } catch (e2) {}
        return;
      }
      var btn = e.target.closest('[data-act]');
      if (!btn) return;
      var act = btn.getAttribute('data-act');
      if (act === 'pick-when') { /* handled directly on .calbtn */ }
      else if (act === 'back') {
        shadow.querySelector('[data-view="receipt"]').hidden = true;
        shadow.querySelector('[data-view="main"]').hidden = false;
        sheet.classList.remove('receipt-mode');
      }
      else if (act === 'close') closePopup();
      else if (act === 'just-dial') { closePopup(); dial(parsed); }
      else if (act === 'book-toggle') {
        var box = shadow.querySelector('[data-book]');
        box.hidden = !box.hidden;
        btn.setAttribute('aria-expanded', String(!box.hidden));
        if (!box.hidden) {
          renderPicks();
          refreshWhen();
          whenInput.focus();
        }
      }
      else if (act === 'now') submit('now', Date.now());
      else if (act === 'delay') {
        var mins = Number(btn.getAttribute('data-mins'));
        submit(String(mins), Date.now() + mins * 60000);
      }
      else if (act === 'book-confirm') {
        var when = whenTs();
        var err = Lib.validateBooking(when, Date.now());
        if (err) { refreshWhen(); showError(err); return; }
        submit('book', when);
      }
      else if (act === 'ics' && state.currentReceipt) {
        var blob = new Blob([Lib.buildIcs(state.currentReceipt)], { type: 'text/calendar' });
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = 'ringlater-' + state.currentReceipt.ref + '.ics'; a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      }
      else if (act === 'copy') copyReceipt(btn);
      else if (act === 'copy-link') copyText(btn, btn.getAttribute('data-url') || '');
      else if (act === 'email-proof' || act === 'email-them') {
        var statusEl = shadow.querySelector('[data-email-status]');
        var toThem = '', consent = false;
        if (act === 'email-them') {
          toThem = (shadow.querySelector('[data-them-email]').value || '').trim();
          consent = shadow.querySelector('[data-them-consent]').checked;
          if (!Lib.validEmail(toThem)) { statusEl.textContent = 'Enter their email first.'; return; }
          if (!consent) { statusEl.textContent = 'Tick the consent box first — only email people who agreed.'; return; }
        }
        btn.disabled = true; statusEl.textContent = 'Sending…';
        try {
          chrome.runtime.sendMessage({ type: 'RL_EMAIL_SEND', id: state.lastReceipt.id, toThem: toThem, consent: consent }, function (res) {
            void chrome.runtime.lastError; btn.disabled = false;
            statusEl.textContent = res && res.ok ? 'Emailed ✓' : (res && res.skipped ? 'Email is off or paused — set it up in RingLater Options > Email receipts.' : (res && res.detail) || 'Email could not be sent — check Options > Email receipts.');
          });
        } catch (e2) { btn.disabled = false; statusEl.textContent = 'Email could not be sent.'; }
      }
    });

    function dial(p) { window.location.href = 'tel:' + p.number; }

    function submit(choice, scheduledFor) {
      showError('');
      /* Back -> adjust -> schedule again reuses id+ref, so background
         dedupe replaces the prior receipt/alarms instead of duplicating. */
      var receipt = {
        id: state.lastReceipt ? state.lastReceipt.id
          : 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        ref: state.lastReceipt ? state.lastReceipt.ref : Lib.makeRef(),
        createdAt: Date.now(),
        choice: choice,
        scheduledFor: choice === 'now' ? null : scheduledFor,
        number: parsed.number,
        display: parsed.display,
        host: location.hostname,
        label: cleanLbl,
        pageTitle: document.title || '',
        pageUrl: location.href,
        reason: state.reason,
        detail: field('detail').value.trim(),
        name: field('name').value.trim(),
        mobile: field('mobile').value.trim(),
        smsConsentThem: !!(field('sms-consent') && field('sms-consent').checked),
        status: choice === 'now' ? 'called' : 'scheduled'
      };
      state.lastReceipt = { id: receipt.id, ref: receipt.ref };
      var hostedOn = settings.hostedLinks !== false;
      showReceipt(receipt, hostedOn ? 'pending' : 'off');
      /* Auto-add calendar (Options): download .ics or open Google link.
         No OAuth — the user confirms in their calendar app. Once per time. */
      var autoKey = receipt.id + ':' + (receipt.scheduledFor || receipt.createdAt);
      if (settings.calendarAuto && settings.calendarAuto !== 'off' && state.autoCalKey !== autoKey) {
        state.autoCalKey = autoKey;
        if (settings.calendarAuto === 'google') window.open(Lib.googleCalendarUrl(receipt), '_blank', 'noopener');
        else if (settings.calendarAuto === 'ics') {
          var blob2 = new Blob([Lib.buildIcs(receipt)], { type: 'text/calendar' });
          var a2 = document.createElement('a'); a2.href = URL.createObjectURL(blob2);
          a2.download = 'ringlater-' + receipt.ref + '.ics'; a2.click();
          setTimeout(function () { URL.revokeObjectURL(a2.href); }, 4000);
        }
      }
      try {
        chrome.runtime.sendMessage({ type: 'RL_SAVE', receipt: receipt }, function (res) {
          if (chrome.runtime.lastError || !res || !res.hosted) {
            if (hostedOn) showReceipt(receipt, 'unavailable');
            return;
          }
          if (res.hosted.status === 'ready') {
            receipt.manageUrl = res.hosted.manageUrl;
            receipt.callerManageUrl = res.hosted.callerManageUrl;
            showReceipt(receipt, 'ready');
          } else if (hostedOn) {
            showReceipt(receipt, res.hosted.status === 'off' ? 'off' : 'unavailable');
          }
        });
      } catch (e) { if (hostedOn) showReceipt(receipt, 'unavailable'); }
      if (choice === 'now') setTimeout(function () { dial(parsed); }, 350);
    }

    var receiptTextsCache = null;
    var receiptSeg = 'caller';
    function showReceipt(receipt, hostedState) {
      state.currentReceipt = receipt;
      var texts = Lib.receiptTexts(receipt);
      receiptTextsCache = texts;
      shadow.querySelector('[data-view="main"]').hidden = true;
      sheet.classList.add('receipt-mode');
      var view = shadow.querySelector('[data-view="receipt"]');
      view.hidden = false;
      var smsHref = 'sms:' + encodeURIComponent(parsed.number) + '?&body=' + encodeURIComponent(texts.recipient);
      var isNow = receipt.choice === 'now';
      var title = isNow ? 'Calling now' : 'Scheduled for ' + Lib.fmtTime(receipt.scheduledFor);
      var sub = isNow
        ? 'Receipt saved — your phone app is opening.'
        : new Date(receipt.scheduledFor).toLocaleDateString(undefined,
            { weekday: 'short', month: 'short', day: 'numeric' }) + ' · reminder 5 min before';
      var hostedLine = '';
      if (hostedState === 'pending') hostedLine = '<div class="hosted-status" role="status">Creating your manage link…</div>';
      else if (hostedState === 'ready') hostedLine = '<div class="hosted-status" role="status">Manage link ready — either side can confirm, reschedule, cancel or edit from their end.</div>';
      else if (hostedState === 'unavailable') hostedLine = '<div class="hosted-status warn" role="status">Manage link unavailable right now — your local receipt is saved and the texts work without it.</div>';
      else if (hostedState === 'off') hostedLine = '<div class="hosted-status warn" role="status">Hosted manage links are off in Options — local receipt only.</div>';
      var callerUrl = Lib.safeManageUrl(receipt.callerManageUrl);
      var manageActions = callerUrl
        ? '<div class="manage-actions"><a class="btn" href="' + esc(callerUrl) + '" target="_blank" rel="noopener">Open manage page</a>' +
          '<button class="btn" data-act="copy-link" data-url="' + esc(callerUrl) + '">Copy link</button></div>'
        : '';
      view.innerHTML =
        '<div class="head"><button class="backbtn" data-act="back" aria-label="Back to previous page">← Back</button><div class="title">' +
        '<div class="num">' + esc(parsed.display) + '</div>' +
        '<div class="sub">' + esc(cleanLbl ? cleanLbl + ' · ' : '') + esc(location.hostname) + '</div>' +
        '</div><button class="close" data-act="close" aria-label="Close">✕</button></div>' +
        '<div class="success"><span class="check" aria-hidden="true">✓</span>' +
        '<div class="success-text"><div class="success-title">' + esc(title) + '</div>' +
        '<div class="success-sub">' + esc(sub) + '</div></div>' +
        '<span class="refchip">' + esc(receipt.ref) + '</span></div>' +
        hostedLine +
        '<div class="segmented" role="tablist" aria-label="Receipt text">' +
        '<button role="tab" aria-selected="' + String(receiptSeg === 'caller') + '" data-seg="caller">Your proof</button>' +
        '<button role="tab" aria-selected="' + String(receiptSeg === 'recipient') + '" data-seg="recipient">Note for them</button></div>' +
        '<div class="sms" role="tabpanel" data-receipt-text>' + esc(texts[receiptSeg]) + '</div>' +
        '<div class="actions">' +
        '<button class="btn" data-act="copy">' + (receiptSeg === 'caller' ? 'Copy proof' : 'Copy note') + '</button>' +
        '<a class="btn" href="' + smsHref + '">Text it to them</a></div>' + manageActions +
        '<div class="emailbox"><b style="font-size:13.5px">Email + outcome</b>' +
        '<div class="actions" style="margin-top:8px"><button class="btn" data-act="email-proof">Email proof to me</button>' +
        '<button class="btn" data-act="email-them">Email it to them</button></div>' +
        '<input type="email" data-them-email placeholder="Their email (only if they agreed)" autocomplete="off">' +
        '<label class="consent"><input type="checkbox" data-them-consent><span>They agreed to receive this receipt by email.</span></label>' +
        '<div class="honest" data-email-status role="status"></div>' +
        '<div style="font-size:13px;font-weight:600;color:#33473f;margin-top:10px">Outcome — how did it go?</div>' +
        '<div class="outcomechips">' + Lib.OUTCOMES.map(function (o) {
          return '<button data-outcome="' + o + '" aria-pressed="' + String(receipt.outcome === o) + '">' + o + '</button>';
        }).join('') + '</div></div>' +
        '<div class="emailbox"><b style="font-size:13.5px">Add to calendar</b>' +
        '<div class="actions" style="margin-top:8px"><a class="btn" target="_blank" rel="noopener" href="' + esc(Lib.googleCalendarUrl(receipt)) + '">Google</a>' +
        '<a class="btn" target="_blank" rel="noopener" href="' + esc(Lib.outlookCalendarUrl(receipt)) + '">Outlook</a></div>' +
        '<div class="actions" style="margin-top:8px"><button class="btn" data-act="ics">Download .ics</button></div>' +
        '<div class="honest">Same event every time — re-adding after a reschedule updates it.</div></div>' +
        '<button class="done" data-act="close">Done</button>' +
        (isNow ? '' : '<button class="quiet" data-act="just-dial">Call now instead</button>') +
        '<div class="honest">Automatic SMS sends only if set up in Options with consent ticked — otherwise “Text it” opens your messaging app with the note (and manage link, when ready) prefilled.</div>';
      view.dataset.copyText = texts[receiptSeg];
      var done = view.querySelector('[data-act="close"]');
      if (done && hostedState !== 'ready' && hostedState !== 'unavailable') done.focus();
    }

    function copyReceipt(btn) {
      copyText(btn, shadow.querySelector('[data-view="receipt"]').dataset.copyText || '');
    }
    function copyText(btn, text) {
      var label = btn.textContent; function done() { btn.textContent = 'Copied ✓'; setTimeout(function () { btn.textContent = label; }, 1600); }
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
